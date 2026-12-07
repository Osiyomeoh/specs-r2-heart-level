// CoachCardUI: the alignment coach card beside the cuff.
//
// Owns: a UIKit BackPlate card with the demo label, the main instruction, the
// supporting feedback, a green check row and the "Position confirmed" button.
// Passive view: FlowController passes every string in and decides what shows.
// Emits: onConfirm when "Position confirmed" is pressed.
// Must not: compute the gap, the mmHg estimate or the flow state.

import Event from "InteractionKit.lspkg/Utils/Event"
import {FlexLayout} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout"
import {FlexItem} from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexItem"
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

@component
export class CoachCardUI extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">CoachCardUI – alignment coach card beside the cuff</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Check icon shown with the at-level message (white PNG, tinted green).")
  checkIcon!: Texture

  @input
  @hint("Image material template for the check icon. Cloned at runtime.")
  imageMaterial!: Material
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Card width in cm. Height grows with the text.")
  @widget(new SliderWidget(18, 34, 0.5))
  widthCm: number = 24

  @input
  @hint("Viewing distance the text is sized for, in cm.")
  @widget(new SliderWidget(50, 130, 1))
  textDistanceCm: number = 90

  @input("vec4", "{0.24, 0.32, 0.44, 1.0}")
  @hint("Card fill. Keep it light enough to show on the additive display.")
  @widget(new ColorWidget())
  fillColor: vec4 = new vec4(0.24, 0.32, 0.44, 1.0)

  @input("vec4", "{0.97, 0.97, 1.0, 1.0}")
  @hint("Main text colour.")
  @widget(new ColorWidget())
  textColor: vec4 = new vec4(0.97, 0.97, 1.0, 1.0)

  @input("vec4", "{0.45, 1.0, 0.6, 1.0}")
  @hint("Green used for the check and the at-level message.")
  @widget(new ColorWidget())
  okColor: vec4 = new vec4(0.45, 1.0, 0.6, 1.0)

  @input("vec3", "{26.0, 0.0, 3.0}")
  @hint("Card centre relative to the middle of the cuff, in world cm (x out to the side, y up, z toward the viewer).")
  offsetFromCuffCm: vec3 = new vec3(26, 0, 3)
  @ui.group_end

  /** Fires when "Position confirmed" is pressed. */
  public readonly onConfirm = new Event<void>()

  private flex!: FlexLayout
  private demoText!: Text
  private instructionText!: Text
  private detailText!: Text
  private checkRow!: SceneObject
  private checkText!: Text
  private confirmSo!: SceneObject

  onAwake(): void {
    const pad = 1.6
    const shell = buildCardShell(this.sceneObject, this.widthCm, pad, 1.0, this.fillColor)
    this.flex = shell.flex
    const d = this.textDistanceCm
    const dim = new vec4(this.textColor.x * 0.85, this.textColor.y * 0.85, this.textColor.z * 0.85, 1)

    this.demoText = addColumnText(shell.content, "DemoLabel", "Caption", d, dim, true)
    this.instructionText = addColumnText(shell.content, "Instruction", "Headline1", d, this.textColor, true)
    this.detailText = addColumnText(shell.content, "Detail", "Body", d, dim, true)

    const row = addRow(shell.content, "CheckRow", 0.8)
    this.checkRow = row.so
    const iconSize = roleHeightCm("Headline1", d) * 1.8
    this.addIcon(this.checkRow, iconSize)
    const textW = this.widthCm - pad * 2 - iconSize - 0.8
    this.checkText = addRowText(this.checkRow, "CheckText", "Callout", d, this.okColor, textW, iconSize, HorizontalAlignment.Left)

    this.confirmSo = addButton(shell.content, "Position confirmed", 13, 3.4, d, this.textColor, () =>
      this.onConfirm.invoke()
    ).so

    this.setDemoVisible(false)
    this.showOffLevel("", "")
  }

  // ---- public API ---------------------------------------------------------------

  /** Card on (restores it after a fade). */
  show(): void {
    this.sceneObject.enabled = true
  }

  /** Card off straight away. */
  hide(): void {
    this.sceneObject.enabled = false
  }

  /** Fade the card out over `seconds`, then hide it. */
  fadeOut(seconds: number, done?: () => void): void {
    fadeOutAndHide(this.sceneObject, seconds, done)
  }

  /** Small demo-mode label at the top of the card. */
  setDemoVisible(on: boolean, label: string = ""): void {
    if (label) this.demoText.text = label
    setRowVisible(this.demoText.getSceneObject(), on, this.flex)
  }

  /** Off heart level: main instruction + supporting feedback; no check, no confirm. */
  showOffLevel(instruction: string, detail: string): void {
    this.instructionText.text = instruction
    this.detailText.text = detail
    setRowVisible(this.instructionText.getSceneObject(), true, this.flex)
    setRowVisible(this.detailText.getSceneObject(), true, this.flex)
    setRowVisible(this.checkRow, false, this.flex)
    setRowVisible(this.confirmSo, false, this.flex)
    this.flex.markDirty()
  }

  /** At heart level: green check + message, error text hidden, confirm shown. */
  showAtLevel(message: string): void {
    this.checkText.text = message
    setRowVisible(this.instructionText.getSceneObject(), false, this.flex)
    setRowVisible(this.detailText.getSceneObject(), false, this.flex)
    setRowVisible(this.checkRow, true, this.flex)
    setRowVisible(this.confirmSo, true, this.flex)
    this.flex.markDirty()
  }

  /** After confirm: green check + message only. */
  showConfirmed(message: string): void {
    this.checkText.text = message
    setRowVisible(this.instructionText.getSceneObject(), false, this.flex)
    setRowVisible(this.detailText.getSceneObject(), false, this.flex)
    setRowVisible(this.checkRow, true, this.flex)
    setRowVisible(this.confirmSo, false, this.flex)
    this.flex.markDirty()
  }

  /** Sit beside the cuff, at cuff height, facing the viewer. */
  followCuff(cuffWorldPos: vec3, cameraWorldPos: vec3): void {
    const t = this.getTransform()
    t.setWorldPosition(cuffWorldPos.add(this.offsetFromCuffCm))
    faceCamera(t, cameraWorldPos)
  }

  /** True while "Position confirmed" is on the card (for checks and logs). */
  isConfirmVisible(): boolean {
    return this.sceneObject.enabled && this.confirmSo.enabled
  }

  // ---- internals ----------------------------------------------------------------

  private addIcon(parent: SceneObject, sizeCm: number): void {
    const so = global.scene.createSceneObject("CheckIcon")
    so.setParent(parent)
    if (this.checkIcon && this.imageMaterial) {
      const img = so.createComponent("Component.Image") as Image
      const mat = this.imageMaterial.clone()
      mat.mainPass.baseTex = this.checkIcon
      mat.mainPass.baseColor = this.okColor
      mat.mainPass.depthTest = true
      mat.mainPass.depthWrite = false
      img.clearMaterials()
      img.addMaterial(mat)
    } else {
      print("CoachCardUI: checkIcon or imageMaterial not wired; the check row shows text only.")
    }
    so.getTransform().setLocalScale(new vec3(sizeCm, sizeCm, 1))
    so.createComponent(FlexItem.getTypeName())
  }
}
