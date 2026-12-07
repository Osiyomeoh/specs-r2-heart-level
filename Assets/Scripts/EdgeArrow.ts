// EdgeArrow: a small chevron at the edge of view that points at what the current step
// needs (the cuff while aligning, the flow card after that) when it is out of sight.
//
// Owns: the chevron mesh, its colour and pulse, and where it sits in front of the eye.
// Expects: the main camera and an unlit material as @inputs. FlowController calls
// setTarget() every frame with a world position, or null for no target.
// Must not: decide what the target is, or do the placement maths itself. That lives in
// Core/edge-arrow.ts so it can be checked without the Lens.

import {edgeArrow} from "./Core/edge-arrow"

@component
export class EdgeArrow extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">EdgeArrow – points at the cuff or the card when it is out of view</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("The main camera. The arrow is drawn in front of it.")
  camera!: Camera

  @input
  @hint("Unlit material for the chevron. It is cloned and coloured at runtime.")
  material!: Material
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input("vec3", "{1.0, 0.85, 0.55}")
  @hint("Chevron colour. Same amber as the card labels; never black on the additive display.")
  @widget(new ColorWidget())
  color: vec3 = new vec3(1.0, 0.85, 0.55)

  @input
  @hint("How far in front of the eye the arrow is drawn, cm.")
  @widget(new SliderWidget(30, 120, 1))
  depthCm: number = 60

  @input
  @hint("Chevron height, cm.")
  @widget(new SliderWidget(1, 8, 0.1))
  sizeCm: number = 3
  @ui.group_end

  private camT!: Transform
  private chevron!: SceneObject
  private chevronT!: Transform
  private target: vec3 | null = null
  private shown = false
  private angle = 0
  private t = 0

  onAwake(): void {
    if (!this.camera || !this.material) {
      print("EdgeArrow: missing inputs: " + [!this.camera ? "camera" : "", !this.material ? "material" : ""].filter((s) => s).join(", "))
      return
    }
    this.camT = this.camera.getSceneObject().getTransform()
    this.buildChevron()
    this.chevron.enabled = false
    this.createEvent("LateUpdateEvent").bind(() => this.lateUpdate())
  }

  // ---- public API (FlowController, checks) -------------------------------------------

  /** World position the arrow should point at, or null for none. */
  setTarget(worldPos: vec3 | null): void {
    this.target = worldPos
  }

  /** True while the chevron is drawn. */
  isShowing(): boolean {
    return this.shown
  }

  /** Last roll of the chevron about the view axis, radians; 0 points right, PI/2 up. */
  angleRad(): number {
    return this.angle
  }

  // ---- internals ------------------------------------------------------------------

  private lateUpdate(): void {
    this.t += getDeltaTime()
    if (!this.target) {
      this.setShown(false)
      return
    }
    const p = this.camT.getInvertedWorldTransform().multiplyPoint(this.target)
    const pose = edgeArrow(p.x, p.y, p.z, Math.tan(this.camera.fov / 2), this.camera.aspect, this.depthCm, this.shown)
    this.setShown(pose.show)
    if (!pose.show) return
    this.angle = pose.angle
    const world = this.camT.getWorldTransform().multiplyPoint(new vec3(pose.x, pose.y, pose.z))
    this.chevronT.setWorldPosition(world)
    this.chevronT.setWorldRotation(this.camT.getWorldRotation().multiply(quat.angleAxis(pose.angle, vec3.forward())))
    const k = 1 + 0.1 * Math.sin(this.t * Math.PI * 2 * 1.2)
    this.chevronT.setWorldScale(new vec3(k, k, k))
  }

  private setShown(on: boolean): void {
    if (this.shown === on) return
    this.shown = on
    this.chevron.enabled = on
    print("[Arrow] " + (on ? "shown" : "hidden"))
  }

  /** A chevron in the XY plane pointing along +X, built from two thick strokes. */
  private buildChevron(): void {
    this.chevron = global.scene.createSceneObject("EdgeArrowChevron")
    this.chevron.setParent(this.getSceneObject())
    this.chevronT = this.chevron.getTransform()
    const rmv = this.chevron.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
    const mat = this.material.clone()
    mat.mainPass.baseColor = new vec4(this.color.x, this.color.y, this.color.z, 1)
    mat.mainPass.twoSided = true
    rmv.mainMaterial = mat

    const a = this.sizeCm / 2
    const th = this.sizeCm * 0.22
    const mb = new MeshBuilder([
      {name: "position", components: 3},
      {name: "normal", components: 3},
      {name: "texture0", components: 2}
    ])
    mb.topology = MeshTopology.Triangles
    mb.indexType = MeshIndexType.UInt16
    const verts: number[] = []
    const idx: number[] = []
    const stroke = (px: number, py: number, qx: number, qy: number) => {
      const dx = qx - px
      const dy = qy - py
      const len = Math.hypot(dx, dy)
      const nx = (-dy / len) * (th / 2)
      const ny = (dx / len) * (th / 2)
      const base = verts.length / 8
      for (const [x, y] of [
        [px + nx, py + ny],
        [px - nx, py - ny],
        [qx + nx, qy + ny],
        [qx - nx, qy - ny]
      ]) {
        verts.push(x, y, 0, 0, 0, 1, 0, 0)
      }
      idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
    }
    stroke(-a * 0.6, a, a * 0.6, 0)
    stroke(-a * 0.6, -a, a * 0.6, 0)
    mb.appendVerticesInterleaved(verts)
    mb.appendIndices(idx)
    mb.updateMesh()
    rmv.mesh = mb.getMesh()
  }
}
