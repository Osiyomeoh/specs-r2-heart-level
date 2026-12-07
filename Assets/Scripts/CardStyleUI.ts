// CardStyleUI: shared view helpers for the two cards (CoachCardUI, FlowCardUI).
//
// Owns: the type scale, the card shell (Canvas + UIKit BackPlate + Content + FlexLayout
// column), raw Text rows placed by the FlexLayout, UIKit Buttons with raw labels,
// and a fade-out. Plain functions, no @component and no flow state.
// Must not: hold domain state or decide anything. Callers pass every value in.

import {BackPlate} from "UIKit.lspkg/Scripts/BackPlate"
import {Button} from "UIKit.lspkg/Scripts/Components/Button/Button"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
import {
  FlexAlign,
  FlexAlignSelf,
  FlexDirection,
  FlexJustify
} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexTypes"
import {VisibilityGroup} from "UIKit.lspkg/Scripts/Utility/VisibilityGroup"
import animate from "InteractionKit.lspkg/Utils/animate"

// ---- Typography: one source of truth for text size + weight --------------------
const FONT_SIZE_SCALE = 1.0

export type TextRole =
  | "Title1"
  | "Title2"
  | "HeadlineXL"
  | "Headline1"
  | "Headline2"
  | "Subheadline"
  | "Button"
  | "Callout"
  | "Body"
  | "Caption"

const TYPE_SCALE: Record<TextRole, {size: number; weight: number}> = {
  Title1: {size: 105, weight: 700},
  Title2: {size: 93, weight: 700},
  HeadlineXL: {size: 62, weight: 700},
  Headline1: {size: 54, weight: 700},
  Headline2: {size: 48, weight: 700},
  Subheadline: {size: 41, weight: 700},
  Button: {size: 39, weight: 500},
  Callout: {size: 39, weight: 700},
  Body: {size: 39, weight: 500},
  Caption: {size: 38, weight: 500}
}

/** Em-square size for a role at a viewing distance (cm). */
export function roleSize(role: TextRole, distanceCm: number): number {
  return TYPE_SCALE[role].size * FONT_SIZE_SCALE * (distanceCm / 110)
}

/** Em-square height in cm for a role at a distance (Text.size / 43.886). */
export function roleHeightCm(role: TextRole, distanceCm: number): number {
  return roleSize(role, distanceCm) / 43.886
}

export function applyTextRole(t: Text, role: TextRole, distanceCm: number): void {
  t.size = roleSize(role, distanceCm)
  ;(t as Text & {weight?: number}).weight = TYPE_SCALE[role].weight
}

// ---- Card shell -----------------------------------------------------------------

export type CardShell = {
  backPlate: BackPlate
  content: SceneObject
  flex: FlexLayout
}

/**
 * Canvas + BackPlate (lightened fill for the additive display) + Content child at
 * z 0.6 holding a FlexLayout column. The BackPlate grows to fit the column.
 */
export function buildCardShell(
  root: SceneObject,
  widthCm: number,
  paddingCm: number,
  rowGapCm: number,
  fill: vec4
): CardShell {
  root.createComponent("Component.Canvas")
  const backPlate = root.createComponent(BackPlate.getTypeName()) as BackPlate
  backPlate.style = "simple"
  backPlate.size = new vec2(widthCm, 10)
  backPlate.onInitialized.add(() => {
    const rr = (backPlate as any).roundedRectangle
    if (rr) {
      rr.gradient = false
      rr.backgroundColor = fill
    }
  })

  const content = global.scene.createSceneObject("Content")
  content.setParent(root)
  content.getTransform().setLocalPosition(new vec3(0, 0, 0.6))

  const flex = content.createComponent(FlexLayout.getTypeName()) as FlexLayout
  flex.direction = FlexDirection.Column
  flex.width = widthCm
  flex.height = -1
  flex.alignItems = FlexAlign.Stretch
  flex.justifyContent = FlexJustify.Start
  flex.rowGap = rowGapCm
  flex.paddingTop = paddingCm
  flex.paddingBottom = paddingCm
  flex.paddingLeft = paddingCm
  flex.paddingRight = paddingCm
  flex.onLayoutComplete.add((r: any) => {
    backPlate.size = new vec2(r.containerWidth, r.containerHeight)
  })
  return {backPlate, content, flex}
}

/** A flex row container (for side-by-side cells or icon + text). */
export function addRow(parent: SceneObject, name: string, gapCm: number): {so: SceneObject; flex: FlexLayout} {
  const so = global.scene.createSceneObject(name)
  so.setParent(parent)
  const flex = so.createComponent(FlexLayout.getTypeName()) as FlexLayout
  flex.direction = FlexDirection.Row
  flex.height = -1
  flex.alignItems = FlexAlign.Center
  flex.justifyContent = FlexJustify.Center
  flex.columnGap = gapCm
  const item = so.createComponent(FlexItem.getTypeName()) as FlexItem
  item.alignSelf = FlexAlignSelf.Stretch
  return {so, flex}
}

/**
 * A full-width text row in a column. `wrap` rows grow with their text; single-line
 * rows get a fixed height from the role.
 */
export function addColumnText(
  parent: SceneObject,
  name: string,
  role: TextRole,
  distanceCm: number,
  color: vec4,
  wrap: boolean,
  align: HorizontalAlignment = HorizontalAlignment.Center
): Text {
  const so = global.scene.createSceneObject(name)
  so.setParent(parent)
  const t = so.createComponent("Component.Text") as Text
  t.text = ""
  t.depthTest = true
  applyTextRole(t, role, distanceCm)
  t.textFill.color = color
  t.horizontalAlignment = align
  t.verticalAlignment = VerticalAlignment.Center
  t.horizontalOverflow = wrap ? HorizontalOverflow.Wrap : HorizontalOverflow.Overflow
  t.verticalOverflow = VerticalOverflow.Overflow
  const h = roleHeightCm(role, distanceCm) * 1.35
  t.layoutRect = Rect.create(-0.5, 0.5, -h / 2, h / 2)
  const item = so.createComponent(FlexItem.getTypeName()) as FlexItem
  item.alignSelf = FlexAlignSelf.Stretch
  return t
}

/** Fixed-width text inside a row (row cells must be sized to their longest string). */
export function addRowText(
  parent: SceneObject,
  name: string,
  role: TextRole,
  distanceCm: number,
  color: vec4,
  widthCm: number,
  heightCm: number,
  align: HorizontalAlignment = HorizontalAlignment.Center
): Text {
  const so = global.scene.createSceneObject(name)
  so.setParent(parent)
  const t = so.createComponent("Component.Text") as Text
  t.text = ""
  t.depthTest = true
  applyTextRole(t, role, distanceCm)
  t.textFill.color = color
  t.horizontalAlignment = align
  t.verticalAlignment = VerticalAlignment.Center
  t.horizontalOverflow = HorizontalOverflow.Wrap
  t.verticalOverflow = VerticalOverflow.Overflow
  t.layoutRect = Rect.create(-widthCm / 2, widthCm / 2, -heightCm / 2, heightCm / 2)
  so.createComponent(FlexItem.getTypeName())
  return t
}

/** UIKit Button with a raw Text label, sized before init. */
export function addButton(
  parent: SceneObject,
  label: string,
  widthCm: number,
  heightCm: number,
  distanceCm: number,
  labelColor: vec4,
  onPress: () => void
): {so: SceneObject; button: Button; label: Text} {
  const so = global.scene.createSceneObject(label)
  so.setParent(parent)
  const button = so.createComponent(Button.getTypeName()) as Button
  button.size = new vec3(widthCm, heightCm, 1)

  const labelSo = global.scene.createSceneObject("ButtonLabel")
  labelSo.setParent(so)
  labelSo.getTransform().setLocalPosition(new vec3(0, 0, 0.08))
  const t = labelSo.createComponent("Component.Text") as Text
  t.text = label
  t.depthTest = true
  applyTextRole(t, "Button", distanceCm)
  t.textFill.color = labelColor
  t.horizontalAlignment = HorizontalAlignment.Center
  t.verticalAlignment = VerticalAlignment.Center
  t.horizontalOverflow = HorizontalOverflow.Overflow
  t.verticalOverflow = VerticalOverflow.Overflow
  const w = widthCm - 0.5
  t.layoutRect = Rect.create(-w / 2, w / 2, -heightCm / 2, heightCm / 2)

  const item = so.createComponent(FlexItem.getTypeName()) as FlexItem
  item.alignSelf = FlexAlignSelf.Center
  button.onTriggerUp.add(() => onPress())
  return {so, button, label: t}
}

/** Fade a card out, then disable it. The authored look is restored for next time. */
export function fadeOutAndHide(root: SceneObject, seconds: number, done?: () => void): void {
  const group = VisibilityGroup.fromRoot(root)
  animate({
    duration: seconds,
    easing: "ease-in-out-quad",
    update: (t: number) => {
      group.opacity = 1 - t
    },
    ended: () => {
      root.enabled = false
      group.release()
      if (done) done()
    },
    cancelled: () => {
      group.release()
    }
  })
}

/** Show or hide a row and ask the column to lay out again. */
export function setRowVisible(row: SceneObject, on: boolean, flex: FlexLayout): void {
  if (row.enabled === on) return
  row.enabled = on
  flex.refreshChildren()
  flex.markDirty()
}

/**
 * Turn a card so its local +Z (the readable face) points at the camera, staying upright.
 * yaw about world up, then pitch about the card's right axis.
 */
export function faceCamera(t: Transform, cameraWorldPos: vec3): void {
  const dir = cameraWorldPos.sub(t.getWorldPosition())
  const horiz = Math.sqrt(dir.x * dir.x + dir.z * dir.z)
  if (horiz < 0.001 && Math.abs(dir.y) < 0.001) return
  const yaw = Math.atan2(dir.x, dir.z)
  const pitch = -Math.atan2(dir.y, horiz)
  t.setWorldRotation(quat.angleAxis(yaw, vec3.up()).multiply(quat.angleAxis(pitch, vec3.right())))
}
