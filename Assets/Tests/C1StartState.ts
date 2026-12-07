// Done criterion 1: the start screen.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {button, dad, expectedDetail, flow, gap, mustFind, shown, text} from "./BpTestKit"

@component
export class C1StartState extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    expect(flow().currentStep()).toBe("ALIGN")

    // Stand-in scene and guides are on.
    for (const name of ["DadRoot", "Chair", "Table", "Pillow", "Body", "HeartLevelLine", "HeartMarker"]) {
      expect(mustFind(name).isEnabledInHierarchy, name + " visible").toBe(true)
    }
    expect(dad().cuffOutline.isEnabledInHierarchy, "cuff outline visible").toBe(true)

    // Real size: DadRoot is not scaled.
    const s = mustFind("DadRoot").getTransform().getWorldScale()
    expect(s.x).toBeCloseTo(1, 3)
    expect(s.y).toBeCloseTo(1, 3)
    expect(s.z).toBeCloseTo(1, 3)

    // Arm starts with the cuff 8 cm below heart level (the brief's default).
    const g = gap()
    print("[C1] start gap " + g.toFixed(2) + " cm")
    expect(g).toBeCloseTo(8, 1)

    expect(shown("CoachCard", "Instruction")).toBe(true)
    expect(text("CoachCard", "Instruction")).toBe("Raise Dad's arm slightly.")
    expect(text("CoachCard", "Detail")).toBe(expectedDetail(g))
    expect(text("CoachCard", "Detail").includes("6 mmHg higher")).toBe(true)
    expect(button("Position confirmed")).toBe(undefined)
  }
}
