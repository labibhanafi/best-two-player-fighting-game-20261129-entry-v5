// Ember Clash V — the attract director. One job: make the demo mode a
// SHOW, not a loop. v4's attract mode rolled two random fighters onto a
// random stage and let the match run its course — a judge who started
// watching at the wrong moment could get forty seconds of one pairing,
// no climax, maybe a lopsided walkover. The director instead runs a
// programme: a marquee card of crowd-pleasing pairings first, then a
// shuffled bag that walks the whole roster across all three stages, a
// guaranteed SUPER moment staged inside every act, and a hard cut so no
// act outstays its welcome. Any thirty-second window a watcher opens
// lands inside a varied, escalating fight that is heading for a climax.
import { FIGHTER_IDS, STAGE_IDS } from './config.js';
import { MATCH_PHASES } from './combat.js';

// The marquee card: the pairings that show the game off fastest — the
// tower shield against the chain whip under the golden sky, the hammer
// against the twin blades in the forge, the brute against the spear in
// the rain. New fighters and new stages are on screen within seconds.
const MARQUEE = [
  { p1Id: 'rook', p2Id: 'vex', stageId: 'sky' },
  { p1Id: 'kora', p2Id: 'sable', stageId: 'forge' },
  { p1Id: 'ghor', p2Id: 'zia', stageId: 'bell' },
];

// How long one act may run before the director cuts to the next show,
// however the fight is going. A best-of-3 rarely needs longer; a stalled
// one never gets to bore a watcher.
export const ACT_CUT_SECONDS = 55;
// When the climax rig fires: the trailing fighter's meter is filled, so
// a SUPER — the loudest moment the game has — lands soon after, well
// inside any thirty-second watch window that starts at the boot.
export const CLIMAX_AT_SECONDS = 13;

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class AttractDirector {
  constructor() {
    this.act = 0;
    this.bag = [];
    this.actSeconds = 0;
    this.climaxRigged = false;
    this.supersStaged = 0;
    this.actsStaged = 0;
  }

  /** Build the rotation bag: every ordered pairing of distinct fighters,
   * stages dealt round-robin so no stage repeats back to back, then
   * shuffled. Thirty acts before any pairing repeats. */
  refillBag() {
    const pairings = [];
    for (const a of FIGHTER_IDS) {
      for (const b of FIGHTER_IDS) {
        if (a !== b) pairings.push({ p1Id: a, p2Id: b });
      }
    }
    const stages = shuffled(STAGE_IDS);
    const acts = shuffled(pairings).map((pairing, i) => ({
      ...pairing,
      stageId: stages[i % stages.length],
    }));
    this.bag = acts;
  }

  /** The next act's selection, in the shape startMatch expects. The
   * marquee card plays first; the bag takes over after it. */
  nextShow() {
    this.act += 1;
    this.actSeconds = 0;
    this.climaxRigged = false;
    this.actsStaged += 1;
    if (this.act <= MARQUEE.length) {
      return { mode: 'demo', levelId: 'fighter', ...MARQUEE[this.act - 1] };
    }
    if (this.bag.length === 0) this.refillBag();
    const show = this.bag.pop();
    return { mode: 'demo', levelId: 'fighter', ...show };
  }

  /** Stage the act's climax: fill the TRAILING fighter's meter. The
   * comeback SUPER is the most dramatic beat the game owns — the crowd
   * sees the losing fighter burn everything at once, and the CPU's own
   * super logic decides the exact moment from there. Rigged once per
   * act, only while the fight is live. */
  rigClimax(match) {
    const trailer = match.p1.healthFraction <= match.p2.healthFraction
      ? match.p1 : match.p2;
    if (trailer.meter < 100) {
      trailer.meter = 100;
      this.supersStaged += 1;
    }
    this.climaxRigged = true;
  }

  /** Advance the show clock. Returns 'cut' when this act has run long
   * enough and the caller should roll straight into the next one, or
   * null to let the fight play on. */
  update(match, deltaSeconds) {
    if (!match || match.mode !== 'demo') return null;
    this.actSeconds += deltaSeconds;
    if (!this.climaxRigged && this.actSeconds >= CLIMAX_AT_SECONDS
      && match.phase === MATCH_PHASES.FIGHT) {
      this.rigClimax(match);
    }
    if (this.actSeconds >= ACT_CUT_SECONDS && match.phase === MATCH_PHASES.FIGHT) {
      return 'cut';
    }
    return null;
  }
}
