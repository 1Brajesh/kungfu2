// The fighters you can pick. Everyone has the same moves; they differ in size, strength, speed,
// how much a hit hurts them, their look and one signature move (used when the gold meter is full).
//   size: scales the whole body (and so the reach and the target)   power: damage dealt
//   speed: walking speed   quick: how fast attacks play out   tough: damage taken (lower is tougher)
//   pal: colours, alt: colours when both players pick the same fighter
//   look: hair (short, bun, bald, pony), band (headband), beard, outfit (gi, robe, vest), bulk (limb thickness), face
export const ROSTER = [
  {
    id: "kai", name: "KAI", blurb: "Balanced all-rounder", size: 1, power: 1, speed: 1, quick: 1, tough: 1,
    special: "thunder", specialName: "THUNDER FEET", specialHow: "three kicks, stepping in",
    pal: { gi: "#f3efe6", pants: "#f3efe6", sleeve: "#f3efe6", skin: "#eab48c", hair: "#2a1a12", band: "#e23a3f", belt: "#1d1622", trim: "#e23a3f" },
    alt: { gi: "#34303c", pants: "#34303c", sleeve: "#34303c", skin: "#eab48c", hair: "#2a1a12", band: "#f4b733", belt: "#c0392b", trim: "#f4b733" },
    look: { hair: "short", band: true, outfit: "gi", bulk: 1, face: {} },
  },
  {
    id: "rin", name: "RIN", blurb: "Small and quick", size: 0.96, power: 1, speed: 1.18, quick: 1.22, tough: 1,
    special: "swallow", specialName: "SWALLOW PALM", specialHow: "darts in with both palms",
    pal: { gi: "#3361d1", pants: "#2a2f45", sleeve: "#3361d1", skin: "#b9794f", hair: "#151018", band: "#f4b733", belt: "#ece5d3", trim: "#f4b733" },
    alt: { gi: "#c83a4a", pants: "#3a2530", sleeve: "#c83a4a", skin: "#b9794f", hair: "#151018", band: "#ffd93b", belt: "#1d1622", trim: "#ffd93b" },
    look: { hair: "bun", outfit: "gi", bulk: 0.92, face: { eye: 1.15, lash: true } },
  },
  {
    id: "bo", name: "BO", blurb: "Big, slow, hits hard", size: 1.07, power: 1.06, speed: 0.84, quick: 0.9, tough: 0.96,
    special: "charge", specialName: "BULL CHARGE", specialHow: "a charge that hits can't stop",
    pal: { gi: "#e8892b", pants: "#9c3d22", sleeve: "#e8892b", skin: "#c98a5c", hair: "#3b2a22", band: "#7a2b1b", belt: "#7a2b1b", trim: "#5a2e1a" },
    alt: { gi: "#7d8a96", pants: "#3f4a55", sleeve: "#7d8a96", skin: "#c98a5c", hair: "#3b2a22", band: "#2f3a44", belt: "#2f3a44", trim: "#5a2e1a" },
    look: { hair: "bald", beard: true, outfit: "robe", bulk: 1.22, face: { brow: 2.4, eye: 0.85 } },
  },
  {
    id: "yue", name: "YUE", blurb: "Long legs, high kicks", size: 1.03, power: 0.97, speed: 1.06, quick: 1, tough: 1,
    special: "flip", specialName: "MOON FLIP", specialHow: "a backflip kick, great against jumps",
    pal: { gi: "#2f9e6e", pants: "#5b3d8c", sleeve: "#f0c29a", skin: "#f0c29a", hair: "#1a1320", band: "#ff5d8f", belt: "#ff5d8f", trim: "#ffd93b" },
    alt: { gi: "#d9a520", pants: "#24324f", sleeve: "#f0c29a", skin: "#f0c29a", hair: "#1a1320", band: "#3fc6e0", belt: "#3fc6e0", trim: "#24324f" },
    look: { hair: "pony", outfit: "vest", bulk: 0.96, face: { liner: true } },
  },
];

export const charById = (id) => ROSTER.find((c) => c.id === id) || ROSTER[0];
export const randomChar = (not) => { const pool = ROSTER.filter((c) => c.id !== not); return pool[Math.floor(Math.random() * pool.length)]; };
