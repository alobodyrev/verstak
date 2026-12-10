// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2025 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

export * from "./Handlers.js"

// Active implementation: Legacy.
// To switch to V2, replace the sensor class re-exports below with:
//   export * from "../../v2/sensors/api.js"
// Do not remove the Handlers re-export above (Legacy OnClick stays in core).
// Keep in sync with source/html/HtmlApiExt.ts.
export * from "./Sensor.js"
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
export * from "./WindowSensor.js"
