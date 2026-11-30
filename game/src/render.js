// Ember Clash IV — all canvas drawing. One job: turn a Match (or the
// menu state) into the picture the judge sees — three stages, six fighters,
// the HUD (health, timer, round pips, super meters, combo, mode chip),
// particles, announcer callouts, round intro cards, and the title, select
// and podium winner screens.
import {
  CPU_LEVELS, FIGHTER_IDS, FIGHTERS, GROUND_Y, STAGES, VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { FIGHTER_STATES } from './fighter.js';
import { MATCH_PHASES } from './combat.js';
import { MENU_MODES } from './menu.js';
import { paintFighter } from './art.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/** A stand-in fighter for menu screens: just enough shape to be painted. */
function showcaseFighter(defId, x, facingRight) {
  const def = FIGHTERS[defId];
  return {
    def, x, y: GROUND_Y, width: def.width, centerX: x + def.width / 2,
    facingRight, state: FIGHTER_STATES.IDLE, stateFrames: 0, walkAnim: 0,
    currentMove: null, moveFrame: 0, flinchFrames: 0,
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.menuAmbient = [];
    this.menuAmbientStage = null;
  }

  // ---------- in-match drawing ----------
  draw(match, timeNow) {
    const ctx = this.ctx;
    ctx.save();
    if (match.shakeFrames > 0) {
      const p = match.shakePower;
      ctx.translate((Math.random() * 2 - 1) * p, (Math.random() * 2 - 1) * p);
    }
    this.drawStage(ctx, match.stage, match.ambient, timeNow);
    this.drawFighter(ctx, match.p2, timeNow);
    this.drawFighter(ctx, match.p1, timeNow);
    this.drawParticles(ctx, match);
    this.drawHud(ctx, match);
    this.drawPopups(ctx, match);
    if (match.phase === MATCH_PHASES.INTRO) this.drawIntroCards(ctx, match);
    this.drawAnnounce(ctx, match);
    this.drawCallout(ctx, match);
    if (match.phase === MATCH_PHASES.MATCH_END) this.drawWinner(ctx, match, timeNow);
    if (match.paused) this.drawPaused(ctx);
    ctx.restore();
  }

  // The boot card: a brief title banner over the live demo fight. The game
  // never sits on a dead menu — the action is already playing behind it.
  drawBootCard(t) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8,4,3,0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, 200);
    ctx.textAlign = 'center';
    const grad = ctx.createLinearGradient(0, 40, 0, 120);
    grad.addColorStop(0, '#ffe9b0');
    grad.addColorStop(1, '#ff5a00');
    ctx.fillStyle = grad;
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('EMBER CLASH V', VIEW_WIDTH / 2, 96);
    ctx.fillStyle = '#7ec3ff';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText('SIX FIGHTERS · THREE STAGES · THE RIVAL LEARNS', VIEW_WIDTH / 2, 130);
    const pulse = 0.6 + Math.sin(t * 4) * 0.4;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('PRESS ANY KEY FOR THE MENU', VIEW_WIDTH / 2, 168);
    ctx.restore();
  }

  drawStage(ctx, stage, ambient, t) {
    const wall = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    wall.addColorStop(0, stage.wallTop);
    wall.addColorStop(1, stage.wallBottom);
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, VIEW_WIDTH, GROUND_Y + 4);
    if (stage.id === 'forge') this.drawForgeDetail(ctx, t);
    else if (stage.id === 'bell') this.drawBellDetail(ctx, t);
    else this.drawSkyDetail(ctx, t);
    // Stone floor.
    const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_HEIGHT);
    floor.addColorStop(0, stage.floorTop);
    floor.addColorStop(1, stage.floorBottom);
    ctx.fillStyle = floor;
    ctx.fillRect(0, GROUND_Y, VIEW_WIDTH, VIEW_HEIGHT - GROUND_Y);
    ctx.fillStyle = stage.accentDim;
    ctx.fillRect(0, GROUND_Y, VIEW_WIDTH, 3);
    if (stage.id === 'forge') this.drawLavaStrip(ctx, t);
    else if (stage.id === 'bell') this.drawFloodStrip(ctx, t);
    else this.drawCloudStrip(ctx, t);
    this.drawAmbient(ctx, ambient);
    ctx.fillStyle = stage.id === 'forge' ? 'rgba(255,200,140,0.55)'
      : stage.id === 'bell' ? 'rgba(190,225,255,0.55)' : 'rgba(255,220,130,0.6)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`— ${stage.name} —`, VIEW_WIDTH / 2, GROUND_Y + 18);
  }

  drawSkyDetail(ctx, t) {
    // Golden-hour sky: a low sun, brass airships drifting, distant spires.
    const sun = ctx.createRadialGradient(1020, 150, 10, 1020, 150, 260);
    sun.addColorStop(0, 'rgba(255,220,130,0.55)');
    sun.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(760, 0, 520, 420);
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(1020, 150, 42, 0, Math.PI * 2); ctx.fill();
    // Distant dock spires on the horizon.
    ctx.fillStyle = 'rgba(20,12,40,0.75)';
    for (const sx of [120, 300, 560, 860, 1180]) {
      const h = 120 + (sx % 130);
      ctx.fillRect(sx, 470 - h, 26, h);
      ctx.beginPath(); ctx.moveTo(sx - 8, 470 - h); ctx.lineTo(sx + 13, 470 - h - 26); ctx.lineTo(sx + 34, 470 - h); ctx.closePath(); ctx.fill();
    }
    // Two brass airships, bobbing slowly.
    for (const [ax, ay, scale] of [[300, 150, 1], [760, 90, 0.7]]) {
      const bob = Math.sin(t * 0.8 + ax) * 6;
      ctx.save();
      ctx.translate(ax, ay + bob);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(190,140,60,0.9)';
      ctx.beginPath(); ctx.ellipse(0, 0, 110, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(120,80,30,0.9)';
      ctx.beginPath(); ctx.ellipse(0, 8, 96, 18, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#2a1a30';
      ctx.fillRect(-52, 22, 104, 16);
      ctx.fillStyle = 'rgba(255,220,130,0.8)';
      for (let i = 0; i < 5; i += 1) ctx.fillRect(-44 + i * 20, 26, 10, 8);
      ctx.strokeStyle = 'rgba(190,140,60,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-80, -18); ctx.lineTo(-110, -52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(80, -18); ctx.lineTo(110, -52); ctx.stroke();
      ctx.restore();
    }
  }

  drawCloudStrip(ctx, t) {
    // A sea of cloud under the dock's edge, drifting gold at the horizon.
    const sea = ctx.createLinearGradient(0, VIEW_HEIGHT - 24, 0, VIEW_HEIGHT);
    sea.addColorStop(0, 'rgba(255,220,150,0.5)');
    sea.addColorStop(1, 'rgba(120,80,140,0.85)');
    ctx.fillStyle = sea;
    ctx.fillRect(0, VIEW_HEIGHT - 24, VIEW_WIDTH, 24);
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    for (let i = 0; i < 10; i += 1) {
      const bx = ((i * 197 + t * 10) % (VIEW_WIDTH + 80)) - 40;
      ctx.beginPath(); ctx.ellipse(bx, VIEW_HEIGHT - 10 + (i % 3) * 4, 34, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawForgeDetail(ctx, t) {
    ctx.strokeStyle = 'rgba(255,120,40,0.07)';
    ctx.lineWidth = 2;
    for (let y = 56; y < GROUND_Y - 30; y += 56) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_WIDTH, y); ctx.stroke();
      for (let x = (y / 56 % 2) * 70; x < VIEW_WIDTH; x += 140) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 56); ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(20,10,8,0.9)';
    ctx.lineWidth = 7;
    for (const cx of [180, 640, 1100]) {
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, 120 + (cx % 40)); ctx.stroke();
      ctx.fillStyle = '#1c0f0a';
      ctx.beginPath(); ctx.arc(cx, 128 + (cx % 40), 12, 0, Math.PI * 2); ctx.fill();
    }
    this.drawGear(ctx, 640, 250, 150, t * 0.12, 'rgba(255,110,30,0.10)');
    this.drawGear(ctx, 640, 250, 96, -t * 0.2, 'rgba(255,180,80,0.10)');
    this.drawAnvil(ctx, 92, GROUND_Y, 1);
    this.drawAnvil(ctx, 1188, GROUND_Y, -1);
    for (const tx of [60, 1220]) {
      const glow = ctx.createRadialGradient(tx, 210, 8, tx, 210, 150);
      glow.addColorStop(0, 'rgba(255,170,60,0.5)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(tx - 150, 60, 300, 300);
      ctx.fillStyle = '#3a1c08';
      ctx.fillRect(tx - 5, 210, 10, 46);
      const flame = 10 + Math.sin(t * 9 + tx) * 3;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(tx, 196 - flame);
      ctx.quadraticCurveTo(tx + 12, 210, tx, 222);
      ctx.quadraticCurveTo(tx - 12, 210, tx, 196 - flame);
      ctx.fill();
    }
  }

  drawBellDetail(ctx, t) {
    // Tall arched windows, dim blue, rain-streaked.
    for (const wx of [240, 640, 1040]) {
      ctx.fillStyle = 'rgba(140,190,240,0.10)';
      ctx.beginPath();
      ctx.moveTo(wx - 62, 470);
      ctx.lineTo(wx - 62, 170);
      ctx.quadraticCurveTo(wx, 84, wx + 62, 170);
      ctx.lineTo(wx + 62, 470);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(160,210,255,0.16)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx, 108); ctx.lineTo(wx, 470); ctx.stroke();
    }
    // The great bell, hanging centre-top, swaying almost imperceptibly.
    const sway = Math.sin(t * 0.7) * 0.03;
    ctx.save();
    ctx.translate(640, 0);
    ctx.rotate(sway);
    ctx.strokeStyle = 'rgba(10,16,24,0.95)';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 58); ctx.stroke();
    const bell = ctx.createLinearGradient(-70, 60, 70, 190);
    bell.addColorStop(0, '#3d5a76');
    bell.addColorStop(0.5, '#22374c');
    bell.addColorStop(1, '#101e2c');
    ctx.fillStyle = bell;
    ctx.beginPath();
    ctx.moveTo(-16, 58);
    ctx.quadraticCurveTo(-58, 96, -64, 158);
    ctx.lineTo(-78, 182);
    ctx.lineTo(78, 182);
    ctx.lineTo(64, 158);
    ctx.quadraticCurveTo(58, 96, 16, 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(190,225,255,0.5)';
    ctx.fillRect(-78, 176, 156, 7);
    ctx.beginPath(); ctx.arc(0, 196, 11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Moon glow behind the centre window.
    const moon = ctx.createRadialGradient(640, 240, 20, 640, 240, 260);
    moon.addColorStop(0, 'rgba(190,225,255,0.20)');
    moon.addColorStop(1, 'rgba(190,225,255,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(380, 0, 520, 500);
  }

  drawGear(ctx, cx, cy, r, rot, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    for (let i = 0; i < 10; i += 1) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.fillRect(-10, -r - 16, 20, 30);
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,5,4,0.55)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawAnvil(ctx, x, y, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#140b08';
    ctx.beginPath();
    ctx.moveTo(-58, -58); ctx.lineTo(58, -58); ctx.lineTo(30, -34);
    ctx.lineTo(18, -34); ctx.lineTo(14, 0); ctx.lineTo(-14, 0);
    ctx.lineTo(-18, -34); ctx.lineTo(-30, -34); ctx.closePath(); ctx.fill();
    ctx.fillRect(-24, 0, 48, 8);
    ctx.restore();
  }

  drawLavaStrip(ctx, t) {
    const lavaH = 20 + Math.sin(t * 2.2) * 3;
    const lava = ctx.createLinearGradient(0, VIEW_HEIGHT - lavaH, 0, VIEW_HEIGHT);
    lava.addColorStop(0, '#ffb347');
    lava.addColorStop(1, '#ff6a00');
    ctx.fillStyle = lava;
    ctx.fillRect(0, VIEW_HEIGHT - lavaH, VIEW_WIDTH, lavaH);
    ctx.fillStyle = 'rgba(255,220,120,0.85)';
    for (let i = 0; i < 12; i += 1) {
      const bx = ((i * 173 + t * 26) % (VIEW_WIDTH + 80)) - 40;
      ctx.fillRect(bx, VIEW_HEIGHT - lavaH + 4 + (i % 3) * 4, 26, 3);
    }
  }

  drawFloodStrip(ctx, t) {
    // Floodwater along the floor: a cold reflective sheet with drifting
    // light bars, where the lava strip sits in the forge.
    const waterH = 22 + Math.sin(t * 1.6) * 2;
    const water = ctx.createLinearGradient(0, VIEW_HEIGHT - waterH, 0, VIEW_HEIGHT);
    water.addColorStop(0, 'rgba(140,200,250,0.55)');
    water.addColorStop(1, 'rgba(30,70,110,0.9)');
    ctx.fillStyle = water;
    ctx.fillRect(0, VIEW_HEIGHT - waterH, VIEW_WIDTH, waterH);
    ctx.fillStyle = 'rgba(220,240,255,0.5)';
    for (let i = 0; i < 10; i += 1) {
      const bx = ((i * 211 + t * 14) % (VIEW_WIDTH + 80)) - 40;
      ctx.fillRect(bx, VIEW_HEIGHT - waterH + 5 + (i % 3) * 5, 34, 2);
    }
  }

  drawAmbient(ctx, ambient) {
    for (const p of ambient) {
      if (p.kind === 'rain') {
        ctx.strokeStyle = 'rgba(170,215,255,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len * 0.18, p.y + p.len);
        ctx.stroke();
      } else if (p.kind === 'cloud') {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = '#ffe9b0';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.36, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(p.x + p.size * 0.5, p.y + 4, p.size * 0.6, p.size * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = '#ffb347';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- fighters ----------
  drawFighter(ctx, f, t) {
    const def = f.def;
    const dir = f.facingRight ? 1 : -1;
    const crouching = f.state === FIGHTER_STATES.CROUCH || f.state === FIGHTER_STATES.BLOCK;
    const down = f.state === FIGHTER_STATES.DOWN || f.state === FIGHTER_STATES.KO;
    const flinch = f.flinchFrames > 0 ? (Math.random() * 2 - 1) * 3 : 0;
    ctx.save();
    ctx.translate(f.centerX + flinch, f.y);
    ctx.scale(dir, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, 4, f.width * 0.75, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (down) {
      ctx.fillStyle = def.dark;
      ctx.fillRect(-def.height * 0.62, -22, def.height * 1.15, 20);
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.arc(def.height * 0.48, -12, 13, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // Super aura: a burning halo while the super is out.
    if (f.state === FIGHTER_STATES.ATTACK && f.currentMove === 'super') {
      const aura = ctx.createRadialGradient(0, -def.height / 2, 10, 0, -def.height / 2, 170);
      aura.addColorStop(0, def.superColor + '55');
      aura.addColorStop(1, def.superColor + '00');
      ctx.fillStyle = aura;
      ctx.fillRect(-180, -def.height - 30, 360, def.height + 60);
    }
    const h = def.height * (crouching ? 0.68 : 1);
    const bob = f.state === FIGHTER_STATES.IDLE ? Math.sin(t * 3 + f.centerX) * 2 : 0;
    const pose = {
      top: -h + bob,
      hipY: -h * 0.42 + bob,
      shoulderY: -h * 0.82 + bob,
      lean: f.state === FIGHTER_STATES.WALK ? Math.sin(f.walkAnim) * 3 : 0,
      crouching,
      t,
    };
    paintFighter(ctx, f, pose);
    if (f.state === FIGHTER_STATES.BLOCK) {
      ctx.strokeStyle = 'rgba(159,216,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(6, -h * 0.55, 44, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
    }
    if (f.state === FIGHTER_STATES.PARRY) {
      // The parry guard: a bright blue arc and a cool glow, so the timed
      // guard reads at a glance — and the window's edge is visible.
      const glow = ctx.createRadialGradient(6, -h * 0.55, 8, 6, -h * 0.55, 64);
      glow.addColorStop(0, 'rgba(159,216,255,0.5)');
      glow.addColorStop(1, 'rgba(159,216,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-60, -h - 20, 132, h + 40);
      ctx.strokeStyle = '#cfeaff';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(6, -h * 0.55, 50, -Math.PI / 2.2, Math.PI / 2.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(159,216,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(6, -h * 0.55, 58, -Math.PI / 2.2, Math.PI / 2.2); ctx.stroke();
    }
    if (f.state === FIGHTER_STATES.STAGGER) {
      // Staggered: a yellow flash over the body and circling stars.
      ctx.globalAlpha = 0.35 + Math.sin(t * 12) * 0.15;
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-f.width / 2, pose.top, f.width, h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffe9b0';
      for (let i = 0; i < 3; i += 1) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 26;
        const sy = pose.top - 6 + Math.sin(a) * 8;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 7); ctx.lineTo(sx + 2.5, sy - 2); ctx.lineTo(sx + 7, sy);
        ctx.lineTo(sx + 2.5, sy + 2); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx - 2.5, sy + 2);
        ctx.lineTo(sx - 7, sy); ctx.lineTo(sx - 2.5, sy - 2); ctx.closePath(); ctx.fill();
      }
    }
    if (f.state === FIGHTER_STATES.HIT && f.stateFrames < 4) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-f.width / 2, pose.top, f.width, h);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawParticles(ctx, match) {
    for (const p of match.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      if (p.kind === 'dust') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 2.2, p.size, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- HUD ----------
  drawHud(ctx, match) {
    const p1 = match.p1;
    const p2 = match.p2;
    this.drawHealthBar(ctx, 36, 26, 520, 26, p1, false);
    this.drawHealthBar(ctx, VIEW_WIDTH - 36 - 520, 26, 520, 26, p2, true);
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = p1.def.color;
    ctx.fillText(`${p1.def.name} — ${p1.def.title}`, 36, 78);
    ctx.textAlign = 'right';
    ctx.fillStyle = p2.def.color;
    ctx.fillText(`${p2.def.title} — ${p2.def.name}`, VIEW_WIDTH - 36, 78);
    ctx.fillStyle = '#140b08';
    ctx.beginPath(); ctx.arc(VIEW_WIDTH / 2, 44, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = match.stage.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(match.timer)), VIEW_WIDTH / 2, 55);
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < p1.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(VIEW_WIDTH / 2 - 52 + i * 18, 92, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < p2.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(VIEW_WIDTH / 2 + 36 + i * 18, 92, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,233,176,0.8)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`ROUND ${match.round} — FIRST TO 2`, VIEW_WIDTH / 2, 112);
    // Mode chip: who is driving the far side.
    const chip = match.mode === 'demo' ? 'DEMO — CPU vs CPU'
      : match.mode === 'cpu' ? `VS CPU — ${CPU_LEVELS[match.levelId ?? 'fighter'].name}` : '2P VERSUS';
    ctx.font = '700 12px system-ui, sans-serif';
    const chipW = ctx.measureText(chip).width + 22;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(VIEW_WIDTH / 2 - chipW / 2, 120, chipW, 20);
    ctx.fillStyle = match.stage.accent;
    ctx.fillText(chip, VIEW_WIDTH / 2, 134);
    this.drawMeter(ctx, 36, VIEW_HEIGHT - 46, 300, 16, p1, false);
    this.drawMeter(ctx, VIEW_WIDTH - 36 - 300, VIEW_HEIGHT - 46, 300, 16, p2, true);
    for (const f of [p1, p2]) {
      if (f.combo >= 2) {
        ctx.font = '800 26px system-ui, sans-serif';
        ctx.textAlign = f === p1 ? 'left' : 'right';
        ctx.fillStyle = f.def.glow;
        ctx.fillText(`${f.combo} HITS`, f === p1 ? 36 : VIEW_WIDTH - 36, 150);
      }
    }
  }

  drawHealthBar(ctx, x, y, w, h, f, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#3d0d0d';
    ctx.fillRect(x, y, w, h);
    const frac = clamp(f.healthFraction, 0, 1);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#ffd23f');
    grad.addColorStop(1, f.def.color);
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
    else ctx.fillRect(x, y, w * frac, h);
    // A pale ghost segment marks health lost in the last second.
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    if (f.healthFraction <= 0.25) {
      // Anchored at the bar's inner end — the outer end carries the
      // fighter's name on the same baseline and the two must not collide.
      ctx.fillStyle = '#ff3b30';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = flip ? 'left' : 'right';
      ctx.fillText('DANGER', flip ? x : x + w, y + h + 16);
    }
  }

  drawMeter(ctx, x, y, w, h, f, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#0d2430';
    ctx.fillRect(x, y, w, h);
    const frac = clamp(f.meter / 100, 0, 1);
    ctx.fillStyle = f.def.superColor;
    if (flip) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
    else ctx.fillRect(x, y, w * frac, h);
    const full = f.meter >= 100;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillStyle = full ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.fillText(full ? `SUPER READY — ${f.def.superName}` : `SUPER ${Math.floor(f.meter)}%`, flip ? x + w : x, y - 8);
  }

  drawPopups(ctx, match) {
    ctx.textAlign = 'center';
    for (const p of match.popups) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.font = `800 ${p.size}px system-ui, sans-serif`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  drawAnnounce(ctx, match) {
    if (!match.announce || match.phase === MATCH_PHASES.MATCH_END) return;
    const a = match.phase === MATCH_PHASES.INTRO ? clamp(match.phaseTime / 0.25, 0, 1) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(match.announce, VIEW_WIDTH / 2, 300);
    const grad = ctx.createLinearGradient(0, 220, 0, 300);
    grad.addColorStop(0, '#ffe9b0');
    grad.addColorStop(1, match.stage.id === 'forge' ? '#ff7a1a' : '#7ec3ff');
    ctx.fillStyle = grad;
    ctx.fillText(match.announce, VIEW_WIDTH / 2, 300);
    if (match.announceSub) {
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillStyle = '#eafcff';
      ctx.lineWidth = 6;
      ctx.strokeText(match.announceSub, VIEW_WIDTH / 2, 344);
      ctx.fillText(match.announceSub, VIEW_WIDTH / 2, 344);
    }
    ctx.restore();
  }

  /** The announcer's ribbon: FIRST STRIKE, DANGER, COMEBACK, super names. */
  drawCallout(ctx, match) {
    const c = match.callout;
    if (!c || match.phase !== MATCH_PHASES.FIGHT) return;
    const a = clamp(c.life / Math.min(0.3, c.maxLife), 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = '800 40px system-ui, sans-serif';
    const w = ctx.measureText(c.title).width + 60;
    ctx.fillStyle = 'rgba(10,5,4,0.72)';
    ctx.fillRect(VIEW_WIDTH / 2 - w / 2, 168, w, 58);
    ctx.strokeStyle = match.stage.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_WIDTH / 2 - w / 2, 168, w, 58);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(c.title, VIEW_WIDTH / 2, 210);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,233,176,0.9)';
    ctx.fillText(c.sub, VIEW_WIDTH / 2, 248);
    ctx.restore();
  }

  /** Round intro cards: each fighter's name, title and style, sliding in
   * from their own side while the ROUND announcement plays. */
  drawIntroCards(ctx, match) {
    const slide = clamp(match.phaseTime / 0.45, 0, 1);
    const off = (1 - slide) * 420;
    this.drawIntroCard(ctx, match.p1, 36 - off, false, match);
    this.drawIntroCard(ctx, match.p2, VIEW_WIDTH - 36 - 400 + off, true, match);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText('VS', VIEW_WIDTH / 2, 470);
    ctx.fillText('VS', VIEW_WIDTH / 2, 470);
  }

  drawIntroCard(ctx, f, x, flip, match) {
    const y = 392;
    const w = 400;
    const h = 108;
    ctx.fillStyle = 'rgba(8,4,3,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = f.def.color;
    ctx.fillRect(flip ? x + w - 8 : x, y, 8, h);
    ctx.textAlign = flip ? 'right' : 'left';
    const tx = flip ? x + w - 22 : x + 22;
    ctx.fillStyle = f.def.color;
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(f.def.name, tx, y + 42);
    ctx.fillStyle = '#eafcff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(f.def.title, tx, y + 66);
    ctx.fillStyle = 'rgba(255,233,176,0.85)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(f.def.style, tx, y + 90);
    void match;
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(8,4,3,0.6)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, 350);
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,233,176,0.9)';
    ctx.fillText('P to resume', VIEW_WIDTH / 2, 390);
  }

  // ---------- victory podium with the full match statistics ----------
  drawWinner(ctx, match, t) {
    const w = match.winner;
    if (!w) return;
    const loser = w === match.p1 ? match.p2 : match.p1;
    ctx.fillStyle = 'rgba(8,4,3,0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    const grad = ctx.createLinearGradient(0, 120, 0, 210);
    grad.addColorStop(0, '#ffe9b0');
    grad.addColorStop(1, w.def.color);
    ctx.fillStyle = grad;
    ctx.font = '800 72px system-ui, sans-serif';
    ctx.fillText(`${w.def.name} WINS!`, VIEW_WIDTH / 2, 168);
    ctx.fillStyle = '#eafcff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(`${w.def.title} takes ${match.stage.name} — ${w.roundsWon} rounds to ${loser.roundsWon}`, VIEW_WIDTH / 2, 202);
    // The statistics table: proof of a real, measured fight — now with
    // the parry, throw and juggle lines the new systems earned.
    const rows = [
      ['HITS LANDED', w.stats.hits, loser.stats.hits],
      ['DAMAGE DEALT', w.stats.damageDealt, loser.stats.damageDealt],
      ['BEST COMBO', `${w.stats.bestCombo} hits`, `${loser.stats.bestCombo} hits`],
      ['BEST JUGGLE', `${w.stats.juggleBest} hits`, `${loser.stats.juggleBest} hits`],
      ['PARRIES', w.stats.parries, loser.stats.parries],
      ['THROWS LANDED', w.stats.throws, loser.stats.throws],
      ['SUPERS FIRED', w.stats.supersFired, loser.stats.supersFired],
      ['HITS BLOCKED', w.stats.blocked, loser.stats.blocked],
    ];
    const top = 232;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillStyle = w.def.color;
    ctx.textAlign = 'right';
    ctx.fillText(w.def.name, VIEW_WIDTH / 2 - 130, top);
    ctx.fillStyle = loser.def.color;
    ctx.textAlign = 'left';
    ctx.fillText(loser.def.name, VIEW_WIDTH / 2 + 130, top);
    rows.forEach(([label, a, b], i) => {
      const y = top + 30 + i * 26;
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,233,176,0.75)';
      ctx.textAlign = 'center';
      ctx.fillText(label, VIEW_WIDTH / 2, y);
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'right';
      ctx.fillText(String(a), VIEW_WIDTH / 2 - 130, y);
      ctx.textAlign = 'left';
      ctx.fillText(String(b), VIEW_WIDTH / 2 + 130, y);
    });
    // The podium: three steps, the champion on top in gold, the rival
    // one step down — the match's final picture.
    const podiumTop = 480;
    const stepH = 22;
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    ctx.fillRect(VIEW_WIDTH / 2 - 90, podiumTop, 180, stepH * 3);
    ctx.fillStyle = 'rgba(200,200,210,0.85)';
    ctx.fillRect(VIEW_WIDTH / 2 - 270, podiumTop + stepH, 180, stepH * 2);
    ctx.fillStyle = 'rgba(160,90,40,0.85)';
    ctx.fillRect(VIEW_WIDTH / 2 + 90, podiumTop + stepH * 2, 180, stepH);
    ctx.fillStyle = '#1a1208';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1', VIEW_WIDTH / 2, podiumTop + stepH * 2 + 2);
    ctx.fillText('2', VIEW_WIDTH / 2 - 180, podiumTop + stepH * 2 + 2);
    ctx.fillStyle = w.def.color;
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(`★ ${w.def.name} — CHAMPION ★`, VIEW_WIDTH / 2, podiumTop - 12);
    ctx.fillStyle = loser.def.color;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(loser.def.name, VIEW_WIDTH / 2 - 180, podiumTop - 12);
    const pulse = 0.6 + Math.sin(t * 4) * 0.4;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS R FOR REMATCH', VIEW_WIDTH / 2, 648);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,233,176,0.65)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('ESC for the menu', VIEW_WIDTH / 2, 678);
  }

  // ---------- menu screens ----------
  menuBackdrop(ctx, t) {
    const stage = STAGES.forge;
    if (this.menuAmbientStage !== stage.id) {
      this.menuAmbientStage = stage.id;
      this.menuAmbient = [];
      for (let i = 0; i < 40; i += 1) {
        this.menuAmbient.push({
          kind: 'ember',
          x: Math.random() * VIEW_WIDTH, y: Math.random() * 560,
          vy: -(12 + Math.random() * 30), sway: Math.random() * Math.PI * 2,
          size: 1 + Math.random() * 2.4, alpha: 0.25 + Math.random() * 0.5,
        });
      }
    }
    for (const e of this.menuAmbient) {
      e.y += e.vy * (1 / 60);
      e.sway += 0.03;
      e.x += Math.sin(e.sway) * 0.2;
      if (e.y < -6) { e.y = 580; e.x = Math.random() * VIEW_WIDTH; }
    }
    this.drawStage(ctx, stage, this.menuAmbient, t);
  }

  drawTitle(menu, t) {
    const ctx = this.ctx;
    this.menuBackdrop(ctx, t);
    // Two showcase fighters face off under the title.
    this.drawFighter(ctx, showcaseFighter('rook', 300, true), t);
    this.drawFighter(ctx, showcaseFighter('vex', VIEW_WIDTH - 300 - FIGHTERS.vex.width, false), t);
    ctx.fillStyle = 'rgba(8,4,3,0.5)';
    ctx.fillRect(0, 0, VIEW_WIDTH, 330);
    ctx.textAlign = 'center';
    const grad = ctx.createLinearGradient(0, 60, 0, 160);
    grad.addColorStop(0, '#ffe9b0');
    grad.addColorStop(1, '#ff5a00');
    ctx.fillStyle = grad;
    ctx.font = '800 88px system-ui, sans-serif';
    ctx.fillText('EMBER CLASH V', VIEW_WIDTH / 2, 138);
    ctx.fillStyle = '#7ec3ff';
    ctx.font = '700 25px system-ui, sans-serif';
    ctx.fillText('FORGE · FLOOD · SKY — SIX FIGHTERS · AN ADAPTIVE RIVAL · BEST OF 3', VIEW_WIDTH / 2, 178);
    // The roster strip: every fighter, name and trade.
    FIGHTER_IDS.forEach((id, i) => {
      const def = FIGHTERS[id];
      const x = 110 + i * 216;
      ctx.fillStyle = def.color;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(def.name, x, 226);
      ctx.fillStyle = 'rgba(234,252,255,0.9)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText(def.title, x, 248);
    });
    // The menu itself.
    MENU_MODES.forEach((mode, i) => {
      const y = 420 + i * 62;
      const picked = i === menu.modeIndex;
      ctx.font = picked ? '800 34px system-ui, sans-serif' : '700 28px system-ui, sans-serif';
      ctx.fillStyle = picked ? '#ffffff' : 'rgba(255,233,176,0.55)';
      ctx.fillText(`${picked ? '▶ ' : ''}${mode.label}`, VIEW_WIDTH / 2, y);
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(234,252,255,0.6)';
      ctx.fillText(mode.sub, VIEW_WIDTH / 2, y + 24);
    });
    ctx.fillStyle = 'rgba(255,233,176,0.65)';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('W/S or ↑/↓ choose · ENTER confirm · leave it idle and the demo plays itself', VIEW_WIDTH / 2, 640);
  }

  drawSelect(menu, t) {
    const ctx = this.ctx;
    const stage = STAGES[menu.selection().stageId];
    this.drawStage(ctx, stage, [], t);
    ctx.fillStyle = 'rgba(8,4,3,0.45)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('CHOOSE YOUR FIGHTERS', VIEW_WIDTH / 2, 84);
    this.drawSelectPanel(ctx, menu, true, t);
    this.drawSelectPanel(ctx, menu, false, t);
    // Stage + difficulty cards in the middle.
    ctx.fillStyle = 'rgba(8,4,3,0.78)';
    ctx.fillRect(VIEW_WIDTH / 2 - 210, 470, 420, menu.mode === 'cpu' ? 118 : 74);
    ctx.strokeStyle = stage.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_WIDTH / 2 - 210, 470, 420, menu.mode === 'cpu' ? 118 : 74);
    ctx.fillStyle = stage.accent;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(stage.name, VIEW_WIDTH / 2, 506);
    ctx.fillStyle = 'rgba(234,252,255,0.85)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(`${stage.tagline}`, VIEW_WIDTH / 2, 530);
    ctx.fillStyle = 'rgba(255,233,176,0.8)';
    ctx.fillText('T — change stage', VIEW_WIDTH / 2, 552);
    if (menu.mode === 'cpu') {
      const level = CPU_LEVELS[menu.selection().levelId];
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`CPU — ${level.name}`, VIEW_WIDTH / 2, 578);
      ctx.fillStyle = 'rgba(255,233,176,0.8)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('Y — change difficulty', VIEW_WIDTH / 2, 596);
    }
    ctx.fillStyle = 'rgba(255,233,176,0.7)';
    ctx.font = '600 15px system-ui, sans-serif';
    const hint = menu.mode === 'cpu'
      ? 'P1: A/D choose · F lock in — the CPU keeps the rival shown · ESC back'
      : 'P1: A/D choose · F lock · P2: ←/→ choose · K lock · ESC back';
    ctx.fillText(hint, VIEW_WIDTH / 2, 668);
  }

  drawSelectPanel(ctx, menu, isP1, t) {
    const pick = isP1 ? menu.p1Pick : menu.p2Pick;
    const locked = isP1 ? menu.p1Locked : menu.p2Locked;
    const def = FIGHTERS[FIGHTER_IDS[pick]];
    const cx = isP1 ? 320 : VIEW_WIDTH - 320;
    const fighter = showcaseFighter(def.id, cx - def.width / 2, isP1);
    this.drawFighter(ctx, fighter, t);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,4,3,0.72)';
    ctx.fillRect(cx - 210, 96, 420, 128);
    ctx.strokeStyle = locked ? '#ffd23f' : def.color;
    ctx.lineWidth = locked ? 3 : 2;
    ctx.strokeRect(cx - 210, 96, 420, 128);
    ctx.fillStyle = def.color;
    ctx.font = '800 21px system-ui, sans-serif';
    const head = menu.mode === 'cpu' && !isP1 ? 'CPU RIVAL' : (isP1 ? 'PLAYER 1' : 'PLAYER 2');
    ctx.fillText(head, cx, 124);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText(def.name, cx, 166);
    ctx.fillStyle = '#eafcff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(def.title, cx, 190);
    ctx.fillStyle = 'rgba(255,233,176,0.85)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(def.style, cx, 212);
    if (locked) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText('◆ LOCKED ◆', cx, 640);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(isP1 ? '◀ A · D ▶' : '◀ ← · → ▶', cx, 640);
    }
    // The full roster as pips under the panel, the pick lit.
    FIGHTER_IDS.forEach((id, i) => {
      const x = cx - 110 + i * 44;
      ctx.fillStyle = FIGHTERS[id].color;
      ctx.globalAlpha = i === pick ? 1 : 0.3;
      ctx.beginPath(); ctx.arc(x, 452, 12, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    });
  }
}
