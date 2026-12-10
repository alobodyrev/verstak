// The below copyright notice and the license permission notice
// shall be included in all copies or substantial portions.
// Copyright (C) 2019-2026 Nezaboodka Software <contact@nezaboodka.com>
// License: https://raw.githubusercontent.com/nezaboodka/verstak/master/LICENSE
// By contributing, you agree that your contributions will be
// automatically licensed under the license referred above.

// V2 sensor classes. Not active until source/html/HtmlApiExt.ts and
// source/core/sensors/api.ts are switched together.
// Do not re-export Handlers.js here — Legacy OnClick stays in core.

export * from "./PointerSensor.js"
export * from "./PointerDnD.js"
export * from "./ButtonSensor.js"
export * from "./FocusSensor.js"
export * from "./HoverSensor.js"
export * from "./WheelSensor.js"
export * from "./KeyboardSensor.js"
export * from "./HtmlDragSensor.js"
export * from "./HtmlSensors.js"
export * from "./ScrollSensor.js"
export * from "./DataForSensor.js"
export * from "../../core/sensors/Sensor.js"
export * from "../../core/sensors/BasePointerSensor.js"
export * from "../../core/sensors/ResizeSensor.js"
export * from "../../core/sensors/WindowSensor.js"
