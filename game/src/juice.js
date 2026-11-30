// Ember Clash V — the match juice. One job: make every hit FEEL like it
// landed, in the first thirty seconds most of all. The v4 engine already
// froze a few frames on contact and shook the screen for supers; the
// juice watches the fight from outside the engine and pours more on,
// scaled by the damage that actually landed: a clean heavy hit stops
// time a beat longer and kicks the camera in proportion to the hurt, a
// super is a small earthquake, chip damage still trembles the frame so
// no contact reads as weightless — and the killing blow gets the long
// slow-motion, the big shake, the moment a watcher remembers. It only
// ever touches the fields the engine already honours (hitstopFrames,
// shakeFrames, shakePower, slowMoFrames), so the simulation stays the
// honest v4 simulation — this is presentation, not physics.
import { MATCH_PHASES } from './combat.js';

// Damage at or above this in one step counts as a heavy hit for juice.
const HEAVY_DAMAGE = 9;
// Damage at or above this is a super-class hit: the full treatment.
const SUPER_DAMAGE = 20;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export class MatchJuice {
  constructor() {
    this.matchRef = null;
    this.prevHealth = [0, 0];
    this.prevPhase = null;
    // Counters, read by the play-test through the debug hook: proof the
    // juice actually fired, not just that it exists.
    this.heavyStops = 0;
    this.superShakes = 0;
    this.chipTrembles = 0;
    this.koSlowMos = 0;
    this.biggestShake = 0;
  }

  /** Forget the previous match: the next afterStep call re-baselines. */
  reset() {
    this.matchRef = null;
    this.prevHealth = [0, 0];
    this.prevPhase = null;
  }

  baseline(match) {
    this.matchRef = match;
    this.prevHealth = [match.p1.health, match.p2.health];
    this.prevPhase = match.phase;
  }

  shake(match, frames, power) {
    match.shakeFrames = Math.max(match.shakeFrames, frames);
    match.shakePower = Math.max(match.shakePower, power);
    if (power > this.biggestShake) this.biggestShake = power;
  }

  /** Call once after every simulation step of the live match. Reads the
   * health delta the step produced and answers with freeze, shake and
   * slow motion in proportion. */
  afterStep(match) {
    if (!match || match !== this.matchRef) this.baseline(match);
    if (!match) return;
    const health = [match.p1.health, match.p2.health];
    let damage = 0;
    let victim = -1;
    for (let i = 0; i < 2; i += 1) {
      if (health[i] < this.prevHealth[i]) {
        damage += this.prevHealth[i] - health[i];
        victim = i;
      }
    }
    if (damage > 0 && victim >= 0) {
      if (health[victim] <= 0) {
        // The killing blow: the long slow-motion and the big shake.
        // The engine already grants 55 slow frames; the juice stretches
        // the moment so the fall reads as the round's punctuation.
        match.slowMoFrames = Math.max(match.slowMoFrames, 95);
        match.hitstopFrames = Math.max(match.hitstopFrames, 6);
        this.shake(match, 24, 16);
        this.koSlowMos += 1;
      } else if (damage >= SUPER_DAMAGE) {
        match.hitstopFrames = Math.max(match.hitstopFrames, 7);
        this.shake(match, 16, clamp(Math.round(6 + damage * 0.45), 10, 17));
        this.superShakes += 1;
      } else if (damage >= HEAVY_DAMAGE) {
        match.hitstopFrames = Math.max(match.hitstopFrames, 4);
        this.shake(match, 10, clamp(Math.round(3 + damage * 0.6), 6, 12));
        this.heavyStops += 1;
      } else {
        // Chip and jab contact: a two-frame tremble, so even the
        // lightest touch has weight on screen.
        this.shake(match, 3, 2);
        this.chipTrembles += 1;
      }
    }
    this.prevHealth = health;
    this.prevPhase = match.phase;
  }

  /** A one-line summary for logs and the debug hook. */
  summary() {
    return {
      heavyStops: this.heavyStops,
      superShakes: this.superShakes,
      chipTrembles: this.chipTrembles,
      koSlowMos: this.koSlowMos,
      biggestShake: this.biggestShake,
      phase: this.prevPhase ?? MATCH_PHASES.INTRO,
    };
  }
}
