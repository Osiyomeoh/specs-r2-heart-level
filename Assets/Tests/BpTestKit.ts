// BpTestKit: shared lookups and steps for the LEAF scenarios.
//
// Reads the Lens through its public API and scene objects only. Never changes Lens
// code. The expected numbers are worked out here on their own (0.78 mmHg per cm,
// 2.5 cm band), not taken from bp-core.ts, so a slip in the core shows up as a failure.

import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {findInteractableByName, isEnabled} from "Leaf.lspkg/Interactors/InteractableUtils"
import {DEFAULT_EVENT_TIMEOUT_MS, findSceneObjectByName, nextFrame, sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {FlowController} from "../Scripts/FlowController"
import {DadFigure} from "../Scripts/DadFigure"

/** Independent constants: ρgh for blood at 37 °C, and the brief's tolerance band. */
export const MMHG_PER_CM = 0.78
export const BAND_CM = 2.5

export const DEMO_LABEL = "Demo mode: waiting periods shortened."
export const AT_LEVEL_MSG = "Perfect! Dad's arm is now at heart level."
export const CONFIRMED_MSG = "Great! The arm is at heart level."
export const CHECKLIST_TITLE = "Make sure Dad is relaxed and seated comfortably:"
export const CHECKLIST_LINES = [
  "Back supported by the chair",
  "Both feet flat on the floor, legs uncrossed",
  "Cuff on his bare upper arm, not over a sleeve",
  "Arm resting on the pillow",
  "No talking from now until both readings are done"
]

export function mustFind(name: string, root?: SceneObject): SceneObject {
  const so = findSceneObjectByName(name, root)
  if (!so) throw new Error("scene object not found: " + name)
  return so
}

export function flow(): FlowController {
  const c = mustFind("BloodPressureCoach").getComponent(FlowController.getTypeName()) as FlowController
  if (!c) throw new Error("FlowController not found on BloodPressureCoach")
  return c
}

export function dad(): DadFigure {
  const c = mustFind("DadRoot").getComponent(DadFigure.getTypeName()) as DadFigure
  if (!c) throw new Error("DadFigure not found on DadRoot")
  return c
}

/** Heart height minus mid-cuff height (cm). Positive = cuff below heart. */
export function gap(): number {
  const d = dad()
  return d.heartY() - d.midCuffY()
}

/** A row on a card: "CoachCard" or "FlowCard", then the row name. */
export function row(card: "CoachCard" | "FlowCard", name: string): SceneObject {
  return mustFind(name, mustFind(card))
}

export function text(card: "CoachCard" | "FlowCard", name: string): string {
  const t = row(card, name).getComponent("Component.Text") as Text
  if (!t) throw new Error("no Text on " + card + "/" + name)
  return t.text
}

export function shown(card: "CoachCard" | "FlowCard", name: string): boolean {
  return row(card, name).isEnabledInHierarchy
}

/** Every Text that is on screen under a card. */
export function visibleTexts(card: "CoachCard" | "FlowCard"): string[] {
  const out: string[] = []
  const walk = (so: SceneObject) => {
    if (!so.enabled) return
    const t = so.getComponent("Component.Text") as Text
    if (t && t.text) out.push(t.text)
    for (let i = 0; i < so.getChildrenCount(); i++) walk(so.getChild(i))
  }
  const root = mustFind(card)
  if (root.isEnabledInHierarchy) walk(root)
  return out
}

/** The UIKit button's Interactable, only while it is on screen. */
export function button(name: string): Interactable | undefined {
  const i = findInteractableByName(name, undefined, true)
  return i && isEnabled(i) ? i : undefined
}

/** SIK's default reach for a real hand interactor (BaseInteractor._maxRaycastDistance). */
export const REAL_MAX_RAY_CM = 500

/**
 * A scripted interactor whose mock reports a real hand's reach.
 * LEAF 4.0.1's mock returns maxRaycastDistance = 0. InteractableManipulation divides by
 * (maxRaycastDistance - 100) when it works out drag stretch, so with 0 the arm is pulled
 * to the end of its travel on the first frame. 500 is SIK's own default for a real hand.
 */
export function newInteractor(): DefaultLeafInteractor {
  const ix = new DefaultLeafInteractor()
  ix.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS
  const sik = (ix as unknown as {sikInteractor: object}).sikInteractor
  Object.defineProperty(sik, "maxRaycastDistance", {get: () => REAL_MAX_RAY_CM, configurable: true})
  return ix
}

export async function waitStep(step: string, ms: number): Promise<void> {
  await waitUntil(() => flow().currentStep() === step, ms, () => "step is " + flow().currentStep() + ", wanted " + step)
}

export async function waitButton(name: string, ms: number): Promise<Interactable> {
  await waitUntil(() => button(name) !== undefined, ms, () => "button '" + name + "' not shown; step " + flow().currentStep())
  return button(name) as Interactable
}

/** The coach card detail line the brief asks for, worked out independently. */
export function expectedDetail(g: number): string {
  const below = g > 0
  const cm = Math.round(Math.abs(g))
  const mm = Math.round(cm * MMHG_PER_CM)
  return (
    "Cuff is approximately " +
    cm +
    " cm " +
    (below ? "below" : "above") +
    " heart level. This could make the reading appear about " +
    mm +
    " mmHg " +
    (below ? "higher" : "lower") +
    " than it really is."
  )
}

/**
 * One continuous grab of the forearm, the way a person drags it: pinch once, move,
 * pause, move again, let go. LEAF's drag() adds the vector it was given on every drag
 * update and keeps a reference to it, so the test steers the hand by changing that
 * vector while the grab is held (0 = hold still). Grabbing again for every small step
 * does not work: SIK eases each new grab along the ray, and the arm sinks a little
 * every time (DEBT D5).
 */
export class ArmGrab {
  private readonly dv = new vec3(0, 0, 0)
  private readonly ended: Promise<void>
  private readonly started: Promise<void>
  private error: unknown = undefined
  private finished = false

  /** `holdMs` is how long the pinch lasts in total; LEAF cannot end a drag early. The preview
   * can run LEAF at about 12 frames a second, so size steps and budgets for that. */
  constructor(ix: DefaultLeafInteractor, holdMs: number) {
    const handle = findInteractableByName("ForearmHandle")
    if (!handle) throw new Error("ForearmHandle interactable not found")
    let markStarted: () => void = () => {}
    this.started = new Promise<void>((resolve) => (markStarted = resolve))
    const unsubscribe = handle.onDragStart.add(() => markStarted())
    this.ended = ix
      .drag(handle, this.dv, holdMs)
      .catch((e) => {
        this.error = e
      })
      .then(() => {
        this.finished = true
        unsubscribe()
        markStarted()
      })
  }

  /**
   * Move the hand up or down while still pinching, until `until(gap)` holds, then hold
   * still. Returns the gaps seen, one per frame.
   */
  async move(up: boolean, until: (g: number) => boolean, cmPerFrame = 0.05, maxMs = 8000): Promise<number[]> {
    await this.started
    const seen: number[] = []
    const end = getTime() + maxMs / 1000
    this.dv.y = up ? cmPerFrame : -cmPerFrame
    while (!until(gap()) && !this.finished && getTime() < end) {
      await nextFrame()
      seen.push(gap())
    }
    this.dv.y = 0
    if (this.error !== undefined) throw this.error
    if (!until(gap())) {
      const why = this.finished ? "the grab ended" : "time ran out"
      throw new Error("drag did not reach the target (" + why + "); last gaps: " + seen.slice(-12).map((g) => g.toFixed(2)).join(", "))
    }
    return seen
  }

  /** True while the pinch is still held. */
  holding(): boolean {
    return !this.finished
  }

  /** Hold still until the pinch ends, then let go. */
  async release(): Promise<void> {
    this.dv.y = 0
    await this.ended
    if (this.error !== undefined) throw this.error
  }
}

/**
 * Test setup for the flow scenarios (criteria 4-7): put the elbow where the middle of the
 * cuff sits `gapCm` below heart level, using the same geometry as DadFigure.resetArm.
 * It does not test dragging; c2 and c3 do. It writes only the handle's local Y, which
 * DadFigure then clamps and follows as it does after a real drag.
 */
export async function placeArm(gapCm: number): Promise<void> {
  const d = dad()
  const s = mustFind("UpperArmPivot").getTransform().getLocalPosition()
  const handleT = mustFind("ForearmHandle").getTransform()
  const p = handleT.getLocalPosition()
  const elbowY = s.y + (d.heartY() - gapCm - s.y) / d.cuffFraction
  handleT.setLocalPosition(new vec3(p.x, elbowY, p.z))
  await sleep(300)
  if (Math.abs(gap() - gapCm) > 0.1) throw new Error("placeArm: wanted gap " + gapCm + ", got " + gap().toFixed(2))
}

/** From the start screen: arm at heart level, confirm, and wait for the quiet rest. */
export async function goToRest(ix: DefaultLeafInteractor): Promise<void> {
  await placeArm(0)
  const confirm = await waitButton("Position confirmed", 3000)
  await ix.trigger(confirm)
  await waitStep("CONFIRMED", 3000)
  await waitStep("CHECKLIST", 8000)
  await waitStep("REST", 15000)
}
