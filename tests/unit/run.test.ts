import { describe, expect, it } from 'vitest';
import { CONFIG, KINDS } from '../../src/config';
import { Run, type RunEvent } from '../../src/game/run';

const DT = 1 / 120;

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Plays with a jump timed so the middle of the hop is over the object (or pair), off by `error` seconds. */
function play(run: Run, until: number, error = () => 0): RunEvent[] {
  const all: RunEvent[] = [];
  const halfHop = CONFIG.jumpSpeed / CONFIG.gravity;
  const aimed = new Set<number>();
  let jumpAt = Infinity;
  while (run.score < until && !run.over && run.t < 1000) {
    const next = run.rollers.find((o) => o.state === 'coming' && !aimed.has(o.id));
    if (next && jumpAt === Infinity) {
      const partner = run.rollers.find((o) => o.id === next.id + 1 && o.arrive - next.arrive < 0.3);
      if (partner || next.arrive - run.t < 0.7) {
        const middle = partner ? (next.arrive + partner.arrive) / 2 : next.arrive;
        jumpAt = middle - halfHop + error();
        aimed.add(next.id);
        if (partner) aimed.add(partner.id);
      }
    }
    if (run.t >= jumpAt) {
      run.jump();
      jumpAt = Infinity;
    }
    all.push(...run.step(DT));
  }
  return all;
}

describe('jumping', () => {
  it('goes up, comes down, and cannot jump again in the air', () => {
    const run = new Run(seeded(1));
    run.jump();
    run.step(DT);
    expect(run.grounded).toBe(false);
    for (let i = 0; i < 20; i++) run.step(DT);
    run.jump();
    const vy = run.vy;
    run.step(DT);
    expect(run.vy).toBeLessThan(vy);
    for (let i = 0; i < 90; i++) run.step(DT);
    expect(run.grounded).toBe(true);
    expect(run.y).toBe(0);
  });

  it('remembers a press made just before landing', () => {
    const run = new Run(seeded(1));
    run.jump();
    run.step(DT);
    while (run.vy > 0 || run.y > 40) run.step(DT);
    run.jump();
    const events: RunEvent[] = [];
    for (let i = 0; i < 15; i++) events.push(...run.step(DT));
    expect(events.map((e) => e.type)).toEqual(['land', 'jump']);
  });

  it('clears the tallest object with room to spare', () => {
    const top = CONFIG.jumpSpeed ** 2 / (2 * CONFIG.gravity);
    expect(top).toBeGreaterThan(Math.max(...Object.values(KINDS).map((k) => k.r)) * 2 + 60);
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
