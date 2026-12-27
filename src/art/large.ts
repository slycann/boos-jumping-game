// The large class: big animals and giant rolling things. Animals walk to the left, toward Boo.
// Each is drawn at its base size around the point on the grass below its middle, then scaled by LARGE[kind].scale.
import { LARGE, type LargeKind } from '../config';
import { blob, limb } from './boo';

type C = CanvasRenderingContext2D;
const INK = '#5b3a4a';
const TAU = Math.PI * 2;

/** Four thick legs, the far pair darker. `hips` are the near front and back legs. */
function legs(c: C, stride: number, hips: [number, number], top: number, w: number, near: string, far: string, foot: string, side: 'far' | 'near'): void {
  const color = side === 'far' ? far : near;
  hips.forEach((hip, i) => {
    const x = hip + (side === 'far' ? 20 : 0);
    const a = stride + (i ? Math.PI : 0) + (side === 'far' ? Math.PI : 0);
    const swing = Math.sin(a) * 13;
    const lift = Math.max(0, Math.cos(a)) * 9;
    limb(c, [[x, -top], [x + swing, -w / 2 - 2 - lift]], w, color);
    blob(c, x + swing - 3, -7 - lift, w * 0.56, 8, foot);
  });
}

function face(c: C, x: number, y: number, blink: boolean, size = 7): void {
  if (blink) {
    c.beginPath();
    c.arc(x, y, size, 0.15 * Math.PI, 0.85 * Math.PI);
    c.lineWidth = 4;
    c.strokeStyle = INK;
    c.stroke();
    return;
  }
  blob(c, x, y, size, size * 1.25, INK, 0, 0);
  blob(c, x - size * 0.3, y - size * 0.45, size * 0.38, size * 0.38, '#fff', 0, 0);
}

function smile(c: C, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, r, 0.15 * Math.PI, 0.8 * Math.PI);
  c.lineWidth = 3.5;
  c.strokeStyle = INK;
  c.stroke();
}

function tail(c: C, x: number, y: number, sway: number, color: string, tuft: string): void {
  limb(c, [[x, y], [x + 26, y + 6], [x + 24 + sway, y + 44]], 6, color);
  blob(c, x + 24 + sway, y + 48, 8, 11, tuft);
}

function elephant(c: C, stride: number, t: number, blink: boolean): void {
  const skin = '#a9b8dc';
  legs(c, stride, [-22, 72], 80, 34, skin, '#8b9bc4', '#eef0fb', 'far');
  tail(c, 104, -132, Math.sin(t * 4) * 9, skin, '#7383b0');
  legs(c, stride, [-22, 72], 80, 34, skin, '#8b9bc4', '#eef0fb', 'near');
  const body = () => {
    c.beginPath();
    c.ellipse(28, -120, 84, 66, 0, 0, TAU);
  };
  body();
  c.fillStyle = skin;
  c.fill();
  c.save();
  c.clip();
  // A patchwork blanket with a scalloped edge
  c.fillStyle = '#f0706a';
  c.fillRect(-8, -200, 84, 88);
  c.fillStyle = '#ffd98a';
  c.fillRect(20, -200, 28, 88);
  for (let i = 0; i < 6; i++) blob(c, -1 + i * 14, -112, 7, 7, '#5fc9b0', 0, 2.5);
  c.restore();
  body();
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.stroke();
  const sway = Math.sin(t * 3) * 7;
  limb(c, [[-98, -122], [-122, -96], [-116 + sway, -46]], 21, skin);
  blob(c, -64, -140, 49, 47, skin, 0, 4);
  c.save();
  c.translate(-30, -140);
  c.rotate(Math.sin(t * 5) * 0.09);
  blob(c, 4, 4, 32, 42, skin, 0.15, 4);
  blob(c, 5, 6, 20, 29, '#f4b6cf', 0.15, 0);
  c.restore();
  limb(c, [[-88, -108], [-99, -99], [-110, -104]], 6, '#fffaf0');
  face(c, -84, -146, blink);
  blob(c, -70, -124, 10, 6, 'rgba(244,130,160,0.55)', 0, 0);
}

function cow(c: C, stride: number, t: number, blink: boolean): void {
  const hide = '#fffaf2';
  const patch = '#b9764f';
  legs(c, stride, [-30, 78], 70, 23, hide, '#dfd2c6', '#6d4a4a', 'far');
  tail(c, 106, -140, Math.sin(t * 4) * 12, hide, patch);
  blob(c, 52, -54, 21, 15, '#f7b7c6');
  legs(c, stride, [-30, 78], 70, 23, hide, '#dfd2c6', '#6d4a4a', 'near');
  const body = () => {
    c.beginPath();
    c.roundRect(-66, -174, 178, 118, 54);
  };
  body();
  c.fillStyle = hide;
  c.fill();
  c.save();
  c.clip();
  blob(c, 6, -164, 38, 30, patch, 0.3, 0);
  blob(c, 88, -112, 32, 40, patch, -0.3, 0);
  blob(c, 22, -72, 22, 17, patch, 0, 0);
  c.restore();
  body();
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.stroke();
  const nod = Math.sin(stride * 2) * 2;
  c.save();
  c.translate(0, nod);
  for (const x of [-98, -58]) limb(c, [[x, -178], [x + (x < -80 ? -11 : 11), -190], [x + (x < -80 ? -7 : 7), -203]], 8, '#f1dba8');
  blob(c, -118, -166, 17, 9, patch, 0.35);
  blob(c, -38, -166, 17, 9, hide, -0.35);
  blob(c, -78, -148, 35, 40, hide, 0, 4);
  blob(c, -92, -160, 14, 17, patch, 0.1, 0);
  blob(c, -82, -122, 34, 22, '#f7b7c6', 0, 4);
  blob(c, -94, -125, 4, 5.5, INK, 0, 0);
  blob(c, -72, -125, 4, 5.5, INK, 0, 0);
  smile(c, -82, -119, 9);
  face(c, -92, -156, blink, 6);
  face(c, -65, -156, blink, 6);
  c.restore();
  limb(c, [[-68, -100], [-52, -86], [-40, -116]], 8, '#f0706a');
  blob(c, -54, -82, 11, 12, '#ffd23f');
}

function hippo(c: C, stride: number, t: number, blink: boolean): void {
  const skin = '#c3a2dc';
  legs(c, stride, [-24, 80], 60, 34, skin, '#a585c2', '#f3e6fb', 'far');
  tail(c, 112, -108, Math.sin(t * 5) * 7, skin, '#a585c2');
  legs(c, stride, [-24, 80], 60, 34, skin, '#a585c2', '#f3e6fb', 'near');
  blob(c, 28, -108, 92, 76, skin, 0, 4);
  blob(c, 30, -72, 60, 32, '#dcc4ee', 0, 0);
  const nod = Math.sin(stride * 2) * 2;
  c.save();
  c.translate(0, nod);
  blob(c, -76, -182, 11, 14, skin, -0.3);
  blob(c, -34, -184, 11, 14, skin, 0.3);
  blob(c, -56, -146, 43, 41, skin, 0, 4);
  blob(c, -82, -114, 50, 35, '#d3b4e8', 0, 4);
  blob(c, -108, -130, 5, 7, INK, 0.2, 0);
  blob(c, -82, -133, 5, 7, INK, 0.2, 0);
  smile(c, -86, -112, 24);
  c.fillStyle = '#fffaf0';
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  for (const x of [-101, -76]) {
    c.beginPath();
    c.roundRect(x, -91, 10, 11, 3);
    c.fill();
    c.stroke();
  }
  face(c, -80, -160, blink);
  face(c, -44, -160, blink);
  blob(c, -40, -138, 10, 6, 'rgba(244,110,150,0.5)', 0, 0);
  // A daisy behind her ear
  for (let i = 0; i < 6; i++) blob(c, -22 + Math.cos((i / 6) * TAU) * 10, -178 + Math.sin((i / 6) * TAU) * 10, 7, 7, '#fff', 0, 2);
  blob(c, -22, -178, 6, 6, '#ffd23f', 0, 2);
  c.restore();
}

function snail(c: C, stride: number, t: number, blink: boolean): void {
  const skin = '#ffd9a0';
  const pull = Math.sin(stride) * 5;
  const stalk = Math.sin(t * 3) * 3;
  for (const x of [-104, -76]) {
    limb(c, [[x + 8, -92], [x, -128], [x - 6 + stalk, -146]], 7, skin);
    blob(c, x - 6 + stalk, -150, 13, 13, '#fff');
    if (blink) smile(c, x - 7 + stalk, -153, 6);
    else blob(c, x - 9 + stalk, -149, 6, 7.5, INK, 0, 0);
  }
  c.beginPath();
  c.moveTo(122 + pull, 0);
  c.quadraticCurveTo(84, -34, 20, -36);
  c.quadraticCurveTo(-40, -40, -52, -76);
  c.quadraticCurveTo(-64, -112, -96, -106);
  c.quadraticCurveTo(-128, -100, -122, -66);
  c.quadraticCurveTo(-116, -30, -92 - pull, 0);
  c.closePath();
  c.fillStyle = skin;
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
  smile(c, -104, -80, 10);
  blob(c, -86, -74, 9, 6, 'rgba(244,110,130,0.5)', 0, 0);
  blob(c, 26, -108, 88, 86, '#ff9fc0', 0, 4);
  // The shell winds inward in soft stripes
  const rings: [number, string][] = [[70, '#ffd98a'], [52, '#8fdcc9'], [35, '#9fc6f5'], [18, '#f0706a']];
  for (const [r, color] of rings) blob(c, 26 - (88 - r) * 0.12, -108 + (88 - r) * 0.16, r, r * 0.98, color, 0, 3.5);
  c.beginPath();
  c.ellipse(-12, -164, 21, 9, -0.7, 0, TAU);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fill();
}

function bale(c: C, r: number): void {
  blob(c, 0, 0, r, r, '#f0c65a', 0, 4);
  c.lineCap = 'round';
  c.beginPath();
  for (let a = 0; a < TAU * 4.4; a += 0.15) {
    const q = 6 + (a / (TAU * 4.4)) * (r - 14);
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.lineWidth = 5;
  c.strokeStyle = '#c9943a';
  c.stroke();
  // Short straws in fixed places, so they turn with the bale
  c.lineWidth = 3;
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4;
    const q = r * (0.2 + 0.72 * ((i * 0.618) % 1));
    c.save();
    c.rotate(a);
    c.translate(q, 0);
    c.rotate(1.2 + (i % 5) * 0.18);
    c.strokeStyle = i % 2 ? '#ffe49a' : '#dba845';
    c.beginPath();
    c.moveTo(-8, 0);
    c.lineTo(8, 0);
    c.stroke();
    c.restore();
  }
  c.strokeStyle = INK;
  c.lineWidth = 3;
  for (let i = 0; i < 11; i++) {
    c.save();
    c.rotate((i / 11) * TAU + (i % 3) * 0.13);
    c.beginPath();
    c.moveTo(r - 2, 0);
    c.lineTo(r + 7, 5);
    c.stroke();
    c.restore();
  }
}

function pumpkin(c: C, r: number): void {
  limb(c, [[0, -r * 0.8], [2, -r], [14, -r * 1.08]], 13, '#6fa548');
  blob(c, 0, 0, r, r * 0.97, '#ff9d3f', 0, 4);
  c.save();
  c.clip();
  for (const [x, w, color] of [[-0.62, 0.36, '#f58a2b'], [0.62, 0.36, '#f58a2b'], [0, 0.4, '#ffb05c']] as [number, number, string][]) blob(c, x * r, 0, w * r, r * 0.98, color, 0, 0);
  c.lineWidth = 4;
  c.strokeStyle = '#d06a1d';
  for (const k of [0.38, 0.8]) {
    c.beginPath();
    c.ellipse(0, 0, k * r, r * 0.98, 0, 0, TAU);
    c.stroke();
  }
  c.restore();
  // A patch sewn on, like Boo's
  c.save();
  c.translate(r * 0.3, r * 0.34);
  c.rotate(0.25);
  c.fillStyle = '#5fc9b0';
  c.strokeStyle = '#fffaf0';
  c.lineWidth = 3;
  c.setLineDash([7, 5]);
  c.beginPath();
  c.roundRect(-19, -17, 38, 34, 7);
  c.fill();
  c.stroke();
  c.restore();
  c.beginPath();
  c.ellipse(0, 0, r, r * 0.97, 0, 0, TAU);
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.stroke();
}

const ANIMALS = { elephant, cow, hippo, snail };

/** `gone` is how far it has traveled toward Boo, which turns the wheels and legs. */
export function drawLarge(c: C, kind: LargeKind, gone: number, t: number): void {
  const { scale, rolls } = LARGE[kind];
  c.save();
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (rolls) {
    c.translate(0, -rolls);
    c.save();
    c.rotate(-gone / (rolls * scale));
    if (kind === 'bale') bale(c, rolls);
    else pumpkin(c, rolls);
    c.restore();
    c.beginPath();
    c.ellipse(-rolls * 0.42, -rolls * 0.56, rolls * 0.2, rolls * 0.09, -0.7, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fill();
  } else {
    const step = gone / 46;
    c.translate(0, -Math.abs(Math.sin(step)) * 4);
    ANIMALS[kind as keyof typeof ANIMALS](c, step, t, t % 3.1 < 0.14);
  }
  c.restore();
}
