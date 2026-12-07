// FlowController: runs the reading protocol from arm alignment to the report.
//
// Owns: the flow state, the virtual clock (demo mode shortens the rest and the wait by
// running this clock faster; REST_S and GAP_BETWEEN_S in bp-core.ts are untouched),
// the bp-core Session, the sample readings, and the copy shown on both cards.
// Expects: DadFigure, CoachCardUI, FlowCardUI, EdgeArrow, the chime AudioComponent and
// the camera wired as @inputs.
// Must not: re-derive offset maths, tolerance, rest or wait times, or the average.
// Those come from Core/bp-core.ts. Must not call any reading high, low or normal.
//
// Inspector: seven tunables (demo mode + six sample values). The brief marks the
// sample values as defaults, so they stay editable without code. Step durations for
// the confirmation, checklist and measuring animation are code constants below.

import {
  GAP_BETWEEN_S,
  REST_S,
  Session,
  TOLERANCE_CM,
  atHeartLevel,
  gapCm,
  offsetMmHg
} from "./Core/bp-core"
import {DadFigure} from "./DadFigure"
import {CoachCardUI} from "./CoachCardUI"
import {FlowCardUI} from "./FlowCardUI"
import {EdgeArrow} from "./EdgeArrow"

enum Step {
  Align = "ALIGN",
  Confirmed = "CONFIRMED",
  Checklist = "CHECKLIST",
  Rest = "REST",
  Measuring1 = "MEASURING_1",
  Wait = "WAIT",
  Measuring2 = "MEASURING_2",
  Review = "REVIEW",
  Report = "REPORT",
  Final = "FINAL"
}

// Step timing in real seconds (presentation, not protocol).
const CONFIRMED_HOLD_S = 2.5
const CHECKLIST_HOLD_S = 8
const MEASURE_S = 6
const REVIEW_HOLD_S = 3
const RECORDED_HOLD_S = 2.5
const REPORT_HOLD_S = 4
const FADE_S = 0.6
// The chime plays when the cuff reaches heart level, and plays again only after the cuff
// has gone this far past the band edge, so a wobble at the edge does not replay it.
const CHIME_REARM_CM = 1.0
// Demo mode: the rest takes about 5 s and the wait about 3 s of real time.
const DEMO_REST_REAL_S = 5
const DEMO_WAIT_REAL_S = 3

const DEMO_LABEL = "Demo mode: waiting periods shortened."
const CHECKLIST_TITLE = "Make sure Dad is relaxed and seated comfortably:"
const CHECKLIST_LINES = [
  "Back supported by the chair",
  "Both feet flat on the floor, legs uncrossed",
  "Cuff on his bare upper arm, not over a sleeve",
  "Arm resting on the pillow",
  "No talking from now until both readings are done"
]

@component
export class FlowController extends BaseScriptComponent {
  @ui.label('<span style="color: #60A5FA;">FlowController – reading protocol from arm alignment to report</span>')
  @ui.separator
  @ui.group_start("References")
  @input
  @hint("The stand-in for Dad (DadRoot).")
  dad!: DadFigure

  @input
  @hint("Coach card beside the cuff.")
  coachCard!: CoachCardUI

  @input
  @hint("Card above the table for the checklist, countdowns, readings and report.")
  flowCard!: FlowCardUI

  @input
  @hint("The main camera. Both cards turn to face it.")
  cameraObject!: SceneObject

  @input
  @hint("Arrow at the edge of view that points at the cuff or the card when it is out of sight.")
  edgeArrow!: EdgeArrow

  @input
  @hint("Plays once when the cuff reaches heart level.")
  chime!: AudioComponent
  @ui.group_end

  @ui.separator
  @ui.group_start("Settings")
  @input
  @hint("Shortens the quiet rest to about 5 s and the wait to about 3 s, and labels every card. Off for real use.")
  demoMode: boolean = false
  @ui.group_end

  @ui.separator
  @ui.group_start("Sample readings")
  @input
  @hint("First sample reading: systolic (mmHg).")
  @widget(new SliderWidget(80, 200, 1))
  firstSystolic: number = 128

  @input
  @hint("First sample reading: diastolic (mmHg).")
  @widget(new SliderWidget(40, 130, 1))
  firstDiastolic: number = 78

  @input
  @hint("First sample reading: pulse (beats per minute).")
  @widget(new SliderWidget(40, 140, 1))
  firstPulse: number = 72

  @input
  @hint("Second sample reading: systolic (mmHg).")
  @widget(new SliderWidget(80, 200, 1))
  secondSystolic: number = 124

  @input
  @hint("Second sample reading: diastolic (mmHg).")
  @widget(new SliderWidget(40, 130, 1))
  secondDiastolic: number = 76

  @input
  @hint("Second sample reading: pulse (beats per minute).")
  @widget(new SliderWidget(40, 140, 1))
  secondPulse: number = 70
  @ui.group_end

  private session = new Session()
  private step: Step = Step.Align
  private vt = 0 // virtual clock, seconds; Session times use it
  private stepStartReal = 0
  private realT = 0
  private restStartVt = 0
  private lastMarkVt = 0
  private coachKey = ""
  private cameraT!: Transform
  private ready = false
  private fading = false
  private chimeArmed = true
  private chimes = 0

  onAwake(): void {
    const missing: string[] = []
    if (!this.dad) missing.push("dad")
    if (!this.coachCard) missing.push("coachCard")
    if (!this.flowCard) missing.push("flowCard")
    if (!this.cameraObject) missing.push("cameraObject")
    if (!this.edgeArrow) missing.push("edgeArrow")
    if (!this.chime) missing.push("chime")
    if (missing.length) {
      print("FlowController: missing inputs: " + missing.join(", "))
      return
    }
    this.cameraT = this.cameraObject.getTransform()
    // Cards and Dad build in their own onAwake; start the flow once everything exists.
    this.createEvent("OnStartEvent").bind(() => {
      this.coachCard.onConfirm.add(() => this.onConfirmPressed())
      this.flowCard.onAction.add(() => this.onActionPressed())
      // Feedback for the user's own hand: play without the low-power delay.
      this.chime.playbackMode = Audio.PlaybackMode.LowLatency
      this.ready = true
      this.enterAlign()
    })
    this.createEvent("UpdateEvent").bind(() => this.update())
  }

  // ---- read-only state for checks and logs -----------------------------------------

  currentStep(): string {
    return this.step
  }

  /** How many times the at-level chime has played since the Lens started. */
  chimeCount(): number {
    return this.chimes
  }

  // ---- frame loop -----------------------------------------------------------------

  private update(): void {
    if (!this.ready) return
    const dt = getDeltaTime()
    this.realT += dt
    this.vt += dt * this.clockRate()
    const cam = this.cameraT.getWorldPosition()
    const sinceStep = this.realT - this.stepStartReal

    // Gap feeds the Session every frame (the arm is locked after confirm).
    const gap = gapCm(this.dad.heartY(), this.dad.midCuffY())
    this.session.setGapCm(gap)

    switch (this.step) {
      case Step.Align:
        this.updateAlign(gap)
        this.coachCard.followCuff(this.dad.cuffWorldPosition(), cam)
        break
      case Step.Confirmed:
        this.coachCard.followCuff(this.dad.cuffWorldPosition(), cam)
        if (sinceStep >= CONFIRMED_HOLD_S && !this.fading) {
          this.fading = true
          this.coachCard.fadeOut(FADE_S, () => this.enterChecklist())
        }
        break
      case Step.Checklist:
        if (sinceStep >= CHECKLIST_HOLD_S && !this.fading) {
          this.fading = true
          this.flowCard.fadeOut(FADE_S, () => this.enterRest())
        }
        break
      case Step.Rest:
        this.updateRest()
        break
      case Step.Measuring1:
      case Step.Measuring2:
        this.updateMeasuring(sinceStep)
        break
      case Step.Wait:
        this.updateWait()
        break
      case Step.Review:
        if (sinceStep >= REVIEW_HOLD_S + RECORDED_HOLD_S) {
          this.enterReport()
        } else if (sinceStep >= REVIEW_HOLD_S) {
          this.showReview(true)
        }
        break
      case Step.Report:
        if (sinceStep >= REPORT_HOLD_S) this.enterFinal()
        break
      case Step.Final:
        break
    }
    this.flowCard.faceCamera(cam)
    this.edgeArrow.setTarget(this.attentionPoint())
  }

  /** What the current step needs the user to look at: the cuff while aligning, then the flow card. */
  private attentionPoint(): vec3 {
    if (this.step === Step.Align || this.step === Step.Confirmed) return this.dad.cuffWorldPosition()
    return this.flowCard.getSceneObject().getTransform().getWorldPosition()
  }

  /** Virtual seconds per real second. Only the rest and the wait run faster, and only in demo mode. */
  private clockRate(): number {
    if (!this.demoMode) return 1
    if (this.step === Step.Rest) return REST_S / DEMO_REST_REAL_S
    if (this.step === Step.Wait) return GAP_BETWEEN_S / DEMO_WAIT_REAL_S
    return 1
  }

  private setStep(s: Step): void {
    this.step = s
    this.stepStartReal = this.realT
    this.fading = false
    print("[Flow] step=" + s + " vt=" + this.vt.toFixed(1))
  }

  // ---- align ----------------------------------------------------------------------

  private enterAlign(): void {
    this.setStep(Step.Align)
    this.session = new Session()
    this.coachKey = ""
    this.chimeArmed = true
    this.dad.resetArm()
    this.dad.setGuidesVisible(true)
    this.dad.setDragEnabled(true)
    this.dad.setCuffSqueeze(1)
    this.flowCard.hide()
    this.coachCard.show()
    this.coachCard.setDemoVisible(this.demoMode, DEMO_LABEL)
  }

  private updateAlign(gap: number): void {
    const at = atHeartLevel(gap)
    this.dad.setAtLevel(at)
    if (Math.abs(gap) > TOLERANCE_CM + CHIME_REARM_CM) this.chimeArmed = true
    if (at) {
      if (this.chimeArmed) {
        this.chimeArmed = false
        this.chimes++
        this.chime.play(1)
        print("[Chime] at level, gap=" + gap.toFixed(2) + " count=" + this.chimes)
      }
      const msg = "Perfect! Dad's arm is now at heart level."
      if (this.coachKey !== msg) {
        this.coachKey = msg
        this.coachCard.showAtLevel(msg)
        print("[Coach] gap=" + gap.toFixed(2) + " | " + msg + " | confirm=shown")
      }
      return
    }
    const below = gap > 0
    // The estimate uses the distance as shown, so the two numbers on the card agree
    // (brief: estimate = shown distance x 0.78 mmHg/cm, rounded).
    const cm = Math.round(Math.abs(gap))
    const mm = Math.round(Math.abs(offsetMmHg(cm)))
    const instruction = below ? "Raise Dad's arm slightly." : "Lower Dad's arm slightly."
    const detail =
      "Cuff is approximately " +
      cm +
      " cm " +
      (below ? "below" : "above") +
      " heart level. This could make the reading appear about " +
      mm +
      " mmHg " +
      (below ? "higher" : "lower") +
      " than it really is."
    const key = instruction + detail
    if (this.coachKey !== key) {
      this.coachKey = key
      this.coachCard.showOffLevel(instruction, detail)
      print("[Coach] gap=" + gap.toFixed(2) + " | " + instruction + " | " + detail + " | confirm=hidden")
    }
  }

  private onConfirmPressed(): void {
    if (this.step !== Step.Align) return
    const gap = gapCm(this.dad.heartY(), this.dad.midCuffY())
    if (!atHeartLevel(gap)) {
      print("[Flow] confirm ignored: cuff not at heart level (gap " + gap.toFixed(2) + ")")
      return
    }
    this.dad.setDragEnabled(false)
    this.dad.setGuidesVisible(false)
    this.coachCard.showConfirmed("Great! The arm is at heart level.")
    this.setStep(Step.Confirmed)
  }

  // ---- checklist and rest -----------------------------------------------------------

  private enterChecklist(): void {
    this.setStep(Step.Checklist)
    // Assumption: the user follows the checklist; the Lens cannot see Dad's posture.
    this.session.setChecklist({
      backSupported: true,
      feetFlat: true,
      legsUncrossed: true,
      bareArm: true,
      armSupported: true
    })
    this.flowCard.show()
    this.flowCard.setDemoVisible(this.demoMode, DEMO_LABEL)
    this.flowCard.setContent({
      title: CHECKLIST_TITLE,
      body: CHECKLIST_LINES.map((l) => "- " + l).join("\n")
    })
  }

  private enterRest(): void {
    this.setStep(Step.Rest)
    this.restStartVt = this.vt
    this.session.startRest(this.vt)
    this.flowCard.show()
    this.flowCard.setDemoVisible(this.demoMode, DEMO_LABEL)
    this.flowCard.setContent({
      title: "Quiet rest: no talking",
      countdown: this.clock(REST_S)
    })
  }

  private updateRest(): void {
    const left = REST_S - (this.vt - this.restStartVt)
    this.flowCard.setCountdown(this.clock(left))
    if (left <= 0 && this.session.canMeasure(this.vt)) {
      if (!this.flowCard.visibleAction()) {
        this.flowCard.setAction("Start measurement")
        print("[Flow] Start measurement shown vt=" + this.vt.toFixed(1))
      }
    } else {
      this.flowCard.setAction("")
    }
  }

  // ---- measuring, wait ------------------------------------------------------------

  private onActionPressed(): void {
    const action = this.flowCard.visibleAction()
    if (this.step === Step.Rest && action === "Start measurement") {
      if (!this.session.canMeasure(this.vt)) {
        print("[Flow] Start measurement blocked: " + this.session.blockers(this.vt).join(", "))
        return
      }
      this.enterMeasuring(Step.Measuring1)
    } else if (this.step === Step.Wait && action === "Take second reading") {
      if (!this.session.canMeasure(this.vt)) {
        print("[Flow] Take second reading blocked: " + this.session.blockers(this.vt).join(", "))
        return
      }
      this.enterMeasuring(Step.Measuring2)
    } else if (this.step === Step.Final && action === "Restart") {
      this.enterAlign()
    }
  }

  private enterMeasuring(s: Step): void {
    this.setStep(s)
    this.flowCard.setDemoVisible(this.demoMode, DEMO_LABEL)
    this.flowCard.setContent({
      title: "Measuring",
      big: String(MEASURE_S),
      note: "Sample reading in progress. This preview does not measure blood pressure."
    })
  }

  private updateMeasuring(sinceStep: number): void {
    const left = Math.max(0, MEASURE_S - sinceStep)
    this.flowCard.setBig(String(Math.ceil(left)))
    // Cuff inflates, then lets out in the last third.
    const p = sinceStep / MEASURE_S
    const k = p < 0.66 ? 1 + 0.18 * Math.min(1, p / 0.3) : 1 + 0.18 * Math.max(0, (1 - p) / 0.34)
    this.dad.setCuffSqueeze(k)
    if (sinceStep < MEASURE_S) return

    this.dad.setCuffSqueeze(1)
    const first = this.step === Step.Measuring1
    const sbp = first ? this.firstSystolic : this.secondSystolic
    const dbp = first ? this.firstDiastolic : this.secondDiastolic
    const pulse = first ? this.firstPulse : this.secondPulse
    try {
      this.session.record(this.vt, sbp, dbp, pulse)
    } catch (e) {
      print("[Flow] reading not recorded: " + e)
      this.setStep(first ? Step.Rest : Step.Wait)
      return
    }
    this.lastMarkVt = this.vt
    print("[Flow] recorded sample " + sbp + "/" + dbp + " pulse " + pulse + " count=" + this.session.count())
    if (first) this.enterWait()
    else this.enterReview()
  }

  private enterWait(): void {
    this.setStep(Step.Wait)
    this.flowCard.setDemoVisible(this.demoMode, DEMO_LABEL)
    this.flowCard.setContent({
      title: "Sample reading",
      big: this.firstSystolic + "/" + this.firstDiastolic + " mmHg",
      subtitle: "Pulse " + this.firstPulse + " (sample reading)",
      body: "Please wait at least one minute before taking the second reading.",
      countdown: this.clock(GAP_BETWEEN_S)
    })
  }

  private updateWait(): void {
    const left = GAP_BETWEEN_S - (this.vt - this.lastMarkVt)
    this.flowCard.setCountdown(this.clock(left))
    if (left <= 0 && this.session.canMeasure(this.vt)) {
      if (!this.flowCard.visibleAction()) {
        this.flowCard.setAction("Take second reading")
        print("[Flow] Take second reading shown vt=" + this.vt.toFixed(1))
      }
    } else {
      this.flowCard.setAction("")
    }
  }

  // ---- review, report, final ----------------------------------------------------------

  private enterReview(): void {
    this.setStep(Step.Review)
    this.showReview(false)
  }

  private showReview(recorded: boolean): void {
    const key = recorded ? "rec" : "pair"
    if (this.coachKey === key) return
    this.coachKey = key
    this.flowCard.setDemoVisible(this.demoMode, DEMO_LABEL)
    this.flowCard.setContent({
      title: "Sample readings",
      left: "First reading\n" + this.firstSystolic + "/" + this.firstDiastolic + " mmHg\nPulse " + this.firstPulse,
      right: "Second reading\n" + this.secondSystolic + "/" + this.secondDiastolic + " mmHg\nPulse " + this.secondPulse,
      note: "Sample values, not measured by this preview.",
      body: recorded ? "Both readings have been recorded." : ""
    })
  }

  private reportContent(): {title: string; subtitle: string; body: string; note: string} {
    const card = this.session.card()
    const lines: string[] = []
    if (card) {
      const r1 = card.readings[0]
      const r2 = card.readings[1]
      lines.push("First reading (sample): " + r1.sbp + "/" + r1.dbp + " mmHg, pulse " + r1.pulse)
      lines.push("Second reading (sample): " + r2.sbp + "/" + r2.dbp + " mmHg, pulse " + r2.pulse)
      lines.push(
        "Average of the two (sample): " +
          card.avgSbp +
          "/" +
          card.avgDbp +
          " mmHg" +
          (card.avgPulse !== undefined ? ", pulse " + card.avgPulse : "")
      )
    } else {
      print("[Flow] report requested before two readings were recorded")
    }
    return {
      title: "Blood Pressure Reading Report",
      subtitle: "Dad, " + this.dateTime(),
      body: lines.join("\n"),
      note: "These are home measurements to be reviewed by a healthcare professional."
    }
  }

  private enterReport(): void {
    this.setStep(Step.Report)
    this.flowCard.setDemoVisible(this.demoMode, DEMO_LABEL)
    this.flowCard.setContent(this.reportContent())
  }

  private enterFinal(): void {
    this.setStep(Step.Final)
    const r = this.reportContent()
    this.flowCard.setContent({
      title: r.title,
      subtitle: r.subtitle,
      body: r.body,
      note: r.note,
      final: "You've completed both readings. Keep this report and share it with your healthcare professional.",
      action: "Restart"
    })
  }

  // ---- formatting -------------------------------------------------------------------

  private clock(seconds: number): string {
    const s = Math.max(0, Math.ceil(seconds))
    const m = Math.floor(s / 60)
    const r = s % 60
    return m + ":" + (r < 10 ? "0" : "") + r
  }

  private dateTime(): string {
    const d = new Date()
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    const hh = d.getHours()
    const mm = d.getMinutes()
    return (
      d.getDate() + " " + months[d.getMonth()] + " " + d.getFullYear() + ", " + hh + ":" + (mm < 10 ? "0" : "") + mm
    )
  }
}
