# Ember Clash V — Forge, Flood & Sky

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/labibhanafi/best-two-player-fighting-game-20261129-entry-v5/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/labibhanafi/best-two-player-fighting-game-20261129-entry-v5/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game for the make.fun bounty
**best-two-player-fighting-game-20261129-1200** — the fifth Ember Clash.
Everything the fourth entry did, rebuilt around the one thing it could
not do: **learn**. The Champion CPU in Ember Clash V is an adaptive
rival that studies you inside the match and changes how it fights.

**Six fighters** — Kora the Ember Smith (hammer), Sable the Gale Dancer
(twin blades), Ghor the Ash Brute (iron gauntlets, heavy throws), Zia
the Storm Lancer (spear), Rook the Iron Bulwark (tower shield, the most
health, the hardest throws) and Vex the Storm Siren (chain whip) — on
**three stages**: the volcanic Twin Forge, the rain-drowned bell tower
(the Drowned Bell) and the floating Sky Docks.

## How to play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step, no files outside
`game/` — every asset is drawn and synthesized locally, so the game
boots identically on a cold cache, offline, under any harness.

**The game opens on a fight, not a menu.** Loading the page starts a
live demo match at once, action visible within ~2 seconds (verified
under a 4x CPU throttle). The title is a brief banner over the action;
any key hands the game to the menu. And the demo is now a **directed
show**: an attract director programmes the acts — marquee pairings
first, then the whole roster across all three stages — stages a SUPER
comeback moment inside every act, and cuts any act that runs long, so
any thirty seconds a watcher sees is varied and heading for a climax.

- **Menu** — W/S or ↑/↓ choose, Enter confirm: **2P VERSUS**, **VS CPU**
  (three difficulties: Recruit, Fighter, Champion) or **DEMO**.
- **Select** — P1: A/D choose, F lock · P2: ←/→ choose, K lock · T
  changes the stage · Y changes the CPU difficulty.
- **P1** — A/D move · W jump · S crouch & block · F jab · G heavy ·
  V low sweep · B overhead · H SUPER (full meter) · **T parry** ·
  **C throw** · double-tap A/D dash
- **P2** — ←/→ move · ↑ jump · ↓ crouch & block · K jab · L heavy ·
  , low sweep · . overhead · / SUPER · **; parry** · **' throw** ·
  double-tap ←/→ dash

## The fight

- **Best of 3**, 60-second rounds, first to 2 round wins.
- **Six moves per fighter**: jab, heavy, low sweep (beats a standing
  block), overhead (beats a crouch block), a meter-burning **SUPER**,
  and a **THROW** — close-range, unblockable, beats block and parry,
  loses to a swing already out. A timed **PARRY** catches a mid/high
  swing and staggers the attacker; a staggered foe **JUGGLES** (the
  juggle window was widened this version, so juggles are a sight, not
  a secret).
- **The adaptive rival** (VS CPU, Champion — and the demo's champion
  side): it keeps a decaying model of its opponent — which moves you
  lean on, how much you guard, crouch-guard or reach for a parry — and
  bends its reads to the counters: it parries the move you spam, throws
  the foe who turtles, sweeps the stand-guard and overheads the
  crouch-guard. It watches itself too: a strike it has thrown twice
  running gets benched, so its offence never settles into a rhythm.
  And it escalates — reactions sharpen and mistakes thin out round by
  round, and the final round is its sharpest.
- **Proof, not promises**: head-to-head on this engine, the adaptive
  Champion beat the previous version's Champion brain **116–64 over
  180 matches (64.4%)**, winning the mirror with **every** fighter.
  The full six-fighter round-robin was rebalanced from data until the
  roster tightened (win shares 39–71%, Ghor rebuilt as a heavy-throw
  threat, the spear and the whip reined in). All measured matrices
  live in `game/balance.json`.
- **Feel, amplified**: hit-stop now scales with the damage that landed,
  every clean hit kicks the camera in proportion to the hurt, chip
  damage still trembles the frame, and the killing blow gets a long
  slow-motion and the biggest shake — the juice watches the fight from
  outside the engine, so the simulation underneath stays honest.
- **Hardened against the harness**: a watchdog timer keeps the demo
  simulating and rendering even if `requestAnimationFrame` is throttled
  to zero; a global error log catches subsystem failures (sound,
  particles, AI) and the match plays on; a pause in demo mode resumes
  itself after ~4 seconds; audio initialisation is fully guarded, so
  the game is identical with the sound dead. All of it is exercised by
  an automated CDP play-test suite with zero console errors.
- **An announcer that watches the fight**: FIRST STRIKE, DANGER,
  COMEBACK, PARRIED!, THROWN! and JUGGLE! callouts, damage numbers,
  combo counters, and a victory **podium** with full match statistics.
- Sound is synthesized live with WebAudio — no audio files.

## Layout

- `game/index.html` — the page, canvas and mouse buttons
- `game/src/config.js` — constants, the roster (rebalanced for v5),
  the move table, three stages, the CPU difficulty ladder, callouts
- `game/src/input.js` — keyboard state, edge presses, double-tap dashes
- `game/src/fighter.js` — one fighter's state machine, hitboxes, parry
  and stagger, the widened juggle window, statistics
- `game/src/combat.js` — the match: hits, blocks, parries, throws,
  juggles, combos, meter, rounds, KO, particles, callouts
- `game/src/cpu.js` — the classic CPU brain (Recruit/Fighter, and the
  Champion body the adaptive rival builds on)
- `game/src/adaptive.js` — **the adaptive rival**: opponent modelling,
  counter-picking, anti-predictability, round escalation
- `game/src/director.js` — **the attract director**: the demo show's
  programme — rotation, climax staging, act cuts
- `game/src/juice.js` — **the match juice**: damage-scaled hit-stop,
  screen shake and KO slow-motion
- `game/src/menu.js` — the title menu, select screen and attract timer
- `game/src/art.js` — the six fighters' bodies, painted move by move
- `game/src/render.js` — three stages, the HUD, the screens, the podium
- `game/src/audio.js` — WebAudio sound effects (fully guarded init)
- `game/src/shots.js` — staged screenshot scenes (real games, scripted)
- `game/src/main.js` — the game loop and screen flow, hardened: rAF
  watchdog, error log, demo pause auto-resume
- `game/balance.json` — measured self-play: v5 adaptive Champion vs
  the v4 Champion brain (180 matches) and the v5 full round-robin
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json` via `vendor/makefun-game.ts`)
- `screenshots/` — 4 real renders: cover (Rook vs Vex on the Sky
  Docks), super (Vex's Siren Tempest), parry (Rook parries Ghor's
  heavy), and a finished VS CPU match on the podium

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

More from this entrant: https://make.fun/r/3t7y0djc
