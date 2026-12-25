// The meadow: sky, rainbows, hills, trees, bushes and grass. Farther layers slide more slowly.
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export interface View {
  w: number;
  h: number;
  /** Height of the grass line. */
  ground: number;
}

/** A steady pseudo-random number from 0 to 1, so scenery never changes as it slides by. */
function rnd(i: number, salt: number): number {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Calls `draw` for every scenery slot that is on screen. */
function strip(w: number, offset: number, cell: number, margin: number, draw: (i: number, x: number) => void): void {
  const last = Math.floor((offset + w + margin) / cell);
  for (let i = Math.floor((offset - margin) / cell); i <= last; i++) draw(i, i * cell - offset);
}

const BOW = ['#ff6f7d', '#ffa552', '#ffe066', '#7ddc8a', '#64bdf5', '#a98bf0'];

function rainbow(c: C, x: number, y: number, r: number, alpha: number): void {
  if (alpha <= 0) return;
  const band = r * 0.05;
  c.save();
  c.globalAlpha = alpha;
  c.lineWidth = band + 0.7;
  BOW.forEach((color, i) => {
    c.beginPath();
    c.arc(x, y, r - i * band, Math.PI, TAU);
    c.strokeStyle = color;
    c.stroke();
  });
  c.restore();
}

function cloud(c: C, x: number, y: number, s: number): void {
  c.beginPath();
  for (const [dx, dy, r] of [[-46, 6, 24], [-18, -10, 32], [18, -6, 28], [46, 8, 22], [0, 10, 28]]) {
    c.moveTo(x + dx * s + r * s, y + dy * s);
    c.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
  }
  c.fill();
}

function hills(c: C, v: View, offset: number, base: number, size: number, wave: number, color: string): void {
  c.beginPath();
  c.moveTo(0, v.h);
  for (let x = 0; x <= v.w + 16; x += 16) {
    const a = (x + offset) / wave;
    c.lineTo(x, base - (Math.sin(a) * 0.6 + Math.sin(a * 0.47 + 1.3) * 0.4) * size);
  }
  c.lineTo(v.w + 16, v.h);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function tree(c: C, x: number, y: number, s: number, kind: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#a5714c';
  c.beginPath();
  c.moveTo(-11, 6);
  c.lineTo(-7, -80);
  c.lineTo(7, -80);
  c.lineTo(11, 6);
  c.fill();
  if (kind < 0.3) {
    for (const [ty, tw] of [[-50, 58], [-92, 47], [-132, 34]]) {
      c.fillStyle = '#3f9f6b';
      c.beginPath();
      c.moveTo(-tw, ty);
      c.quadraticCurveTo(0, ty + 14, tw, ty);
      c.lineTo(0, ty - 66);
      c.fill();
    }
  } else {
    const blossom = kind > 0.78;
    const puffs = [[-34, -92, 34], [34, -92, 34], [0, -128, 42], [0, -88, 38]];
    for (const [shade, d] of [[blossom ? '#f08fb4' : '#4aa957', 0], [blossom ? '#ffb5d0' : '#69c566', 7]] as [string, number][]) {
      c.fillStyle = shade;
      c.beginPath();
      for (const [px, py, r] of puffs) {
        c.moveTo(px - d + r - d, py - d);
        c.arc(px - d, py - d, r - d, 0, TAU);
      }
      c.fill();
    }
    if (!blossom && kind > 0.55) {
      c.fillStyle = '#ff6b5e';
      for (const [ax, ay] of [[-36, -88], [-6, -132], [22, -108], [38, -82], [-8, -92]]) {
        c.beginPath();
        c.arc(ax, ay, 6, 0, TAU);
        c.fill();
      }
    }
  }
  c.restore();
}

function bush(c: C, x: number, y: number, s: number, kind: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (const [color, d] of [['#3c9a50', 0], ['#58b85b', 6]] as [string, number][]) {
    c.fillStyle = color;
    c.beginPath();
    for (const [px, py, r] of [[-38, -14, 26], [-10, -30, 32], [24, -24, 29], [46, -10, 21]]) {
      c.moveTo(px - d + r - d, py - d);
      c.arc(px - d, py - d, r - d, 0, TAU);
    }
    c.fill();
  }
  c.fillStyle = ['#ff8fb8', '#ffe066', '#ffffff'][Math.floor(kind * 3)];
  for (const [ax, ay] of [[-42, -20], [-18, -44], [2, -22], [28, -36], [44, -14]]) {
    c.beginPath();
    c.arc(ax, ay, 4.5, 0, TAU);
    c.fill();
  }
  c.restore();
}

function flower(c: C, x: number, y: number, s: number, color: string): void {
  c.strokeStyle = '#3f9f4c';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - 17 * s);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const px = x + Math.cos(a) * 5 * s;
    const py = y - 20 * s + Math.sin(a) * 5 * s;
    c.moveTo(px + 4 * s, py);
    c.arc(px, py, 4 * s, 0, TAU);
  }
  c.fill();
  c.fillStyle = '#ffb733';
  c.beginPath();
  c.arc(x, y - 20 * s, 3.4 * s, 0, TAU);
  c.fill();
}

/** Everything behind Tilly. `scroll` is how far she has run; `glow` (0 to 1) brightens the rainbows. */
export function drawMeadow(c: C, v: View, scroll: number, t: number, glow: number): void {
  const sky = c.createLinearGradient(0, 0, 0, v.ground);
  sky.addColorStop(0, '#6cc5f5');
  sky.addColorStop(0.65, '#bfeafd');
  sky.addColorStop(1, '#fff4d9');
  c.fillStyle = sky;
  c.fillRect(0, 0, v.w, v.h);

  const sx = v.w * 0.86;
  const sy = Math.max(100, v.ground * 0.2);
  for (const [r, color] of [[78, 'rgba(255,240,170,0.35)'], [58, 'rgba(255,236,140,0.6)'], [42, '#ffe169']] as [number, string][]) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(sx, sy, r, 0, TAU);
    c.fill();
  }

  // Rainbows drift past slowly, one about every screen and a half.
  strip(v.w, scroll * 0.045, 980, 460, (i, x) => {
    const r = 330 + rnd(i, 1) * 90;
    rainbow(c, x + 520, v.ground - 60, r, 0.62 + glow * 0.38);
    if (rnd(i, 2) > 0.5) rainbow(c, x + 520, v.ground - 60, r + 70, 0.2 + glow * 0.3);
  });

  c.fillStyle = 'rgba(255,255,255,0.92)';
  strip(v.w, scroll * 0.07 + t * 7, 330, 130, (i, x) => {
    cloud(c, x + rnd(i, 3) * 160, v.ground * (0.1 + rnd(i, 4) * 0.34), 0.65 + rnd(i, 5) * 0.6);
  });

  hills(c, v, scroll * 0.1, v.ground - 92, 46, 210, '#b4e3a5');
  hills(c, v, scroll * 0.2, v.ground - 46, 32, 170, '#94d67f');
  strip(v.w, scroll * 0.32, 215, 110, (i, x) => {
    if (rnd(i, 6) < 0.78) tree(c, x + rnd(i, 7) * 110, v.ground - 8, 0.85 + rnd(i, 8) * 0.55, rnd(i, 9));
  });
  hills(c, v, scroll * 0.45, v.ground - 7, 7, 120, '#7ccb62');
  strip(v.w, scroll * 0.62, 270, 100, (i, x) => {
    if (rnd(i, 10) < 0.7) bush(c, x + rnd(i, 11) * 130, v.ground + 6, 0.75 + rnd(i, 12) * 0.45, rnd(i, 13));
  });

  // The field she runs on
  const grass = c.createLinearGradient(0, v.ground, 0, v.h);
  grass.addColorStop(0, '#79d055');
  grass.addColorStop(1, '#4caa45');
  c.fillStyle = grass;
  c.fillRect(0, v.ground, v.w, v.h - v.ground);
  c.fillStyle = '#96e06c';
  c.fillRect(0, v.ground, v.w, 7);
  c.fillStyle = '#5dbb4a';
  c.beginPath();
  strip(v.w, scroll, 46, 30, (i, x) => {
    const gx = x + rnd(i, 14) * 30;
    const deep = i % 2 ? 0 : 26 + rnd(i, 15) * (v.h - v.ground - 40);
    const gy = v.ground + 3 + deep;
    for (const lean of [-7, 0, 7]) {
      c.moveTo(gx + lean - 3, gy);
      c.lineTo(gx + lean * 1.7, gy - 13);
      c.lineTo(gx + lean + 3, gy);
    }
  });
  c.fill();
  strip(v.w, scroll, 150, 30, (i, x) => {
    if (rnd(i, 16) < 0.65) {
      const color = ['#ffffff', '#ff9ec4', '#ffe066', '#c3a5ff'][Math.floor(rnd(i, 17) * 4)];
      flower(c, x + rnd(i, 18) * 100, v.ground + 42 + rnd(i, 19) * Math.max(10, v.h - v.ground - 60), 1 + rnd(i, 20) * 0.4, color);
    }
  });
}
