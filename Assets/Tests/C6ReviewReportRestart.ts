// Done criterion 6: review side by side, report, final message, and Restart back to the start.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {button, flow, gap, goToRest, newInteractor, shown, text, waitButton, waitStep} from "./BpTestKit"

@component
export class C6ReviewReportRestart extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    flow().demoMode = true
    const f = flow()
    const ix = newInteractor()
    await goToRest(ix)
    await ix.trigger(await waitButton("Action", 10000))
    await waitStep("WAIT", 9000)
    await ix.trigger(await waitButton("Action", 8000))
    await waitStep("MEASURING_2", 2000)

    // Review: both readings side by side.
    await waitStep("REVIEW", 9000)
    await sleep(300)
    const r1 = f.firstSystolic + "/" + f.firstDiastolic + " mmHg"
    const r2 = f.secondSystolic + "/" + f.secondDiastolic + " mmHg"
    expect(shown("FlowCard", "Left")).toBe(true)
    expect(shown("FlowCard", "Right")).toBe(true)
    expect(text("FlowCard", "Left")).toBe("First reading\n" + r1 + "\nPulse " + f.firstPulse)
    expect(text("FlowCard", "Right")).toBe("Second reading\n" + r2 + "\nPulse " + f.secondPulse)
    await sleep(3200)
    expect(text("FlowCard", "Body")).toBe("Both readings have been recorded.")

    // Report: worked-out average, both pulses, date and time, home-measurement note.
    await waitStep("REPORT", 5000)
    await sleep(300)
    const avgS = Math.round((f.firstSystolic + f.secondSystolic) / 2)
    const avgD = Math.round((f.firstDiastolic + f.secondDiastolic) / 2)
    const avgP = Math.round((f.firstPulse + f.secondPulse) / 2)
    expect(text("FlowCard", "Title")).toBe("Blood Pressure Reading Report")
    const sub = text("FlowCard", "Subtitle")
    print("[C6] report subtitle '" + sub + "'")
    expect(/^Dad, \d{1,2} [A-Z][a-z]{2} \d{4}, \d{1,2}:\d{2}$/.test(sub)).toBe(true)
    const lines = text("FlowCard", "Body").split("\n")
    expect(lines[0]).toBe("First reading (sample): " + r1 + ", pulse " + f.firstPulse)
    expect(lines[1]).toBe("Second reading (sample): " + r2 + ", pulse " + f.secondPulse)
    expect(lines[2]).toBe("Average of the two (sample): " + avgS + "/" + avgD + " mmHg, pulse " + avgP)
    expect(text("FlowCard", "Note")).toBe("These are home measurements to be reviewed by a healthcare professional.")

    // Final: message and Restart.
    await waitStep("FINAL", 6000)
    await sleep(300)
    expect(text("FlowCard", "Final")).toBe(
      "You've completed both readings. Keep this report and share it with your healthcare professional."
    )
    expect(text("FlowCard", "Body").split("\n").length).toBe(3)
    const restart = await waitButton("Action", 2000)
    expect(text("FlowCard", "ButtonLabel")).toBe("Restart")
    await sleep(2000)
    expect(f.currentStep()).toBe("FINAL")

    await ix.trigger(restart)
    await waitStep("ALIGN", 2000)
    await sleep(300)
    print("[C6] after restart gap " + gap().toFixed(2))
    expect(gap()).toBeCloseTo(8, 1)
    expect(text("CoachCard", "Instruction")).toBe("Raise Dad's arm slightly.")
    expect(button("Position confirmed")).toBe(undefined)
  }
}
