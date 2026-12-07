import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {C1StartState} from "./C1StartState"
import {C2DragUpdates} from "./C2DragUpdates"
import {C3HeartLevel} from "./C3HeartLevel"
import {C4ConfirmToRest} from "./C4ConfirmToRest"
import {C5FirstReading} from "./C5FirstReading"
import {C6ReviewReportRestart} from "./C6ReviewReportRestart"
import {C7LabelsAndScope} from "./C7LabelsAndScope"
import {IKReach} from "./IKReach"
import {C8Chime} from "./C8Chime"
import {C9EdgeArrow} from "./C9EdgeArrow"

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "c1-start-state", typename: C1StartState.getTypeName()},
    {id: "c2-drag-updates", typename: C2DragUpdates.getTypeName()},
    {id: "c3-heart-level", typename: C3HeartLevel.getTypeName()},
    {
      id: "c4-confirm-to-rest",
      typename: C4ConfirmToRest.getTypeName(),
      parameters: {
        demo: {default: "true", type: "enum", options: ["true", "false"]},
        full_wait: {default: "false", type: "enum", options: ["true", "false"]}
      }
    },
    {id: "c5-first-reading", typename: C5FirstReading.getTypeName()},
    {id: "c6-review-report-restart", typename: C6ReviewReportRestart.getTypeName()},
    {id: "c7-labels-and-scope", typename: C7LabelsAndScope.getTypeName()},
    {id: "ik-reach", typename: IKReach.getTypeName()},
    {id: "c8-chime", typename: C8Chime.getTypeName()},
    {id: "c9-edge-arrow", typename: C9EdgeArrow.getTypeName()}
  ]
}
