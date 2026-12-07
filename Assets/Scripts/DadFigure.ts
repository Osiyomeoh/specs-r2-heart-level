// DadFigure: the stand-in for Dad (seated older man, chair, table, pillow, BP cuff).
//
// Owns: the movable left arm (upper arm + cuff follow the dragged forearm), the
// vertical-only forearm drag (SIK Interactable + InteractableManipulation), the
// pillow and the folded cushion under it that keep the forearm supported at any
// height (sizes from arm-support.ts), the fixed heart-level line and the cuff
// outline rings, and the heart/cuff heights it reports in the DadRoot frame (cm).
// Expects: the authored hierarchy built by the scene bootstrap (see @inputs).
// Must not: compute mmHg, tolerance or flow state. That lives in bp-core.ts and
// FlowController.ts. This script only reports heights and shows what it is told.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {InteractableManipulation} from "InteractionKit.lspkg/Components/Interaction/InteractableManipulation/InteractableManipulation"
import {armSupport} from "./Core/arm-support"

@component
export class DadFigure extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">DadFigure – stand-in for Dad, his movable arm and the heart-level guides</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("Pivot at Dad's left shoulder. The upper arm and cuff hang from it and aim at the elbow.")
  upperArmPivot!: SceneObject

  @input
  @hint("Upper-arm cylinder (child of the pivot). Stretched to reach the elbow.")
  upperArmVisual!: SceneObject

  @input
  @hint("BP cuff cylinder (child of the pivot). Slides with the upper arm.")
  cuff!: SceneObject

  @input
  @hint("Cuff outline parent (child of the pivot). The outline rings are built here at runtime.")
  cuffOutline!: SceneObject

  @input
  @hint("Forearm handle at the elbow. Dragged up and down; carries the forearm and hand.")
  forearmHandle!: SceneObject

  @input
  @hint("Unit-scale child of the forearm handle that holds the grab collider.")
  forearmGrab!: SceneObject

  @input
  @hint("Forearm cylinder (child of the forearm handle). Its width gives the forearm's radius.")
  forearmVisual!: SceneObject

  @input
  @hint("Pillow on the table (child of DadRoot). Rises and squashes so the forearm always rests on it.")
  pillow!: SceneObject

  @input
  @hint("Table top box. Its top face is where the pillow and cushion stand.")
  tableTop!: SceneObject

  @input
  @hint("Marker at Dad's mid-sternum. Its height is heart level.")
  heartMarker!: SceneObject

  @input
  @hint("Horizontal heart-level line. Turns green when the cuff is at heart level.")
  heartLine!: SceneObject

  @input
  @hint("Material for the cuff outline rings (unlit, light colour).")
  outlineMaterial!: Material
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("How far below heart level the middle of the cuff starts, in cm.")
  @widget(new SliderWidget(-12, 12, 0.5))
  startGapCm: number = 8

  @input
  @hint("Where the cuff sits along the upper arm, from shoulder (0) to elbow (1).")
  @widget(new SliderWidget(0.4, 0.9, 0.01))
  cuffFraction: number = 0.72

  @input("vec3", "{1.0, 0.72, 0.3}")
  @hint("Heart line colour while the cuff is off heart level.")
  @widget(new ColorWidget())
  offLevelColor: vec3 = new vec3(1.0, 0.72, 0.3)

  @input("vec3", "{0.35, 0.95, 0.55}")
  @hint("Heart line colour when the cuff is at heart level.")
  @widget(new ColorWidget())
  atLevelColor: vec3 = new vec3(0.35, 0.95, 0.55)
  @ui.group_end

  @ui.separator
  @ui.group_start("Debug")
  @input
  @hint("Draw the forearm grab collider as a wireframe.")
  debugColliders: boolean = false
  @ui.group_end

  // Elbow travel limits in the DadRoot frame (cm). Correctness invariant: keeps the
  // forearm above the table top and the hand below the shoulder.
  private readonly MIN_ELBOW_Y = 55
  private readonly MAX_ELBOW_Y = 85

  private handleT!: Transform
  private pivotT!: Transform
  private homeX = 0
  private homeZ = 0
  private interactable!: Interactable
  private manipulation!: InteractableManipulation
  private lineMaterial!: Material
  private atLevel: boolean | null = null
  private cuffBaseScale!: vec3
  private pillowT!: Transform
  private pillowBaseScale!: vec3
  private cushionT!: Transform
  private cushion!: SceneObject
  private tableTopY = 0
  private forearmRadius = 0

  onAwake(): void {
    if (!this.refsOk()) return
    this.handleT = this.forearmHandle.getTransform()
    this.pivotT = this.upperArmPivot.getTransform()
    const home = this.handleT.getLocalPosition()
    this.homeX = home.x
    this.homeZ = home.z
    this.cuffBaseScale = this.cuff.getTransform().getLocalScale()

    this.setupArmSupport()
    this.buildOutlineRings()
    this.cloneLineMaterial()
    this.setupDrag()
    this.resetArm()

    this.createEvent("LateUpdateEvent").bind(() => this.lateUpdate())
  }

  // ---- public API (FlowController) ------------------------------------------------

  /** Heart height in the DadRoot frame (cm). */
  heartY(): number {
    return this.heartMarker.getTransform().getLocalPosition().y
  }

  /** Height of the middle of the cuff in the DadRoot frame (cm). */
  midCuffY(): number {
    const s = this.pivotT.getLocalPosition()
    const e = this.handleT.getLocalPosition()
    return s.y + this.cuffFraction * (e.y - s.y)
  }

  /** World position of the middle of the cuff. */
  cuffWorldPosition(): vec3 {
    return this.cuff.getTransform().getWorldPosition()
  }

  /** Green line at heart level, amber otherwise. */
  setAtLevel(on: boolean): void {
    if (this.atLevel === on) return
    this.atLevel = on
    const c = on ? this.atLevelColor : this.offLevelColor
    this.lineMaterial.mainPass.baseColor = new vec4(c.x, c.y, c.z, 1)
  }

  /** Heart line, heart marker and cuff outline on or off. The cuff itself stays. */
  setGuidesVisible(on: boolean): void {
    this.heartLine.enabled = on
    this.heartMarker.enabled = on
    this.cuffOutline.enabled = on
  }

  /** Allow or block dragging the forearm. */
  setDragEnabled(on: boolean): void {
    this.interactable.enabled = on
    this.manipulation.enabled = on
  }

  /** Cuff girth multiplier (1 = resting). Used for the inflate animation while measuring. */
  setCuffSqueeze(k: number): void {
    const b = this.cuffBaseScale
    this.cuff.getTransform().setLocalScale(new vec3(b.x * k, b.y, b.z * k))
  }

  /** Put the elbow where the middle of the cuff sits `startGapCm` below heart level. */
  resetArm(): void {
    const s = this.pivotT.getLocalPosition()
    const targetMidCuff = this.heartY() - this.startGapCm
    const elbowY = s.y + (targetMidCuff - s.y) / this.cuffFraction
    this.handleT.setLocalPosition(new vec3(this.homeX, this.clampY(elbowY), this.homeZ))
    this.aimUpperArm()
    this.updateArmSupport()
  }

  // ---- internals ----------------------------------------------------------------

  private refsOk(): boolean {
    const missing: string[] = []
    if (!this.upperArmPivot) missing.push("upperArmPivot")
    if (!this.upperArmVisual) missing.push("upperArmVisual")
    if (!this.cuff) missing.push("cuff")
    if (!this.cuffOutline) missing.push("cuffOutline")
    if (!this.forearmHandle) missing.push("forearmHandle")
    if (!this.forearmGrab) missing.push("forearmGrab")
    if (!this.forearmVisual) missing.push("forearmVisual")
    if (!this.pillow) missing.push("pillow")
    if (!this.tableTop) missing.push("tableTop")
    if (!this.heartMarker) missing.push("heartMarker")
    if (!this.heartLine) missing.push("heartLine")
    if (!this.outlineMaterial) missing.push("outlineMaterial")
    if (missing.length) {
      print("DadFigure: missing inputs: " + missing.join(", "))
      return false
    }
    return true
  }

  private clampY(y: number): number {
    return Math.min(this.MAX_ELBOW_Y, Math.max(this.MIN_ELBOW_Y, y))
  }

  private setupDrag(): void {
    // Collider first (on the unit-scale grab child), then Interactable, then Manipulation.
    const collider = this.forearmGrab.createComponent("Physics.ColliderComponent") as ColliderComponent
    const box = Shape.createBoxShape()
    box.size = new vec3(12, 12, 32)
    collider.shape = box
    collider.debugDrawEnabled = this.debugColliders

    this.interactable = this.forearmHandle.createComponent(Interactable.getTypeName()) as Interactable
    this.manipulation = this.forearmHandle.createComponent(
      InteractableManipulation.getTypeName()
    ) as InteractableManipulation
    this.manipulation.setManipulateRoot(this.handleT)
    this.manipulation.enableXTranslation = false
    this.manipulation.enableZTranslation = false
    this.manipulation.enableYTranslation = true
    // Vertical-only drag: pushing or pulling the hand along the ray must not move the arm.
    this.manipulation.enableStretchZ = false
    this.manipulation.setCanRotate(false)
    this.manipulation.setCanScale(false)
  }

  private lateUpdate(): void {
    // Vertical only: pin X and Z, clamp Y. Runs after the manipulation has moved the handle.
    const p = this.handleT.getLocalPosition()
    const y = this.clampY(p.y)
    if (p.x !== this.homeX || p.z !== this.homeZ || p.y !== y) {
      this.handleT.setLocalPosition(new vec3(this.homeX, y, this.homeZ))
    }
    this.aimUpperArm()
    this.updateArmSupport()
  }

  /**
   * Read the table top and forearm sizes from the authored scene, and build the folded
   * cushion: the table top's box mesh with the pillow's material, a little narrower than
   * the pillow. The pillow must be a direct child of DadRoot (the handle's parent).
   */
  private setupArmSupport(): void {
    const root = this.forearmHandle.getParent()
    this.pillowT = this.pillow.getTransform()
    this.pillowBaseScale = this.pillowT.getLocalScale()
    if (this.pillow.getParent() !== root) {
      print("DadFigure: pillow must be a child of " + root.name + "; arm support may be misplaced")
    }

    // Table top surface in the DadRoot frame (the box mesh is 1 unit across).
    const tt = this.tableTop.getTransform()
    const topWorld = tt.getWorldPosition().add(new vec3(0, tt.getWorldScale().y / 2, 0))
    this.tableTopY = root.getTransform().getInvertedWorldTransform().multiplyPoint(topWorld).y
    // Forearm radius (the cylinder mesh is 1 unit across).
    this.forearmRadius = this.forearmVisual.getTransform().getWorldScale().x / 2

    this.cushion = global.scene.createSceneObject("PillowCushion")
    this.cushion.setParent(root)
    this.cushionT = this.cushion.getTransform()
    const rmv = this.cushion.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    const tableRmv = this.tableTop.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    const pillowRmv = this.pillow.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    rmv.mesh = tableRmv.mesh
    rmv.mainMaterial = pillowRmv.mainMaterial
  }

  /** Pillow height and position, and the cushion under it, from the current elbow height. */
  private updateArmSupport(): void {
    const e = this.handleT.getLocalPosition()
    const b = this.pillowBaseScale
    const r = armSupport(e.y, this.forearmRadius, this.tableTopY, b.y)
    const p = this.pillowT.getLocalPosition()
    this.pillowT.setLocalPosition(new vec3(p.x, r.pillowCenterY, p.z))
    this.pillowT.setLocalScale(new vec3(b.x, r.pillowHeight, b.z))

    const show = r.cushionHeight >= 0.3
    if (this.cushion.enabled !== show) this.cushion.enabled = show
    if (show) {
      this.cushionT.setLocalPosition(new vec3(p.x, r.cushionCenterY, p.z))
      this.cushionT.setLocalScale(new vec3(b.x * 0.85, r.cushionHeight, b.z * 0.85))
    }
  }

  /** Aim the upper arm from the shoulder at the elbow and slide the cuff along it. */
  private aimUpperArm(): void {
    const s = this.pivotT.getLocalPosition()
    const e = this.handleT.getLocalPosition()
    const v = e.sub(s)
    const len = v.length
    if (len < 0.001) return
    this.pivotT.setLocalRotation(quat.rotationFromTo(vec3.down(), v.normalize()))

    const armT = this.upperArmVisual.getTransform()
    const r = armT.getLocalScale().x
    armT.setLocalPosition(new vec3(0, -len / 2, 0))
    armT.setLocalScale(new vec3(r, len, r))

    const at = new vec3(0, -this.cuffFraction * len, 0)
    this.cuff.getTransform().setLocalPosition(at)
    this.cuffOutline.getTransform().setLocalPosition(at)
  }

  private cloneLineMaterial(): void {
    const rmv = this.heartLine.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    this.lineMaterial = rmv.mainMaterial.clone()
    rmv.mainMaterial = this.lineMaterial
    const marker = this.heartMarker.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
    if (marker) marker.mainMaterial = this.lineMaterial
  }

  /** Two thin rings at the top and bottom edge of the cuff, in the plane across the arm. */
  private buildOutlineRings(): void {
    const cuffScale = this.cuff.getTransform().getLocalScale()
    const ringRadius = cuffScale.x / 2 + 1.0
    const half = cuffScale.y / 2
    this.outlineMaterial.mainPass.twoSided = true
    for (const y of [-half, half]) {
      const so = global.scene.createSceneObject("OutlineRing")
      so.setParent(this.cuffOutline)
      so.getTransform().setLocalPosition(new vec3(0, y, 0))
      const rmv = so.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      rmv.mesh = this.ringMesh(ringRadius, 0.3, 48, 6)
      rmv.mainMaterial = this.outlineMaterial
    }
  }

  private ringMesh(R: number, r: number, seg: number, sides: number): RenderMesh {
    const mb = new MeshBuilder([
      {name: "position", components: 3},
      {name: "normal", components: 3},
      {name: "texture0", components: 2}
    ])
    mb.topology = MeshTopology.Triangles
    mb.indexType = MeshIndexType.UInt16
    const verts: number[] = []
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      for (let j = 0; j <= sides; j++) {
        const b = (j / sides) * Math.PI * 2
        const cb = Math.cos(b)
        const sb = Math.sin(b)
        const nx = ca * cb
        const ny = sb
        const nz = sa * cb
        verts.push((R + r * cb) * ca, r * sb, (R + r * cb) * sa, nx, ny, nz, i / seg, j / sides)
      }
    }
    const idx: number[] = []
    const row = sides + 1
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * row + j
        const b = (i + 1) * row + j
        idx.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
    mb.appendVerticesInterleaved(verts)
    mb.appendIndices(idx)
    mb.updateMesh()
    return mb.getMesh()
  }
}
