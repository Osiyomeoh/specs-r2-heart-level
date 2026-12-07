// arm-support: keeps Dad's forearm resting on the pillow at any height. As the arm is
// raised, a folded cushion grows under the pillow, from the table top up; pressed below
// rest, the pillow squashes. So "Arm resting on the pillow" stays true at heart level.
// Plain TypeScript, no Lens API, so it can be checked on its own (arm-support.test.ts).
// All heights in cm, in one frame (DadRoot).

/** How far the forearm sinks into the pillow, cm. */
export const SINK_CM = 0.8
/** The pillow never squashes thinner than this, cm. */
export const MIN_PILLOW_CM = 3

export interface ArmSupport {
  pillowHeight: number
  pillowCenterY: number
  cushionHeight: number
  cushionCenterY: number
}

/**
 * @param elbowY       elbow height (the forearm's axis)
 * @param forearmRadius forearm radius, so its underside is elbowY - forearmRadius
 * @param tableTopY    height of the table's top surface
 * @param pillowFull   the pillow's natural height
 */
export function armSupport(elbowY: number, forearmRadius: number, tableTopY: number, pillowFull: number): ArmSupport {
  const total = elbowY - forearmRadius + SINK_CM - tableTopY
  const pillowHeight = Math.min(pillowFull, Math.max(MIN_PILLOW_CM, total))
  const cushionHeight = Math.max(0, total - pillowFull)
  return {
    pillowHeight,
    pillowCenterY: tableTopY + cushionHeight + pillowHeight / 2,
    cushionHeight,
    cushionCenterY: tableTopY + cushionHeight / 2
  }
}
