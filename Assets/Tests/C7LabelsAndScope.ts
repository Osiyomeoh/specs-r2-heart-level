// Done criterion 7: every reading is labelled as a sample, no screen judges a reading or
// mentions medicine, and in demo mode the label is on every screen with a countdown.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {
  DEMO_LABEL,
  placeArm,
  flow,
  newInteractor,
  shown,
  text,
  visibleTexts,
  waitButton,
  waitStep
} from "./BpTestKit"

const JUDGING = /\b(high|low|normal|elevated|hypertension|hypertensive|hypotension|optimal|healthy|unhealthy|stage)\b/i
// Whole words only: "pill" must not match "pillow" on the checklist.
const MEDICINE = /\b(medic\w*|doses?|dosage|pills?|tablets?|prescri\w*|drugs?)\b/i
const READING = /\b\d{2,3}\/\d{2,3}\b/
const COUNTDOWN_STEPS = ["REST", "MEASURING_1", "WAIT", "MEASURING_2"]

@component
export class C7LabelsAndScope extends Scenario {
  private problems: string[] = []
  private seenSteps: {[k: string]: boolean} = {}
  private screens = 0

  private check(): void {
    const step = flow().currentStep()
    this.seenSteps[step] = true
    for (const card of ["CoachCard", "FlowCard"] as const) {
      const texts = visibleTexts(card)
      if (texts.length === 0) continue
      this.screens++
      const all = texts.join(" | ")
      if (JUDGING.test(all)) this.problems.push(step + " " + card + " judges: " + all)
      if (MEDICINE.test(all)) this.problems.push(step + " " + card + " medicine: " + all)
      if (READING.test(all) && !/sample/i.test(all)) this.problems.push(step + " " + card + " unlabelled reading: " + all)
      for (const t of texts) {
        if (READING.test(t) && !/sample/i.test(t) && card === "FlowCard" && step !== "REVIEW" && step !== "WAIT") {
          this.problems.push(step + " line without 'sample': " + t)
        }
      }
    }
    if (COUNTDOWN_STEPS.indexOf(step) >= 0 && !flowFading()) {
      if (!shown("FlowCard", "DemoLabel") || text("FlowCard", "DemoLabel") !== DEMO_LABEL) {
        this.problems.push(step + " countdown screen without demo label")
      }
    }
  }

  private async watch(ms: number): Promise<void> {
    const end = getTime() + ms / 1000
    while (getTime() < end) {
      this.check()
      await nextFrame()
    }
  }

  private async watchUntil(step: string, ms: number): Promise<void> {
    const end = getTime() + ms / 1000
    while (flow().currentStep() !== step) {
      if (getTime() > end) throw new Error("did not reach " + step + "; at " + flow().currentStep())
      this.check()
      await nextFrame()
    }
  }

  async run(): Promise<void> {
    await sleep(1500)
    flow().demoMode = true
    const ix = newInteractor()
    this.check()
    await placeArm(0)
    this.check()
    await ix.trigger(await waitButton("Position confirmed", 3000))
    await this.watchUntil("REST", 15000)
    await this.watch(500)
    await ix.trigger(await waitButton("Action", 10000))
    await this.watchUntil("WAIT", 9000)
    await this.watch(500)
    await ix.trigger(await waitButton("Action", 8000))
    await this.watchUntil("FINAL", 25000)
    await this.watch(500)
    await ix.trigger(await waitButton("Action", 2000))
    await waitStep("ALIGN", 2000)
    await sleep(300)
    this.check()
    // After Restart the coach card picks up demo mode too.
    expect(shown("CoachCard", "DemoLabel")).toBe(true)
    expect(text("CoachCard", "DemoLabel")).toBe(DEMO_LABEL)

    const steps = Object.keys(this.seenSteps).join(",")
    print("[C7] screens checked " + this.screens + ", steps seen " + steps + ", problems " + this.problems.length)
    const distinct = this.problems.filter((p, i, a) => a.indexOf(p) === i)
    print("[C7] distinct problems " + distinct.length)
    for (const p of distinct.slice(0, 20)) print("[C7] problem: " + p.slice(0, 160))
    for (const s of ["ALIGN", "CONFIRMED", "CHECKLIST", "REST", "MEASURING_1", "WAIT", "MEASURING_2", "REVIEW", "REPORT", "FINAL"]) {
      expect(this.seenSteps[s] === true, "saw step " + s).toBe(true)
    }
    expect(this.problems.length).toBe(0)
  }
}

/** The flow card fades between checklist and rest; skip the label check while it is half-built. */
function flowFading(): boolean {
  return !shown("FlowCard", "Title")
}
