// Stage 2: a bamboo forest at golden hour. Bamboo grows in clumps at three depths, pale and misty far
// away and dark up close, around a clearing where a path leads off toward a warm glow. A leafy canopy
// hangs across the top, light falls in slanting beams, a stone lantern glows, and a bamboo water spout
// fills and tips over now and then. Gusts sway everything; big hits shake leaves loose.
import { W, H, GROUND, PI, time } from "../config.js";
import { mulberry, makeRidge, fillRidge, quad, wobble, tumbleFlake } from "./common.js";
import { circlePath } from "../draw.js";

const rnd = mulberry(33);
/** A clump of stalks around cx, leaning by tilt (+ = right). */
function clump(cx, n, spread, w0, w1, h0, h1, tilt) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({ x: cx + (i - (n - 1) / 2) * spread + (rnd() - 0.5) * spread * 0.5, w: w0 + rnd() * (w1 - w0), h: h0 + rnd() * (h1 - h0),
      ph: rnd() * 6, lv: rnd(), tilt: tilt + (rnd() - 0.5) * 40 });
  }
  return out;
}
// far: pale clumps on both sides, leaving the clearing in the middle open
// far: short pale clumps with leafy crowns on both sides, leaving the clearing in the middle open
const FAR = [clump(30, 3, 12, 4, 6, 210, 270, -20), clump(150, 4, 11, 4, 6, 230, 300, 15), clump(290, 3, 12, 4, 6, 180, 230, 30),
  clump(670, 3, 12, 4, 6, 180, 230, -30), clump(800, 4, 11, 4, 6, 230, 300, -15), clump(930, 3, 12, 4, 6, 210, 270, 20)].flat();
const CROWNS = FAR.map((s) => ({ s, blobs: [0, 1, 2, 3, 4].map(() => [(rnd() - 0.5) * 50, rnd() * 40, 14 + rnd() * 14]) }));
// middle: a few tall stalks leaning out of the clearing, crossing each other
const MID = [clump(70, 3, 22, 10, 14, 480, 560, 60), clump(230, 2, 26, 10, 12, 420, 470, 110),
  clump(740, 2, 26, 10, 12, 420, 470, -110), clump(890, 3, 22, 10, 14, 480, 560, -60)].flat();
const EDGE = [clump(10, 2, 30, 22, 26, 640, 680, 70), clump(955, 2, 30, 22, 26, 640, 680, -70)].flat();
const HILLS = makeRidge(12, 330, 40);
const STONES = [[300, 476, 10], [620, 470, 8], [470, 512, 7], [210, 520, 12], [760, 524, 9], [880, 490, 14]];
// the canopy: leaf blades hanging from the top edge
const CANOPY = [];
for (let x = -20; x < W + 30; x += 13) {
  const side = Math.abs(x - W / 2) / (W / 2); // 0 in the middle, 1 at the edges: the canopy is thick at the sides, open over the clearing
  for (let k = 0; k < 3; k++) CANOPY.push({ x: x + rnd() * 12, len: 50 + rnd() * 60 + side * side * 170, a: (rnd() - 0.5) * 1.2 + (x < W / 2 ? 0.25 : -0.25), ph: rnd() * 6, layer: k });
}

let gust = 0, gustT = 4, gustDur = 3;
const shake = wobble(22, 2.5);
const sway = (s, k) => (Math.sin(time.wt * 0.9 + s.ph) * 5 + Math.sin(time.wt * 2.1 + s.ph * 2) * 1.5 + gust * 22 + shake.x * 18 * Math.sin(s.ph * 5)) * k;

/** One bamboo stalk from baseY up, with joints and leaf sprays. */
function stalk(g, s, baseY, col, node, leaf, k, edge = false) {
  const top = [s.x + s.tilt + sway(s, k), baseY - s.h], ctl = [s.x + s.tilt * 0.25, baseY - s.h * 0.55], base = [s.x, baseY];
  const path = () => { g.beginPath(); g.moveTo(base[0], base[1]); g.quadraticCurveTo(ctl[0], ctl[1], top[0], top[1]); };
  g.lineCap = "butt";
  if (edge) { g.strokeStyle = "#1d2a1a"; g.lineWidth = s.w + 4; path(); g.stroke(); }
  g.strokeStyle = col; g.lineWidth = s.w; path(); g.stroke();
  g.strokeStyle = "rgba(255,250,210,0.18)"; g.lineWidth = s.w * 0.28;
  g.beginPath(); g.moveTo(base[0] - s.w * 0.22, base[1]); g.quadraticCurveTo(ctl[0] - s.w * 0.22, ctl[1], top[0] - s.w * 0.22, top[1]); g.stroke();
  g.strokeStyle = node; g.lineWidth = 2.5;
  for (let i = 1; i < 8; i++) {
    const p = quad(base, ctl, top, i / 8 + (s.ph % 0.04));
    g.beginPath(); g.moveTo(p[0] - s.w / 2 - 1, p[1]); g.lineTo(p[0] + s.w / 2 + 1, p[1]); g.stroke();
  }
  const n = 2 + Math.floor(s.lv * 3);
  for (let j = 0; j < n; j++) {
    const p = quad(base, ctl, top, Math.min(0.95, 0.4 + j * 0.13 + s.lv * 0.05)), side = (j + Math.floor(s.lv * 10)) % 2 ? 1 : -1;
    for (let q = 0; q < 3; q++) {
      const a = side * (0.95 + q * 0.33) + Math.sin(time.wt * 2 + s.ph + j) * 0.12 + (gust * 0.4 + shake.x * 0.6) * k, len = (17 + q * 5) * (0.6 + 0.6 * k);
      g.save(); g.translate(p[0], p[1]); g.rotate(a);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -len * 0.17 * side, len, 0); g.quadraticCurveTo(len * 0.45, len * 0.12 * side, 0, 0);
      if (edge) { g.strokeStyle = "#1d2a1a"; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = leaf; g.fill();
      g.restore();
    }
  }
}

function lantern(g, x, y) {
  const t = time.wt;
  const gr = g.createRadialGradient(x, y - 62, 0, x, y - 62, 70);
  gr.addColorStop(0, `rgba(255,200,110,${0.35 + 0.08 * Math.sin(t * 3)})`); gr.addColorStop(1, "rgba(255,200,110,0)");
  g.fillStyle = gr; circlePath(g, [x, y - 62], 70); g.fill();
  g.fillStyle = "#8d8a7c"; g.fillRect(x - 22, y - 10, 44, 10); g.fillRect(x - 7, y - 46, 14, 36); g.fillRect(x - 17, y - 52, 34, 7);
  g.fillStyle = "#a6a294"; g.fillRect(x - 15, y - 78, 30, 26);
  g.fillStyle = "#ffcf7a"; g.fillRect(x - 8, y - 73, 16, 16);
  g.fillStyle = "#7b786b"; g.beginPath(); g.moveTo(x - 30, y - 76); g.quadraticCurveTo(x, y - 98, x + 30, y - 76); g.closePath(); g.fill();
  circlePath(g, [x, y - 96], 5); g.fill();
  g.fillStyle = "#6f9a4a"; g.beginPath(); g.ellipse(x - 12, y - 80, 9, 3, -0.3, 0, PI * 2); g.fill(); // moss
}

// the water spout: a bamboo tube on a pivot fills from a pipe, tips, empties and knocks back
let spoutT = 0;
const drops = [];
function spoutAngle() {
  const c = spoutT % 5.5;
  if (c < 4.8) return -0.32 + 0.06 * (c / 4.8);
  if (c < 5.0) return -0.26 + 0.8 * ((c - 4.8) / 0.2);
  return 0.54 - 0.86 * ((c - 5.0) / 0.5);
}
function spout(g, x, y) {
  // stone basin
  g.fillStyle = "#8f8b7d"; g.beginPath(); g.ellipse(x + 30, y - 6, 30, 10, 0, 0, PI * 2); g.fill();
  g.fillStyle = "#5f7f8f"; g.beginPath(); g.ellipse(x + 30, y - 9, 24, 6, 0, 0, PI * 2); g.fill();
  // pipe pouring a thin stream
  g.strokeStyle = "#a3b35a"; g.lineWidth = 6; g.lineCap = "round";
  g.beginPath(); g.moveTo(x - 30, y - 70); g.lineTo(x - 6, y - 62); g.stroke();
  g.strokeStyle = "rgba(190,230,255,0.8)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y - 61); g.lineTo(x - 2, y - 46); g.stroke();
  // posts and the tipping tube
  g.strokeStyle = "#7d6a45"; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 14, y - 4); g.lineTo(x + 14, y - 40); g.stroke();
  g.save(); g.translate(x + 14, y - 40); g.rotate(spoutAngle());
  g.strokeStyle = "#b8c05e"; g.lineWidth = 8; g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.stroke();
  g.strokeStyle = "#8d9a40"; g.lineWidth = 2; g.beginPath(); g.moveTo(-2, -4); g.lineTo(-2, 4); g.stroke();
  g.restore();
  for (const d of drops) { g.fillStyle = "rgba(190,230,255,0.85)"; circlePath(g, [d.x, d.y], 1.8); g.fill(); }
}

const leaves = [], motes = [];
for (let i = 0; i < 16; i++) leaves.push({ x: Math.random() * W, y: Math.random() * H, vx: -10, vy: 30 + Math.random() * 25, r: Math.random() * 6, vr: (Math.random() - 0.5) * 3, s: 3 + Math.random() * 2.5, c: i % 3 });
for (let i = 0; i < 14; i++) motes.push({ x: Math.random() * W, y: 150 + Math.random() * 280, ph: Math.random() * 6 });
let burst = [];
const LEAF_COL = ["#9cc95a", "#d4c860", "#7fb04c"];

export const bamboo = {
  id: "bamboo", name: "Bamboo forest",
  tint: [1.0, 0.98, 0.9], shadow: "rgba(50,45,15,0.3)", dust: ["#efe2c4", "#b39a6a"],
  update(dt) {
    gustT -= dt;
    if (gustT <= 0 && gustT > -gustDur) gust = Math.sin(PI * (-gustT / gustDur));
    else if (gustT <= -gustDur) { gust = 0; gustT = 5 + Math.random() * 6; gustDur = 2.5 + Math.random() * 2; }
    shake.update(dt);
    const before = spoutT % 5.5; spoutT += dt;
    if (before < 4.9 && spoutT % 5.5 >= 4.9) for (let i = 0; i < 12; i++) drops.push({ x: 800 + Math.random() * 8, y: GROUND - 28, vx: 20 + Math.random() * 40, vy: -40 - Math.random() * 60, life: 0.6 });
    for (const d of drops) { d.life -= dt; d.vy += 600 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].life <= 0) drops.splice(i, 1);
    for (const p of leaves) {
      p.x += (p.vx - gust * 90 + Math.sin(time.wt * 1.1 + p.r * 2) * 18) * dt; p.y += p.vy * dt; p.r += p.vr * (1 + gust) * dt;
      if (p.y > H + 10 || p.x < -20) { p.y = -10 - Math.random() * 60; p.x = Math.random() * (W + 160); }
    }
    for (const p of burst) { p.life -= dt; p.vy = Math.min(55, p.vy + 110 * dt); p.vx += (-gust * 80 - p.vx) * 0.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
    burst = burst.filter((p) => p.life > 0 && p.y < H + 10);
  },
  impact(x, y, pow) {
    if (pow < 1.3) return;
    shake.kick(pow * 1.6);
    for (let i = 0; i < 6 + pow * 6; i++) {
      burst.push({ x: x + (Math.random() - 0.5) * 500, y: -10 + Math.random() * 80, vx: (Math.random() - 0.5) * 80, vy: 10 + Math.random() * 30, r: Math.random() * 6, vr: (Math.random() - 0.5) * 6, s: 3 + Math.random() * 2.5, c: i % 3, life: 6 });
    }
  },
  back(g) {
    const wt = time.wt;
    // warm sky with a glow beyond the clearing
    let gr = g.createLinearGradient(0, 0, 0, GROUND);
    gr.addColorStop(0, "#d6e8b4"); gr.addColorStop(0.55, "#f4e6b6"); gr.addColorStop(1, "#f9d9a2");
    g.fillStyle = gr; g.fillRect(-40, -40, W + 80, H + 80);
    gr = g.createRadialGradient(480, 330, 10, 480, 330, 300);
    gr.addColorStop(0, "rgba(255,226,160,0.9)"); gr.addColorStop(1, "rgba(255,226,160,0)");
    g.fillStyle = gr; g.fillRect(-40, -40, W + 80, H + 80);
    fillRidge(g, HILLS, "#c9d8a6");
    for (const s of FAR) stalk(g, s, GROUND - 60, "#b6d39b", "#a2c487", "#a9cc8c", 0.45);
    // feathery leaf crowns on the far stalks
    g.fillStyle = "#b0d096";
    for (const c of CROWNS) {
      const tx = c.s.x + c.s.tilt + sway(c.s, 0.45), ty = GROUND - 60 - c.s.h;
      for (const [dx, dy, r] of c.blobs) { g.beginPath(); g.ellipse(tx + dx, ty + dy, r * 1.3, r * 0.7, dx * 0.01, 0, PI * 2); g.fill(); }
    }
    // the path running off into the clearing
    g.fillStyle = "#e2cc98";
    g.beginPath(); g.moveTo(330, GROUND + 2); g.quadraticCurveTo(470, 400, 470, 372); g.lineTo(492, 372); g.quadraticCurveTo(500, 400, 640, GROUND + 2); g.closePath(); g.fill();
    g.fillStyle = "rgba(250,240,210,0.42)"; g.fillRect(-40, 0, W + 80, GROUND);
    // light falling in slanting beams
    for (const [x, w, ph] of [[180, 70, 0], [420, 50, 2], [600, 90, 4]]) {
      g.fillStyle = `rgba(255,240,190,${0.16 + 0.07 * Math.sin(wt * 0.6 + ph)})`;
      g.beginPath(); g.moveTo(x, -20); g.lineTo(x + w, -20); g.lineTo(x + w + 150, GROUND); g.lineTo(x + 130, GROUND); g.closePath(); g.fill();
    }
    for (const s of MID) stalk(g, s, GROUND - 6, "#76b062", "#5a944c", "#6aa956", 0.8);
    lantern(g, 150, GROUND - 2);
    // mossy boulder and the water spout beside it
    g.fillStyle = "#857f6c"; g.beginPath(); g.ellipse(845, GROUND - 22, 52, 34, 0, PI, 0); g.lineTo(897, GROUND + 2); g.lineTo(793, GROUND + 2); g.closePath(); g.fill();
    g.fillStyle = "#9c967f"; g.beginPath(); g.ellipse(835, GROUND - 30, 36, 20, -0.2, PI, 0); g.fill();
    g.fillStyle = "#6f9a4a"; g.beginPath(); g.ellipse(840, GROUND - 52, 34, 9, -0.1, 0, PI * 2); g.fill();
    spout(g, 770, GROUND);
    // ground
    g.fillStyle = "#d2bd8e"; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
    g.fillStyle = "#c1aa7a";
    for (let i = 0; i < 34; i++) { const x = (i * 97) % (W + 40) - 20, y = GROUND + 14 + ((i * 53) % 76); g.beginPath(); g.ellipse(x, y, 10 + (i % 4) * 4, 2.2, 0, 0, PI * 2); g.fill(); }
    g.fillStyle = "#8db862"; g.fillRect(-40, GROUND - 2, W + 80, 7);
    g.fillStyle = "#6f9f4c";
    for (let x = -20; x < W + 20; x += 21) {
      if (x > 360 && x < 600) continue; // the path stays clear
      const sw = Math.sin(wt * 2 + x) * 2 + gust * 4;
      g.beginPath(); g.moveTo(x, GROUND + 6); g.lineTo(x + 4 + sw, GROUND - 9 - (x % 6)); g.lineTo(x + 8, GROUND + 6); g.closePath(); g.fill();
    }
    for (const [x, y, r] of STONES) {
      g.fillStyle = "#a29a80"; g.beginPath(); g.ellipse(x, y + 2, r, r * 0.55, 0, 0, PI * 2); g.fill();
      g.fillStyle = "#bdb498"; g.beginPath(); g.ellipse(x - r * 0.15, y, r * 0.85, r * 0.45, 0, 0, PI * 2); g.fill();
    }
  },
  front(g) {
    const wt = time.wt;
    for (const s of EDGE) stalk(g, s, H + 30, "#3f8a45", "#2d6b33", "#3d8740", 0.6, true);
    // canopy across the top
    for (const c of CANOPY) {
      const a = c.a + Math.sin(wt * 1.3 + c.ph) * 0.06 + gust * 0.25 + shake.x * 0.3;
      g.save(); g.translate(c.x, -12); g.rotate(a);
      const w = 6 + c.layer * 1.5;
      g.beginPath(); g.moveTo(-w * 0.6, 0); g.quadraticCurveTo(-w * 1.3, c.len * 0.5, 0, c.len); g.quadraticCurveTo(w * 1.3, c.len * 0.5, w * 0.6, 0); g.closePath();
      g.fillStyle = ["#2f6430", "#3f7d3a", "#5a9a46"][c.layer]; g.fill();
      g.restore();
    }
    for (const m of motes) {
      const a = 0.5 + 0.5 * Math.sin(wt * 2 + m.ph);
      g.fillStyle = `rgba(255,236,160,${0.2 + 0.55 * a})`; circlePath(g, [m.x + Math.sin(wt * 0.5 + m.ph) * 20, m.y + Math.cos(wt * 0.4 + m.ph) * 12], 2); g.fill();
    }
    for (const p of leaves) tumbleFlake(g, p, LEAF_COL[p.c], p.s, p.s * 0.4);
    for (const p of burst) tumbleFlake(g, p, LEAF_COL[p.c], p.s, p.s * 0.4);
  },
};
