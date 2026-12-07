// Done criterion 2: dragging updates the distance and the estimate, below and above the line.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ArmGrab, BAND_CM, expectedDetail, gap, newInteractor, text} from "./BpTestKit"

@component
export class C2DragUpdates extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const ix = newInteractor()
    const g0 = gap()
    const d0 = text("CoachCard", "Detail")

    // One pinch for the whole scenario, as a person would drag it.
    const grab = new ArmGrab(ix, 30000)

    // Raise the arm by at least 2 cm but stay below the band.
    await grab.move(true, (g) => g <= g0 - 2, 0.05, 12000)
    await sleep(300)
    const g1 = gap()
    print("[C2] gap " + g0.toFixed(2) + " -> " + g1.toFixed(2))
    expect(g1).toBeLessThan(g0)
    // The step must stop short of the band, or the "below" half of the criterion goes untested.
    expect(g1, "still below the band after the first drag").toBeGreaterThan(BAND_CM)
    expect(text("CoachCard", "Instruction")).toBe("Raise Dad's arm slightly.")
    expect(text("CoachCard", "Detail")).toBe(expectedDetail(g1))
    expect(text("CoachCard", "Detail").includes("below")).toBe(true)
    expect(text("CoachCard", "Detail").includes("higher")).toBe(true)
    expect(text("CoachCard", "Detail")).not.toBe(d0)

    // Keep raising until the cuff is clearly above the line.
    await grab.move(true, (g) => g < -(BAND_CM + 1), 0.2, 12000)
    await sleep(300)
    const g2 = gap()
    print("[C2] above: gap " + g2.toFixed(2))
    expect(text("CoachCard", "Instruction")).toBe("Lower Dad's arm slightly.")
    expect(text("CoachCard", "Detail")).toBe(expectedDetail(g2))
    expect(text("CoachCard", "Detail").includes("above")).toBe(true)
    expect(text("CoachCard", "Detail").includes("lower than it really is")).toBe(true)

    expect(grab.holding(), "both checks ran inside one grab").toBe(true)
    await grab.release()
  }
}
