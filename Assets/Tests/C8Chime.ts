// Rule 7 (feedback): the chime plays once when the cuff reaches heart level, stays quiet
// while the arm wobbles just outside the band, and plays again only after the cuff has
// clearly left (more than 1 cm past the band edge). Counts are deltas, since scenarios
// share Lens state.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ArmGrab, BAND_CM, flow, gap, mustFind, newInteractor} from "./BpTestKit"

/** Worked out here, not read from FlowController: band edge plus the 1 cm re-arm margin. */
const REARM_CM = BAND_CM + 1.0

@component
export class C8Chime extends Scenario {
  async run(): Promise<void> {
    await sleep(1500)
    const ix = newInteractor()
    expect(flow().currentStep()).toBe("ALIGN")
    const count0 = flow().chimeCount()
    print("[C8] start gap " + gap().toFixed(2) + ", chimes " + count0)

    const grab = new ArmGrab(ix, 35000)

    // 1. Into the band: one chime.
    await grab.move(gap() > 0, (x) => Math.abs(x) <= BAND_CM - 0.5, 0.12, 12000)
    await sleep(300)
    print("[C8] in band at " + gap().toFixed(2) + ", chimes " + flow().chimeCount())
    expect(flow().chimeCount(), "one chime on reaching heart level").toBe(count0 + 1)
    const audio = mustFind("Chime").getComponent("Component.AudioComponent") as AudioComponent
    print("[C8] chime AudioComponent isPlaying=" + audio.isPlaying())

    // 2. Wobble: just out of the band, short of the re-arm distance, then back in. No chime.
    await grab.move(false, (x) => x > BAND_CM + 0.5, 0.05, 8000)
    await sleep(200)
    const wobble = gap()
    print("[C8] wobble out to " + wobble.toFixed(2))
    expect(wobble > BAND_CM && wobble < REARM_CM, "wobble stayed between the band edge and the re-arm distance").toBe(true)
    await grab.move(true, (x) => Math.abs(x) <= BAND_CM - 0.5, 0.05, 8000)
    await sleep(300)
    expect(flow().chimeCount(), "no second chime after a wobble at the edge").toBe(count0 + 1)

    // 3. Clearly out (past the re-arm distance), then back in: a second chime.
    await grab.move(false, (x) => x > REARM_CM + 0.5, 0.12, 8000)
    await sleep(200)
    print("[C8] clearly out at " + gap().toFixed(2))
    await grab.move(true, (x) => Math.abs(x) <= BAND_CM - 0.5, 0.12, 8000)
    await sleep(300)
    print("[C8] back in at " + gap().toFixed(2) + ", chimes " + flow().chimeCount())
    expect(flow().chimeCount(), "chimes again after the cuff clearly left").toBe(count0 + 2)

    expect(grab.holding(), "all checks ran inside one grab").toBe(true)
    await grab.release()
  }
}
