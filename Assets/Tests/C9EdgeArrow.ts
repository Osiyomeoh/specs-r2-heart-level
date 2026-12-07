// Rule 7 (out of sight): an arrow at the edge of view points at what the current step
// needs: the cuff while aligning, the flow card after that. LEAF cannot turn the wearer's
// head, so as test setup the target is moved out of view instead, then put back.
// The placement maths is checked on its own (specs-r2-private/core/edge-arrow.test.ts);
// this checks the wiring: right target, shown and hidden, drawn in front of the eye.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {flow, goToRest, mustFind, newInteractor} from "./BpTestKit"
import {EdgeArrow} from "../Scripts/EdgeArrow"

function arrow(): EdgeArrow {
  const c = mustFind("EdgeArrow").getComponent(EdgeArrow.getTypeName()) as EdgeArrow
  if (!c) throw new Error("EdgeArrow component not found")
  return c
}

function chevronDrawn(): boolean {
  return mustFind("EdgeArrowChevron").enabled
}

/** The chevron in the camera's frame: it should sit in front of the eye, not at the target. */
function chevronInCamera(): vec3 {
  const cam = mustFind("Camera Object").getTransform()
  const p = mustFind("EdgeArrowChevron").getTransform().getWorldPosition()
  return cam.getInvertedWorldTransform().multiplyPoint(p)
}

/** Move a scene object by a world offset for one check, then put it back. */
async function withOffset(name: string, offset: vec3, check: () => void): Promise<void> {
  const t = mustFind(name).getTransform()
  const home = t.getWorldPosition()
  t.setWorldPosition(home.add(offset))
  await sleep(300)
  try {
    check()
  } finally {
    t.setWorldPosition(home)
    await sleep(300)
  }
}

@component
export class C9EdgeArrow extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    expect(flow().currentStep()).toBe("ALIGN")
    expect(arrow().isShowing(), "cuff in view at the start: no arrow").toBe(false)
    expect(chevronDrawn()).toBe(false)

    // Cuff far to the left: arrow shown, pointing left, drawn 60 cm in front of the eye.
    await withOffset("DadRoot", new vec3(-300, 0, 0), () => {
      const a = arrow().angleRad()
      const c = chevronInCamera()
      print("[C9] cuff left: angle " + a.toFixed(2) + ", chevron at " + c.toString())
      expect(arrow().isShowing()).toBe(true)
      expect(chevronDrawn()).toBe(true)
      expect(Math.cos(a) < -0.9, "points left").toBe(true)
      expect(c.z).toBeCloseTo(-60, 0)
      expect(c.x < 0, "sits on the left side").toBe(true)
    })
    expect(arrow().isShowing(), "cuff back in view: arrow gone").toBe(false)
    expect(chevronDrawn()).toBe(false)

    // Cuff behind the wearer: an arrow still shows.
    await withOffset("DadRoot", new vec3(0, 0, 300), () => {
      print("[C9] cuff behind: angle " + arrow().angleRad().toFixed(2))
      expect(arrow().isShowing()).toBe(true)
      expect(chevronDrawn()).toBe(true)
    })
    expect(arrow().isShowing()).toBe(false)

    // After aligning, the target is the flow card.
    const ix = newInteractor()
    await goToRest(ix)
    await sleep(300)
    expect(arrow().isShowing(), "flow card in view at rest: no arrow").toBe(false)
    await withOffset("FlowCard", new vec3(300, 0, 0), () => {
      const a = arrow().angleRad()
      print("[C9] card right: angle " + a.toFixed(2))
      expect(arrow().isShowing()).toBe(true)
      expect(Math.cos(a) > 0.9, "points right, at the card").toBe(true)
    })
    expect(arrow().isShowing(), "card back in view: arrow gone").toBe(false)
  }
}
