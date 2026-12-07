// edge-arrow: where to draw the arrow that points at something out of view.
//
// Pure maths with no Lens API, so it can be checked against a hand calculation
// (specs-r2-private/core/edge-arrow.test.ts). Inputs are in the camera's local frame:
// the camera looks down -Z, +X is right, +Y is up, units are cm.
// Must not: know which object is the target. FlowController decides that.

/** Show the arrow once the target is past the frame edge (reach above this). */
export const SHOW_BEYOND = 1.0
/** Hide it again only when the target is well inside the frame (reach below this). */
export const HIDE_INSIDE = 0.85
/** The arrow sits on a rectangle this fraction of the frame, so it never clips. */
export const EDGE_INSET = 0.8

export type EdgeArrowPose = {
  show: boolean
  /** Camera-local position of the arrow, cm. */
  x: number
  y: number
  z: number
  /** Roll about the view axis, radians; 0 points right, PI/2 up. */
  angle: number
}

/**
 * How far a camera-local point sits from the centre of view, in frame units:
 * 0 at the centre, 1 on the frame edge, above 1 outside it. Infinity when the
 * point is level with or behind the camera.
 */
export function viewReach(px: number, py: number, pz: number, tanHalfV: number, aspect: number): number {
  if (pz >= 0) return Infinity
  const d = -pz
  return Math.max(Math.abs(px / d) / (tanHalfV * aspect), Math.abs(py / d) / tanHalfV)
}

/**
 * The arrow for a target at camera-local (px, py, pz).
 * tanHalfV is tan(vertical field of view / 2); aspect is width / height; depthCm is how
 * far in front of the eye the arrow is drawn; wasShown is last frame's answer.
 */
export function edgeArrow(
  px: number,
  py: number,
  pz: number,
  tanHalfV: number,
  aspect: number,
  depthCm: number,
  wasShown: boolean
): EdgeArrowPose {
  if (![px, py, pz, tanHalfV, aspect, depthCm].every(Number.isFinite)) throw new Error("edgeArrow: non-finite input")
  if (tanHalfV <= 0 || aspect <= 0 || depthCm <= 0) throw new Error("edgeArrow: camera values must be positive")

  const reach = viewReach(px, py, pz, tanHalfV, aspect)
  const show = reach > SHOW_BEYOND || (wasShown && reach >= HIDE_INSIDE)

  // Direction on screen from the centre towards the target. For a point in front this is
  // (px, py) / -pz, which has the same angle as (px, py). Behind the camera it is the way
  // to turn. Straight behind there is no way that is better than another: point left.
  const angle = Math.hypot(px, py) < 1e-6 ? Math.PI : Math.atan2(py, px)
  const ux = Math.cos(angle)
  const uy = Math.sin(angle)
  const halfW = EDGE_INSET * tanHalfV * aspect
  const halfH = EDGE_INSET * tanHalfV
  const t = Math.min(Math.abs(ux) > 1e-9 ? halfW / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-9 ? halfH / Math.abs(uy) : Infinity)
  return {show, x: ux * t * depthCm, y: uy * t * depthCm, z: -depthCm, angle}
}
