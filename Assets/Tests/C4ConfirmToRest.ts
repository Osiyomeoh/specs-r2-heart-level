// Done criterion 4: confirm -> confirmation -> six-line checklist -> rest countdown,
// and "Start measurement" cannot be pressed before the countdown ends (run with demo "true" and "false").
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {ScenarioConfig} from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep, waitUntil} from "Leaf.lspkg/Utils/common/Utils"
import {
  button,
  CHECKLIST_LINES,
  CHECKLIST_TITLE,
  CONFIRMED_MSG,
  placeArm,
  flow,
  mustFind,
  newInteractor,
  shown,
  text,
  waitButton,
  waitStep
} from "./BpTestKit"

@component
export class C4ConfirmToRest extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    await sleep(1500)
    const demo = (config?.get("demo") ?? "true") === "true"
    const fullWait = (config?.get("full_wait") ?? "false") === "true"
    flow().demoMode = demo
    const ix = newInteractor()

    await placeArm(0)
    const confirm = await waitButton("Position confirmed", 3000)
    await ix.trigger(confirm)
    await waitStep("CONFIRMED", 3000)

    // Guides hidden, confirmation shown.
    expect(mustFind("HeartLevelLine").enabled).toBe(false)
    expect(mustFind("HeartMarker").enabled).toBe(false)
    expect(text("CoachCard", "CheckText")).toBe(CONFIRMED_MSG)
    expect(shown("CoachCard", "CheckText")).toBe(true)
    expect(button("Position confirmed")).toBe(undefined)

    // Checklist: title + five lines = the six lines of the brief.
    await waitStep("CHECKLIST", 8000)
    await sleep(300)
    expect(text("FlowCard", "Title")).toBe(CHECKLIST_TITLE)
    const body = text("FlowCard", "Body").split("\n")
    expect(body.length).toBe(5)
    for (let i = 0; i < CHECKLIST_LINES.length; i++) expect(body[i]).toBe("- " + CHECKLIST_LINES[i])
    expect(button("Action")).toBe(undefined)

    // Rest: titled, counting down, no way to start yet.
    await waitStep("REST", 15000)
    const t0 = getTime()
    await sleep(500)
    expect(text("FlowCard", "Title")).toBe("Quiet rest: no talking")
    expect(shown("FlowCard", "Countdown")).toBe(true)
    print("[C4] demo=" + demo + " countdown at rest start " + text("FlowCard", "Countdown"))
    expect(button("Action")).toBe(undefined)

    if (demo) {
      // Demo rest is about 5 s of real time: hidden at 3 s, shown after.
      await waitUntil(() => getTime() - t0 >= 3, 5000)
      expect(button("Action")).toBe(undefined)
      expect(flow().currentStep()).toBe("REST")
      await waitButton("Action", 6000)
      const waited = getTime() - t0
      print("[C4] demo Start measurement shown after " + waited.toFixed(1) + " s")
      expect(waited).toBeGreaterThan(4.5)
      expect(text("FlowCard", "Countdown")).toBe("0:00")
      expect(text("FlowCard", "ButtonLabel")).toBe("Start measurement")
    } else {
      // Real rest is 300 s: watch the first 20 s, then optionally the full five minutes.
      const first = text("FlowCard", "Countdown")
      expect(first === "5:00" || first.indexOf("4:5") === 0).toBe(true)
      while (getTime() - t0 < 20) {
        expect(button("Action")).toBe(undefined)
        expect(flow().currentStep()).toBe("REST")
        await sleep(500)
      }
      print("[C4] real countdown after 20 s " + text("FlowCard", "Countdown"))
      expect(text("FlowCard", "Countdown").indexOf("4:")).toBe(0)
      if (fullWait) {
        await waitUntil(() => getTime() - t0 >= 295, 300000)
        expect(button("Action")).toBe(undefined)
        await waitButton("Action", 15000)
        const waited = getTime() - t0
        print("[C4] real Start measurement shown after " + waited.toFixed(1) + " s")
        expect(waited).toBeGreaterThan(299)
        expect(text("FlowCard", "Countdown")).toBe("0:00")
        expect(text("FlowCard", "ButtonLabel")).toBe("Start measurement")
      }
    }
  }
}
