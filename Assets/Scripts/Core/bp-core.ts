// Pure-logic core for the heart-level Lens. No Lens Studio API, so it can be checked
// against the independent calculation in killtest/. Sources:
// - ρgh: blood 1060 kg/m³, g 9.81 m/s², 133.322 Pa per mmHg → 0.78 mmHg per cm.
// - AHA 2019 statement (Muntner et al., Hypertension 2019;73:e35-e66, PMC11409525),
//   Tables 4 and 9: rest ≥5 min; back supported; feet flat; legs uncrossed; bare arm;
//   arm supported on a table; cuff at the right atrium (mid-sternum / 4th intercostal
//   space); no talking; 2 readings ≥1 min apart; average all readings.
// - TOLERANCE_CM is our design choice (≈2 mmHg), not a clinical standard.

export const MMHG_PER_CM = (1060 * 9.81 * 0.01) / 133.322;
export const TOLERANCE_CM = 2.5;
export const REST_S = 300;
export const GAP_BETWEEN_S = 60;
export const READINGS_FOR_CARD = 2;

/** mmHg the reading is pushed up when the mid-cuff is `gap` cm below the heart (negative = above). */
export function offsetMmHg(gap: number): number {
  return gap * MMHG_PER_CM;
}

/** Heart height minus mid-cuff height, both in cm in the same vertical frame. */
export function gapCm(heartY: number, midCuffY: number): number {
  return heartY - midCuffY;
}

export function atHeartLevel(gap: number): boolean {
  return Math.abs(gap) <= TOLERANCE_CM;
}

export type Checklist = {
  backSupported: boolean;
  feetFlat: boolean;
  legsUncrossed: boolean;
  bareArm: boolean;
  armSupported: boolean;
};
export type Blocker = keyof Checklist | "cuffAtHeart" | "rest" | "wait";
/** `pulse` (beats per minute) is optional and additive; readings recorded without it have no pulse key. */
export type Reading = { t: number; sbp: number; dbp: number; gapCm: number; pulse?: number };
export type Card = {
  readings: Reading[];
  avgSbp: number;
  avgDbp: number;
  /** Present only when every reading has a pulse. Rounded like the pressures. */
  avgPulse?: number;
  /** Always true: this Lens never measures pressure itself; every value is simulated or typed in. */
  simulated: true;
};

const ORDER: (keyof Checklist)[] = ["backSupported", "feetFlat", "legsUncrossed", "bareArm", "armSupported"];

export class Session {
  private list: Checklist = { backSupported: false, feetFlat: false, legsUncrossed: false, bareArm: false, armSupported: false };
  private gap = Number.POSITIVE_INFINITY;
  private restStart: number | null = null;
  private lastMark: number | null = null; // last reading or retake, for the 1-min gap
  private readings: Reading[] = [];

  setChecklist(c: Checklist): void { this.list = { ...c }; }
  setGapCm(g: number): void { this.gap = g; }
  startRest(t: number): void { this.restStart = t; }
  count(): number { return this.readings.length; }

  blockers(t: number): Blocker[] {
    const out: Blocker[] = ORDER.filter(k => !this.list[k]);
    if (!atHeartLevel(this.gap)) out.push("cuffAtHeart");
    if (this.restStart === null || t - this.restStart < REST_S) out.push("rest");
    if (this.lastMark !== null && t - this.lastMark < GAP_BETWEEN_S) out.push("wait");
    return out;
  }

  canMeasure(t: number): boolean { return this.blockers(t).length === 0; }

  /** Record a finished reading. Throws if anything blocks it or the values are implausible. `pulse` is optional. */
  record(t: number, sbp: number, dbp: number, pulse?: number): void {
    const b = this.blockers(t);
    if (b.length) throw new Error(`blocked: ${b.join(", ")}`);
    if (!(sbp > dbp && sbp >= 60 && sbp <= 260 && dbp >= 30 && dbp <= 160)) {
      throw new Error(`implausible reading ${sbp}/${dbp}`);
    }
    if (pulse !== undefined && !(pulse >= 30 && pulse <= 220)) {
      throw new Error(`implausible pulse ${pulse}`);
    }
    const r: Reading = { t, sbp, dbp, gapCm: this.gap };
    if (pulse !== undefined) r.pulse = pulse;
    this.readings.push(r);
    this.lastMark = t;
  }

  /** Talking during a reading voids it: nothing is recorded and the 1-min gap restarts. */
  talked(t: number): void { this.lastMark = t; }

  card(): Card | null {
    if (this.readings.length < READINGS_FOR_CARD) return null;
    const n = this.readings.length;
    const avg = (f: (r: Reading) => number) => Math.round(this.readings.reduce((s, r) => s + f(r), 0) / n);
    const card: Card = { readings: this.readings.map(r => ({ ...r })), avgSbp: avg(r => r.sbp), avgDbp: avg(r => r.dbp), simulated: true };
    if (this.readings.every(r => r.pulse !== undefined)) card.avgPulse = avg(r => r.pulse as number);
    return card;
  }
}
