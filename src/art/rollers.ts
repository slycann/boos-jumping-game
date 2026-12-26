// The things that roll. Each is drawn around its own center, already turned by `spin`.
import type { Roller } from '../game/run';

type C = CanvasRenderingContext2D;
const INK = '#5b3a4a';
const TAU = Math.PI * 2;
const EGG_TALL = 1.24;

function circle(c: C, r: number, fill: string): void {
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function outline(c: C): void {
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
}

const EGG_COLORS = [['#ffc2dd', '#ff7fb2', '#fff6c9'], ['#bfe6ff', '#5cb3ee', '#fff'], ['#fff0a8', '#ffb733', '#ff8a7a'], ['#cdf5c8', '#62c370', '#fff']];

function egg(c: C, r: number, look: number): void {
  const [base, stripe, dots] = EGG_COLORS[Math.floor(look * EGG_COLORS.length) % EGG_COLORS.length];
  const shape = () => {
    c.beginPath();
    c.ellipse(0, 0, r, r * EGG_TALL, 0, 0, TAU);
  };
  c.save();
  shape();
  c.fillStyle = base;
  c.fill();
  c.clip();
  c.lineWidth = 6;
  c.strokeStyle = stripe;
  for (const y of [-r * 0.5, r * 0.5]) {
    c.beginPath();
    for (let i = -4; i <= 4; i++) c.lineTo((i * r) / 3.5, y + (i % 2 ? 5 : -5));
    c.stroke();
  }
  c.fillStyle = dots;
  for (const x of [-0.6, 0, 0.6]) {
    c.beginPath();
    c.arc(x * r, 0, 4, 0, TAU);
    c.fill();
  }
  c.restore();
  shape();
  outline(c);
}

function ball(c: C, r: number): void {
  const colors = ['#ff6b6b', '#fff', '#ffd23f', '#fff', '#4db6f0', '#fff'];
  colors.forEach((color, i) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, (i / 6) * TAU, ((i + 1) / 6) * TAU);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  });
  circle(c, r * 0.2, '#fff');
  c.lineWidth = 2;
  c.strokeStyle = INK;
  c.stroke();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  outline(c);
}

function tire(c: C, r: number): void {
  c.fillStyle = '#2f3040';
  for (let i = 0; i < 16; i++) {
    c.save();
    c.rotate((i / 16) * TAU);
    c.fillRect(-5, -r, 10, 9);
    c.restore();
  }
  circle(c, r - 3, '#474a5e');
  c.lineWidth = 3;
  c.strokeStyle = '#6d7189';
  c.beginPath();
  c.arc(0, 0, r * 0.74, 0, TAU);
  c.stroke();
  circle(c, r * 0.55, '#e8ecf5');
  outline(c);
  c.lineWidth = 6;
  c.strokeStyle = '#aab2c8';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48);
    c.stroke();
  }
  circle(c, r * 0.17, '#ff8a5c');
}

const YARN_COLORS = [['#b58cf0', '#8a5fd0'], ['#ff8fb8', '#d95c8c'], ['#5ecfc0', '#2f9f92']];

function yarn(c: C, r: number, look: number): void {
  const [base, line] = YARN_COLORS[Math.floor(look * YARN_COLORS.length) % YARN_COLORS.length];
  circle(c, r, base);
  c.save();
  c.clip();
  c.lineWidth = 2.5;
  c.strokeStyle = line;
  for (const turn of [0, 1.1, 2.3]) {
    c.save();
    c.rotate(turn);
    for (let i = 1; i <= 3; i++) {
      c.beginPath();
      c.ellipse(-r, 0, r * 0.4 * i, r * 0.9, 0, -1.2, 1.2);
      c.stroke();
    }
    c.restore();
  }
  c.restore();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  outline(c);
}

function melon(c: C, r: number): void {
  circle(c, r, '#6cc551');
  c.save();
  c.clip();
  c.lineWidth = 8;
  c.strokeStyle = '#2f8f46';
  for (const k of [-0.75, -0.25, 0.25, 0.75]) {
    c.beginPath();
    c.moveTo(0, -r);
    c.bezierCurveTo(k * r * 1.9 - 5, -r * 0.4, k * r * 1.9 + 5, r * 0.4, 0, r);
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  outline(c);
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(3, -r - 7, 9, -r - 7);
  c.stroke();
}

/** Plants are drawn to fit the same circle as everything else: 2r tall, with the center in the middle. */
function mushroom(c: C, r: number, look: number): void {
  c.beginPath();
  c.moveTo(-r * 0.3, -r * 0.1);
  c.quadraticCurveTo(-r * 0.26, r * 0.6, -r * 0.42, r);
  c.lineTo(r * 0.42, r);
  c.quadraticCurveTo(r * 0.26, r * 0.6, r * 0.3, -r * 0.1);
  c.closePath();
  c.fillStyle = '#fff1dc';
  c.fill();
  outline(c);
  const cap = () => {
    c.beginPath();
    c.moveTo(-r * 1.02, r * 0.12);
    c.bezierCurveTo(-r * 1.05, -r * 1.3, r * 1.05, -r * 1.3, r * 1.02, r * 0.12);
    c.quadraticCurveTo(0, r * 0.38, -r * 1.02, r * 0.12);
    c.closePath();
  };
  cap();
  c.fillStyle = look < 0.5 ? '#ef6a5b' : '#a878e0';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#fff6ea';
  for (const [x, y, s] of [[-0.55, -0.25, 0.17], [0.02, -0.6, 0.2], [0.55, -0.22, 0.16], [0.08, -0.05, 0.12]]) {
    c.beginPath();
    c.ellipse(x * r, y * r, s * r, s * r * 0.85, 0, 0, TAU);
    c.fill();
  }
  c.restore();
  cap();
  outline(c);
}

function sunflower(c: C, r: number): void {
  for (const [width, color] of [[11, INK], [6, '#5ea83c']] as [number, string][]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(0, r);
    c.quadraticCurveTo(-4, r * 0.5, 0, 0);
    c.stroke();
  }
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(side * r * 0.42, r * 0.66, r * 0.38, r * 0.17, side * -0.45, 0, TAU);
    c.fillStyle = '#6fbf47';
    c.fill();
    outline(c);
  }
  const y = -r * 0.28;
  for (let i = 0; i < 12; i++) {
    c.save();
    c.translate(0, y);
    c.rotate((i / 12) * TAU);
    c.beginPath();
    c.ellipse(r * 0.52, 0, r * 0.23, r * 0.14, 0, 0, TAU);
    c.fillStyle = i % 2 ? '#ffd23f' : '#ffbd2e';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    c.restore();
  }
  c.save();
  c.translate(0, y);
  circle(c, r * 0.38, '#8a5a35');
  outline(c);
  c.fillStyle = '#5f3b22';
  for (const [x, dy] of [[-0.14, -0.1], [0.12, -0.13], [0, 0.04], [-0.12, 0.16], [0.16, 0.12]]) {
    c.beginPath();
    c.arc(x * r, dy * r, r * 0.045, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** Loose dirt where a plant is about to come up, or has. `shake` is a small sideways wiggle. */
export function drawDirt(c: C, size: number, shake: number): void {
  c.save();
  c.translate(shake, 4);
  c.beginPath();
  c.moveTo(-size, 0);
  c.quadraticCurveTo(-size * 0.55, -size * 0.6, 0, -size * 0.55);
  c.quadraticCurveTo(size * 0.6, -size * 0.6, size, 0);
  c.quadraticCurveTo(0, size * 0.22, -size, 0);
  c.closePath();
  c.fillStyle = '#8b5e3c';
  c.fill();
  outline(c);
  c.fillStyle = '#b98457';
  for (const [x, y] of [[-0.45, -0.22], [0.1, -0.34], [0.5, -0.16], [-0.1, -0.06]]) {
    c.beginPath();
    c.arc(x * size, y * size, size * 0.09, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** Height of the center above the grass. An egg rocks up and down as it rolls. */
export function restHeight(o: Roller, spin: number): number {
  if (o.kind !== 'egg') return o.r;
  return Math.hypot(o.r * Math.sin(spin), o.r * EGG_TALL * Math.cos(spin));
}

export function drawRoller(c: C, o: Roller, spin: number): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.rotate(spin);
  if (o.kind === 'egg') egg(c, o.r, o.look);
  else if (o.kind === 'ball') ball(c, o.r);
  else if (o.kind === 'tire') tire(c, o.r);
  else if (o.kind === 'yarn') yarn(c, o.r, o.look);
  else if (o.kind === 'mushroom') mushroom(c, o.r, o.look);
  else if (o.kind === 'sunflower') sunflower(c, o.r);
  else melon(c, o.r);
  c.restore();
  if (o.kind === 'mushroom' || o.kind === 'sunflower') return;
  // The shine stays put while the object turns.
  c.beginPath();
  c.ellipse(-o.r * 0.38, -o.r * 0.48, o.r * 0.2, o.r * 0.11, -0.7, 0, TAU);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.fill();
}
