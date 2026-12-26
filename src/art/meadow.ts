// The meadow: sky, rainbows, hills, trees, bushes and grass, in a soft painted style.
// The detailed pieces (every leaf and blade) are painted once onto hidden canvases, then slid
// across the screen each frame. Farther layers slide more slowly.
type C = CanvasRenderingContext2D;
type Rgb = [number, number, number];
const TAU = Math.PI * 2;

export interface View {
  w: number;
  h: number;
  /** Height of the grass line. */
  ground: number;
}

interface Sprite { img: HTMLCanvasElement; w: number; h: number }
interface Paintings {
  clouds: Sprite[];
  stormBank: Sprite;
  rainbow: Sprite;
  green: Land;
  /** The same land under snow. Shapes match exactly, so one can fade into the other. */
  white: Land;
}

interface Land {
  hills: { far: Sprite; middle: Sprite; near: Sprite };
  trees: Sprite[];
  bushes: Sprite[];
  field: Sprite;
  front: Sprite;
}

/** A steady pseudo-random number from 0 to 1, so scenery never changes as it slides by. */
function rnd(i: number, salt: number): number {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: Rgb, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function paint(w: number, h: number, res: number, draw: (c: C) => void): Sprite {
  const img = document.createElement('canvas');
  img.width = Math.ceil(w * res);
  img.height = Math.ceil(h * res);
  const c = img.getContext('2d')!;
  c.scale(res, res);
  draw(c);
  return { img, w, h };
}

/** Calls `draw` for every scenery slot that is on screen. */
function strip(w: number, offset: number, cell: number, margin: number, draw: (i: number, x: number) => void): void {
  const last = Math.floor((offset + w + margin) / cell);
  for (let i = Math.floor((offset - margin) / cell); i <= last; i++) draw(i, i * cell - offset);
}

/** Repeats a seamless painting across the screen. */
function tile(c: C, s: Sprite, w: number, offset: number, y: number): void {
  for (let x = -(((offset % s.w) + s.w) % s.w); x < w; x += s.w) c.drawImage(s.img, x, y, s.w + 0.6, s.h);
}

function puff(c: C, x: number, y: number, r: number, color: Rgb, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(0.5, css(color, alpha * 0.6));
  g.addColorStop(1, css(color, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function paintCloud(seed: number, res: number, under: Rgb, body: Rgb, top: Rgb): Sprite {
  return paint(360, 170, res, (c) => {
    const d = dice(seed);
    const lumps = Array.from({ length: 11 }, (_, i) => {
      const k = i / 10;
      const swell = Math.sin(k * Math.PI);
      return { x: 60 + k * 240, y: 112 - swell * (18 + d() * 34), r: 24 + swell * 30 + d() * 12 };
    });
    for (const l of lumps) puff(c, l.x, l.y + 14, l.r * 1.15, under, 0.75);
    for (const l of lumps) {
      for (let i = 0; i < 9; i++) {
        const a = d() * TAU;
        const q = d() * l.r * 0.7;
        puff(c, l.x + Math.cos(a) * q, l.y - 5 + Math.sin(a) * q * 0.7, l.r * (0.35 + d() * 0.35), body, 0.55);
      }
    }
    for (const l of lumps) puff(c, l.x + 7, l.y - l.r * 0.35, l.r * 0.6, top, 0.6);
  });
}

/** One seamless ceiling of heavy cloud. Painted small, because it is soft anyway and must slide quickly. */
function paintStormBank(): Sprite {
  const w = 1800;
  const h = 360;
  return paint(w, h, 0.5, (c) => {
    const clouds = [71, 83, 97].map((s) => paintCloud(s, 1, [44, 52, 68], [84, 94, 112], [122, 132, 148]));
    for (const [n, size, drop, salt] of [[9, 1.5, 70, 31], [7, 1.9, 0, 41]]) {
      for (let i = 0; i < n; i++) {
        const s = clouds[Math.floor(rnd(i, salt) * clouds.length)];
        const k = size * (0.85 + rnd(i, salt + 1) * 0.3);
        const x = ((i + rnd(i, salt + 2) * 0.4) / n) * w;
        for (const over of [-w, 0]) c.drawImage(s.img, x + over, drop + rnd(i, salt + 3) * 40 - 60, s.w * k, s.h * k);
      }
    }
  });
}

function paintRainbow(res: number): Sprite {
  const R = 400;
  return paint(R * 2, R, res, (c) => {
    const g = c.createRadialGradient(R, R, R * 0.78, R, R, R * 0.995);
    const bands: [number, Rgb, number][] = [
      [0, [150, 90, 220], 0], [0.14, [146, 92, 220], 0.75], [0.3, [70, 120, 235], 0.85], [0.44, [60, 190, 215], 0.85],
      [0.56, [90, 205, 100], 0.9], [0.69, [250, 226, 80], 0.95], [0.81, [252, 152, 60], 0.95], [0.91, [240, 78, 78], 0.9], [1, [240, 70, 80], 0],
    ];
    for (const [at, color, a] of bands) g.addColorStop(at, css(color, a));
    c.fillStyle = g;
    c.beginPath();
    c.arc(R, R, R, 0, TAU);
    c.arc(R, R, R * 0.78, 0, TAU, true);
    c.fill();
    // The sky inside a rainbow looks a little brighter.
    puff(c, R, R, R * 0.8, [255, 255, 255], 0.22);
    // Fades into the haze near the ground.
    const fade = c.createLinearGradient(0, R * 0.45, 0, R);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0.25)');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, R * 2, R);
  });
}

/** Rolling land that repeats every `w`. `woods` adds distant treetops along the ridge. */
function paintHills(seed: number, res: number, height: number, top: Rgb, bottom: Rgb, woods: number): Sprite {
  const w = 1800;
  const h = height + 110;
  return paint(w, h, res, (c) => {
    const d = dice(seed);
    const waves = [1, 2, 3, 5, 8].map((n) => ({ n, a: (d() * 0.6 + 0.4) / n ** 0.8, p: d() * TAU }));
    const total = waves.reduce((s, v) => s + v.a, 0);
    const ridge = (x: number) => 24 + height * (0.5 + 0.5 * waves.reduce((s, v) => s + v.a * Math.sin((x / w) * TAU * v.n + v.p), 0) / total);
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) c.lineTo(x, ridge(x));
    c.lineTo(w, h);
    c.closePath();
    const g = c.createLinearGradient(0, 20, 0, h);
    g.addColorStop(0, css(top));
    g.addColorStop(1, css(bottom));
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    // Patches of sun and shade
    for (let i = 0; i < 60; i++) {
      const x = d() * w;
      const y = ridge(x) + d() * 90;
      const lit = d() > 0.5;
      const r = 40 + d() * 80;
      for (const wrap of [-w, 0, w]) {
        c.save();
        c.translate(x + wrap, y);
        c.scale(1, 0.28);
        puff(c, 0, 0, r, lit ? mix(top, [255, 250, 190], 0.4) : mix(bottom, [40, 80, 60], 0.35), 0.35);
        c.restore();
      }
    }
    c.restore();
    const count = Math.round(woods * 420);
    for (let i = 0; i < count; i++) {
      // Trees gather in clumps, leaving open meadow between them.
      const x = d() * w;
      const clump = Math.sin((x / w) * TAU * 4 + seed) + Math.sin((x / w) * TAU * 7 + seed * 2);
      if (clump < 0.1) continue;
      const y = ridge(x) + d() * 16;
      const r = 4 + d() * 7;
      const dark = mix(bottom, [38, 84, 62], 0.4 + d() * 0.2);
      for (const wrap of [-w, 0, w]) {
        c.fillStyle = css(dark);
        c.beginPath();
        c.ellipse(x + wrap, y - r * 0.7, r * 0.8, r * 1.1, 0, 0, TAU);
        c.fill();
        c.fillStyle = css(mix(dark, [215, 230, 130], 0.3), 0.8);
        c.beginPath();
        c.ellipse(x + wrap + r * 0.2, y - r, r * 0.45, r * 0.6, 0, 0, TAU);
        c.fill();
      }
    }
  });
}

const SNOW: Rgb = [250, 252, 255];

interface Clump { x: number; y: number; r: number }

/** Fills clumps with small leaves, dark underneath and sunlit on the upper right, where the sun is. */
function leaves(c: C, d: () => number, clumps: Clump[], per: number, size: number, dark: Rgb, mid: Rgb, light: Rgb): void {
  for (const [pass, density] of [[0, 0.8], [1, 1], [2, 0.75]]) {
    for (const k of clumps) {
      const n = Math.round(per * density * (k.r / 30) ** 2);
      for (let i = 0; i < n; i++) {
        const a = d() * TAU;
        const q = Math.sqrt(d()) * (pass === 0 ? 1.06 : pass === 1 ? 0.98 : 0.86);
        const nx = Math.cos(a) * q;
        const ny = Math.sin(a) * q;
        const sun = nx * 0.5 - ny * 0.85;
        if (pass === 1 && sun < -0.45 + d() * 0.4) continue;
        if (pass === 2 && sun < 0.05 + d() * 0.55) continue;
        const base = pass === 0 ? dark : pass === 1 ? mix(dark, mid, 0.55 + sun * 0.45 + d() * 0.2) : mix(mid, light, 0.3 + d() * 0.7);
        c.fillStyle = css(base, pass === 2 ? 0.9 : 1);
        c.beginPath();
        c.ellipse(k.x + nx * k.r, k.y + ny * k.r, size * (0.7 + d() * 0.6), size * (0.35 + d() * 0.25), d() * Math.PI, 0, TAU);
        c.fill();
      }
    }
  }
}

const TREE = { w: 280, h: 330, foot: 316 };

function groundShade(c: C, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.13);
  puff(c, 0, 0, r, [30, 62, 30], 0.6);
  c.restore();
}

function bark(c: C, d: () => number, x: number, foot: number, top: number, wide: number): void {
  const g = c.createLinearGradient(x - wide, 0, x + wide, 0);
  g.addColorStop(0, '#46362a');
  g.addColorStop(0.55, '#7a5f49');
  g.addColorStop(1, '#9c7d60');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - wide * 1.7, foot);
  c.quadraticCurveTo(x - wide * 0.8, foot - 20, x - wide * 0.6, top);
  c.lineTo(x + wide * 0.6, top);
  c.quadraticCurveTo(x + wide * 0.8, foot - 20, x + wide * 1.7, foot);
  c.closePath();
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 46; i++) {
    const bx = x + (d() * 2 - 1) * wide * 1.2;
    const by = top + d() * (foot - top);
    c.strokeStyle = d() > 0.45 ? 'rgba(48,34,24,0.5)' : 'rgba(190,160,125,0.35)';
    c.lineWidth = 0.8 + d() * 1.2;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx + d() * 3 - 1.5, by + 7 + d() * 14);
    c.stroke();
  }
  c.restore();
}

function paintLeafyTree(seed: number, res: number, dark: Rgb, mid: Rgb, light: Rgb, apples: boolean): Sprite {
  return paint(TREE.w, TREE.h, res, (c) => {
    const d = dice(seed);
    const x = TREE.w / 2;
    groundShade(c, x, TREE.foot, 105);
    bark(c, d, x, TREE.foot, 160, 11);
    c.lineCap = 'round';
    c.strokeStyle = '#5b4636';
    for (const [bx, by, width] of [[-52, 148, 8], [50, 140, 8], [-24, 112, 6], [28, 108, 6]]) {
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, 214);
      c.quadraticCurveTo(x + bx * 0.35, 180, x + bx, by);
      c.stroke();
    }
    const clumps: Clump[] = [];
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * TAU + d() * 0.3;
      const q = i % 3 === 0 ? 0.35 : 0.72 + d() * 0.2;
      clumps.push({ x: x + Math.cos(a) * 88 * q, y: 116 + Math.sin(a) * 72 * q, r: 27 + d() * 14 });
    }
    // Lower clumps first, so the sunlit top overlaps them.
    clumps.sort((p, q) => q.y - p.y);
    leaves(c, d, clumps, 150, 4.6, dark, mid, light);
    if (apples) {
      for (let i = 0; i < 17; i++) {
        const k = clumps[Math.floor(d() * clumps.length)];
        const ax = k.x + (d() * 2 - 1) * k.r * 0.7;
        const ay = k.y + (d() * 2 - 1) * k.r * 0.7;
        c.fillStyle = '#a92a25';
        c.beginPath();
        c.arc(ax, ay, 4.6, 0, TAU);
        c.fill();
        c.fillStyle = '#e4574a';
        c.beginPath();
        c.arc(ax + 1, ay - 1.2, 2.8, 0, TAU);
        c.fill();
      }
    }
  });
}

function paintPine(seed: number, res: number, dark: Rgb, light: Rgb): Sprite {
  return paint(TREE.w, TREE.h, res, (c) => {
    const d = dice(seed);
    const x = TREE.w / 2;
    groundShade(c, x, TREE.foot, 84);
    bark(c, d, x, TREE.foot, 262, 7);
    c.lineCap = 'round';
    // Drooping boughs from the bottom up, each a spray of needles
    for (let row = 0; row < 26; row++) {
      const k = row / 25;
      const y = 280 - k * 256;
      const reach = 76 * (1 - k) ** 0.85 + 5;
      const n = Math.round(120 * (1 - k) + 26);
      for (let i = 0; i < n; i++) {
        const side = d() * 2 - 1;
        const nx = x + side * reach * (0.85 + d() * 0.2);
        const ny = y + Math.abs(side) * reach * 0.24 + d() * 9;
        const sun = 0.42 + side * 0.32 + (d() - 0.5) * 0.5;
        c.strokeStyle = css(mix(dark, light, Math.max(0, Math.min(1, sun))));
        c.lineWidth = 1.2 + d() * 1.1;
        c.beginPath();
        c.moveTo(nx, ny);
        c.lineTo(nx + side * 9 + d() * 4 - 2, ny + 5 + d() * 6);
        c.stroke();
      }
    }
  });
}

const BUSH = { w: 200, h: 112, foot: 100 };

function paintBush(seed: number, res: number, bloom: Rgb | null, snowy: boolean): Sprite {
  return paint(BUSH.w, BUSH.h, res, (c) => {
    const d = dice(seed);
    groundShade(c, BUSH.w / 2, BUSH.foot, 96);
    const clumps: Clump[] = Array.from({ length: 11 }, (_, i) => {
      const k = i / 10;
      const swell = Math.sin((0.12 + k * 0.76) * Math.PI);
      const r = 17 + swell * 9 + d() * 5;
      return { x: 32 + k * 136, y: Math.min(BUSH.foot - r * 0.75, BUSH.foot - 14 - swell * (18 + d() * 26)), r };
    }).sort((p, q) => p.y - q.y);
    if (snowy) leaves(c, d, clumps, 170, 3.7, [62, 92, 82], [168, 190, 196], SNOW);
    else leaves(c, d, clumps, 170, 3.7, [32, 66, 36], [80, 128, 58], [168, 196, 98]);
    if (!bloom) return;
    for (let i = 0; i < 30; i++) {
      const k = clumps[Math.floor(d() * clumps.length)];
      const fx = k.x + (d() * 2 - 1) * k.r * 0.75;
      const fy = k.y + (d() * 1.4 - 0.9) * k.r * 0.75;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU + i;
        c.fillStyle = css(mix(bloom, [255, 255, 255], d() * 0.35));
        c.beginPath();
        c.arc(fx + Math.cos(a) * 2.3, fy + Math.sin(a) * 2, 1.9, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#e9b93c';
      c.beginPath();
      c.arc(fx, fy, 1.3, 0, TAU);
      c.fill();
    }
  });
}

function blade(c: C, x: number, y: number, tall: number, lean: number, wide: number): void {
  c.beginPath();
  c.moveTo(x - wide, y);
  c.quadraticCurveTo(x + lean * 0.3, y - tall * 0.6, x + lean, y - tall);
  c.quadraticCurveTo(x + lean * 0.3 + wide, y - tall * 0.5, x + wide, y);
  c.fill();
}

/** How far blades of grass rise above the grass line. */
const FRINGE = 16;

function paintField(depth: number, res: number): Sprite {
  const w = 1400;
  const h = depth + FRINGE;
  return paint(w, h, res, (c) => {
    const d = dice(77);
    const g = c.createLinearGradient(0, FRINGE, 0, h);
    g.addColorStop(0, '#87a84c');
    g.addColorStop(0.3, '#648f3a');
    g.addColorStop(1, '#3a6628');
    c.fillStyle = g;
    c.fillRect(0, FRINGE - 2, w, h);
    // Drawn from back to front, with blades growing longer as they get closer
    const count = Math.round(depth * 42);
    for (let i = 0; i < count; i++) {
      const k = (i / count) ** 0.8;
      const y = FRINGE + 1 + k * (depth + 12);
      const x = d() * w;
      // Boo's track along the top is worn shorter and lighter.
      const track = k < 0.13 && y > FRINGE + 3;
      const tall = (track ? 5 : 9 + k * 22) * (0.6 + d() * 0.7);
      const lean = (d() - 0.42) * tall * 0.9;
      const patch = 0.5 + 0.5 * Math.sin((x / w) * TAU * 3 + k * 5) * Math.sin((x / w) * TAU * 5 + 2);
      const color = mix(mix([62, 102, 38], [132, 166, 66], patch * 0.6 + d() * 0.4), [205, 212, 118], d() ** 5 * 0.9 + (track ? 0.25 : 0));
      c.fillStyle = css(mix(color, [34, 74, 30], k * 0.4));
      for (const wrap of [-w, 0, w]) if (x + wrap > -40 && x + wrap < w + 40) blade(c, x + wrap, y, tall, lean, 0.9 + k * 1.2);
    }
    // Daisies, buttercups and poppies
    for (let i = 0; i < 54; i++) {
      const k = 0.2 + 0.75 * d();
      const x = 20 + d() * (w - 40);
      const y = FRINGE + k * depth;
      const s = 0.55 + k * 0.6;
      const kind = d();
      c.strokeStyle = '#4c7a30';
      c.lineWidth = 1.5 * s;
      c.beginPath();
      c.moveTo(x, y + 13 * s);
      c.quadraticCurveTo(x + 2, y + 6, x, y);
      c.stroke();
      if (kind < 0.5) {
        c.fillStyle = '#f8f6ee';
        for (let p = 0; p < 11; p++) {
          c.save();
          c.translate(x, y);
          c.scale(1, 0.72);
          c.rotate((p / 11) * TAU);
          c.beginPath();
          c.ellipse(5.2 * s, 0, 3.8 * s, 1.35 * s, 0, 0, TAU);
          c.fill();
          c.restore();
        }
        c.fillStyle = '#e2ad2e';
        c.beginPath();
        c.ellipse(x, y, 2.6 * s, 2 * s, 0, 0, TAU);
        c.fill();
      } else {
        const [deep, bright] = kind < 0.78 ? ['#d9a21c', '#f8d64a'] : ['#b3302a', '#e8604c'];
        c.fillStyle = deep;
        c.beginPath();
        c.ellipse(x, y, 5.4 * s, 4.2 * s, 0, 0, TAU);
        c.fill();
        c.fillStyle = bright;
        for (const px of [-2.4, 2.4]) {
          c.beginPath();
          c.ellipse(x + px * s, y - 1.4 * s, 3 * s, 2.9 * s, 0, 0, TAU);
          c.fill();
        }
      }
    }
  });
}

/** Snow with soft drifts, icy patches that shine, and a few blades of grass poking through. */
function paintSnowField(depth: number, res: number): Sprite {
  const w = 1400;
  const h = depth + FRINGE;
  return paint(w, h, res, (c) => {
    const d = dice(91);
    const around = (x: number, draw: (x: number) => void) => [-w, 0, w].forEach((o) => draw(x + o));
    const g = c.createLinearGradient(0, FRINGE, 0, h);
    g.addColorStop(0, '#f4f8fd');
    g.addColorStop(0.5, '#e2ebf6');
    g.addColorStop(1, '#c3d3e8');
    c.fillStyle = g;
    c.fillRect(0, FRINGE - 3, w, h);
    for (let i = 0; i < 90; i++) {
      const x = d() * w;
      const y = FRINGE + 18 + d() * depth;
      const r = 50 + d() * 110;
      const lit = i % 2 === 0;
      around(x, (ax) => {
        c.save();
        c.beginPath();
        c.rect(0, FRINGE - 3, w, h);
        c.clip();
        c.translate(ax, y);
        c.scale(1, 0.16);
        puff(c, 0, 0, r, lit ? [255, 255, 255] : [150, 176, 212], lit ? 0.8 : 0.34);
        c.restore();
      });
    }
    // Ice: flat, bluish and shiny, so the ground looks as slippery as it is.
    for (let i = 0; i < 13; i++) {
      const x = ((i + d() * 0.6) / 13) * w;
      const y = FRINGE + 10 + (i % 3 === 0 ? d() * 8 : d() * depth * 0.8);
      const r = 34 + d() * 42;
      around(x, (ax) => {
        c.fillStyle = 'rgba(160,202,236,0.6)';
        c.beginPath();
        c.ellipse(ax, y, r, r * 0.13, 0, 0, TAU);
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.95)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(ax - r * 0.55, y - 1);
        c.lineTo(ax - r * 0.05, y - 2);
        c.moveTo(ax + r * 0.12, y + 1.5);
        c.lineTo(ax + r * 0.38, y + 1);
        c.stroke();
      });
    }
    for (let i = 0; i < 90; i++) {
      const x = d() * w;
      const k = d();
      const y = FRINGE + 2 + k * depth;
      c.fillStyle = css(mix([122, 138, 92], [176, 178, 128], d()), 0.85);
      for (let n = 0; n < 4; n++) around(x + n * 3, (ax) => blade(c, ax, y, (7 + k * 13) * (0.6 + d() * 0.6), (d() - 0.4) * 10, 0.8 + k));
    }
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(255,255,255,${0.5 + d() * 0.5})`;
      c.beginPath();
      c.arc(d() * w, FRINGE + d() * depth, 0.7 + d() * 1.1, 0, TAU);
      c.fill();
    }
  });
}

/** Tall, dark, out-of-focus grass right in front of the viewer, along the bottom edge. */
function paintFront(res: number, dark: Rgb, light: Rgb): Sprite {
  const w = 1300;
  return paint(w, 64, res * 0.4, (c) => {
    const d = dice(31);
    for (let i = 0; i < 420; i++) {
      const x = d() * w;
      c.fillStyle = css(mix(dark, light, d()), 0.9);
      const tall = 20 + d() * 38;
      const lean = (d() - 0.4) * 28;
      for (const wrap of [-w, 0, w]) blade(c, x + wrap, 66, tall, lean, 3);
    }
  });
}

let art: Paintings | null = null;
let artKey = '';

/** Paints everything for this screen size. `res` is how many real pixels there are per meadow unit. */
export function paintMeadow(v: View, res: number): void {
  const sharp = Math.max(1, Math.min(2, res));
  const depth = Math.ceil(v.h - v.ground);
  const key = `${sharp.toFixed(2)}|${depth}`;
  if (key === artKey) return;
  artKey = key;
  art = {
    clouds: [11, 23, 37, 58].map((s) => paintCloud(s, 1, [176, 196, 219], [255, 255, 255], [255, 252, 242])),
    stormBank: paintStormBank(),
    rainbow: paintRainbow(1),
    green: {
      hills: {
        far: paintHills(5, 1, 90, [150, 178, 196], [186, 206, 204], 0),
        middle: paintHills(9, 1, 62, [128, 164, 134], [160, 188, 142], 1),
        near: paintHills(14, 1, 34, [134, 168, 88], [128, 160, 76], 0.45),
      },
      trees: [
        paintLeafyTree(3, sharp, [30, 62, 32], [82, 128, 54], [176, 200, 98], false),
        paintPine(8, sharp, [22, 58, 44], [112, 158, 92]),
        paintLeafyTree(17, sharp, [36, 66, 30], [92, 134, 52], [186, 204, 100], true),
        paintLeafyTree(29, sharp, [134, 74, 92], [222, 150, 170], [252, 218, 226], false),
        paintLeafyTree(41, sharp, [40, 74, 32], [106, 146, 58], [200, 212, 112], false),
        paintPine(52, sharp, [22, 58, 44], [112, 158, 92]),
      ],
      bushes: ([[4, null], [13, [236, 130, 164]], [26, [246, 240, 226]], [35, null]] as [number, Rgb | null][]).map(([s, bloom]) => paintBush(s, sharp, bloom, false)),
      field: paintField(depth, sharp),
      front: paintFront(sharp, [26, 58, 24], [74, 112, 42]),
    },
    white: {
      hills: {
        far: paintHills(5, 1, 90, [206, 218, 234], [222, 230, 240], 0),
        middle: paintHills(9, 1, 62, [226, 234, 243], [206, 218, 230], 1),
        near: paintHills(14, 1, 34, [242, 246, 251], [214, 225, 238], 0.45),
      },
      trees: [
        paintLeafyTree(3, sharp, [58, 88, 72], [164, 186, 190], SNOW, false),
        paintPine(8, sharp, [34, 72, 62], SNOW),
        paintLeafyTree(17, sharp, [60, 90, 70], [168, 188, 190], SNOW, true),
        paintLeafyTree(29, sharp, [136, 92, 112], [224, 188, 204], SNOW, false),
        paintLeafyTree(41, sharp, [62, 94, 74], [172, 192, 194], SNOW, false),
        paintPine(52, sharp, [34, 72, 62], SNOW),
      ],
      bushes: [4, 13, 26, 35].map((s) => paintBush(s, sharp, null, true)),
      field: paintSnowField(depth, sharp),
      front: paintFront(sharp, [150, 172, 200], [236, 242, 250]),
    },
  };
}

function stand(c: C, s: Sprite, x: number, foot: number, y: number, k: number, flip: boolean): void {
  c.save();
  c.translate(x, y);
  c.scale(flip ? -k : k, k);
  c.drawImage(s.img, -s.w / 2, -foot, s.w, s.h);
  c.restore();
}

/** Everything behind Boo. `scroll` is how far she has run; `glow` (0 to 1) brightens the rainbows,
 * and `storm` and `snow` (0 to 1) bring in the bad weather. */
export function drawMeadow(c: C, v: View, scroll: number, t: number, glow: number, storm: number, snow: number, bolt: Bolt): void {
  if (!art) return;
  const a = art;
  /** Draws a piece of land green, snowy, or partway between the two. */
  const land = (draw: (l: Land) => void) => {
    if (snow < 1) draw(a.green);
    if (snow <= 0) return;
    c.globalAlpha = snow;
    draw(a.white);
    c.globalAlpha = 1;
  };
  const sky = c.createLinearGradient(0, 0, 0, v.ground);
  sky.addColorStop(0, '#3f8fd0');
  sky.addColorStop(0.45, '#86bfe6');
  sky.addColorStop(0.8, '#cfe5ee');
  sky.addColorStop(1, '#f3ecd8');
  c.fillStyle = sky;
  c.fillRect(0, 0, v.w, v.ground + 10);

  if (snow > 0) {
    const pale = c.createLinearGradient(0, 0, 0, v.ground);
    pale.addColorStop(0, '#9fb4cc');
    pale.addColorStop(0.6, '#cad7e5');
    pale.addColorStop(1, '#eef2f6');
    c.globalAlpha = snow;
    c.fillStyle = pale;
    c.fillRect(0, 0, v.w, v.ground + 10);
  }
  if (storm > 0) {
    const dark = c.createLinearGradient(0, 0, 0, v.ground);
    dark.addColorStop(0, '#39455a');
    dark.addColorStop(0.6, '#6b7a8c');
    dark.addColorStop(1, '#a3abab');
    c.globalAlpha = storm;
    c.fillStyle = dark;
    c.fillRect(0, 0, v.w, v.ground + 10);
  }
  // The sun and rainbows fade behind the storm, and come back after it.
  const clear = Math.min(1 - storm, 1 - snow * 0.85);
  c.globalAlpha = clear;
  const sx = v.w * 0.84;
  const sy = Math.max(105, v.ground * 0.2);
  puff(c, sx, sy, 300, [255, 246, 214], 0.55);
  puff(c, sx, sy, 95, [255, 252, 236], 0.95);
  puff(c, sx, sy, 48, [255, 255, 250], 1);

  // Rainbows drift past slowly, about one every screen and a half.
  strip(v.w, scroll * 0.045, 1120, 500, (i, x) => {
    const r = 370 + rnd(i, 1) * 80;
    const y = v.ground - 40;
    c.globalAlpha = (0.62 + glow * 0.38) * clear;
    c.drawImage(a.rainbow.img, x + 560 - r, y - r, r * 2, r);
    if (rnd(i, 2) > 0.45) {
      const big = r * 1.32;
      c.globalAlpha = (0.16 + glow * 0.4) * clear;
      c.drawImage(a.rainbow.img, x + 560 - big, y - big, big * 2, big);
    }
  });
  c.globalAlpha = 1;

  strip(v.w, scroll * 0.07 + t * 6, 390, 300, (i, x) => {
    const s = a.clouds[Math.floor(rnd(i, 3) * a.clouds.length)];
    const k = 0.6 + rnd(i, 5) * 0.65;
    c.globalAlpha = (0.85 + rnd(i, 21) * 0.15) * (1 - storm * 0.75);
    c.drawImage(s.img, x + rnd(i, 22) * 150, v.ground * (0.02 + rnd(i, 4) * 0.36), s.w * k, s.h * k);
  });
  if (storm > 0) {
    if (bolt.age < BOLT_LASTS) drawBolt(c, v, bolt);
    // Heavy cloud slides in from above.
    c.globalAlpha = Math.min(1, storm * 1.3);
    tile(c, a.stormBank, v.w, scroll * 0.09 + t * 34, -(1 - storm) * 220);
  }
  c.globalAlpha = 1;

  land((l) => tile(c, l.hills.far, v.w, scroll * 0.07, v.ground - 158));
  land((l) => tile(c, l.hills.middle, v.w, scroll * 0.16, v.ground - 112));
  // Morning haze settles between the hills and the field.
  const haze = c.createLinearGradient(0, v.ground - 100, 0, v.ground);
  haze.addColorStop(0, 'rgba(240,240,222,0)');
  haze.addColorStop(1, 'rgba(240,240,222,0.5)');
  c.fillStyle = haze;
  c.fillRect(0, v.ground - 100, v.w, 100);
  land((l) => tile(c, l.hills.near, v.w, scroll * 0.3, v.ground - 58));

  strip(v.w, scroll * 0.38, 250, 190, (i, x) => {
    if (rnd(i, 6) > 0.8) return;
    const kind = Math.floor(rnd(i, 9) * a.green.trees.length);
    land((l) => stand(c, l.trees[kind], x + rnd(i, 7) * 120, TREE.foot, v.ground - 4, 0.72 + rnd(i, 8) * 0.42, rnd(i, 23) > 0.5));
  });
  strip(v.w, scroll * 0.62, 290, 130, (i, x) => {
    if (rnd(i, 10) > 0.68) return;
    const kind = Math.floor(rnd(i, 13) * a.green.bushes.length);
    land((l) => stand(c, l.bushes[kind], x + rnd(i, 11) * 140, BUSH.foot, v.ground + 3, 0.68 + rnd(i, 12) * 0.38, rnd(i, 24) > 0.5));
  });

  land((l) => tile(c, l.field, v.w, scroll, v.ground - FRINGE));
  if (storm > 0) {
    // Shade over the scenery only, so Boo and the objects stay easy to see.
    c.fillStyle = `rgba(28,40,62,${0.42 * storm})`;
    c.fillRect(0, 0, v.w, v.h);
    if (bolt.age < BOLT_LASTS) {
      // One soft glow that fades, never a flicker.
      c.fillStyle = `rgba(226,234,255,${0.2 * (1 - bolt.age / BOLT_LASTS)})`;
      c.fillRect(0, 0, v.w, v.h);
    }
  }
}

/** A lightning bolt far behind the hills. `at` is where, from 0 (left) to 1 (right). */
export interface Bolt { age: number; at: number; seed: number }
const BOLT_LASTS = 0.7;

function drawBolt(c: C, v: View, bolt: Bolt): void {
  const d = dice(bolt.seed);
  const pts: [number, number][] = [];
  let x = v.w * bolt.at;
  const top = v.ground * 0.2;
  for (let i = 0; i <= 9; i++) {
    pts.push([x, top + ((v.ground - 90 - top) * i) / 9]);
    x += (d() - 0.5) * 62;
  }
  c.save();
  c.lineJoin = 'round';
  for (const [width, color] of [[18, 'rgba(190,206,255,0.28)'], [8, 'rgba(220,229,255,0.7)'], [3.6, '#ffffff']] as [number, string][]) {
    c.globalAlpha = 1 - (bolt.age / BOLT_LASTS) ** 3;
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const p of pts) c.lineTo(...p);
    c.moveTo(...pts[4]);
    c.lineTo(pts[4][0] + 34, pts[5][1] + 6);
    c.lineTo(pts[4][0] + 46, pts[6][1] + 12);
    c.stroke();
  }
  c.restore();
}

const wrap = (n: number, size: number) => ((n % size) + size) % size;

/** Slanting rain, splashes and leaves on the wind, drawn in front of everything. */
export function drawRain(c: C, v: View, t: number, storm: number): void {
  if (storm <= 0) return;
  c.save();
  c.lineCap = 'round';
  for (const [salt, length, speed, width, alpha] of [[51, 20, 900, 1.1, 0.3], [61, 34, 1350, 1.7, 0.42]]) {
    c.strokeStyle = `rgba(214,228,244,${alpha})`;
    c.lineWidth = width;
    c.beginPath();
    const n = Math.round((v.w / 13) * storm);
    for (let i = 0; i < n; i++) {
      const y = wrap(rnd(i, salt) * 2000 + t * speed, v.h + 60) - 40;
      const x = wrap(rnd(i, salt + 1) * 5000 - t * speed * 0.35, v.w + 60) - 30;
      c.moveTo(x, y);
      c.lineTo(x - length * 0.35, y + length);
    }
    c.stroke();
  }
  c.strokeStyle = 'rgba(226,238,250,0.55)';
  c.lineWidth = 1.3;
  for (let i = 0; i < Math.round((v.w / 42) * storm); i++) {
    const life = t * 3 + rnd(i, 71);
    const k = life - Math.floor(life);
    const turn = Math.floor(life);
    c.globalAlpha = 1 - k;
    c.beginPath();
    c.ellipse(rnd(i + turn * 7, 72) * v.w, v.ground + 6 + rnd(i + turn * 7, 73) * (v.h - v.ground - 20), 2 + k * 9, 0.8 + k * 2.6, 0, 0, TAU);
    c.stroke();
  }
  for (let i = 0; i < 11; i++) {
    const x = v.w + 40 - wrap(rnd(i, 81) * 3000 + t * (420 + rnd(i, 82) * 260), v.w + 80);
    const y = v.ground * (0.35 + rnd(i, 83) * 0.6) + Math.sin(t * 3 + i * 2) * 24;
    c.globalAlpha = 0.9 * storm;
    c.fillStyle = ['#7f9c4b', '#b98a3e', '#5f8440'][i % 3];
    c.beginPath();
    c.ellipse(x, y, 6.5, 3, t * 7 + i, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** Blurry grass nearest the viewer, drawn after Boo and the objects. It stays below them. */
export function drawFront(c: C, v: View, scroll: number, snow: number): void {
  if (!art) return;
  if (snow < 1) tile(c, art.green.front, v.w, scroll * 1.35, v.h - 50);
  c.globalAlpha = snow;
  if (snow > 0) tile(c, art.white.front, v.w, scroll * 1.35, v.h - 50);
  c.globalAlpha = 1;
}

/** Falling flakes, drawn in front of everything. The near ones are bigger and quicker. */
export function drawSnow(c: C, v: View, t: number, scroll: number, snow: number): void {
  if (snow <= 0) return;
  c.fillStyle = '#ffffff';
  for (const [salt, size, speed, share, alpha] of [[91, 1.7, 60, 9, 0.75], [95, 2.8, 95, 14, 0.9], [99, 4.6, 150, 38, 0.8]]) {
    c.globalAlpha = alpha * snow;
    c.beginPath();
    for (let i = 0; i < v.w / share; i++) {
      const sway = Math.sin(t * (0.8 + rnd(i, salt)) + i) * 16;
      const x = wrap(rnd(i, salt + 1) * 5000 - t * speed * 0.5 - scroll * size * 0.12 + sway, v.w + 20) - 10;
      const y = wrap(rnd(i, salt + 2) * 3000 + t * speed * (0.8 + rnd(i, salt + 3) * 0.4), v.h + 20) - 10;
      const r = size * (0.7 + rnd(i, salt + 3) * 0.6);
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU);
    }
    c.fill();
  }
  c.globalAlpha = 1;
}
