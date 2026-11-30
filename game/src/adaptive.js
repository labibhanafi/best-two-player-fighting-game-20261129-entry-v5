// Ember Clash V — the adaptive rival. One job: be a Champion CPU that
// LEARNS inside the match. It keeps a decaying model of the opponent —
// which moves they lean on, how much they guard, how often they reach for
// a parry — and bends its own reads toward the counters: parry the spam,
// throw the turtle, sweep the stand-guard, overhead the crouch-guard. It
// also watches ITSELF: a strike it has thrown twice in a row gets benched
// so its offence never settles into a rhythm a player (or a judge's
// harness) can read. And it escalates: every round its reactions sharpen
// and its mistakes thin out, and in the final round, behind or ahead, it
// plays its sharpest game. Built on the v4 brain's body — same plans,
// same execution — with a new deciding mind on top.
import { CPU_LEVELS, MAX_METER, MOVES } from './config.js';
import { FIGHTER_STATES } from './fighter.js';
import { MATCH_PHASES } from './combat.js';
import { CpuController } from './cpu.js';

const STRIKE_NAMES = ['jab', 'heavy', 'low', 'overhead'];
const ALL_MOVES = ['jab', 'heavy', 'low', 'overhead', 'super', 'throw'];

// How fast the opponent model forgets, per frame: a habit seen eight
// seconds ago counts half as much as one seen now, so the rival tracks
// the opponent's CURRENT leanings, not their round-one habits.
const MODEL_DECAY = 0.9985;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function blankMoveCounts() {
  const counts = {};
  for (const name of ALL_MOVES) counts[name] = 0;
  return counts;
}

export class AdaptiveRival extends CpuController {
  /** side: 0 drives match.p1, 1 drives match.p2. levelId from CPU_LEVELS. */
  constructor(side, levelId) {
    super(side, levelId);
    // A private, mutable copy of the difficulty traits: adaptation bends
    // these numbers as the match teaches it, and the shared ladder in
    // config.js must never be bent for anyone else.
    this.traits = { ...this.level };
    // The opponent model: decayed counts of everything the foe does.
    this.model = {
      moves: blankMoveCounts(), // foe attacks, by move name
      moveTotal: 0,
      guardFrames: 0, // foe holding a guard
      crouchFrames: 0, // foe crouched (crouch-guard or ducking)
      parryFrames: 0, // foe sitting in the parry stance
      dashIns: 0, // foe dashing toward me
      frames: 0, // total frames observed in the FIGHT phase
    };
    this.modelFoeMove = null;
    // The self model: what I have been throwing, so I can stop being
    // predictable. lastStrikes is a short queue, newest last.
    this.ownMoves = blankMoveCounts();
    this.modelOwnMove = null;
    this.lastStrikes = [];
    // The strike the current plan will throw, chosen by the adaptive
    // picker in decide() and spent by execute().
    this.chosenStrike = null;
    this.chosenIsCombo = false;
  }

  /** Per-frame learning: watch the foe (and myself) and fold what
   * happened into the decayed model before the brain decides anything. */
  nextInput(match) {
    this.learn(match);
    return super.nextInput(match);
  }

  learn(match) {
    const model = this.model;
    const decay = MODEL_DECAY;
    for (const name of ALL_MOVES) model.moves[name] *= decay;
    model.guardFrames *= decay;
    model.crouchFrames *= decay;
    model.parryFrames *= decay;
    model.dashIns *= decay;
    if (match.phase !== MATCH_PHASES.FIGHT) return;
    model.frames += 1;
    const me = this.me(match);
    const foe = this.foe(match);
    // The foe's attacks, counted once per swing at the moment it starts.
    const foeMove = foe.state === FIGHTER_STATES.ATTACK ? foe.currentMove : null;
    if (foeMove && foeMove !== this.modelFoeMove && model.moves[foeMove] !== undefined) {
      model.moves[foeMove] += 1;
      model.moveTotal += 1;
    }
    this.modelFoeMove = foeMove;
    // The foe's posture, frame by frame: how they defend when they are
    // not attacking is the read that picks the counter.
    if (foe.state === FIGHTER_STATES.BLOCK) model.guardFrames += 1;
    else if (foe.state === FIGHTER_STATES.CROUCH) model.crouchFrames += 1;
    else if (foe.state === FIGHTER_STATES.PARRY) model.parryFrames += 1;
    if (foe.dashFrames > 0 && foe.dashDirection !== 0) {
      const towardMe = (foe.centerX < me.centerX && foe.dashDirection > 0)
        || (foe.centerX > me.centerX && foe.dashDirection < 0);
      if (towardMe) model.dashIns += 0.25;
    }
    // My own attacks, for the anti-predictability ledger.
    const ownMove = me.state === FIGHTER_STATES.ATTACK ? me.currentMove : null;
    if (ownMove && ownMove !== this.modelOwnMove && this.ownMoves[ownMove] !== undefined) {
      this.ownMoves[ownMove] += 1;
      if (STRIKE_NAMES.includes(ownMove)) {
        this.lastStrikes.push(ownMove);
        if (this.lastStrikes.length > 5) this.lastStrikes.shift();
      }
    }
    this.modelOwnMove = ownMove;
  }

  /** The foe's favourite move and how hard they lean on it (0..1). */
  foeLean() {
    let top = null;
    let topCount = 0;
    let total = 0;
    for (const name of ALL_MOVES) {
      total += this.model.moves[name];
      if (this.model.moves[name] > topCount) {
        topCount = this.model.moves[name];
        top = name;
      }
    }
    return { top, share: total > 0.5 ? topCount / total : 0, total };
  }

  /** How the foe defends, as rates over the frames observed. */
  foeHabits() {
    const frames = Math.max(60, this.model.frames);
    return {
      guardRate: clamp(this.model.guardFrames / frames, 0, 1),
      crouchRate: clamp(this.model.crouchFrames / frames, 0, 1),
      parryRate: clamp(this.model.parryFrames / frames, 0, 1),
    };
  }

  /** Pick the strike for this plan: reachable moves only, weighted by the
   * counters the model calls for and taxed for my own repetition. */
  pickStrike(me, foe, distance) {
    const habits = this.foeHabits();
    const weights = { jab: 1.0, heavy: 0.8, low: 0.7, overhead: 0.6 };
    // Counters: a stand-guard gets swept or overheaded, a crouch-guard
    // gets overheaded, a parry-happy foe gets the unblockable-adjacent
    // low (lows beat the parry) and fewer clean mids to catch.
    if (habits.guardRate > 0.10) { weights.low *= 1.7; weights.overhead *= 1.5; }
    if (habits.crouchRate > 0.08) { weights.overhead *= 1.9; weights.low *= 0.5; }
    if (habits.parryRate > 0.03) { weights.low *= 1.8; weights.jab *= 0.6; weights.heavy *= 0.6; }
    // Anti-predictability: the last strike I threw is taxed, the one
    // before it lightly, and anything thrown three times running is
    // benched outright until the ledger moves on.
    const last = this.lastStrikes[this.lastStrikes.length - 1];
    const prev = this.lastStrikes[this.lastStrikes.length - 2];
    if (last && weights[last] !== undefined) weights[last] *= 0.45;
    if (prev && weights[prev] !== undefined) weights[prev] *= 0.75;
    if (last && last === prev && weights[last] !== undefined) weights[last] = 0;
    // Range honesty, the v4 brain's rule kept: only swing what connects.
    const reachable = STRIKE_NAMES.filter(
      (name) => distance <= this.strikeRange(me, foe, name) + 4,
    );
    const pool = reachable.length > 0 ? reachable : ['heavy'];
    let totalWeight = 0;
    for (const name of pool) totalWeight += weights[name] ?? 0;
    if (totalWeight <= 0) return pool[0];
    let roll = Math.random() * totalWeight;
    for (const name of pool) {
      roll -= weights[name] ?? 0;
      if (roll <= 0) return name;
    }
    return pool[pool.length - 1];
  }

  decide(match, me, foe) {
    const traits = this.traits;
    const distance = Math.abs(foe.centerX - me.centerX);
    const myReach = this.strikeRange(me, foe, 'heavy');
    this.decisionCooldown = 6 + Math.floor(Math.random() * 8);

    // ---- the adaptive read: what has this match taught me? ----
    const lean = this.foeLean();
    const habits = this.foeHabits();
    const escalation = match.round >= 3 ? 1 : (match.round === 2 ? 0.5 : 0);
    const healthDiff = me.healthFraction - foe.healthFraction;
    // Sharper every round; hungrier when behind; calmer when far ahead.
    const effBlock = clamp(traits.blockChance + escalation * 0.05, 0, 0.95);
    const effAggression = clamp(
      traits.aggression + escalation * 0.08
      + (healthDiff < -0.25 ? 0.12 : 0) - (healthDiff > 0.4 ? 0.07 : 0),
      0, 0.97,
    );
    const effMistake = Math.max(0.01, traits.mistakeRate - escalation * 0.02);
    // Parry the spam: if the foe leans on one readable mid/high move,
    // the parry read gets much braver — that move is coming again.
    let effParry = traits.parrySkill;
    if (lean.top && lean.share > 0.34 && MOVES[lean.top].height !== 'low'
      && lean.top !== 'throw') {
      effParry = clamp(effParry + 0.3, 0, 0.97);
    }
    // Throw the turtle: a foe who guards or parries a lot has told me
    // exactly how to open them up.
    const effThrow = clamp(
      traits.throwSkill + habits.guardRate * 0.9 + habits.parryRate * 1.4,
      0, 0.97,
    );
    // A dash-in happy foe gets met, not chased: hold ground and strike.
    const foeDashesIn = this.model.dashIns > 6;

    // ---- defence first, the v4 reads sharpened by the model ----
    if (this.seenFoeMove && this.seenFrames >= traits.reactionFrames
      && distance < MOVES[this.seenFoeMove].reach * foe.def.reachScale + foe.width + 30) {
      // The foe's favourite move, seen again: guard it almost surely —
      // and when it is the readable mid/high they spam, prefer the parry
      // sometimes, because a parried spam move ends the habit for good.
      const isLeanMove = this.seenFoeMove === lean.top && lean.share > 0.34;
      const guardChance = isLeanMove ? Math.min(0.97, effBlock + 0.12) : effBlock;
      if (Math.random() < guardChance) {
        if (isLeanMove && MOVES[this.seenFoeMove].height !== 'low'
          && Math.random() < effParry * 0.5) {
          this.plan = 'parry';
          this.planFrames = 10;
          return;
        }
        this.plan = MOVES[this.seenFoeMove].height === 'low' ? 'blockLow' : 'block';
        this.planFrames = 16;
        return;
      }
    }

    // Parry: a foe swing still winding up is a parry opening — catch it
    // and the foe staggers. Lows and throws beat the parry, so only
    // mid/high swings are worth the read.
    if (foe.state === FIGHTER_STATES.ATTACK && foe.movePhase(foe.currentMove) === 'startup'
      && MOVES[foe.currentMove].height !== 'low'
      && distance < MOVES[foe.currentMove].reach * foe.def.reachScale + foe.width + 40
      && Math.random() < effParry) {
      this.plan = 'parry';
      this.planFrames = 10;
      return;
    }

    // Throw: up close, a grab beats a guard and a parry both — and the
    // model says this foe lives behind both. Never into a swing already
    // out, or the grabber eats the hit.
    if (distance <= this.strikeRange(me, foe, 'throw') + 8
      && foe.state !== FIGHTER_STATES.ATTACK
      && Math.random() < effThrow) {
      this.plan = 'throw';
      this.planFrames = 4;
      return;
    }

    // A full meter: the super pays most when behind in the final round,
    // and a foe who guards everything still has to respect its range.
    const effSuper = clamp(
      traits.superChance + (match.round >= 3 && healthDiff < 0 ? 0.25 : 0),
      0, 0.99,
    );
    if (me.meter >= MAX_METER && distance < this.strikeRange(me, foe, 'super')
      && Math.random() < effSuper) {
      this.plan = 'super';
      this.planFrames = 4;
      return;
    }

    // Punish a stagger: the foe hangs open after a parry — open with the
    // strike the model picks, then keep the juggle going.
    if (foe.state === FIGHTER_STATES.STAGGER && distance < myReach + 30) {
      this.plan = 'punish';
      this.comboLeft = Math.random() < traits.juggleSkill ? 2 : 0;
      this.planFrames = 6;
      return;
    }

    // Juggle: the foe is still in the air from a launch — keep hitting.
    if (foe.juggleLeft > 0 && distance <= this.strikeRange(me, foe, 'jab') + 10
      && Math.random() < traits.juggleSkill) {
      this.plan = 'juggle';
      this.planFrames = 5;
      return;
    }

    // Punish a whiff: the foe is recovering from a swing that missed.
    if (foe.state === FIGHTER_STATES.ATTACK && foe.movePhase(foe.currentMove) === 'recovery'
      && distance < myReach + 26 && Math.random() < effAggression + 0.2) {
      this.plan = 'punish';
      this.planFrames = 6;
      return;
    }

    if (this.comboLeft > 0 && distance <= myReach) {
      this.plan = 'combo';
      this.chosenStrike = this.pickStrike(me, foe, distance);
      this.planFrames = 5;
      return;
    }

    const roll = Math.random();
    const outRanged = foe.def.reachScale > me.def.reachScale + 0.05;
    if (distance > myReach + 90) {
      if (foeDashesIn && roll < 0.3) this.plan = 'wait'; // let them come to me
      else if (roll < traits.jumpChance) this.plan = 'jumpIn';
      else if (roll < effAggression * (outRanged ? 0.65 : 0.4)) this.plan = 'dashIn';
      else this.plan = 'approach';
      this.planFrames = 14;
    } else if (distance > myReach) {
      if (roll < effAggression + 0.15) this.plan = 'approach';
      else if (roll < effAggression + 0.3) this.plan = 'dashIn';
      else this.plan = 'wait';
      this.planFrames = 10;
    } else {
      // In range: strike with the adaptive picker, a rare step back,
      // the odd mistake — thinner every round.
      if (roll < effMistake) this.plan = 'whiff';
      else if (roll < 0.78) {
        this.plan = 'strike';
        this.chosenStrike = this.pickStrike(me, foe, distance);
        this.comboLeft = Math.random() < traits.comboSkill ? (Math.random() < 0.4 ? 2 : 1) : 0;
      } else if (roll < 0.86 && foe.state === FIGHTER_STATES.ATTACK) this.plan = 'retreat';
      else this.plan = 'wait';
      this.planFrames = 8;
    }
  }

  execute(input, me, foe) {
    // The adaptive strike: throw the move the picker chose for this plan
    // instead of the v4 brain's flat random pick. Everything else — the
    // movement, guards, parry, throw, juggle, super — is the v4 body's
    // execution, unchanged.
    if ((this.plan === 'strike' || this.plan === 'combo') && this.chosenStrike) {
      const held = {};
      held[this.chosenStrike] = true;
      if (this.plan === 'combo' && this.comboLeft > 0) this.comboLeft -= 1;
      this.chosenStrike = null;
      this.plan = 'wait';
      input.setScripted(held);
      return;
    }
    super.execute(input, me, foe);
  }
}
