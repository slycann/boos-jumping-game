import { describe, expect, it } from 'vitest';
import { CONFIG, KINDS, type Kind } from '../../src/config';
import { needsDouble, Run, type RunEvent } from '../../src/game/run';

const DT = 1 / 120;

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const UP = CONFIG.jumpSpeed / CONFIG.gravity;
const DOUBLE_UP = UP + CONFIG.doubleJumpSpeed / CONFIG.gravity;

/** Plays by aiming the top of a jump (or double jump) at each object or pair, off by `error` seconds. */
function play(run: Run, until: number, error = () => 0): RunEvent[] {
  const all: RunEvent[] = [];
  const aimed = new Set<number>();
  let presses: number[] = [];
  while (run.score < until && !run.over && run.t < 1500) {
    const next = run.rollers.find((o) => o.state === 'coming' && !aimed.has(o.id));
    if (next && !presses.length && next.arrive - run.t < 0.75) {
      const partner = run.rollers.find((o) => o.id === next.id + 1 && o.arrive - next.arrive < 0.3);
      aimed.add(next.id);
      if (partner) aimed.add(partner.id);
      const middle = partner ? (next.arrive + partner.arrive) / 2 : next.arrive;
      if (needsDouble(next)) {
        const first = middle - DOUBLE_UP + error();
        presses = [first, first + UP + error()];
      } else {
        presses = [middle - UP + error()];
      }
    }
    if (presses.length && run.t >= presses[0]) {
      run.jump();
      presses.shift();
    }
    all.push(...run.step(DT));
  }
  return all;
}

describe('jumping', () => {
  it('jumps once more in the air, but not a third time', () => {
    const run = new Run(seeded(1));
    run.jump();
    run.step(DT);
    expect(run.grounded).toBe(false);
    for (let i = 0; i < 30; i++) run.step(DT);
    run.jump();
    expect(run.step(DT)).toContainEqual({ type: 'jump', double: true });
    for (let i = 0; i < 20; i++) run.step(DT);
    run.jump();
    const vy = run.vy;
    run.step(DT);
    expect(run.vy).toBeLessThan(vy);
    for (let i = 0; i < 110; i++) run.step(DT);
    expect(run.grounded).toBe(true);
    expect(run.y).toBe(0);
  });

  it('remembers a press made just before landing from a double jump', () => {
    const run = new Run(seeded(1));
    run.jump();
    run.step(DT);
    run.jump();
    run.step(DT);
    while (run.vy > 0 || run.y > 40) run.step(DT);
    run.jump();
    const events: RunEvent[] = [];
    for (let i = 0; i < 15; i++) events.push(...run.step(DT));
    expect(events.map((e) => e.type)).toEqual(['land', 'jump']);
  });

  it('clears anything that only rolls with one jump', () => {
    const top = CONFIG.jumpSpeed ** 2 / (2 * CONFIG.gravity);
    expect(top).toBeGreaterThan(Math.max(...Object.values(KINDS).map((k) => k.r)) * 2 + 40);
  });
});

describe('high bouncers', () => {
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => k !== 'egg');
  const facing = (kind: Kind, v: number) => {
    const run = new Run(seeded(1));
    run.step(DT);
    run.rollers = [{ id: 999, kind, r: KINDS[kind].r, v, arrive: 1.5, look: 0, hop: CONFIG.highHop.height, state: 'coming', ghosted: false, bumpedAt: 0 }];
    return run;
  };
  const bumps = (run: Run, presses: number[]) => {
    let hit = false;
    while (run.t < 2.2) {
      if (presses.length && run.t >= presses[0]) {
        run.jump();
        presses.shift();
      }
      if (run.step(DT).some((e) => e.type === 'bump' && e.roller.id === 999)) hit = true;
    }
    return hit;
  };

  it.each(kinds)('%s always hits Boo after one jump or none, and never after a good double jump', (kind) => {
    for (const v of [CONFIG.startSpeed, 600, CONFIG.maxSpeed * 1.08]) {
      expect(bumps(facing(kind, v), [])).toBe(true);
      for (let at = 0.6; at < 1.6; at += 0.02) expect(bumps(facing(kind, v), [at]), `jump at ${at}`).toBe(true);
      for (const off of [-0.1, 0, 0.1]) expect(bumps(facing(kind, v), [1.5 - DOUBLE_UP + off, 1.5 - DOUBLE_UP + UP + off])).toBe(false);
    }
  });

  it('show up in a normal game', () => {
    const cleared = play(new Run(seeded(6)), 60).filter((e) => e.type === 'clear');
    expect(cleared.filter((e) => needsDouble(e.roller)).length).toBeGreaterThan(5);
    expect(cleared.slice(0, CONFIG.highHop.from).some((e) => needsDouble(e.roller))).toBe(false);
  });
});

describe('storms', () => {
  /** Runs without bumps and lists when each storm starts and clears, in real seconds. */
  const weather = (seed: number, seconds: number) => {
    const run = new Run(seeded(seed));
    run.safeUntil = Infinity;
    const log: { at: number; coming: boolean }[] = [];
    for (let i = 0; i < seconds * 120; i++) {
      for (const e of run.step(DT)) if (e.type === 'storm') log.push({ at: i * DT, coming: e.coming });
    }
    return log;
  };

  it('come at random times, then pass, again and again', () => {
    const { first, lasts, build } = CONFIG.storm;
    const starts = [11, 222, 3333, 44444].map((seed) => {
      const log = weather(seed, 200);
      expect(log.length).toBeGreaterThan(4);
      log.forEach((e, i) => expect(e.coming).toBe(i % 2 === 0));
      expect(log[0].at).toBeGreaterThanOrEqual(first.min - 0.1);
      expect(log[0].at).toBeLessThanOrEqual(first.max + 0.1);
      expect(log[1].at - log[0].at).toBeGreaterThanOrEqual(lasts.min + build - 0.1);
      return Math.round(log[0].at * 10);
    });
    expect(new Set(starts).size).toBeGreaterThan(2);
  });

  it('make everything 60% faster at full strength', () => {
    const run = new Run(seeded(1));
    while (run.storm < 1) {
      run.safeUntil = Infinity;
      run.step(DT);
    }
    const o = run.rollers.find((r) => r.state === 'coming')!;
    const before = { t: run.t, d: run.distance(o) };
    run.step(DT);
    expect(run.t - before.t).toBeCloseTo(DT * 1.6);
    expect(before.d - run.distance(o)).toBeCloseTo(o.v * DT * 1.6);
  });
});

describe('a game', () => {
  it('ends after three bumps when nobody jumps', () => {
    const run = new Run(seeded(2));
    const events = play(run, 1, () => 99);
    expect(events.filter((e) => e.type === 'bump')).toHaveLength(3);
    expect(events.at(-1)?.type).toBe('over');
    expect(run.score).toBe(0);
  });

  it('counts each object once and cheers every ten', () => {
    const run = new Run(seeded(3));
    const clears = play(run, 25).filter((e) => e.type === 'clear');
    expect(clears.map((e) => e.score)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(clears.filter((e) => e.cheer).map((e) => e.score)).toEqual([10, 20]);
  });

  it.each([780, 1000, 1500])('is always possible, even with slightly late or early jumps (screen reach %i)', (reach) => {
    for (let seed = 1; seed <= 30; seed++) {
      const wobble = seeded(seed + 500);
      const run = new Run(seeded(seed), reach);
      play(run, 150, () => (wobble() - 0.5) * 0.1);
      expect(run.lives, `seed ${seed}`).toBe(CONFIG.lives);
      expect(run.score).toBeGreaterThanOrEqual(150);
    }
  });

  it('gets faster but never past the limit', () => {
    const run = new Run(seeded(4), 1500);
    const before = run.speed;
    run.score = 20;
    expect(run.speed).toBeGreaterThan(before);
    run.score = 9999;
    expect(run.speed).toBe(CONFIG.maxSpeed);
  });

  it('gives no points for objects passed through while flashing', () => {
    const run = new Run(seeded(5));
    run.safeUntil = Infinity;
    for (let i = 0; i < 120 * 12; i++) run.step(DT);
    expect(run.score).toBe(0);
    expect(run.lives).toBe(CONFIG.lives);
  });
});
