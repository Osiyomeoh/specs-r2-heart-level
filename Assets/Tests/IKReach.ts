// Reach check: a simulated body reaches for "Position confirmed" and the flow card button
// the way a person would. Run with __leaf__diagnostic_policy = fail-fast so a missed reach fails.
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {createIKInteractor} from "Leaf.lspkg/Interactors/interactor/ik/visualizer/BitmojiAvatar"
import {flow, placeArm, waitButton, waitStep} from "./BpTestKit"

@component
export class IKReach extends Scenario {
  async run(): Promise<void> {
    // Created here, not as a field: as a field it was still undefined when run() started.
    const ik = createIKInteractor()
    await ik.ready
    await sleep(1500)
    flow().demoMode = true
    // Set the arm with the scripted drag; this scenario is about reaching the buttons.
    await placeArm(0)

    const confirm = await waitButton("Position confirmed", 3000)
    print("[IK] Position confirmed indirect=" + ik.right.isIndirect(confirm))
    await ik.trigger(confirm)
    await waitStep("CONFIRMED", 3000)

    await waitStep("REST", 15000)
    const start = await waitButton("Action", 10000)
    print("[IK] Start measurement indirect=" + ik.right.isIndirect(start))
    await ik.trigger(start)
    await waitStep("MEASURING_1", 3000)
    expect(flow().currentStep()).toBe("MEASURING_1")
  }
}
