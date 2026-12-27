// Boo, a patchwork toy kitten in yellow rain boots. Drawn with shapes, so there are no image files.
export type Mood = 'happy' | 'ouch' | 'rest';

export interface Pose {
  /** Running cycle, in radians. */
  stride: number;
  grounded: boolean;
  /** Upward speed, for tilting in the air. */
  vy: number;
  mood: Mood;
  /** Clock for blinking and the tail. */
  t: number;
  /** 0 to 1, how squashed she is just after landing. */
  squash: number;
  /** 0 to 1 through the somersault of a double jump. */
  flip: number;
  /** Feet first, leaning back. */
  sliding: boolean;
  /** 0 (on her feet) to 1 (flat on her back after a slip). */
  fallen: number;
}

const INK = '#5b3a4a';
const FUR = '#fff3df';
const APRICOT = '#f7a964';
const CORAL = '#f0706a';
const MINT = '#5fc9b0';
const MINT_DARK = '#3fa991';
const BOOT = '#ffd23f';

type C = CanvasRenderingContext2D;

export function blob(c: C, x: number, y: number, rx: number, ry: number, fill: string, rot = 0, line = 3): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  }
}

/** A round-ended limb: an outline stroke with a colored stroke on top. */
export function limb(c: C, pts: [number, number][], w: number, color: string): void {
  c.beginPath();
  c.moveTo(...pts[0]);
  if (pts.length === 3) c.quadraticCurveTo(...pts[1], ...pts[2]);
  else c.lineTo(...pts[1]);
  c.lineWidth = w + 6;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}

function leg(c: C, hipX: number, swing: number, lift: number, far: boolean): void {
  const footX = hipX + swing * 17;
  const footY = -9 - lift;
  limb(c, [[hipX, -34], [footX - 2, footY - 6]], 10, far ? '#ecd9bd' : FUR);
  c.save();
  c.translate(footX, footY);
  c.rotate(-swing * 0.35 + lift * 0.02);
  c.beginPath();
  c.moveTo(-9, -12);
  c.lineTo(6, -12);
  c.lineTo(7, -3);
  c.quadraticCurveTo(18, -3, 17, 8);
  c.lineTo(-9, 8);
  c.closePath();
  c.fillStyle = far ? '#e5b52c' : BOOT;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
}

function button(c: C, x: number, y: number, r: number, color: string): void {
  blob(c, x, y, r, r, color, 0, 2);
  c.fillStyle = INK;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    c.beginPath();
    c.arc(x + dx * r * 0.3, y + dy * r * 0.3, r * 0.14, 0, Math.PI * 2);
    c.fill();
  }
}

function ear(c: C, x: number, y: number, rot: number, fill: string, inner: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.moveTo(-17, 6);
  c.quadraticCurveTo(-10, -22, 0, -29);
  c.quadraticCurveTo(11, -21, 17, 6);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  c.beginPath();
  c.moveTo(-8, 3);
  c.quadraticCurveTo(-4, -14, 0, -18);
  c.quadraticCurveTo(5, -13, 8, 3);
  c.closePath();
  c.fillStyle = inner;
  c.fill();
  c.restore();
}

function face(c: C, mood: Mood, t: number): void {
  const blink = mood === 'happy' && t % 3.4 < 0.13;
  c.lineWidth = 3.2;
  c.strokeStyle = INK;
  for (const x of [-7, 21]) {
    if (mood === 'ouch') {
      const s = x < 0 ? 1 : -1;
      c.beginPath();
      c.moveTo(x - 5 * s, -6);
      c.lineTo(x + 5 * s, 0);
      c.lineTo(x - 5 * s, 6);
      c.stroke();
    } else if (blink || mood === 'rest') {
      c.beginPath();
      c.arc(x, mood === 'rest' ? -3 : 1, 6, Math.PI * 0.1, Math.PI * 0.9);
      c.stroke();
    } else {
      blob(c, x, 0, 6, 8, INK, 0, 0);
      blob(c, x + 2, -3, 2.4, 2.8, '#fff', 0, 0);
      blob(c, x - 2, 3.5, 1.3, 1.3, '#fff', 0, 0);
    }
  }
  blob(c, -16, 12, 6.5, 4, '#ffb3a7', 0, 0);
  blob(c, 30, 12, 5, 4, '#ffb3a7', 0, 0);
  blob(c, 8, 8, 3.8, 2.8, CORAL, 0, 0);
  c.lineWidth = 2.6;
  c.beginPath();
  if (mood === 'ouch') {
    c.ellipse(8, 17, 4, 5, 0, 0, Math.PI * 2);
  } else {
    c.moveTo(0, 13);
    c.quadraticCurveTo(4, 19, 8, 13);
    c.quadraticCurveTo(12, 19, 16, 13);
  }
  c.stroke();
  c.lineWidth = 1.8;
  for (const [x1, y1, x2, y2] of [[-22, 6, -39, 2], [-22, 12, -39, 14], [34, 7, 46, 3], [34, 12, 46, 14]]) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }
}

/** Draws Boo facing right with her feet at 0,0. */
export function drawBoo(c: C, p: Pose): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const resting = p.mood === 'rest';
  const tipped = p.sliding || p.fallen > 0;
  const run = p.grounded && !resting && !tipped;
  const bob = run ? Math.abs(Math.sin(p.stride)) * 5 : 0;
  if (p.sliding) {
    // Tips her back around her hips, which sit just above the grass.
    c.translate(-8, -27);
    c.rotate(-0.95);
    c.translate(0, 34);
  } else if (p.fallen > 0) {
    // Feet fly out from under her and she lands on her back.
    c.translate(-14 * p.fallen, -34 + 10 * p.fallen);
    c.rotate(-1.42 * p.fallen);
    c.translate(0, 34);
  } else if (!p.grounded) {
    c.translate(0, -50);
    c.rotate(p.flip * Math.PI * 2);
    c.rotate(Math.max(-0.2, Math.min(0.16, -p.vy / 5200)));
    c.translate(0, 50);
  }
  c.scale(1 + p.squash * 0.12, 1 - p.squash * 0.14);

  const sway = Math.sin(p.t * 6) * 5;
  // Tail, with stripes
  c.save();
  c.translate(0, -bob);
  const tip: [number, number] = p.grounded ? [-50, -72 + sway] : [-54, -34 + sway];
  limb(c, [[-13, -36], [-46, -28], tip], 10, APRICOT);
  c.setLineDash([6, 11]);
  c.lineCap = 'butt';
  c.lineWidth = 10;
  c.strokeStyle = CORAL;
  c.beginPath();
  c.moveTo(-13, -36);
  c.quadraticCurveTo(-46, -28, ...tip);
  c.stroke();
  c.restore();

  // Far leg and arm
  if (run) leg(c, 5, Math.sin(p.stride + Math.PI), Math.max(0, Math.cos(p.stride + Math.PI)) * 13, true);
  else if (resting) leg(c, 9, 0.7, 0, true);
  else if (tipped) leg(c, 9, 0.75, 7, true);
  else leg(c, 6, 1.05, 13, true);
  const arm = run ? Math.sin(p.stride) : 0;
  c.save();
  c.translate(0, -bob);
  if (p.grounded && !tipped) limb(c, [[10, -52], [18 - arm * 14, -38]], 9, '#ecd9bd');
  else limb(c, [[10, -54], [32, -70]], 9, '#ecd9bd');
  c.restore();
  // Near leg
  if (run) leg(c, -5, Math.sin(p.stride), Math.max(0, Math.cos(p.stride)) * 13, false);
  else if (resting) leg(c, -7, 0, 0, false);
  else if (tipped) leg(c, -3, 0.1, 0, false);
  else leg(c, -6, -0.95, 7, false);

  c.translate(0, -bob);
  // Pinafore
  c.beginPath();
  c.moveTo(-13, -62);
  c.lineTo(13, -62);
  c.quadraticCurveTo(18, -42, 25, -28);
  c.quadraticCurveTo(0, -19, -25, -28);
  c.quadraticCurveTo(-18, -42, -13, -62);
  c.closePath();
  c.fillStyle = MINT;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  c.setLineDash([5, 4]);
  c.lineWidth = 2;
  c.strokeStyle = '#e9fff8';
  c.beginPath();
  c.moveTo(-20, -32);
  c.quadraticCurveTo(0, -25, 20, -32);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = MINT_DARK;
  c.fillRect(-15, -44, 11, 9);
  button(c, 8, -46, 5, CORAL);

  // Near arm
  if (p.grounded && !tipped) limb(c, [[-9, -53], [-10 + arm * 17, -36]], 9, FUR);
  else limb(c, [[-9, -54], [-28, -70]], 9, FUR);

  // Head
  c.save();
  c.translate(3, -86);
  c.rotate(p.mood === 'ouch' ? -0.12 : Math.sin(p.stride) * (run ? 0.025 : 0));
  ear(c, -21, -21, -0.42, APRICOT, '#ffd9b0');
  ear(c, 24, -21, 0.42, FUR, '#ffc4b8');
  blob(c, 0, 0, 40, 33, FUR);
  // Apricot patch over one side, stitched on
  c.save();
  c.beginPath();
  c.ellipse(0, 0, 38.5, 31.5, 0, 0, Math.PI * 2);
  c.clip();
  blob(c, -28, -22, 27, 23, APRICOT, 0.3, 0);
  c.setLineDash([5, 4]);
  c.lineWidth = 2;
  c.strokeStyle = '#b5673b';
  c.beginPath();
  c.ellipse(-28, -22, 24, 20, 0.3, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  face(c, p.mood, p.t);
  // Leaf and button hair clip
  c.save();
  c.translate(25, -26);
  blob(c, -9, -5, 9, 5, '#7bc043', 0.5, 2);
  blob(c, 9, -6, 9, 5, '#7bc043', -0.6, 2);
  button(c, 0, -1, 7.5, CORAL);
  c.restore();
  c.restore();
  c.restore();
}
