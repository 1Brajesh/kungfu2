// The painted stages: the backdrops from the original KungFu game (public/backdrops/), with moving
// bits drawn in code on top: floating motes or embers, falling leaves, drifting mist, glowing lights,
// waterfall spray and birds that fly past and take off at big hits.
// Each painting has a floor band across the bottom that the fighters' ground line (y 448) falls on.
import { W, H, GROUND, PI, time } from "../config.js";
import { circlePath } from "../draw.js";
import { tumbleFlake } from "./common.js";

const rand = (a, b) => a + Math.random() * (b - a);

/**
 * o: id, name, file, tint, shadow, dust, fallback [top, bottom] colours (while the picture loads),
 *    motes { n, col, rise, size }, leaves { n, cols }, mist [{ y, h, a, v }], glows [{ x, y, r, col, a }],
 *    spray [{ x, y, w }], birds: colour of the birds, perch: [x, y] where a flock waits to be startled,
 *    lift: px to raise the painting so its floor meets the fighters' feet (the bottom rows are stretched to fill).
 */
function painted(o) {
  let img = null, ready = false;
  const load = () => { if (img) return; img = new Image(); img.onload = () => { ready = true; }; img.src = `backdrops/${o.file}`; };
  const motes = [], leaves = [], spray = [];
  let flock = [], flockT = rand(4, 9);
  for (let i = 0; i < (o.motes?.n || 0); i++) motes.push({ x: rand(0, W), y: rand(40, GROUND), ph: rand(0, 6), s: rand(0.6, 1.4) });
  for (let i = 0; i < (o.leaves?.n || 0); i++) leaves.push({ x: rand(0, W), y: rand(-H, H), vx: rand(-25, -8), vy: rand(28, 50), r: rand(0, 6), vr: rand(-3, 3), s: rand(2.5, 4.5), c: i % o.leaves.cols.length });
  let burst = [];

  /** A few birds crossing the sky (or taking off from the perch, after a big hit). */
  function launchFlock(fromPerch) {
    const n = Math.floor(rand(3, 7)), dir = Math.random() < 0.5 ? 1 : -1;
    const [px, py] = fromPerch && o.perch ? o.perch : [dir > 0 ? -40 : W + 40, rand(50, 170)];
    flock = flock.concat(Array.from({ length: n }, (_, i) => ({
      x: px + rand(-20, 20) - dir * i * 18, y: py + rand(-12, 12) + i * 6, vx: dir * rand(70, 110), vy: fromPerch ? rand(-80, -40) : rand(-8, 8),
      ph: rand(0, 6), s: rand(0.7, 1.1),
    })));
  }

  return {
    id: o.id, name: o.name, tint: o.tint, shadow: o.shadow, dust: o.dust, painted: true,
    update(dt) {
      load();
      const wt = time.wt;
      for (const m of motes) {
        m.y -= (o.motes.rise || 0) * m.s * dt; m.x += Math.sin(wt * 0.7 + m.ph) * 8 * dt;
        if (m.y < 20) { m.y = GROUND + rand(0, 40); m.x = rand(0, W); }
        if (m.y > GROUND + 60) m.y = 30;
      }
      for (const p of leaves) {
        p.x += (p.vx + Math.sin(wt * 1.1 + p.r * 2) * 16) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        if (p.y > H + 10 || p.x < -20) { p.y = rand(-60, -10); p.x = rand(0, W + 140); }
      }
      for (const p of burst) { p.life -= dt; p.vy = Math.min(55, p.vy + 110 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
      burst = burst.filter((p) => p.life > 0 && p.y < H + 10);
      for (const s of o.spray || []) if (Math.random() < dt * 30) spray.push({ x: s.x + rand(-s.w, s.w), y: s.y, vx: rand(-15, 15), vy: rand(-40, -10), life: rand(0.8, 1.6), max: 1.6, r: rand(6, 14) });
      for (const p of spray) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 8 * dt; }
      for (let i = spray.length - 1; i >= 0; i--) if (spray[i].life <= 0) spray.splice(i, 1);
      if (o.birds) {
        if ((flockT -= dt) <= 0) { flockT = rand(9, 18); launchFlock(false); }
        for (const b of flock) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy *= Math.exp(-1.2 * dt); }
        flock = flock.filter((b) => b.x > -80 && b.x < W + 80 && b.y > -60);
      }
    },
    impact(x, y, pow) {
      if (pow < 1.3) return;
      if (o.birds && o.perch) launchFlock(true);
      if (o.leaves) for (let i = 0; i < 4 + pow * 5; i++) {
        burst.push({ x: x + rand(-300, 300), y: rand(-10, 80), vx: rand(-40, 40), vy: rand(10, 40), r: rand(0, 6), vr: rand(-6, 6), s: rand(2.5, 4.5), c: i % o.leaves.cols.length, life: 6 });
      }
      for (const m of motes) if (Math.abs(m.x - x) < 200) m.y -= rand(10, 40) * pow;
    },
    back(g) {
      load();
      const wt = time.wt;
      if (ready) {
        const lift = o.lift || 0;
        g.drawImage(img, -10, -6 - lift, W + 20, H + 12);
        // the painting's bottom edge, stretched to fill the strip it left
        if (lift) g.drawImage(img, 0, img.height * 0.97, img.width, img.height * 0.03, -10, H + 4 - lift, W + 20, lift + 4);
      }
      else {
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, o.fallback[0]); gr.addColorStop(1, o.fallback[1]);
        g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
      }
      // lights that breathe: lanterns, the setting sun
      for (const l of o.glows || []) {
        const a = l.a * (0.75 + 0.25 * Math.sin(wt * 1.7 + l.x));
        const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
        gr.addColorStop(0, `rgba(${l.col},${a})`); gr.addColorStop(1, `rgba(${l.col},0)`);
        g.fillStyle = gr; circlePath(g, [l.x, l.y], l.r); g.fill();
      }
      for (const p of spray) { g.fillStyle = `rgba(255,255,255,${0.35 * (p.life / p.max)})`; circlePath(g, [p.x, p.y], p.r); g.fill(); }
      // mist: two soft flat clouds per band, drifting across and wrapping round off screen
      const span = W + 600;
      for (const m of o.mist || []) {
        for (const off of [0, span / 2]) {
          const cx = ((m.v * wt + off) % span) - 300;
          g.save(); g.translate(cx, m.y); g.scale(1, m.h / 300);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, 300);
          gr.addColorStop(0, `rgba(255,255,255,${m.a})`); gr.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = gr; circlePath(g, [0, 0], 300); g.fill();
          g.restore();
        }
      }
      // birds: two strokes that flap
      if (o.birds) {
        g.strokeStyle = o.birds; g.lineCap = "round"; g.lineJoin = "round";
        for (const b of flock) {
          const f = Math.sin(wt * 9 + b.ph) * 4 * b.s, w = 8 * b.s;
          g.lineWidth = 2 * b.s;
          g.beginPath(); g.moveTo(b.x - w, b.y - f); g.quadraticCurveTo(b.x - w * 0.4, b.y - 3 * b.s, b.x, b.y); g.quadraticCurveTo(b.x + w * 0.4, b.y - 3 * b.s, b.x + w, b.y - f); g.stroke();
        }
      }
    },
    front(g) {
      const wt = time.wt;
      if (o.motes) {
        for (const m of motes) {
          const a = 0.5 + 0.5 * Math.sin(wt * 2.3 + m.ph);
          g.fillStyle = `rgba(${o.motes.col},${0.15 + 0.6 * a})`; circlePath(g, [m.x, m.y], (o.motes.size || 2) * m.s); g.fill();
        }
      }
      if (o.leaves) {
        for (const p of leaves) tumbleFlake(g, p, o.leaves.cols[p.c], p.s, p.s * 0.4);
        for (const p of burst) tumbleFlake(g, p, o.leaves.cols[p.c], p.s, p.s * 0.4);
      }
    },
  };
}

export const grove = painted({
  id: "grove", name: "Lantern grove", file: "bamboo-forest.jpg", lift: 58,
  tint: [1.02, 0.95, 0.8], shadow: "rgba(50,35,10,0.35)", dust: ["#d9bf8f", "#9c7f52"], fallback: ["#e3b76a", "#6b5a30"],
  motes: { n: 26, col: "255,226,140", rise: 9, size: 1.8 }, leaves: { n: 12, cols: ["#a6b852", "#c9b75a", "#7f9a44"] },
  glows: [{ x: 124, y: 232, r: 46, col: "255,200,110", a: 0.45 }, { x: 470, y: 92, r: 150, col: "255,220,150", a: 0.18 }],
  birds: "rgba(60,45,25,0.8)",
});
export const palace = painted({
  id: "palace", name: "Palace terrace", file: "pagoda-sunset.jpg",
  tint: [1.06, 0.84, 0.7], shadow: "rgba(70,20,10,0.38)", dust: ["#e0a878", "#97563a"], fallback: ["#e8763a", "#5a2a18"],
  motes: { n: 30, col: "255,170,80", rise: 22, size: 1.6 }, // embers
  glows: [{ x: 462, y: 290, r: 120, col: "255,210,120", a: 0.3 }],
  birds: "rgba(40,15,10,0.85)", perch: [640, 220],
});
export const falls = painted({
  id: "falls", name: "Waterfall cliffs", file: "mountain-panorama.jpg", lift: 18,
  tint: [0.95, 0.98, 1.04], shadow: "rgba(30,50,70,0.3)", dust: ["#e9e4d6", "#a59c86"], fallback: ["#bcd6ea", "#7d7360"],
  mist: [{ y: 312, h: 50, a: 0.45, v: 14 }, { y: 382, h: 40, a: 0.35, v: 9 }],
  spray: [{ x: 410, y: 402, w: 18 }, { x: 790, y: 312, w: 22 }],
  birds: "rgba(40,50,60,0.75)", perch: [500, 122],
});
export const shrine = painted({
  id: "shrine", name: "Mountain shrine", file: "mountain-panorama2.jpg",
  tint: [0.97, 0.99, 1.03], shadow: "rgba(30,45,65,0.3)", dust: ["#ece6d8", "#a89f8a"], fallback: ["#cfe2f0", "#857b68"],
  mist: [{ y: 360, h: 45, a: 0.4, v: 11 }],
  leaves: { n: 10, cols: ["#f3a6c0", "#f7c4d6", "#e88aab"] }, // blossom petals on the wind
  birds: "rgba(40,50,60,0.75)", perch: [300, 160],
});
