// One fighter: actions, movement, jumping, footsteps, ribbons, health, guard and hits.
import { GROUND, SC, PI, L, STAGE, MIN_GAP, WALK_FWD, WALK_BACK, ACCEL, time, clamp } from "./config.js";
import { STANCE, FOOT, BASE, MOVES, P, sampleMove, lerpPose, solve, lowestY, strikeAt } from "./rig.js";

export const MAX_HP = 100, MAX_GUARD = 100, MAX_SP = 100;
const GRAVITY = 2200, JUMP_V = 720, JUMP_VX = 210;
const BLEND = 0.1;             // s to blend out of a finished move
const BUFFER = 0.32;           // s a button press waits for the fighter to be free
const COMBO_GAP = 0.3;         // s after a punch ends in which the next punch still chains
const ROLL_COOLDOWN = 1.0;
export const TRAIL_LIFE = 0.13; // s a strike streak lasts
const GUARD_COST = 3, CHIP = 0.2, GUARD_REGEN = 30, GUARD_REGEN_DELAY = 0.6, GUARD_MIN = 25;
// The gold meter fills by this much per point of damage: landing a hit, taking one, and blocking.
const SP_HIT = 1.4, SP_HURT = 1.1, SP_BLOCKED = 0.5, SP_BLOCK = 0.7;
/** Moves in which the fighter slides from a hit instead of walking. */
const KNOCKBACK = new Set(["hitHigh", "hitGut", "blockHit", "stagger", "knockdown", "ko"]);

const STAND = P("guard"), CROUCH = P("crouch"), BLOCK = P("block"), JUMP_TUCK = P("jumpTuck"), JUMP_STRETCH = P("jumpStretch");

export function makeFighter(id, x, ch, sign) {
  const f = { id, home: x, phase: Math.random() * 6 };
  setCharacter(f, ch, false);
  resetFighter(f, x, sign);
  return f;
}

/** Makes f this character (alt: the other colours, for a mirror match). Call resetFighter after. */
export function setCharacter(f, ch, alt) {
  f.ch = ch; f.pal = alt ? ch.alt : ch.pal; f.sc = SC * ch.size; f.sol = null;
}

/** Headband ribbons, bun ribbons or a ponytail, by the character's look. */
function ribbonsFor(look) {
  if (look.hair === "pony") return [{ n: 7, seg: 5, w: 5.2, col: "hair", at: [-10.5, -6.5] }];
  if (look.hair === "bun") return [{ n: 5, seg: 4.6, w: 2.6, col: "band", at: [-6, -15] }, { n: 4, seg: 4.2, w: 2.6, col: "band", at: [-7, -13.5] }];
  if (look.band) return [{ n: 7, seg: 6, w: 3.8, col: "band", at: [-9.9, -6] }, { n: 6, seg: 5.2, w: 3.8, col: "band", at: [-9.9, -7.5] }];
  return [];
}

export function resetFighter(f, x, sign) {
  Object.assign(f, {
    x, y: 0, vx: 0, vy: 0, air: false, sign, hp: MAX_HP, guard: MAX_GUARD, sp: 0, lastBlockT: -9, blocking: false, hitPart: null,
    move: null, mt: 0, from: null, hitDone: false, dived: false, buf: null, last: null, rollReady: 0, slideSign: sign, trailLimb: "", jumpDir: 0,
    airAtk: false, cw: 0, bw: 0, blendFrom: null, blendT: 0, stillT: 0, idleT: 0,
    pose: Object.assign({}, BASE), sol: null, hx: x, hy: GROUND - f.sc * STANCE.hipH,
    feet: [{ x: x + sign * f.sc * STANCE.front, step: null }, { x: x + sign * f.sc * STANCE.back, step: null }],
    rib: ribbonsFor(f.ch.look).map((r) => ({ ...r, pts: null })),
    trail: [], events: [], skidT: 0,
  });
  finishFighter(f, 0);
}

export const toWorld = (f, pt) => [f.hx + f.sign * f.sc * pt[0], f.hy + f.sc * pt[1]];

function wrapRot(p) {
  const o = Object.assign({}, p);
  o.rot = Math.atan2(Math.sin(o.rot), Math.cos(o.rot));
  return o;
}

export function startMove(f, name) {
  f.from = wrapRot(f.pose);
  f.move = MOVES[name]; f.mt = 0; f.hitDone = false; f.hitPart = null; f.dived = false; f.hopped = false; f.blendT = 0; f.slideSign = f.sign;
}

function endMove(f) {
  const m = f.move;
  f.blendFrom = wrapRot(f.pose); f.blendT = BLEND;
  f.move = null; f.last = { name: m.name, t: time.gt };
  if (m.launch) { f.air = true; f.vy = JUMP_V; f.vx = f.jumpDir * JUMP_VX; f.events.push({ t: "jump", x: f.x }); }
}

const isInvulnerable = (f) => f.move && f.move.inv && f.mt >= f.move.inv[0] && f.mt <= f.move.inv[1];
const hasArmor = (f) => f.move && f.move.armor && f.mt >= f.move.armor[0] && f.mt <= f.move.armor[1];
export const specialReady = (f) => f.sp >= MAX_SP;

/**
 * Phase 1: actions and movement.
 * intent = { dir: -1|0|1 (world), speed, crouch, block (held), punch, kick, heavy, jump, roll, special (pressed this update) }.
 */
export function updateFighter(f, opp, dt, it) {
  if (!f.air && !f.move) {
    const ns = opp.x >= f.x ? 1 : -1;
    if (ns !== f.sign) { f.sign = ns; f.feet.reverse(); }
  }
  for (const a of ["punch", "kick", "heavy", "jump", "roll", "special"]) if (it[a]) f.buf = { a, t: time.gt };
  const want = f.hp > 0 && f.buf && time.gt - f.buf.t < BUFFER ? f.buf.a : null;

  if (f.move) {
    const m = f.move;
    f.mt += m.atk ? dt * f.ch.quick : dt; // quick fighters' attacks play out faster
    if (m.slide) f.vx = f.mt >= (m.slide.from || 0) && f.mt < m.slide.until ? m.slide.v * f.slideSign : f.vx * Math.exp(-12 * dt);
    if (m.dive && !f.dived && f.mt >= m.dive) { f.dived = true; f.vy = -950; }
    if (m.hop && !f.hopped && f.mt >= m.hop.t) {
      f.hopped = true; f.air = true; f.airAtk = true; f.vy = m.hop.vy; f.vx = m.hop.vx * f.sign;
      f.events.push({ t: "jump", x: f.x });
    }
    if ((m.name === "knockdown" || m.name === "ko") && f.mt - dt < 0.44 && f.mt >= 0.44) f.events.push({ t: "slam" });
    if (m.atk) for (const h of m.hits) if (f.mt - dt < h.active[0] && f.mt >= h.active[0]) f.events.push({ t: "swing", move: h, x: f.x + f.sign * 50 });
    if (!m.hold && f.mt >= m.len) endMove(f);
  }

  // --- start a new action ---
  const m = f.move;
  if (want) {
    let next = null;
    if (f.air) {
      if (!m && !f.airAtk && want === "punch") next = "smash";
      else if (!m && !f.airAtk && (want === "kick" || want === "heavy")) next = "fly";
      if (next) f.airAtk = true;
    } else if (!m || (m.atk && !m.air && f.mt >= m.cancel)) {
      if (want === "special") { if (specialReady(f)) next = f.ch.special; else f.buf = null; }
      else if (want === "roll" && time.gt >= f.rollReady) next = it.dir === f.sign ? "rollF" : "rollB";
      else if (want === "jump" && !m) next = "squat";
      else if ((want === "punch" || want === "kick") && it.crouch) next = "low";
      else if (want === "punch") {
        const lastChain = f.last && time.gt - f.last.t < COMBO_GAP && MOVES[f.last.name].chain;
        next = m ? m.chain || "jab" : lastChain || "jab";
      } else if (want === "kick") next = "kick";
      else if (want === "heavy") next = "heavy";
    }
    if (next) {
      f.buf = null;
      startMove(f, next);
      if (next.startsWith("roll")) { f.rollReady = time.gt + ROLL_COOLDOWN; f.events.push({ t: "roll", x: f.x, dir: next === "rollF" ? f.sign : -f.sign }); }
      if (next === "squat") f.jumpDir = it.dir;
      if (MOVES[next].sig) { f.sp = 0; f.events.push({ t: "special", x: f.x, name: f.ch.specialName }); }
    }
  }

  // --- held stances ---
  const free = !f.air && !f.move && f.hp > 0;
  const blocking = free && it.block && (f.guard >= GUARD_MIN || f.bw > 0.5);
  const crouching = free && it.crouch && !blocking;
  f.blocking = blocking || (f.move && f.move.name === "blockHit");
  if (crouching && !f.crouched) f.events.push({ t: "crouch", x: f.x });
  f.crouched = crouching;
  const toward = (v, target, rate) => v + clamp(target - v, -rate * dt, rate * dt);
  f.cw = toward(f.cw, it.crouch && !blocking && !f.air && f.hp > 0 ? 1 : 0, 12);
  f.bw = toward(f.bw, blocking ? 1 : 0, 16);
  if (!f.blocking && time.gt - f.lastBlockT > GUARD_REGEN_DELAY) f.guard = Math.min(MAX_GUARD, f.guard + GUARD_REGEN * dt);

  // --- horizontal movement ---
  const mv = f.move;
  if (f.air) { /* keep momentum */ }
  else if (mv && mv.slide) { /* set above */ }
  else if (mv && KNOCKBACK.has(mv.name)) {
    f.vx *= Math.exp(-8 * dt);
    if (Math.abs(f.vx) > 120 && (f.skidT -= dt) <= 0) { f.skidT = 0.045; f.events.push({ t: "skid", x: f.x - f.sign * 20, dir: Math.sign(f.vx), v: Math.abs(f.vx) }); }
  }
  else {
    const walk = free && !blocking && !crouching ? it.dir * (it.dir === f.sign ? WALK_FWD : WALK_BACK) * it.speed * f.ch.speed : 0;
    f.vx = toward(f.vx, walk, mv ? ACCEL * 2 : ACCEL);
  }
  f.x = clamp(f.x + f.vx * dt, STAGE.left, STAGE.right);

  // --- vertical ---
  if (f.air) {
    f.vy -= GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      f.events.push({ t: "land", x: f.x, v: -f.vy, down: !!(f.move && (f.move.name === "knockdown" || f.move.name === "ko")) });
      f.y = 0; f.vy = 0; f.air = false; f.airAtk = false;
      if (!f.move || f.move.air) { if (f.move) f.move = null; startMove(f, "land"); f.vx *= 0.3; }
    }
  }
  f.idleT = f.move || it.dir || f.air ? 0 : f.idleT + dt;
}

/** Keeps the two fighters from walking through each other (but lets rolls and jumps pass). */
export function resolveSpacing(a, b) {
  const passing = (f) => f.y > 30 || (f.move && f.move.pass);
  if (passing(a) || passing(b)) return;
  const d = b.x - a.x, gap = Math.abs(d);
  if (gap >= MIN_GAP) return;
  const s = d >= 0 ? 1 : -1, push = Math.min(10, (MIN_GAP - gap) / 2);
  a.x -= s * push; b.x += s * push;
  for (const [f, g] of [[a, b], [b, a]]) {
    if (f.x < STAGE.left) { g.x += STAGE.left - f.x; f.x = STAGE.left; }
    if (f.x > STAGE.right) { g.x -= f.x - STAGE.right; f.x = STAGE.right; }
  }
}

/** Phase 2: pose, footsteps, skeleton, ribbons and strike trail. dt = 0 only places things. */
export function finishFighter(f, dt) {
  let stance = lerpPose(lerpPose(STAND, CROUCH, f.cw), BLOCK, f.bw);
  if (f.air && !f.move) stance = lerpPose(JUMP_STRETCH, JUMP_TUCK, clamp(1 - Math.abs(f.vy) / 650, 0, 1));
  let p = f.move ? sampleMove(f.move, f.mt, f.from) : stance;
  if (f.blendT > 0) {
    f.blendT = Math.max(0, f.blendT - dt);
    const u = 1 - f.blendT / BLEND;
    p = lerpPose(f.blendFrom, p, u * u * (3 - 2 * u));
  }
  if (!f.move && !f.air) p.lean += clamp((f.vx * f.sign) / WALK_FWD, -1, 1) * 0.06;
  if (f.hp > 0) {
    const br = Math.sin(time.wt * 2.6 + f.phase) * (1 - p.gs);
    p.lean += br * 0.015; p.aFs += br * 0.03; p.aBs += br * 0.03; p.hipDy += br * 0.7 * p.ikF;
  }
  f.pose = p;

  // --- footsteps: a planted foot steps when it is too far from where it should rest ---
  const grounded = !f.air;
  const moving = grounded && Math.abs(f.vx) > 8;
  f.stillT = moving ? 0 : f.stillT + dt;
  const sc = f.sc;
  const rest = [f.x + f.sign * sc * (STANCE.front + p.reachF), f.x + f.sign * sc * (STANCE.back + p.reachB)];
  const ik = [p.ikF, p.ikB], lift = [0, 0];
  let bob = 0;
  for (let i = 0; i < 2; i++) {
    const ft = f.feet[i], st = ft.step;
    if (!st) continue;
    st.u = Math.min(1, st.u + dt / st.dur);
    const e = st.u * st.u * (3 - 2 * st.u);
    ft.x = st.from + (st.to - st.from) * e;
    lift[i] = Math.sin(PI * st.u);
    bob = Math.max(bob, lift[i]);
    if (st.u >= 1) {
      ft.step = null;
      const len = Math.abs(st.to - st.from);
      if (dt > 0 && len > 18) f.events.push({ t: "step", x: ft.x, dir: Math.sign(st.to - st.from), v: len / st.dur });
    }
  }
  if (dt > 0 && grounded) {
    const planted = (i) => ik[i] >= 0.5;
    const stepping = f.feet.some((ft) => ft.step);
    const thr = f.move && f.move.atk ? 6 : moving ? 14 : f.stillT > 0.05 ? 3 : Infinity;
    const dur = f.move ? f.move.stepDur : moving ? clamp(0.17 - Math.abs(f.vx) * 0.0002, 0.1, 0.17) : 0.14;
    const errs = f.feet.map((ft, i) => rest[i] - ft.x);
    const begin = (i) => {
      const lead = moving ? f.vx * dur * 0.9 : 0;
      f.feet[i].step = { from: f.feet[i].x, to: rest[i] + lead, u: 0, dur };
    };
    if (!stepping) {
      const i = Math.abs(errs[0]) >= Math.abs(errs[1]) ? 0 : 1;
      if (planted(i) && Math.abs(errs[i]) > thr) begin(i);
    }
    for (let i = 0; i < 2; i++) if (planted(i) && !f.feet[i].step && Math.abs(errs[i]) > 46) begin(i);
  }

  // --- skeleton ---
  f.hx = f.x;
  let hy = GROUND - sc * (STANCE.hipH - p.hipDy + bob * 1.8) - f.y;
  const solveAt = (hy) => {
    const tgt = (i, h) => [(f.feet[i].x - f.hx) * f.sign / sc, (GROUND - sc * (h + lift[i] * 8) - hy) / sc];
    return solve(p, tgt(0, FOOT.frontH), tgt(1, FOOT.backH), FOOT.frontAng - lift[0] * 0.4, FOOT.backAng - lift[1] * 0.1, (GROUND - hy) / sc);
  };
  let s = solveAt(hy);
  if (p.gs > 0.001) {
    const snap = GROUND - sc * lowestY(s) - f.y;
    hy += (snap - hy) * p.gs;
    s = solveAt(hy);
  }
  f.hy = hy; f.sol = s;
  // Feet that aren't planted follow the leg, so they land where the leg puts them.
  const ank = [s.lF.an, s.lB.an];
  for (let i = 0; i < 2; i++) if (ik[i] < 0.5 || f.air) { f.feet[i].x = toWorld(f, ank[i])[0]; f.feet[i].step = null; }

  finishVisuals(f, dt);
}

/** Headband ribbons and the strike streak, which only follow the skeleton (also used online by the joining player). */
export function finishVisuals(f, dt) {
  const s = f.sol;
  if (dt > 0) {
    f.rib.forEach((r, i) => updateRibbon(f, r, i, dt));
    // The streak follows the striking fist (or the foot, once chambered) from just before its strike window to its end.
    const h = strikeAt(f.move, f.mt), striking = h && f.mt >= h.active[0] - (h.limb.startsWith("fist") ? 0.1 : 0.04) && f.mt <= h.active[1];
    const limb = h ? h.name + h.part : "";
    if (limb !== f.trailLimb) { f.trail.length = 0; f.trailLimb = limb; }
    if (striking) { const w = toWorld(f, LIMB[h.limb](s)); f.trail.push({ x: w[0], y: w[1], t: time.gt, w: h.pow || 1, fist: h.limb.startsWith("fist"), sig: !!h.sig }); }
    while (f.trail.length && time.gt - f.trail[0].t > TRAIL_LIFE) f.trail.shift();
  } else f.rib.forEach((r, i) => { if (!r.pts) updateRibbon(f, r, i, 1 / 60); });
}

// ---------- online: what the joining player needs to draw a fighter ----------
const JOINTS = (s) => [s.hip, s.shoulder, s.neck, s.head, s.aF.el, s.aF.wr, s.aB.el, s.aB.wr, s.lF.knee, s.lF.an, s.lF.toe, s.lB.knee, s.lB.an, s.lB.toe];
const r1 = (v) => Math.round(v * 10) / 10;

/** A compact copy of a fighter: position, health, current move and its skeleton. */
export function snapFighter(f) {
  const j = [];
  for (const p of JOINTS(f.sol)) j.push(r1(p[0]), r1(p[1]));
  return { x: r1(f.x), y: r1(f.y), hx: r1(f.hx), hy: r1(f.hy), s: f.sign, hp: f.hp, g: Math.round(f.guard), sp: Math.round(f.sp), m: f.move ? f.move.name : "", mt: Math.round(f.mt * 1000) / 1000, r: r1(f.sol.headRot * 100) / 100, j };
}

/** Puts a fighter where a snapshot says it is. */
export function applySnap(f, d, dt) {
  Object.assign(f, { x: d.x, y: d.y, hx: d.hx, hy: d.hy, sign: d.s, hp: d.hp, guard: d.g, sp: d.sp || 0, move: d.m ? MOVES[d.m] : null, mt: d.mt });
  const s = f.sol, pts = JOINTS(s);
  for (let i = 0; i < pts.length; i++) { pts[i][0] = d.j[2 * i]; pts[i][1] = d.j[2 * i + 1]; }
  s.headRot = d.r;
  finishVisuals(f, dt);
}

function updateRibbon(f, r, i, dt) {
  const s = f.sol, c = Math.cos(s.headRot), sn = Math.sin(s.headRot);
  const [ox, oy] = r.at;
  const a = toWorld(f, [s.head[0] + ox * c - oy * sn, s.head[1] + ox * sn + oy * c]);
  if (!r.pts) {
    r.pts = [];
    for (let j = 0; j < r.n; j++) { const x = a[0] - f.sign * j * r.seg * f.sc, y = a[1] + j * 2; r.pts.push({ x, y, px: x, py: y }); }
  }
  const pts = r.pts, wt = time.wt;
  Object.assign(pts[0], { x: a[0], y: a[1], px: a[0], py: a[1] });
  const dt2 = dt * dt;
  for (let j = 1; j < r.n; j++) {
    const q = pts[j], vx = (q.x - q.px) * 0.94, vy = (q.y - q.py) * 0.94;
    q.px = q.x; q.py = q.y;
    q.x += vx - f.sign * (420 + 180 * Math.sin(wt * 3.1 + j * 0.7 + i)) * dt2;
    q.y += vy + (380 + 120 * Math.sin(wt * 4.3 + j)) * dt2;
    if (q.y > GROUND + 2) q.y = GROUND + 2;
  }
  const seg = r.seg * f.sc;
  for (let it = 0; it < 4; it++) {
    for (let j = 1; j < r.n; j++) {
      const p = pts[j - 1], q = pts[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6, diff = (d - seg) / d;
      if (j === 1) { q.x -= dx * diff; q.y -= dy * diff; }
      else { p.x += dx * diff * 0.5; p.y += dy * diff * 0.5; q.x -= dx * diff * 0.5; q.y -= dy * diff * 0.5; }
    }
  }
}

// ---------- hits ----------
export const LIMB = { fistF: (s) => s.aF.wr, fistB: (s) => s.aB.wr, toeF: (s) => s.lF.toe, toeB: (s) => s.lB.toe, elbowF: (s) => s.aF.el };

/** The parts of the body that can be hit (arms can't), in world px. */
export function hurtShapes(f) {
  const s = f.sol, w = (p) => toWorld(f, p), k = f.sc * (f.ch.look.bulk || 1);
  return [
    { a: w(s.hip), b: w(s.neck), r: k * 14, part: "body" },
    { a: w(s.head), b: w(s.head), r: f.sc * 12, part: "head" },
    { a: w(s.hip), b: w(s.lF.knee), r: k * 7, part: "legs" }, { a: w(s.lF.knee), b: w(s.lF.an), r: k * 6, part: "legs" },
    { a: w(s.hip), b: w(s.lB.knee), r: k * 7, part: "legs" }, { a: w(s.lB.knee), b: w(s.lB.an), r: k * 6, part: "legs" },
    { a: w(s.lF.an), b: w(s.lF.toe), r: f.sc * 4, part: "legs" }, { a: w(s.lB.an), b: w(s.lB.toe), r: f.sc * 4, part: "legs" },
  ];
}
export const strikeRadius = (f, limb) => f.sc * (limb.startsWith("fist") ? 4.6 : limb === "elbowF" ? 7 : 5);

function distToSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dy * u);
}

/**
 * Returns the contact if att's strike touches def this update. The whole path the fist or foot moved
 * along since the last update is tested, so fast strikes can't pass through a limb between frames.
 */
export function checkHit(att, def) {
  const m = strikeAt(att.move, att.mt);
  const pt = m ? toWorld(att, LIMB[m.limb](att.sol)) : null;
  const prev = att.prevStrike;
  att.prevStrike = pt ? { m, x: pt[0], y: pt[1] } : null;
  if (!m || att.mt < m.active[0] || att.mt > m.active[1]) return null;
  if (att.hitPart !== m) { att.hitPart = m; att.hitDone = false; } // each strike of a signature move can land
  if (att.hitDone || def.hp <= 0 || isInvulnerable(def)) return null;
  const from = prev && prev.m === m ? [prev.x, prev.y] : pt, rr = strikeRadius(att, m.limb);
  const shapes = hurtShapes(def);
  for (let i = 1; i <= 4; i++) {
    const u = i / 4, q = [from[0] + (pt[0] - from[0]) * u, from[1] + (pt[1] - from[1]) * u];
    for (const h of shapes) {
      if (distToSeg(q, h.a, h.b) <= h.r + rr) { att.hitDone = true; return { x: q[0], y: q[1], part: h.part, m }; }
    }
  }
  return null;
}

/** Applies a landed strike. Returns what happened: hit, block, break (guard broken), kd (knocked down) or ko. */
export function applyHit(def, att, hit) {
  const m = hit.m, dir = att.sign;
  const dmg = Math.max(1, Math.round(m.dmg * att.ch.power * def.ch.tough));
  const gain = (f, k) => { if (!m.sig) f.sp = Math.min(MAX_SP, f.sp + dmg * k); };
  const ko = () => { startMove(def, "ko"); def.hp = 0; def.vx = dir * 380; def.air = true; def.vy = Math.max(def.vy, 320); return { kind: "ko", pow: 2.2 }; };
  const facing = def.sign === -att.sign;
  if (def.blocking && !m.low && facing && !def.air) {
    def.lastBlockT = time.gt;
    def.guard -= dmg * GUARD_COST;
    def.hp = Math.max(0, def.hp - Math.ceil(dmg * CHIP));
    gain(att, SP_BLOCKED); gain(def, SP_BLOCK);
    if (def.hp <= 0) return ko();
    if (def.guard <= 0) { def.guard = 0; startMove(def, "stagger"); def.vx = dir * 170; return { kind: "break", pow: 1.6 }; }
    startMove(def, "blockHit"); def.vx = dir * m.push * 0.55;
    return { kind: "block", pow: m.pow * 0.8 };
  }
  def.hp = Math.max(0, def.hp - dmg);
  gain(att, SP_HIT); gain(def, SP_HURT);
  if (def.hp <= 0) return ko();
  if (hasArmor(def)) return { kind: "hit", pow: m.pow * 0.8 }; // the charge keeps going
  if (m.kd || def.air) {
    startMove(def, "knockdown"); def.vx = dir * 330;
    if (!def.air) { def.air = true; def.vy = 260; }
    return { kind: "kd", pow: m.pow };
  }
  startMove(def, hit.part === "head" ? "hitHigh" : "hitGut"); def.vx = dir * m.push;
  return { kind: "hit", pow: m.pow };
}
