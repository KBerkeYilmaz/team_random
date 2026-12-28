// The adaptive quality governor. It watches the frame time and steps quality down when
// frames are being dropped (mid-range Android phones were the reason it exists), then
// slowly back up once frames are comfortable again. It never goes above the starting
// tier's budget (params.ts TIERS), only below it: each level trims the pixel ratio, the
// share of particles drawn, and finally the ripple simulation.
//
// Thresholds assume a 60 Hz display as the floor: a healthy frame there is 16.7 ms, so
// "slow" is an average above 20 ms (vsync dropping to 30 fps shows up as ~33 ms) and
// "comfortable" is an average at or under 17.5 ms.

const LEVELS = [
  { dprDelta: 0, frac: 1, ripples: true },
  { dprDelta: 0.25, frac: 1, ripples: true },
  { dprDelta: 0.25, frac: 0.75, ripples: true },
  { dprDelta: 0.5, frac: 0.75, ripples: true },
  { dprDelta: 0.5, frac: 0.56, ripples: true },
  { dprDelta: 0.5, frac: 0.56, ripples: false },
  { dprDelta: 0.5, frac: 0.42, ripples: false },
] as const;

export type QualityLevel = (typeof LEVELS)[number];

export class QualityGovernor {
  level = 0;
  avgMs = 16.7;
  private over = 0;
  private under = 0;
  private warm = 1.5;

  get settings(): QualityLevel {
    return LEVELS[this.level];
  }

  /** Call after a build, a quality change or a tab resume, so the next frames don't count. */
  warmUp(): void {
    this.warm = 1.5;
    this.over = 0;
    this.under = 0;
  }

  /** Returns true when the level changed and the engine must re-apply quality. */
  update(frameMs: number, dt: number): boolean {
    if (this.warm > 0) {
      this.warm -= dt;
      this.avgMs = 16.7;
      return false;
    }
    this.avgMs += (frameMs - this.avgMs) * 0.08;
    if (this.avgMs > 20) {
      this.over += dt;
      this.under = 0;
    } else if (this.avgMs <= 17.5) {
      this.under += dt;
      this.over = 0;
    } else {
      this.over = 0;
      this.under = 0;
    }
    if (this.over > 2 && this.level < LEVELS.length - 1) {
      this.level++;
      this.warmUp();
      return true;
    }
    if (this.under > 8 && this.level > 0) {
      this.level--;
      this.warmUp();
      return true;
    }
    return false;
  }
}
