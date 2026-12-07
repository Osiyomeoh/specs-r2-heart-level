// FlowCardUI: the card above the table for the checklist, countdowns, readings and report.
//
// Owns: a UIKit BackPlate card with fixed rows (demo label, title, subtitle, big
// number, two side-by-side cells, body, countdown, note, final message) and one
// UIKit action Button. A row with empty text is hidden.
// Passive view: FlowController passes every string in. Emits onAction on press.
// Must not: hold readings, times or flow state, or decide what a number means.

import Event from "InteractionKit.lspkg/Utils/Event"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {
  addButton,
  addColumnText,
  addRow,
  addRowText,
  buildCardShell,
  faceCamera,
  fadeOutAndHide,
  roleHeightCm,
  setRowVisible
} from "./CardStyleUI"

/** Everything the card can show. Leave a field out (or "") to hide that row. */
export type FlowCardContent = {
  title?: string
  subtitle?: string
  big?: string
  left?: string
  right?: string
  body?: string
  countdown?: string
  note?: string
  final?: string
  action?: string
}

@component
export class FlowCardUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">FlowCardUI – checklist, countdowns, readings and report card</span>')
  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Card width in cm. Height grows with the content.")
  @widget(new SliderWidget(22, 40, 0.5))
  widthCm: number = 30

  @input
  @hint("Viewing distance the text is sized for, in cm.")
  @widget(new SliderWidget(50, 130, 1))
  textDistanceCm: number = 70

  @input("vec4", "{0.24, 0.32, 0.44, 1.0}")
  @hint("Card fill. Keep it light enough to show on the additive display.")
  @widget(new ColorWidget())
  fillColor: vec4 = new vec4(0.24, 0.32, 0.44, 1.0)

  @input("vec4", "{0.97, 0.97, 1.0, 1.0}")
  @hint("Main text colour.")
  @widget(new ColorWidget())
  textColor: vec4 = new vec4(0.97, 0.97, 1.0, 1.0)

  @input("vec4", "{1.0, 0.85, 0.55, 1.0}")
  @hint("Colour of the demo-mode label and the sample-reading labels.")
  @widget(new ColorWidget())
  labelColor: vec4 = new vec4(1.0, 0.85, 0.55, 1.0)
  @ui.group_end

  /** Fires when the action button is pressed. */
  public readonly onAction = new Event<void>()

  private flex!: FlexLayout
  private demo!: Text
  private title!: Text
  private subtitle!: Text
  private big!: Text
  private pairRow!: SceneObject
  private left!: Text
  private right!: Text
  private body!: Text
  private countdown!: Text
  private note!: Text
  private finalText!: Text
  private actionSo!: SceneObject
  private actionLabel!: Text
  private actionText = ""

  onAwake(): void {
    const pad = 1.6
    const shell = buildCardShell(this.sceneObject, this.widthCm, pad, 0.9, this.fillColor)
    this.flex = shell.flex
    const d = this.textDistanceCm
    const c = this.textColor
    const dim = new vec4(c.x * 0.85, c.y * 0.85, c.z * 0.85, 1)
    const L = HorizontalAlignment.Left

    this.demo = addColumnText(shell.content, "DemoLabel", "Caption", d, this.labelColor, true)
    this.title = addColumnText(shell.content, "Title", "Headline1", d, c, true, L)
    this.subtitle = addColumnText(shell.content, "Subtitle", "Callout", d, this.labelColor, true, L)
    this.big = addColumnText(shell.content, "Big", "Title2", d, c, false)

    const gap = 1.2
    const pair = addRow(shell.content, "Pair", gap)
    this.pairRow = pair.so
    const cellW = (this.widthCm - pad * 2 - gap) / 2
    const cellH = roleHeightCm("Subheadline", d) * 1.35 * 4
    this.left = addRowText(this.pairRow, "Left", "Subheadline", d, c, cellW, cellH)
    this.right = addRowText(this.pairRow, "Right", "Subheadline", d, c, cellW, cellH)

    this.body = addColumnText(shell.content, "Body", "Body", d, c, true, L)
    this.countdown = addColumnText(shell.content, "Countdown", "HeadlineXL", d, c, false)
    this.note = addColumnText(shell.content, "Note", "Caption", d, dim, true, L)
    this.finalText = addColumnText(shell.content, "Final", "Subheadline", d, c, true, L)

    const btn = addButton(shell.content, "Action", 16, 3.6, d, c, () => this.onAction.invoke())
    this.actionSo = btn.so
    this.actionLabel = btn.label

    this.setDemoVisible(false)
    this.setContent({})
  }

  // ---- public API ---------------------------------------------------------------

  show(): void {
    this.sceneObject.enabled = true
  }

  hide(): void {
    this.sceneObject.enabled = false
  }

  fadeOut(seconds: number, done?: () => void): void {
    fadeOutAndHide(this.sceneObject, seconds, done)
  }

  /** Small demo-mode label at the top of the card. */
  setDemoVisible(on: boolean, label: string = ""): void {
    if (label) this.demo.text = label
    setRowVisible(this.demo.getSceneObject(), on, this.flex)
  }

  /** Replace everything on the card. Rows without text are hidden. */
  setContent(content: FlowCardContent): void {
    this.setText(this.title, content.title)
    this.setText(this.subtitle, content.subtitle)
    this.setText(this.big, content.big)
    this.setText(this.body, content.body)
    this.setText(this.countdown, content.countdown)
    this.setText(this.note, content.note)
    this.setText(this.finalText, content.final)

    const hasPair = !!(content.left || content.right)
    this.left.text = content.left || ""
    this.right.text = content.right || ""
    setRowVisible(this.pairRow, hasPair, this.flex)

    this.setAction(content.action)
    this.flex.markDirty()
  }

  /** Update only the countdown row (called every frame while counting). */
  setCountdown(text: string): void {
    if (this.countdown.text === text) return
    this.setText(this.countdown, text)
  }

  /** Update only the big row (measuring countdown). */
  setBig(text: string): void {
    if (this.big.text === text) return
    this.setText(this.big, text)
  }

  /** Show the action button with a label, or hide it with "" / undefined. */
  setAction(label?: string): void {
    const on = !!label
    if (on && label !== this.actionText) {
      this.actionText = label as string
      this.actionLabel.text = label as string
    }
    setRowVisible(this.actionSo, on, this.flex)
  }

  /** Label of the action button while it shows, otherwise "". */
  visibleAction(): string {
    return this.sceneObject.enabled && this.actionSo.enabled ? this.actionText : ""
  }

  /** Keep the readable face toward the viewer. */
  faceCamera(cameraWorldPos: vec3): void {
    faceCamera(this.getTransform(), cameraWorldPos)
  }

  // ---- internals ----------------------------------------------------------------

  private setText(t: Text, value?: string): void {
    const v = value || ""
    t.text = v
    setRowVisible(t.getSceneObject(), v.length > 0, this.flex)
  }
}
