// Done criterion 3: inside the band the card turns green and offers "Position confirmed"; outside it does not.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ArmGrab, AT_LEVEL_MSG, BAND_CM, button, dad, gap, mustFind, newInteractor, shown, text} from "./BpTestKit"

function lineColor(): vec4 {
  const rmv = mustFind("HeartLevelLine").getComponent("Component.RenderMeshVisual") as RenderMeshVisual
  return rmv.mainMaterial.mainPass.baseColor
}

function expectColor(c: vec4, want: vec3): void {
  expect(c.x).toBeCloseTo(want.x, 2)
  expect(c.y).toBeCloseTo(want.y, 2)
  expect(c.z).toBeCloseTo(want.z, 2)
}

@component
export class C3HeartLevel extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const ix = newInteractor()
    expectColor(lineColor(), dad().offLevelColor)

    // One pinch for the whole scenario, as a person would drag it.
    const grab = new ArmGrab(ix, 30000)
    // Aim for 0.5 cm inside the band edge, so the at-level state is tested near its limit.
    await grab.move(gap() > 0, (x) => Math.abs(x) <= BAND_CM - 0.5, 0.12, 12000)
    await sleep(300)
    const g = gap()
    print("[C3] settled gap " + g.toFixed(2))
    expect(Math.abs(g) <= BAND_CM).toBe(true)
    expectColor(lineColor(), dad().atLevelColor)
    expect(shown("CoachCard", "CheckText")).toBe(true)
    expect(text("CoachCard", "CheckText")).toBe(AT_LEVEL_MSG)
    expect(shown("CoachCard", "Instruction")).toBe(false)
    expect(shown("CoachCard", "Detail")).toBe(false)
    expect(button("Position confirmed") !== undefined).toBe(true)

    // Leave the band downwards: the button goes away and the warning returns.
    await grab.move(false, (x) => x > BAND_CM + 0.5, 0.05, 8000)
    await sleep(300)
    print("[C3] out of band gap " + gap().toFixed(2))
    expect(button("Position confirmed")).toBe(undefined)
    expect(shown("CoachCard", "Instruction")).toBe(true)
    expect(text("CoachCard", "Instruction")).toBe("Raise Dad's arm slightly.")
    expectColor(lineColor(), dad().offLevelColor)

    expect(grab.holding(), "both checks ran inside one grab").toBe(true)
    await grab.release()
  }
}
