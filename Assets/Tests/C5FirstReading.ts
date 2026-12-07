// Done criterion 5: measuring countdown, first sample reading, "Take second reading" only after the wait.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {button, dad, flow, goToRest, newInteractor, shown, text, waitButton, waitStep} from "./BpTestKit"

@component
export class C5FirstReading extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    flow().demoMode = true
    const f = flow()
    const ix = newInteractor()
    await goToRest(ix)

    await ix.trigger(await waitButton("Action", 10000))
    await waitStep("MEASURING_1", 2000)
    await sleep(300)
    expect(text("FlowCard", "Title")).toBe("Measuring")
    expect(shown("FlowCard", "Big")).toBe(true)
    const n0 = parseInt(text("FlowCard", "Big"))
    await sleep(1500)
    const n1 = parseInt(text("FlowCard", "Big"))
    print("[C5] measuring countdown " + n0 + " -> " + n1)
    expect(n1).toBeLessThan(n0)
    expect(dad().cuff.isEnabledInHierarchy).toBe(true)
    expect(dad().cuffOutline.isEnabledInHierarchy).toBe(false)
    expect(button("Action")).toBe(undefined)

    await waitStep("WAIT", 8000)
    await sleep(300)
    expect(text("FlowCard", "Title")).toBe("Sample reading")
    expect(text("FlowCard", "Big")).toBe(f.firstSystolic + "/" + f.firstDiastolic + " mmHg")
    expect(text("FlowCard", "Subtitle")).toBe("Pulse " + f.firstPulse + " (sample reading)")
    expect(text("FlowCard", "Body")).toBe("Please wait at least one minute before taking the second reading.")
    expect(button("Action")).toBe(undefined)
    const t0 = getTime()
    await sleep(1500)
    expect(button("Action")).toBe(undefined)
    await waitButton("Action", 5000)
    const waited = getTime() - t0 + 0.3
    print("[C5] Take second reading shown after about " + waited.toFixed(1) + " s (demo)")
    expect(waited).toBeGreaterThan(2.5)
    expect(text("FlowCard", "ButtonLabel")).toBe("Take second reading")
    expect(text("FlowCard", "Countdown")).toBe("0:00")
  }
}
