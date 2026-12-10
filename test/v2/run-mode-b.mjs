/**
 * Mode B E2E: temporarily switch the two sensor import sites to V2, run checks,
 * then restore Legacy defaults. Always restores even on failure.
 */
import fs from "fs"
import path from "path"
import { spawnSync } from "child_process"
import { fileURLToPath } from "url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const htmlApiExt = path.join(root, "source/html/HtmlApiExt.ts")
const sensorsApi = path.join(root, "source/core/sensors/api.ts")

const LEGACY_HTML = 'import { HtmlSensors } from "../core/sensors/HtmlSensors.js"'
const V2_HTML = 'import { HtmlSensors } from "../v2/sensors/HtmlSensors.js"'

const LEGACY_API_MARKER = 'export * from "./HtmlSensors.js"'
const LEGACY_SENSOR_EXPORTS = `export * from "./Sensor.js"
export * from "./PointerSensor.js"
export * from "./BasePointerSensor.js"
export * from "./FocusSensor.js"
export * from "./ButtonSensor.js"
export * from "./HoverSensor.js"
export * from "./WheelSensor.js"
export * from "./KeyboardSensor.js"
export * from "./ResizeSensor.js"
export * from "./HtmlDragSensor.js"
export * from "./HtmlSensors.js"
export * from "./WindowSensor.js"`

const V2_SENSOR_EXPORTS = `export * from "../../v2/sensors/api.js"`

function read(p) {
  return fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n")
}

function write(p, s) {
  fs.writeFileSync(p, s, "utf8")
}

function activeHtmlSensorsImport(html) {
  const line = html.split("\n").find(l => /^\s*import \{ HtmlSensors \}/.test(l))
  return line?.trim()
}

function assertLegacyDefaults(html, api) {
  if (activeHtmlSensorsImport(html) !== LEGACY_HTML) {
    throw new Error(`HtmlApiExt.ts is not on Legacy default after Mode B (got: ${activeHtmlSensorsImport(html)})`)
  }
  const activeV2Api = api.split("\n").some(l => /^\s*export \* from "\.\.\/\.\.\/v2\/sensors\/api\.js"/.test(l))
  if (!api.includes(LEGACY_API_MARKER) || activeV2Api) {
    throw new Error("core/sensors/api.ts is not on Legacy default after Mode B")
  }
}

const htmlBackup = read(htmlApiExt)
const apiBackup = read(sensorsApi)

try {
  assertLegacyDefaults(htmlBackup, apiBackup)

  if (!apiBackup.includes(LEGACY_SENSOR_EXPORTS)) {
    throw new Error("core/sensors/api.ts Legacy export block not found for Mode B switch")
  }

  write(htmlApiExt, htmlBackup.replace(LEGACY_HTML, V2_HTML))
  write(sensorsApi, apiBackup.replace(LEGACY_SENSOR_EXPORTS, V2_SENSOR_EXPORTS))

  console.log("Mode B: switched HtmlApiExt + core/sensors/api to V2")
  const result = spawnSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["ava", "test/v2/modeB.e2e.test.ts"],
    {
      cwd: root,
      env: { ...process.env, VERSTAK_SENSORS_MODE: "v2" },
      stdio: "inherit",
      shell: true,
    },
  )

  if (result.status !== 0) {
    throw new Error(`Mode B ava failed with status ${result.status}`)
  }
  console.log("Mode B: ava passed")
}
finally {
  write(htmlApiExt, htmlBackup)
  write(sensorsApi, apiBackup)
  assertLegacyDefaults(read(htmlApiExt), read(sensorsApi))
  console.log("Mode B: restored Legacy defaults and verified")
}
