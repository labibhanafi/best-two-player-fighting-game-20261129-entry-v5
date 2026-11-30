// Ember Clash IV — shared constants, the six-fighter roster, the move
// table, three stages and the CPU difficulty ladder. One job: every number
// the combat, CPU, rendering and shot-staging code agrees on.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const GROUND_Y = 620;
export const STEP = 1 / 60;
export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const PUSHBACK_ON_HIT = 90;
export const GRAVITY = 2200;
export const COMBO_WINDOW_SECONDS = 1.2;
export const ATTRACT_IDLE_SECONDS = 14;

// A move: how long before it can hit, how long it stays out, how long it
// leaves you open, how far it reaches, how hard it hits and how long the
// game freezes on contact. Every fighter shares the move names; the numbers
// below, scaled per fighter, are what make each match-up learnable.
export const MOVES = {
  jab:      { startup: 4,  active: 3,  recovery: 8,  reach: 78,  damage: 5,  hitstop: 3,  knockback: 60,  meterGain: 8,  height: 'mid',  label: 'Jab' },
  heavy:    { startup: 9,  active: 4,  recovery: 18, reach: 112, damage: 11, hitstop: 5,  knockback: 170, meterGain: 12, height: 'mid',  label: 'Heavy' },
  low:      { startup: 8,  active: 4,  recovery: 16, reach: 98,  damage: 8,  hitstop: 4,  knockback: 120, meterGain: 10, height: 'low',  label: 'Low sweep', knockdown: true },
  overhead: { startup: 14, active: 4,  recovery: 20, reach: 92,  damage: 10, hitstop: 5,  knockback: 150, meterGain: 11, height: 'high', label: 'Overhead' },
  super:    { startup: 12, active: 6,  recovery: 26, reach: 190, damage: 26, hitstop: 9,  knockback: 320, meterGain: 0,  height: 'mid',  label: 'Super', knockdown: true, costsMeter: 100 },
  // Throw: close-range, unblockable, beats block and parry, loses to a
  // swing already out. Its own grab animation — both arms reaching in.
  throw:    { startup: 6,  active: 4,  recovery: 16, reach: 80,  damage: 11, hitstop: 6,  knockback: 150, meterGain: 10, height: 'mid',  label: 'Throw', knockdown: true, unblockable: true },
};
// Frames a timed parry stays open, and how long a parried attacker staggers.
export const PARRY_WINDOW_FRAMES = 10;
export const PARRY_STAGGER_FRAMES = 42;
export const MOVE_NAMES = Object.keys(MOVES);

// The roster: six silhouettes that read apart at a glance — a broad smith
// with a hammer, a slim dancer with twin blades, a hulking brute with iron
// gauntlets, a tall lancer with a long spear, a tower-shield bulwark and a
// ribboned storm siren with a chain whip. Same move names, different bodies
// and numbers, so every pairing is a different fight.
export const FIGHTERS = {
  kora: {
    id: 'kora',
    name: 'KORA',
    title: 'the Ember Smith',
    style: 'Hammer · heavy hits, long reach, slow recovery',
    color: '#ff7a1a',
    dark: '#c22e00',
    glow: '#ffb347',
    height: 196,
    width: 84,
    walkSpeed: 230,
    jumpSpeed: 720,
    healthScale: 1.0,
    damageScale: 1.15,
    reachScale: 1.12,
    recoveryScale: 1.1,
    superName: 'FORGE BURST',
    superColor: '#ff5a00',
  },
  sable: {
    id: 'sable',
    name: 'SABLE',
    title: 'the Gale Dancer',
    style: 'Twin blades · fastest feet, quick recovery, light hits',
    color: '#19c8d8',
    dark: '#0a6d8f',
    glow: '#7ef0ff',
    height: 176,
    width: 60,
    walkSpeed: 314,
    jumpSpeed: 800,
    healthScale: 1.08,
    damageScale: 1.1,
    reachScale: 1.04,
    recoveryScale: 0.82,
    superName: 'GALE CYCLONE',
    superColor: '#00e5ff',
  },
  ghor: {
    id: 'ghor',
    name: 'GHOR',
    title: 'the Ash Brute',
    style: 'Iron gauntlets · huge damage, heavy throws, slowest hands',
    color: '#d84a35',
    dark: '#571d16',
    glow: '#ff8a5c',
    height: 214,
    width: 108,
    walkSpeed: 258,
    jumpSpeed: 710,
    healthScale: 1.26,
    damageScale: 1.45,
    reachScale: 1.0,
    recoveryScale: 0.92,
    throwScale: 1.3,
    superName: 'ASHFALL MAUL',
    superColor: '#ff2a1a',
  },
  zia: {
    id: 'zia',
    name: 'ZIA',
    title: 'the Storm Lancer',
    style: 'Spear · longest reach in the game, mid weight, crisp pokes',
    color: '#8a5cff',
    dark: '#3d2a7a',
    glow: '#e3ccff',
    height: 188,
    width: 62,
    walkSpeed: 238,
    jumpSpeed: 780,
    healthScale: 1.0,
    damageScale: 0.85,
    reachScale: 1.10,
    recoveryScale: 1.16,
    superName: 'TEMPEST THRUST',
    superColor: '#b78aff',
  },
  rook: {
    id: 'rook',
    name: 'ROOK',
    title: 'the Iron Bulwark',
    style: 'Tower shield · most health, hardest throws, slowest feet',
    color: '#d9a521',
    dark: '#5c3d08',
    glow: '#ffe08a',
    height: 210,
    width: 104,
    walkSpeed: 228,
    jumpSpeed: 660,
    healthScale: 1.3,
    damageScale: 1.1,
    reachScale: 0.96,
    recoveryScale: 1.12,
    throwScale: 1.7,
    superName: 'BULWARK QUAKE',
    superColor: '#ffb400',
  },
  vex: {
    id: 'vex',
    name: 'VEX',
    title: 'the Storm Siren',
    style: 'Chain whip · longest chain reach, quickest hands, frail',
    color: '#ff4fa8',
    dark: '#6d1042',
    glow: '#ffb3d9',
    height: 178,
    width: 64,
    walkSpeed: 276,
    jumpSpeed: 770,
    healthScale: 0.8,
    damageScale: 0.76,
    reachScale: 1.12,
    recoveryScale: 0.94,
    superName: 'SIREN TEMPEST',
    superColor: '#ff7ac0',
  },
};
export const FIGHTER_IDS = Object.keys(FIGHTERS);

// Three stages, three moods: the volcanic Twin Forge (drifting embers), the
// rain-drowned bell tower (streaking rain, cold moonlight) and the floating
// Sky Docks (drifting clouds, brass airships, golden hour). The renderer
// reads everything from here, so a stage is data, not code branches.
export const STAGES = {
  forge: {
    id: 'forge',
    name: 'THE TWIN FORGE',
    tagline: 'a volcanic smithy — lava trench, chains and forge gears',
    wallTop: '#2a1210',
    wallBottom: '#120a08',
    floorTop: '#3a2418',
    floorBottom: '#160d08',
    accent: '#ffb347',
    accentDim: 'rgba(255,140,50,0.16)',
    ambient: 'embers',
    skyGlow: 'rgba(255,106,0,0.25)',
  },
  bell: {
    id: 'bell',
    name: 'THE DROWNED BELL',
    tagline: 'a flooded bell tower — cold rain, deep water, one great bell',
    wallTop: '#1d2f42',
    wallBottom: '#0a141f',
    floorTop: '#26384a',
    floorBottom: '#0a1016',
    accent: '#9fd8ff',
    accentDim: 'rgba(120,190,255,0.14)',
    ambient: 'rain',
    skyGlow: 'rgba(120,190,255,0.18)',
  },
  sky: {
    id: 'sky',
    name: 'THE SKY DOCKS',
    tagline: 'a floating sky-dock — cloud sea, brass airships, golden hour',
    wallTop: '#3a2f5e',
    wallBottom: '#1a1430',
    floorTop: '#4a3a5e',
    floorBottom: '#241a38',
    accent: '#ffd23f',
    accentDim: 'rgba(255,210,63,0.16)',
    ambient: 'clouds',
    skyGlow: 'rgba(255,190,90,0.22)',
  },
};
export const STAGE_IDS = Object.keys(STAGES);

// CPU difficulty ladder. reactionFrames: how stale the CPU's picture of the
// fight is. blockChance: how often it guards a readable attack. aggression:
// how much of its time it spends walking in and swinging. comboSkill: how
// often it strings a second and third hit. mistakeRate: random whiffs.
// parrySkill: how often it times a parry on a readable attack. throwSkill:
// how often it throws up close. juggleSkill: how often it follows a
// staggered foe with a juggle instead of letting them recover.
export const CPU_LEVELS = {
  recruit: {
    id: 'recruit', name: 'RECRUIT', reactionFrames: 15, blockChance: 0.22,
    aggression: 0.34, comboSkill: 0.18, superChance: 0.25, mistakeRate: 0.26,
    jumpChance: 0.05, parrySkill: 0.05, throwSkill: 0.08, juggleSkill: 0.1,
  },
  fighter: {
    id: 'fighter', name: 'FIGHTER', reactionFrames: 8, blockChance: 0.5,
    aggression: 0.56, comboSkill: 0.5, superChance: 0.6, mistakeRate: 0.12,
    jumpChance: 0.09, parrySkill: 0.3, throwSkill: 0.3, juggleSkill: 0.45,
  },
  champion: {
    id: 'champion', name: 'CHAMPION', reactionFrames: 3, blockChance: 0.82,
    aggression: 0.85, comboSkill: 0.9, superChance: 0.92, mistakeRate: 0.04,
    jumpChance: 0.13, parrySkill: 0.9, throwSkill: 0.8, juggleSkill: 0.95,
  },
};
export const CPU_LEVEL_IDS = Object.keys(CPU_LEVELS);

// Announcer callouts: short, loud, and only when the fight earns them.
export const CALLOUTS = {
  firstStrike: { title: 'FIRST STRIKE!', sub: 'first clean hit of the round' },
  finalRound: { title: 'FINAL ROUND', sub: 'winner takes the match' },
  danger: { title: 'DANGER!', sub: 'one hit from the fall' },
  comeback: { title: 'COMEBACK!', sub: 'from the brink — the lead changes hands' },
  parry: { title: 'PARRIED!', sub: 'timed guard — the attacker staggers' },
  throw: { title: 'THROWN!', sub: 'the grab beats the guard' },
  juggle: { title: 'JUGGLE!', sub: 'kept in the air — the combo lives on' },
};
