// Power-ups, what they look like on Boo, and the celebration when she catches one.
import type { Power } from '../config';
import type { View } from './meadow';

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const INK = '#5b3a4a';
export const RAINBOW = ['#ff6f7d', '#ffa552', '#ffe066', '#7ddc8a', '#64bdf5', '#a98bf0'];

function line(c: C, width: number, color = INK): void {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function disc(c: C, x: number, y: number, r: number, fill: string): void {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function heartPath(c: C, r: number): void {
  c.beginPath();
  c.moveTo(0, r * 0.95);
  c.bezierCurveTo(-r * 1.5, -r * 0.05, -r * 0.85, -r * 1.2, 0, -r * 0.42);
  c.bezierCurveTo(r * 0.85, -r * 1.2, r * 1.5, -r * 0.05, 0, r * 0.95);
  c.closePath();
}

/** A stitched felt heart. */
function heart(c: C, r: number): void {
  heartPath(c, r);
  c.fillStyle = '#f4576a';
  c.fill();
  line(c, r * 0.11);
  c.setLineDash([r * 0.17, r * 0.13]);
  heartPath(c, r * 0.74);
  line(c, r * 0.07, '#ffd9de');
  c.setLineDash([]);
  c.beginPath();
  c.ellipse(-r * 0.48, -r * 0.42, r * 0.16, r * 0.1, -0.7, 0, TAU);
  c.fillStyle = 'rgba(255,255,255,0.8)';
  c.fill();
}

/** A spinning paper pinwheel. */
function pinwheel(c: C, r: number, t: number): void {
  c.save();
  c.rotate(t * 7);
  RAINBOW.forEach((color, i) => {
    c.save();
    c.rotate((i / RAINBOW.length) * TAU);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(r * 0.98, -r * 0.1);
    c.quadraticCurveTo(r * 0.95, r * 0.62, r * 0.36, r * 0.6);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    line(c, r * 0.08);
    c.restore();
  });
  c.restore();
  disc(c, 0, 0, r * 0.2, '#fffaf0');
  line(c, r * 0.08);
}

function bubble(c: C, r: number, t: number): void {
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.7, 'rgba(150,215,255,0.28)');
  g.addColorStop(0.9, 'rgba(214,170,255,0.5)');
  g.addColorStop(1, 'rgba(120,220,240,0.85)');
  c.beginPath();
  c.ellipse(0, 0, r * (1 + Math.sin(t * 5) * 0.025), r * (1 - Math.sin(t * 5) * 0.025), 0, 0, TAU);
  c.fillStyle = g;
  c.fill();
  line(c, Math.max(2, r * 0.045), 'rgba(255,255,255,0.95)');
  c.beginPath();
  c.arc(0, 0, r * 0.76, Math.PI * 1.08, Math.PI * 1.42);
  c.lineCap = 'round';
  line(c, r * 0.1, 'rgba(255,255,255,0.9)');
  disc(c, r * 0.45, r * 0.45, r * 0.07, 'rgba(255,255,255,0.85)');
}

/** A big gold sewing button that says x2. */
function goldButton(c: C, r: number): void {
  disc(c, 0, 0, r, '#ffc72e');
  line(c, r * 0.1);
  c.beginPath();
  c.arc(0, 0, r * 0.76, 0, TAU);
  line(c, r * 0.07, '#e09a12');
  c.fillStyle = INK;
  c.font = `900 ${r * 0.86}px ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('×2', 0, r * 0.06);
}

/** Draws a power-up around 0,0. */
export function drawGift(c: C, power: Power, r: number, t: number): void {
  c.save();
  c.lineJoin = 'round';
  if (power === 'heart') heart(c, r);
  else if (power === 'rainbow') pinwheel(c, r, t);
  else if (power === 'bubble') bubble(c, r, t);
  else goldButton(c, r);
  c.restore();
}

/** Speed streaks and a glow, so it can be spotted the moment it appears. */
export function drawStreaks(c: C, r: number, t: number): void {
  c.save();
  const glow = c.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1);
  glow.addColorStop(0, 'rgba(255,250,200,0.95)');
  glow.addColorStop(1, 'rgba(255,240,150,0)');
  disc(c, 0, 0, r * 2.1, 'rgba(0,0,0,0)');
  c.fillStyle = glow;
  c.fill();
  c.lineCap = 'round';
  RAINBOW.forEach((color, i) => {
    const y = (i - 2.5) * r * 0.32;
    const long = r * (3.2 + Math.sin(t * 30 + i * 2) * 0.9);
    c.beginPath();
    c.moveTo(r * 0.7, y);
    c.lineTo(r * 0.7 + long, y);
    c.globalAlpha = 0.75;
    line(c, r * 0.13, color);
  });
  c.restore();
}

/** Drawn behind and around Boo while a power lasts. The middle of her body is at 0,0. */
export function drawAura(c: C, t: number, rainbow: number, isDouble: boolean): void {
  if (rainbow <= 0) {
    if (isDouble) glowDisc(c, 80, 'rgba(255,214,70,0.65)');
    return;
  }
  // In the last moments it blinks slowly, as a warning.
  const strength = rainbow < 1.6 ? 0.55 + 0.45 * Math.cos(rainbow * 9) : 1;
  c.save();
  c.globalAlpha = strength;
  glowDisc(c, 118, `hsla(${(t * 160) % 360}, 95%, 72%, 0.9)`);
  c.restore();
}

function glowDisc(c: C, r: number, color: string): void {
  const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
}

/** Drawn over Boo: circling buttons for the rainbow, and the bubble. */
export function drawShield(c: C, t: number, rainbow: number, hasBubble: boolean): void {
  if (rainbow > 0) {
    RAINBOW.forEach((color, i) => {
      const a = t * 4.4 + (i / RAINBOW.length) * TAU;
      const x = Math.cos(a) * 72;
      const y = Math.sin(a) * 66;
      disc(c, x, y, 9, color);
      line(c, 2.4);
      for (const [dx, dy] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) disc(c, x + dx, y + dy, 1.2, INK);
    });
  }
  if (hasBubble) bubble(c, 78, t);
}

export const PARTY_LASTS = 1.5;

/** The celebration: sunbeams across the whole screen, a big bouncing power-up and confetti. `age` is in seconds. */
export function drawParty(c: C, v: View, power: Power, age: number, calm: boolean): void {
  if (age < 0 || age > PARTY_LASTS) return;
  const x = v.w / 2;
  const y = v.h * 0.4;
  const fade = Math.min(1, age / 0.12, (PARTY_LASTS - age) / 0.3);
  const far = Math.hypot(v.w, v.h);
  const colors = power === 'heart' ? ['#ff8fa3', '#ffd0d8'] : power === 'bubble' ? ['#7fd0f7', '#d9c4ff'] : power === 'double' ? ['#ffd23f', '#fff1b0'] : RAINBOW;
  c.save();
  c.translate(x, y);
  c.save();
  c.globalAlpha = fade * 0.8;
  if (!calm) c.rotate(age * 0.7);
  const n = 24;
  const reach = far * Math.min(1, age / 0.28);
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, reach, (i / n) * TAU, ((i + 1) / n) * TAU + 0.004);
    c.closePath();
    c.fillStyle = colors[i % colors.length];
    c.fill();
  }
  c.restore();
  c.globalAlpha = fade;
  glowDisc(c, 270, 'rgba(255,255,255,0.95)');
  for (let ring = 0; ring < 3; ring++) {
    const k = age * 1.5 - ring * 0.22;
    if (k <= 0 || k >= 1) continue;
    c.globalAlpha = (1 - k) * fade;
    c.beginPath();
    c.arc(0, 0, 60 + k * far * 0.5, 0, TAU);
    line(c, 22 * (1 - k) + 3, '#ffffff');
  }
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996;
    const speed = 260 + ((i * 53) % 100) * 6.2;
    const k = Math.max(0, age - 0.08);
    c.save();
    c.globalAlpha = fade;
    c.translate(Math.cos(a) * speed * k, Math.sin(a) * speed * k + 420 * k * k);
    c.rotate(k * (4 + (i % 7)) + i);
    c.fillStyle = RAINBOW[i % RAINBOW.length];
    if (i % 3) c.fillRect(-8, -5, 16, 10);
    else disc(c, 0, 0, 7, RAINBOW[i % RAINBOW.length]);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(91,58,74,0.45)';
    if (i % 3) c.strokeRect(-8, -5, 16, 10);
    c.restore();
  }
  // Springs up past full size, then settles.
  const s = 1 - Math.exp(-age * 7) * Math.cos(age * 15);
  c.globalAlpha = fade;
  c.scale(s, s);
  c.rotate(calm ? 0 : Math.sin(age * 7) * 0.12);
  drawGift(c, power, 112, age * 0.6);
  c.restore();
}
