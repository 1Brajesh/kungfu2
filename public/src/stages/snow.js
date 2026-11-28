// Stage 4: a snowy mountain pass. Snow falls in two layers, prayer flags flutter on a line across
// the pass, snow-capped peaks stand behind a ridge of pines, and a little shrine sits on the slope.
// Feet kick up snow instead of dust; big hits knock snow off the pines and whip the flags.
import { W, H, GROUND, PI, time } from "../config.js";
import { mulberry, makeRidge, fillRidge, cloud, wobble } from "./common.js";
import { circlePath } from "../draw.js";

const rnd = mulberry(77);
const PEAKS = [[120, 150, 170], [330, 95, 200], [560, 135, 180], [790, 85, 210], [990, 150, 160]];
const RIDGE = makeRidge(4, 365, 45), NEAR_RIDGE = makeRidge(19, 410, 22);
const PINES_FAR = [], PINES = [];
for (let x = -20; x < W + 30; x += 26 + rnd() * 20) PINES_FAR.push({ x, h: 40 + rnd() * 30, base: 372 + rnd() * 20 });
for (const x of [60, 115, 845, 905, 950]) PINES.push({ x, h: 120 + rnd() * 50, base: GROUND - 4 + rnd() * 6, ph: rnd() * 6 });
const FLAG_COLS = ["#3c7de0", "#f4f1e6", "#e23a3f", "#3fae5a", "#f4c430"];
const CLOUDS = [{ x: 80, y: 70, s: 0.9, v: 5 }, { x: 600, y: 50, s: 1.2, v: 7 }, { x: 900, y: 110, s: 0.8, v: 4 }];

let gust = 0, gustT = 3, gustDur = 3;
const flagShake = wobble(18, 2.2), pineShake = wobble(30, 3.5);
const flakes = [], clumps = [];
for (let i = 0; i < 90; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.4, v: 25 + Math.random() * 40, ph: Math.random() * 6, near: i % 4 === 0 });

/** A pine with snow on its branches. */
function pine(g, p, k, far) {
  const sway = far ? 0 : Math.sin(time.wt * 1.1 + p.ph) * 1.5 + gust * 3 + pineShake.x * 6;
  g.fillStyle = far ? "#6f8d8c" : "#5d4a3a"; g.fillRect(p.x - 3 * k, p.base - p.h * 0.18, 6 * k, p.h * 0.2);
  for (let i = 0; i < 4; i++) {
    const y0 = p.base - p.h * (0.15 + i * 0.22), w = p.h * (0.38 - i * 0.075), top = y0 - p.h * 0.3, s = sway * (i + 1) * 0.4;
    g.fillStyle = far ? "#7d9c9a" : "#2f6b52";
    g.beginPath(); g.moveTo(p.x - w, y0); g.lineTo(p.x + s, top); g.lineTo(p.x + w, y0); g.closePath(); g.fill();
    g.fillStyle = far ? "#e8f1f4" : "#f7fbff";
    g.beginPath(); g.moveTo(p.x - w * 0.8, y0 - 2); g.quadraticCurveTo(p.x, y0 - p.h * 0.12, p.x + w * 0.8, y0 - 2); g.quadraticCurveTo(p.x, y0 - p.h * 0.05, p.x - w * 0.8, y0 - 2); g.fill();
    g.beginPath(); g.moveTo(p.x - w * 0.25 + s, top + p.h * 0.08); g.lineTo(p.x + s, top); g.lineTo(p.x + w * 0.25 + s, top + p.h * 0.08); g.closePath(); g.fill();
  }
}

/** The prayer-flag line, sagging across the pass; each flag flutters on its own. */
function flags(g, x0, y0, x1, y1, sag) {
  const n = 22, wt = time.wt, pt = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(PI * t) * (sag + flagShake.x * 8 + gust * 6)];
  g.strokeStyle = "#6b5a4a"; g.lineWidth = 1.5; g.beginPath();
  for (let i = 0; i <= 30; i++) { const p = pt(i / 30); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
  g.stroke();
  for (let i = 1; i < n; i++) {
    const p = pt(i / n), fl = Math.sin(wt * 6 + i * 1.3) * (0.18 + gust * 0.25) + flagShake.x * 0.5, s = 15;
    g.save(); g.translate(p[0], p[1]); g.rotate(fl + gust * 0.3);
    g.fillStyle = FLAG_COLS[i % FLAG_COLS.length];
    g.beginPath(); g.moveTo(-7, 0); g.lineTo(7, 0); g.lineTo(7 + fl * 6, s); g.lineTo(-7 + fl * 6, s); g.closePath(); g.fill();
    g.strokeStyle = "rgba(0,0,0,0.15)"; g.lineWidth = 1; g.stroke();
    g.restore();
  }
}

/** A small shrine on the slope: stone base, red posts and a snowy roof. */
function shrine(g, x, y) {
  g.fillStyle = "#8b97a3"; g.fillRect(x - 30, y - 8, 60, 8);
  g.fillStyle = "#b5473b"; g.fillRect(x - 22, y - 38, 6, 30); g.fillRect(x + 16, y - 38, 6, 30);
  g.fillStyle = "#6e3b2f"; g.fillRect(x - 16, y - 34, 32, 26);
  g.fillStyle = "#ffcf7a"; g.fillRect(x - 5, y - 26, 10, 12);
  g.fillStyle = "#4b5b66"; g.beginPath(); g.moveTo(x - 40, y - 36); g.quadraticCurveTo(x, y - 58, x + 40, y - 36); g.lineTo(x + 32, y - 40); g.quadraticCurveTo(x, y - 52, x - 32, y - 40); g.closePath(); g.fill();
  g.fillStyle = "#f7fbff"; g.beginPath(); g.moveTo(x - 36, y - 40); g.quadraticCurveTo(x, y - 62, x + 36, y - 40); g.quadraticCurveTo(x, y - 54, x - 36, y - 40); g.fill();
}

export const snow = {
  id: "snow", name: "Snowy pass",
  tint: [0.93, 0.97, 1.06], shadow: "rgba(70,100,150,0.28)", dust: ["#ffffff", "#b9cde2"],
  update(dt) {
    gustT -= dt;
    if (gustT <= 0 && gustT > -gustDur) gust = Math.sin(PI * (-gustT / gustDur));
    else if (gustT <= -gustDur) { gust = 0; gustT = 4 + Math.random() * 6; gustDur = 2 + Math.random() * 2; }
    flagShake.update(dt); pineShake.update(dt);
    for (const f of flakes) {
      f.y += f.v * (f.near ? 1.6 : 1) * dt; f.x += (Math.sin(time.wt * 0.8 + f.ph) * 12 - gust * 70 - 8) * dt;
      if (f.y > H + 6) { f.y = -6; f.x = Math.random() * (W + 120); }
      if (f.x < -10) f.x = W + 10;
    }
    for (const c of clumps) { c.life -= dt; c.vy += 500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    for (let i = clumps.length - 1; i >= 0; i--) if (clumps[i].life <= 0 || clumps[i].y > GROUND + 6) clumps.splice(i, 1);
  },
  impact(x, y, pow) {
    if (pow < 1.3) return;
    flagShake.kick(pow * 1.4); pineShake.kick(pow * 1.2);
    // snow slides off the nearest pines
    for (const p of PINES) {
      if (Math.abs(p.x - x) > 520) continue;
      for (let i = 0; i < 4 + pow * 3; i++) clumps.push({ x: p.x + (Math.random() - 0.5) * p.h * 0.6, y: p.base - p.h * (0.2 + Math.random() * 0.7), vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 40, r: 2 + Math.random() * 3.5, life: 1.5 });
    }
  },
  back(g) {
    const wt = time.wt;
    let gr = g.createLinearGradient(0, 0, 0, GROUND);
    gr.addColorStop(0, "#a9c4dc"); gr.addColorStop(1, "#e6eef4");
    g.fillStyle = gr; g.fillRect(-40, -40, W + 80, H + 80);
    for (const c of CLOUDS) cloud(g, ((c.x + wt * c.v) % (W + 260)) - 130, c.y, c.s, "#f4f8fb", "#d5e1ea");
    // snowy peaks: a lit face and a shadow face, snow down the top
    for (const [x, top, w] of PEAKS) {
      g.fillStyle = "#8fa6bd"; g.beginPath(); g.moveTo(x - w, 380); g.lineTo(x, top); g.lineTo(x + w, 380); g.closePath(); g.fill();
      g.fillStyle = "#7489a2"; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, 380); g.lineTo(x + w * 0.25, 380); g.closePath(); g.fill();
      g.fillStyle = "#f4f8fb"; g.beginPath(); g.moveTo(x - w * 0.35, top + (380 - top) * 0.35); g.lineTo(x, top); g.lineTo(x + w * 0.35, top + (380 - top) * 0.35);
      g.lineTo(x + w * 0.15, top + (380 - top) * 0.3); g.lineTo(x, top + (380 - top) * 0.4); g.lineTo(x - w * 0.18, top + (380 - top) * 0.28); g.closePath(); g.fill();
      g.fillStyle = "#d9e4ee"; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w * 0.35, top + (380 - top) * 0.35); g.lineTo(x + w * 0.15, top + (380 - top) * 0.3); g.closePath(); g.fill();
    }
    fillRidge(g, RIDGE, "#dbe6ee");
    for (const p of PINES_FAR) pine(g, p, 0.6, true);
    fillRidge(g, NEAR_RIDGE, "#eef4f8");
    shrine(g, 640, 412);
    flags(g, -20, 150, W + 20, 175, 70);
    // ground: packed snow with blue shadows and a few tracks
    g.fillStyle = "#f4f8fb"; g.fillRect(-40, GROUND - 6, W + 80, H - GROUND + 46);
    g.fillStyle = "#dfe9f1";
    for (let i = 0; i < 26; i++) { const x = (i * 113) % (W + 60) - 30, y = GROUND + 16 + ((i * 41) % 70); g.beginPath(); g.ellipse(x, y, 22 + (i % 3) * 9, 3, 0, 0, PI * 2); g.fill(); }
    g.fillStyle = "#c9d9e6"; g.fillRect(-40, GROUND - 6, W + 80, 4);
    for (const p of PINES) pine(g, p, 1, false);
    for (const c of clumps) { g.fillStyle = "#ffffff"; circlePath(g, [c.x, c.y], c.r); g.fill(); }
  },
  front(g) {
    for (const f of flakes) {
      g.fillStyle = f.near ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.7)";
      circlePath(g, [f.x, f.y], f.near ? f.r * 1.5 : f.r); g.fill();
    }
  },
};
