import './styles.css';
import { drawAura, drawGift, drawParty, drawShield, drawStreaks, PARTY_LASTS } from './art/gifts';
import { drawFront, drawMeadow, drawRain, drawSnow, paintMeadow, type View } from './art/meadow';
import { drawLarge } from './art/large';
import { drawDirt, drawRoller, restHeight } from './art/rollers';
import { drawBoo, type Mood } from './art/boo';
import { sfx } from './audio/sfx';
import { CONFIG, isLarge, isPlant, LARGE, type LargeKind, type Power } from './config';
import { grown, hopHeight, needsDouble, Run, type Roller, type RunEvent } from './game/run';
import { save } from './save';

if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol === 'https:') {
  void navigator.serviceWorker.register('./sw.js');
}

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('scene') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

type Phase = 'menu' | 'help' | 'playing' | 'paused' | 'over';
interface Spark { x: number; y: number; vx: number; vy: number; born: number; life: number; color: string; size: number }

const STEP = 1 / 120;
const SPARKS = ['#ff6f7d', '#ffd23f', '#7ddc8a', '#64bdf5', '#a98bf0', '#ffffff'];

const view: View = { w: 1280, h: 720, ground: 570 };
let scale = 1;
let dpr = 1;
let phase: Phase = 'menu';
let run = new Run();
/** A game is under way, even if it is waiting behind the pause screen or home menu. */
let started = false;
let clock = 0;
let scroll = 0;
let pace = 0;
let landedAt = -9;
let bumpedAt = -9;
let doubledAt = -9;
/** After a pause, the game waits until this time so nobody is caught by surprise. */
let holdUntil = 0;
let hinted = false;
/** Rows and plants already announced, by id. */
const noticed = new Set<number>();
let overAt = 0;
let glow = 0;
/** The weather as it is shown. It also clears away after the game ends. */
let storm = 0;
let snow = 0;
let bolt = { at: 0.5, seed: 1, struck: -9 };
let nextBolt = 0;
let left = 0;
let sparks: Spark[] = [];
/** The power-up being celebrated. The game holds still until it is over. */
let party: { power: Power; start: number } | null = null;
let twinkles = 0;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const POWERS: Record<Power, { name: string; says: string }> = {
  heart: { name: 'Extra heart!', says: 'One more heart for Boo' },
  rainbow: { name: 'Rainbow power!', says: 'Nothing can stop you' },
  bubble: { name: 'Bubble shield!', says: 'It blocks one bump' },
  double: { name: 'Double jumps!', says: 'Every jump counts twice' },
};
const partying = () => party !== null && clock - party.start < PARTY_LASTS;
let firstPaint = true;
let repaint = 0;

const booX = () => Math.max(120, Math.min(260, view.w * 0.2));
const reach = () => view.w - booX() + 80;

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Normally 720 units tall, but always at least 900 and at most 1700 units wide.
  scale = Math.max(Math.min(h / 720, w / 900), w / 1700);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  view.w = w / scale;
  view.h = h / scale;
  view.ground = view.h - Math.max(120, view.h * 0.2);
  run.reach = reach();
  // Repainting the scenery takes a moment, so wait until the window stops changing size.
  clearTimeout(repaint);
  if (firstPaint) paintMeadow(view, scale * dpr);
  else repaint = window.setTimeout(() => paintMeadow(view, scale * dpr), 200);
  firstPaint = false;
}

function burst(x: number, y: number, n: number, power: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const p = power * (0.4 + Math.random() * 0.6);
    sparks.push({ x, y, vx: Math.cos(a) * p, vy: Math.sin(a) * p - power * 0.5, born: clock, life: 0.5 + Math.random() * 0.5, color: SPARKS[i % SPARKS.length], size: 5 + Math.random() * 6 });
  }
}

function showHud(): void {
  $('score').textContent = String(run.score);
  $('lives').innerHTML = Array.from({ length: Math.max(CONFIG.lives, run.lives) }, (_, i) => `<span class="${i < run.lives ? '' : 'lost'}">♥</span>`).join('');
  $('lives').setAttribute('aria-label', `${run.lives} hearts left`);
}

function popHearts(): void {
  $('lives').classList.remove('pop');
  void $('lives').offsetWidth;
  $('lives').classList.add('pop');
}

function setPhase(next: Phase): void {
  phase = next;
  document.body.dataset.phase = next;
  for (const p of ['menu', 'help', 'paused', 'over']) $(p).hidden = p !== next;
  $('hud').hidden = atHome();
  if (next !== 'playing') sfx.rain(0);
  if (next !== 'playing') $('party').classList.remove('show');
  if (next === 'over' || atHome()) document.body.classList.remove('stormy', 'snowy');
}

const atHome = () => phase === 'menu' || phase === 'help';

function announce(text: string): void {
  const el = $('cheer');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

/** Saves the score if it is a record. Also used when a game is left early, so no record is lost. */
function recordBest(): boolean {
  if (run.score <= save.best) return false;
  save.best = run.score;
  save.write();
  return true;
}

/** The home menu. A game in progress waits here and can be picked up again. */
function goHome(): void {
  recordBest();
  $('cheer').classList.remove('show');
  $('playBtn').textContent = started ? 'Keep playing' : 'Play';
  $('newBtn').hidden = !started;
  $('menuNote').textContent = started ? `Your game is waiting at ${plural(run.score)}.` : '';
  $('menuBest').textContent = String(save.best);
  setPhase('menu');
}

function resume(): void {
  holdUntil = clock + 0.9;
  announce('Ready?');
  setPhase('playing');
}

function start(): void {
  recordBest();
  started = true;
  hinted = false;
  noticed.clear();
  holdUntil = 0;
  run = new Run(Math.random, reach());
  sparks = [];
  left = 0;
  landedAt = bumpedAt = doubledAt = -9;
  storm = snow = 0;
  party = null;
  $('party').classList.remove('show');
  showHud();
  setPhase('playing');
}

const plural = (n: number) => `${n} ${n === 1 ? 'jump' : 'jumps'}`;

function finish(): void {
  const isBest = recordBest();
  started = false;
  overAt = clock;
  $('finalScore').textContent = String(run.score);
  $('finalWord').textContent = run.score === 1 ? 'jump' : 'jumps';
  $('finalNote').textContent = isBest ? 'That’s your best ever!' : `Your best: ${plural(save.best)}`;
  if (isBest) burst(view.w / 2, view.h * 0.3, 50, 520);
  sfx.gameOver();
  setPhase('over');
}

function handle(e: RunEvent): void {
  const x = booX();
  if (e.type === 'power') {
    party = { power: e.power, start: clock };
    sfx.power();
    showHud();
    if (e.power === 'heart') popHearts();
    $('cheer').classList.remove('show');
    $('partyName').textContent = POWERS[e.power].name;
    $('partySays').textContent = POWERS[e.power].says;
    const el = $('party');
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  } else if (e.type === 'heart') {
    sfx.heart();
    showHud();
    popHearts();
    announce(`${CONFIG.heartEvery} more jumps: extra heart!`);
    burst(x, view.ground - 150, 30, 380);
  } else if (e.type === 'pop') {
    sfx.pop();
    burst(x + 30, view.ground - run.y - 60, 26, 360);
    announce('Pop! Saved!');
  } else if (e.type === 'jump') {
    if (e.double) {
      doubledAt = clock;
      sfx.doubleJump();
      burst(x, view.ground - run.y - 8, 9, 170);
    } else {
      sfx.jump();
    }
  } else if (e.type === 'land') {
    landedAt = clock;
    sfx.land();
  } else if (e.type === 'clear') {
    showHud();
    const pop = $('score');
    pop.classList.remove('pop');
    void pop.offsetWidth;
    pop.classList.add('pop');
    if (e.cheer) {
      sfx.cheer();
      glow = 1;
      burst(x, view.ground - 170, 46, 480);
      announce(`${e.score - (e.score % CONFIG.cheerEvery)} jumps!`);
    } else {
      sfx.clear(e.score);
      if (e.roller.state === 'knocked') return;
      if (isLarge(e.roller.kind)) {
        sfx.huge();
        announce('Huge jump!');
        burst(x, view.ground - run.y - 20, 30, 420);
      }
      burst(x - 50, view.ground - 40, 7, 190);
    }
  } else if (e.type === 'bump') {
    bumpedAt = clock;
    sfx.bump();
    showHud();
    if (isLarge(e.roller.kind) && run.sliding) announce('Too big to slide!');
  } else if (e.type === 'sprout') {
    sfx.sprout();
    const at = x + run.distance(e.roller);
    for (let i = 0; i < 12; i++) {
      sparks.push({ x: at, y: view.ground, vx: (Math.random() - 0.65) * 330, vy: -160 - Math.random() * 260, born: clock, life: 0.55, color: i % 2 ? '#8b5e3c' : '#b98457', size: 4 + Math.random() * 5 });
    }
  } else if (e.type === 'slide') {
    sfx.slide();
  } else if (e.type === 'knock') {
    sfx.knock();
    burst(x + 45, view.ground - e.roller.r - hopHeight(e.roller, run.t), 22, 420);
    announce('Knock out!');
  } else if (e.type === 'slip') {
    sfx.slip();
    announce('Slip!');
    for (let i = 0; i < 16; i++) {
      sparks.push({ x: x + (Math.random() - 0.5) * 50, y: view.ground, vx: (Math.random() - 0.5) * 300, vy: -90 - Math.random() * 190, born: clock, life: 0.5, color: i % 3 ? '#ffffff' : '#cfe0f2', size: 5 + Math.random() * 5 });
    }
  } else if (e.type === 'weather') {
    if (e.kind === 'snow') {
      announce(e.coming ? 'Snow!' : 'It’s melting!');
    } else if (e.coming) {
      announce('Storm!');
      sfx.thunder();
      nextBolt = clock + 1.6;
    } else {
      announce('Clearing up!');
    }
  } else {
    finish();
  }
}

/** The one button of the game: start, jump, keep going or play again. */
function press(): void {
  sfx.unlock();
  if (phase === 'playing') {
    if (clock >= holdUntil && !partying()) run.jump();
  } else if (phase === 'help') {
    setPhase('menu');
  } else if (phase === 'paused' || (phase === 'menu' && started)) {
    resume();
  } else if (phase === 'menu' || clock - overAt > 0.7) {
    // The short wait keeps a last-moment jump from skipping the score.
    start();
  }
}

function togglePause(): void {
  if (phase === 'playing') setPhase('paused');
  else if (phase === 'paused') resume();
  else if (phase === 'help') setPhase('menu');
}

function setMuted(m: boolean): void {
  save.muted = m;
  save.write();
  sfx.setMuted(m);
  $('muteBtn').textContent = m ? '🔇' : '🔊';
  $('muteBtn').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) press();
  } else if (e.repeat) {
    return;
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    togglePause();
  } else if (e.code === 'KeyH') {
    if (!atHome()) goHome();
  } else if (e.code === 'KeyM') {
    setMuted(!save.muted);
  }
});
// Browsers click a focused button when Space is released. Space is only for jumping here.
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') e.preventDefault();
});
window.addEventListener('pointerdown', (e) => {
  if (phase === 'playing' && !(e.target as Element).closest('button')) press();
});
for (const id of ['playBtn', 'resumeBtn', 'againBtn']) $(id).addEventListener('click', press);
for (const id of ['homeBtn', 'pausedHomeBtn', 'overHomeBtn']) $(id).addEventListener('click', goHome);
$('newBtn').addEventListener('click', () => {
  sfx.unlock();
  start();
});
for (const el of document.querySelectorAll<HTMLCanvasElement>('canvas[data-power]')) {
  el.width = el.height = 96;
  const c = el.getContext('2d')!;
  c.translate(48, 48);
  if (el.dataset.power === 'bubble') {
    c.fillStyle = '#9fd4f2';
    c.arc(0, 0, 40, 0, Math.PI * 2);
    c.fill();
  }
  drawGift(c, el.dataset.power as Power, 40, 0);
}
$('helpBtn').addEventListener('click', () => setPhase('help'));
$('helpBackBtn').addEventListener('click', () => setPhase('menu'));
$('pauseBtn').addEventListener('click', togglePause);
$('muteBtn').addEventListener('click', () => {
  setMuted(!save.muted);
  $('muteBtn').blur();
});
const pauseIfPlaying = () => {
  if (phase === 'playing') setPhase('paused');
};
window.addEventListener('blur', pauseIfPlaying);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseIfPlaying();
});
window.addEventListener('resize', resize);
document.addEventListener('gesturestart', (e) => e.preventDefault());

/** A plant still in the ground: first wiggling dirt, then a quick, springy pop to full size. */
function drawPlant(o: Roller, x: number): void {
  if (o.poppedAt === null) {
    const warning = 1 - (o.arrive - run.t - CONFIG.sprout.pop * run.pace) / ((CONFIG.sprout.wiggle - CONFIG.sprout.pop) * run.pace);
    if (warning <= 0) return;
    ctx.save();
    ctx.translate(x, view.ground);
    drawDirt(ctx, 14 + Math.min(1, warning) * 12, Math.sin(clock * 55) * 2.2 * warning);
    ctx.restore();
    return;
  }
  const k = grown(o, run.t);
  const since = run.t - o.poppedAt - CONFIG.sprout.grow;
  const spring = since > 0 ? Math.sin(since * 24) * Math.exp(-since * 7) * 0.16 : 0;
  ctx.save();
  ctx.translate(x, view.ground + 2);
  ctx.save();
  ctx.scale(k * (1 - spring * 0.7), k * (1 + spring));
  ctx.translate(0, -o.r);
  drawRoller(ctx, o, 0);
  ctx.restore();
  drawDirt(ctx, 25, 0);
  ctx.restore();
}

/** Large ones walk or roll on past her, even after a bump. Only rainbow power sends one flying. */
function drawBig(o: Roller, kind: LargeKind, x0: number, d: number): void {
  const walked = run.over ? (clock - bumpedAt) * o.v : 0;
  let x = x0 + d - walked;
  let lift = 0;
  let turn = 0;
  if (o.state === 'knocked') {
    const s = run.t - o.hitAt;
    x = x0 + 90 + s * 900;
    lift = Math.max(0, s * 1000 - s * s * 1000);
    turn = s * 7;
  }
  const { hits, scale: size } = LARGE[kind];
  const half = Math.max(...hits.map(([hx, , r]) => Math.abs(hx) + r)) * size;
  const far = Math.max(0.5, 1 - lift / 500);
  ctx.fillStyle = 'rgba(24,48,18,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, view.ground + 5, half * far, 13 * far, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, view.ground + 4 - lift - o.r);
  ctx.rotate(turn);
  ctx.translate(0, o.r);
  drawLarge(ctx, kind, walked - d, clock);
  ctx.restore();
}

function drawRollers(x0: number): void {
  for (const o of run.rollers) {
    const d = run.distance(o);
    if (d > reach() + (isLarge(o.kind) ? 190 : 60)) continue;
    let x = x0 + d;
    if (isLarge(o.kind)) {
      drawBig(o, o.kind, x0, d);
      continue;
    }
    if (isPlant(o.kind) && (o.state === 'coming' || o.state === 'cleared')) {
      drawPlant(o, x);
      continue;
    }
    let lift = hopHeight(o, run.t);
    const squash = o.hop && o.state === 'coming' ? Math.max(0, 1 - lift / 14) : 0;
    let spin = d / o.r;
    if (o.state === 'knocked') {
      // Sent flying, high and far ahead.
      const s = run.t - o.hitAt;
      x = x0 + 45 + s * 980;
      lift = Math.max(0, s * 900 - s * s * 1000);
      spin = s * 20;
    } else if (o.state === 'bumped') {
      // Bounces off ahead of her and away over the grass.
      const s = run.over ? clock - bumpedAt : run.t - o.hitAt;
      x = x0 + 40 + s * 520;
      lift = Math.abs(Math.sin(s * 5)) * 130 * Math.max(0, 1 - s * 0.5);
      spin = s * 9;
    }
    const y = view.ground - restHeight(o, spin) - lift;
    ctx.fillStyle = 'rgba(24,48,18,0.45)';
    ctx.beginPath();
    const far = Math.max(0.5, 1 - lift / 300);
    ctx.ellipse(x, view.ground + 3, o.r * 0.9 * far, 7 * far, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y + o.r);
    ctx.scale(1 + squash * 0.14, 1 - squash * 0.18);
    ctx.translate(0, -o.r);
    drawRoller(ctx, o, spin);
    ctx.restore();
  }
}

function draw(): void {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  const rain = atHome() ? 0 : storm;
  const flakes = atHome() ? 0 : snow;
  drawMeadow(ctx, view, scroll, clock, glow, rain, flakes, { at: bolt.at, seed: bolt.seed, age: clock - bolt.struck });
  const x = booX();
  if (!atHome()) drawRollers(x);

  if (!atHome()) {
    for (const g of run.gifts) {
      const d = run.distance(g);
      if (d > reach() + 200) continue;
      ctx.save();
      ctx.translate(x + d, view.ground - CONFIG.gift.height);
      drawStreaks(ctx, CONFIG.gift.r, clock);
      drawGift(ctx, g.power, CONFIG.gift.r, clock);
      ctx.restore();
    }
  }

  const y = atHome() ? 0 : run.y;
  const powered = !atHome() && !run.over;
  const shade = Math.max(0.35, 1 - y / 320);
  ctx.fillStyle = `rgba(24,48,18,${0.5 * shade})`;
  ctx.beginPath();
  ctx.ellipse(x, view.ground + 4, 34 * shade, 8 * shade, 0, 0, Math.PI * 2);
  ctx.fill();
  const flashing = !atHome() && !run.over && run.safe && Math.floor(run.t * 12) % 2 === 1;
  let mood: Mood = 'happy';
  if (phase === 'over') mood = clock - overAt < 0.8 ? 'ouch' : 'rest';
  else if (!atHome() && (run.down || clock - bumpedAt < 0.6)) mood = 'ouch';
  if (powered) {
    ctx.save();
    ctx.translate(x, view.ground - y - 58);
    drawAura(ctx, clock, run.rainbowLeft, run.doubleLeft > 0);
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = flashing ? 0.4 : 1;
  ctx.translate(x, view.ground + 2 - y);
  drawBoo(ctx, {
    stride: scroll / 27,
    grounded: y === 0,
    sliding: !atHome() && !run.over && run.sliding,
    fallen: atHome() || run.over ? 0 : fallen(),
    vy: run.vy,
    mood,
    t: clock,
    squash: !atHome() && run.gettingUp ? 0.7 : Math.max(0, 1 - (clock - landedAt) / 0.16),
    flip: Math.min(1, ((clock - doubledAt) * run.pace) / 0.42),
  });
  ctx.restore();

  if (powered) {
    ctx.save();
    ctx.translate(x, view.ground - y - 58);
    drawShield(ctx, clock, run.rainbowLeft, run.bubble);
    ctx.restore();
  }

  drawFront(ctx, view, scroll, flakes);
  drawRain(ctx, view, clock, rain);
  drawSnow(ctx, view, clock, scroll, flakes);

  sparks = sparks.filter((s) => clock - s.born < s.life);
  for (const s of sparks) {
    const a = clock - s.born;
    ctx.globalAlpha = 1 - a / s.life;
    ctx.fillStyle = s.color;
    ctx.save();
    ctx.translate(s.x + s.vx * a, s.y + s.vy * a + 450 * a * a);
    ctx.rotate(a * 5);
    // A four-point sparkle
    const r = s.size;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const q = i % 2 ? r * 0.4 : r;
      ctx.lineTo(Math.cos((i * Math.PI) / 4) * q, Math.sin((i * Math.PI) / 4) * q);
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (party && phase === 'playing') drawParty(ctx, view, party.power, clock - party.start, calm);
}

const GRASS = ['#a9c95c', '#7fa544', '#5d8a36', '#e9e2b8'];

/** Bits of grass fly out behind her in a slide. */
function kickUpGrass(dt: number): void {
  if (Math.random() > dt * 70) return;
  const back = Math.random();
  sparks.push({ x: booX() - 20 - back * 30, y: view.ground, vx: -140 - back * 260, vy: -110 - Math.random() * 190, born: clock, life: 0.45, color: snow > 0.5 ? '#ffffff' : GRASS[Math.floor(Math.random() * GRASS.length)], size: 4 + Math.random() * 4 });
}

/** How far over she is after a slip: down fast, a moment on her back, then up again. */
function fallen(): number {
  if (!run.down) return 0;
  const since = run.t - run.slippedAt;
  return Math.min(1, since / 0.13, (CONFIG.snow.down - since) / 0.16);
}

/** Keeps the power timers in the corner up to date, and warns about the first power-up. */
function showPowers(): void {
  const bar = (id: string, left: number, lasts: number) => {
    $(id).hidden = left <= 0;
    $(id).style.setProperty('--left', `${(left / lasts) * 100}%`);
  };
  bar('rainbowTag', run.rainbowLeft, CONFIG.rainbowLasts);
  bar('doubleTag', run.doubleLeft, CONFIG.doubleLasts);
  $('bubbleTag').hidden = !run.bubble;
  if (run.rainbowLeft > 0 && Math.floor(clock * 7) !== twinkles) {
    twinkles = Math.floor(clock * 7);
    sfx.twinkle(twinkles);
  }
  for (const g of run.gifts) {
    if (g.state === 'coming' && (g.arrive - run.t) / run.pace < 1.1 && !noticed.has(g.id)) {
      noticed.add(g.id);
      sfx.zoom();
      announce('Stand still!');
    }
  }
}

function showWeather(): void {
  storm = run.storm;
  snow = run.snow;
  // Snow gets a faint, hushed wind instead of rain.
  sfx.rain(Math.max(storm, snow * 0.22));
  document.body.classList.toggle('snowy', snow > 0.3);
  document.body.classList.toggle('stormy', storm > 0.3);
  if (storm > 0.9 && clock > nextBolt) {
    // Several seconds apart, so the sky never flashes quickly.
    bolt = { at: 0.3 + Math.random() * 0.6, seed: Math.floor(Math.random() * 1e6), struck: clock };
    nextBolt = clock + 3.5 + Math.random() * 3;
    sfx.thunder();
  }
}

/** Shows how to clear the first high bouncer, and plays a boing each time one lands nearby. */
function hintAndBounce(dt: number): void {
  for (const o of run.rollers) {
    const soon = (o.arrive - run.t) / run.pace;
    if (o.row >= CONFIG.rush.count && soon < 2 && !noticed.has(o.id)) {
      noticed.add(o.id);
      announce('Five in a row!');
    }
    if (isLarge(o.kind) && o.state === 'coming') {
      if (soon < 1.7 && !noticed.has(o.id)) {
        noticed.add(o.id);
        announce(`${LARGE[o.kind].name}! Jump twice!`);
      }
      // Heavy steps that get louder
      const steps = (t: number) => Math.floor((o.arrive - t) / 0.24);
      if (soon > 0 && soon < 1.9 && steps(run.t + dt) !== steps(run.t)) sfx.stomp(1 - soon / 2.4);
    }
    if (isPlant(o.kind) && soon < CONFIG.sprout.wiggle && !noticed.has(o.id)) {
      noticed.add(o.id);
      sfx.rustle();
    }
    if (!o.hop || o.state !== 'coming') continue;
    const eta = o.arrive - run.t;
    if (!hinted && needsDouble(o) && eta < 1.7) {
      hinted = true;
      announce('Jump twice!');
    }
    const half = Math.sqrt((2 * o.hop) / CONFIG.hopGravity);
    const bounces = (t: number) => Math.floor((t - o.arrive + half) / (2 * half));
    if (eta > 0 && eta < 2 && bounces(run.t + dt) !== bounces(run.t)) sfx.boing(1 - eta / 2.4);
  }
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (phase !== 'paused') {
    const holding = phase === 'playing' && (clock < holdUntil || partying());
    clock += dt;
    glow = Math.max(0, glow - dt / 4);
    if (phase === 'playing' && !holding) {
      hintAndBounce(dt * run.pace);
      showWeather();
      showPowers();
      if (run.sliding && run.grounded) kickUpGrass(dt);
      left += dt;
      while (left >= STEP && phase === 'playing' && !partying()) {
        left -= STEP;
        for (const e of run.step(STEP)) handle(e);
      }
    }
    if (phase === 'over') {
      storm = Math.max(0, storm - dt / 1.5);
      snow = Math.max(0, snow - dt / 1.5);
    }
    // The ground moves a bit slower than the objects, so they really do roll toward her.
    const target = phase === 'over' || holding ? 0 : atHome() ? 230 : run.speed * run.pace * 0.68;
    pace += (target - pace) * Math.min(1, dt * (phase === 'over' || holding ? 6 : 3));
    scroll += pace * dt;
  }
  draw();
  requestAnimationFrame(frame);
}

setMuted(save.muted);
resize();
goHome();
if (import.meta.env.DEV) Object.assign(window, { boo: { run: () => run, phase: () => phase } });
requestAnimationFrame(frame);
