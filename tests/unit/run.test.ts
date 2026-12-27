import { describe, expect, it } from 'vitest';
import { CONFIG, isLarge, isPlant, KINDS, LARGE, type LargeKind, type Power, type SmallKind as Kind } from '../../src/config';
import { grown, needsDouble, Run, type RunEvent } from '../../src/game/run';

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

/** Halfway through the part of a double jump that is higher than a small object. */
const FLIGHT_MIDDLE = 0.567;

const LARGES = Object.keys(LARGE) as LargeKind[];

/** One large thing reaching Boo at 1.2 seconds, with presses at the given times. */
function meetLarge(kind: LargeKind, presses: number[], setUp: (run: Run) => void = () => {}) {
  const run = new Run(seeded(1));
  run.step(DT);
  Object.assign(run, { nextArrival: 1e9, weatherIn: 1e9 });
  run.rollers = [{ id: 999, kind, r: 100, v: CONFIG.large.speed, arrive: 1.2, look: 0, hop: 0, row: 1, poppedAt: null, state: 'coming', ghosted: false, hitAt: 0 }];
  setUp(run);
  const left = [...presses];
  const events: RunEvent[] = [];
  while (run.t < 2.4) {
    if (left.length && run.t >= left[0]) {
      run.jump();
      left.shift();
    }
    events.push(...run.step(DT));
  }
  return { run, types: events.map((e) => e.type) };
}

/** All the moments for the first press (compared with arrival) that clear it, with the second press at the top. */
const goodStarts = Object.fromEntries(
  LARGES.map((kind) => {
    const all = Array.from({ length: 72 }, (_, i) => -0.9 + i * DT);
    return [kind, all.filter((at) => !meetLarge(kind, [1.2 + at, 1.2 + at + UP]).types.includes('bump'))];
  }),
) as Record<LargeKind, number[]>;
const bestStart = (kind: LargeKind) => (goodStarts[kind][0] + goodStarts[kind].at(-1)!) / 2;

/** Plays by aiming the top of a jump (or double jump) at each object or pair, off by `error` seconds. */
function play(run: Run, until: number, error = () => 0): RunEvent[] {
  // Slipping is luck and power-ups help. These games check timing, so they leave both out.
  run.slipChance = 0;
  run.giftsOn = false;
  const all: RunEvent[] = [];
  const aimed = new Set<number>();
  let presses: number[] = [];
  while (run.score < until && !run.over && run.t < 1500) {
    const next = run.rollers.find((o) => o.state === 'coming' && !aimed.has(o.id));
    if (next && !presses.length && next.arrive - run.t < 0.85) {
      const group = run.rollers.filter((o) => o.id >= next.id && o.id < next.id + next.row);
      for (const o of group) aimed.add(o.id);
      const middle = (next.arrive + group[group.length - 1].arrive) / 2;
      if (isLarge(next.kind)) {
        // These allow about 0.06 seconds either way in all, so the two errors together stay within 0.05.
        const first = next.arrive + bestStart(next.kind) + error() / 2;
        presses = [first, first + UP + error() / 2];
      } else if (needsDouble(next)) {
        // Over a row, center the whole flight. Over a high bouncer, center its highest point.
        const first = middle - (next.row > 2 ? FLIGHT_MIDDLE : DOUBLE_UP) + error();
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
  const steps = (run: Run, n: number) => Array.from({ length: n }, () => run.step(DT)).flat().map((e) => e.type);

  it('jumps once more in the air, and a third press dives into a slide', () => {
    const run = new Run(seeded(1));
    run.jump();
    expect(steps(run, 25)).toEqual(['jump']);
    expect(run.sliding).toBe(false);
    run.jump();
    expect(run.step(DT)).toContainEqual({ type: 'jump', double: true });
    steps(run, 20);
    expect(run.sliding).toBe(false);
    run.jump();
    expect(steps(run, 30)).toEqual(['slide', 'land']);
    expect(run.grounded && run.sliding).toBe(true);
  });

  it('never slides from one or two presses', () => {
    const run = new Run(seeded(1));
    run.jump();
    steps(run, 30);
    run.jump();
    expect(steps(run, 140)).toEqual(['jump', 'land']);
    expect(run.sliding).toBe(false);
  });

  it('cannot jump while sliding or getting up, but remembers a press made just before', () => {
    const run = new Run(seeded(1));
    for (let i = 0; i < 3; i++) {
      run.jump();
      run.step(DT);
    }
    while (!run.grounded) run.step(DT);
    run.jump();
    expect(steps(run, 20)).toEqual([]);
    while (!run.gettingUp) run.step(DT);
    steps(run, 25);
    run.jump();
    expect(steps(run, 15)).toEqual(['jump']);
  });

  it('clears anything that only rolls with one jump', () => {
    const top = CONFIG.jumpSpeed ** 2 / (2 * CONFIG.gravity);
    expect(top).toBeGreaterThan(Math.max(...Object.values(KINDS).map((k) => k.r)) * 2 + 40);
  });
});

describe('high bouncers', () => {
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => k !== 'egg' && !KINDS[k].sprout);
  const facing = (kind: Kind, v: number) => {
    const run = new Run(seeded(1));
    run.step(DT);
    run.rollers = [{ id: 999, kind, r: KINDS[kind].r, v, arrive: 1.5, look: 0, hop: CONFIG.highHop.height, row: 1, poppedAt: null, state: 'coming', ghosted: false, hitAt: 0 }];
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

describe('the slide', () => {
  const meet = (kind: Kind, hop: number, v: number) => {
    const run = new Run(seeded(1));
    run.step(DT);
    run.rollers = [{ id: 999, kind, r: KINDS[kind].r, v, arrive: 1.5, look: 0, hop, row: 1, poppedAt: null, state: 'coming', ghosted: false, hitAt: 0 }];
    return run;
  };

  it.each((Object.keys(KINDS) as Kind[]).filter((k) => !KINDS[k].sprout))('knocks out a %s, rolling or bouncing, for one point and no heart', (kind) => {
    for (const hop of [0, CONFIG.lowHop.height, CONFIG.highHop.height]) {
      for (const v of [CONFIG.startSpeed, CONFIG.maxSpeed]) {
        const run = meet(kind, hop, v);
        const presses = [0.95, 1.1, 1.2];
        const events: RunEvent[] = [];
        while (run.t < 2.1) {
          if (presses.length && run.t >= presses[0]) {
            run.jump();
            presses.shift();
          }
          events.push(...run.step(DT));
        }
        expect(events.filter((e) => e.type === 'knock')).toHaveLength(1);
        expect(run.score).toBe(1);
        expect(run.lives).toBe(CONFIG.lives);
      }
    }
  });

  it('does not make pressing nonstop a way to win', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = new Run(seeded(seed * 97));
      for (let i = 0; i < 120 * 180 && !run.over; i++) {
        if (i % 12 === 0) run.jump();
        run.step(DT);
      }
      expect(run.over, `seed ${seed}`).toBe(true);
      expect(run.score).toBeLessThan(60);
    }
  });
});

describe('large ones', () => {
  it.each(LARGES)('%s takes a double jump at just the right moment', (kind) => {
    // About an eighth of a second to get the first press right.
    const window = goodStarts[kind].length * DT;
    expect(window).toBeGreaterThan(0.1);
    expect(window).toBeLessThan(0.16);
    expect(meetLarge(kind, []).types).toContain('bump');
    for (let at = 0.1; at < 1.3; at += 0.02) expect(meetLarge(kind, [at]).types, `one jump at ${at}`).toContain('bump');
  });

  it.each(LARGES)('%s cannot be knocked out by a slide', (kind) => {
    const { run, types } = meetLarge(kind, [0.65, 0.8, 0.9]);
    expect(types).toContain('slide');
    expect(types).not.toContain('knock');
    expect(types.filter((e) => e === 'bump')).toHaveLength(1);
    expect(run.score).toBe(0);
  });

  it.each(LARGES)('%s gives way to rainbow power, and a bubble blocks it', (kind) => {
    const rainbow = meetLarge(kind, [], (run) => (run.rainbowLeft = 5));
    expect(rainbow.types).toContain('knock');
    expect(rainbow.run.lives).toBe(CONFIG.lives);
    const bubble = meetLarge(kind, [], (run) => (run.bubble = true));
    expect(bubble.types).toContain('pop');
    expect(bubble.types).not.toContain('bump');
  });

  it('come up periodically, each kind once before any repeats, and small ones fill the rest', () => {
    const cleared = play(new Run(seeded(21)), 170).filter((e) => e.type === 'clear');
    const at = cleared.flatMap((e, i) => (isLarge(e.roller.kind) ? [i] : []));
    expect(at[0]).toBeGreaterThanOrEqual(CONFIG.large.from);
    expect(at.length).toBeGreaterThan(8);
    at.slice(1).forEach((n, i) => expect(n - at[i]).toBeGreaterThan(5));
    expect(new Set(at.slice(0, LARGES.length).map((i) => cleared[i].roller.kind)).size).toBe(LARGES.length);
  });

  it('never start out while it is snowing', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const run = new Run(seeded(seed * 13));
      run.safeUntil = Infinity;
      const known = new Set<number>();
      for (let i = 0; i < 120 * 120; i++) {
        run.score = 40;
        run.step(DT);
        for (const o of run.rollers) {
          if (!known.has(o.id) && isLarge(o.kind)) expect(run.snow).toBeLessThan(1);
          known.add(o.id);
        }
      }
    }
  });
});

describe('rows of five', () => {
  /** Faces one row and reports whether Boo gets over all of it. */
  const clears = (v: number, presses: number[]) => {
    const run = new Run(seeded(1));
    run.step(DT);
    const { count, gap } = CONFIG.rush;
    run.rollers = Array.from({ length: count }, (_, i) => ({
      id: 900 + i, kind: 'ball' as Kind, r: KINDS.ball.r, v, arrive: 1.5 + i * gap, look: 0, hop: 0, row: i ? 1 : count, poppedAt: null, state: 'coming' as const, ghosted: false, hitAt: 0,
    }));
    const events: RunEvent[] = [];
    while (run.t < 2.5) {
      if (presses.length && run.t >= presses[0]) {
        run.jump();
        presses.shift();
      }
      events.push(...run.step(DT));
    }
    return !events.some((e) => e.type === 'bump' && e.roller.id >= 900);
  };
  const first = 1.5 + 2 * CONFIG.rush.gap - FLIGHT_MIDDLE;

  it('take a well-timed double jump', () => {
    for (const v of [CONFIG.startSpeed, 600, CONFIG.maxSpeed]) {
      for (const off of [-0.06, 0, 0.06]) expect(clears(v, [first + off, first + off + UP])).toBe(true);
      for (const off of [-0.25, 0.25]) expect(clears(v, [first + off, first + off + UP])).toBe(false);
      for (let at = 0.8; at < 1.9; at += 0.03) expect(clears(v, [at])).toBe(false);
    }
  });

  it('come up now and then', () => {
    const cleared = play(new Run(seeded(8)), 150).filter((e) => e.type === 'clear');
    const rows = cleared.filter((e) => e.roller.row === CONFIG.rush.count).length;
    expect(rows).toBeGreaterThan(1);
    expect(rows).toBeLessThan(18);
  });
});

describe('plants', () => {
  it('shoot up right in front of Boo, then can be cleared with one jump', () => {
    const run = new Run(seeded(12));
    const seen: number[] = [];
    const cleared = play(run, 100).filter((e) => {
      expect(e.type).not.toBe('bump');
      if (e.type === 'sprout') {
        seen.push((e.roller.arrive - e.roller.poppedAt!) / CONFIG.sprout.pop);
        expect(grown(e.roller, e.roller.poppedAt!)).toBe(0);
      }
      return e.type === 'clear' && isPlant(e.roller.kind);
    });
    expect(cleared.length).toBeGreaterThan(5);
    // Normally the same warning, and proportionally more game time in a storm.
    expect(Math.min(...seen)).toBeGreaterThan(0.97);
    expect(Math.max(...seen)).toBeLessThan(1.62);
  });
});

describe('power-ups', () => {
  /** A quiet field with one power-up on its way, and one ball behind it. */
  const field = (power: Power, balls = 1) => {
    const run = new Run(seeded(1));
    run.step(DT);
    Object.assign(run, { weatherIn: 1e9, nextArrival: 1e9 });
    run.gifts = [{ id: 500, power, v: CONFIG.gift.speed, arrive: 1, state: 'coming' }];
    run.rollers = Array.from({ length: balls }, (_, i) => ({
      id: 900 + i, kind: 'ball' as Kind, r: KINDS.ball.r, v: 430, arrive: 2.2 + i * 1.3, look: 0, hop: 0, row: 1, poppedAt: null, state: 'coming' as const, ghosted: false, hitAt: 0,
    }));
    return run;
  };
  const until = (run: Run, t: number) => {
    const events: RunEvent[] = [];
    while (run.t < t) events.push(...run.step(DT));
    return events;
  };

  it('are caught by standing still and missed by jumping', () => {
    expect(until(field('heart', 0), 1.5)).toContainEqual({ type: 'power', power: 'heart' });
    const run = field('heart', 0);
    until(run, 1 - UP);
    run.jump();
    expect(until(run, 1.5).some((e) => e.type === 'power')).toBe(false);
    expect(run.lives).toBe(CONFIG.lives);
  });

  it('come much faster than any object', () => {
    const fastest = CONFIG.maxSpeed * Math.max(...Object.values(KINDS).map((k) => k.speed));
    expect(CONFIG.gift.speed).toBeGreaterThan(fastest * 1.5);
  });

  it('heart adds one, up to the most allowed', () => {
    const run = field('heart', 0);
    until(run, 1.5);
    expect(run.lives).toBe(CONFIG.lives + 1);
    const full = field('heart', 0);
    full.lives = CONFIG.maxLives;
    until(full, 1.5);
    expect(full.lives).toBe(CONFIG.maxLives);
  });

  it('rainbow knocks everything out, then wears off', () => {
    const run = field('rainbow', 7);
    const events = until(run, 13);
    expect(events.filter((e) => e.type === 'knock').length).toBeGreaterThanOrEqual(4);
    const types = events.map((e) => e.type);
    expect(types.indexOf('bump')).toBeGreaterThan(types.lastIndexOf('knock'));
  });

  it('bubble blocks exactly one bump', () => {
    const run = field('bubble', 2);
    const events = until(run, 4.5).map((e) => e.type);
    expect(events.filter((e) => e === 'pop' || e === 'bump')).toEqual(['pop', 'bump']);
    expect(run.lives).toBe(CONFIG.lives - 1);
  });

  it('double makes each jump count twice', () => {
    const run = field('double', 1);
    until(run, 2.2 - UP);
    run.jump();
    until(run, 3);
    expect(run.score).toBe(2);
  });

  it('turn up regularly, never close to an object that has to be jumped', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run = new Run(seeded(seed * 31));
      const gifts = new Map<number, number>();
      const objects = new Map<number, number>();
      run.safeUntil = Infinity;
      for (let i = 0; i < 120 * 90; i++) {
        run.score = 40;
        run.step(DT);
        for (const g of run.gifts) gifts.set(g.id, g.arrive);
        for (const o of run.rollers) objects.set(o.id, o.arrive);
      }
      expect(gifts.size).toBeGreaterThan(3);
      for (const g of gifts.values()) for (const o of objects.values()) expect(Math.abs(g - o)).toBeGreaterThan(1);
    }
  });

  it('every 25 jumps earns a heart, even when counting by two', () => {
    const run = field('double', 1);
    run.score = 24;
    until(run, 2.2 - UP);
    run.jump();
    expect(until(run, 3)).toContainEqual({ type: 'heart' });
    expect(run.score).toBe(26);
    expect(run.lives).toBe(CONFIG.lives + 1);
  });
});

describe('weather', () => {
  /** Runs without bumps and lists when each spell starts and clears, in real seconds. */
  const watch = (seed: number, seconds: number) => {
    const run = new Run(seeded(seed));
    run.safeUntil = Infinity;
    const log: { at: number; kind: string; coming: boolean }[] = [];
    let both = 0;
    for (let i = 0; i < seconds * 120; i++) {
      for (const e of run.step(DT)) if (e.type === 'weather') log.push({ at: i * DT, kind: e.kind, coming: e.coming });
      both = Math.max(both, Math.min(run.storm, run.snow));
    }
    expect(both).toBe(0);
    return log;
  };

  it('brings storms and snow at random times, one at a time, again and again', () => {
    const { first, build } = CONFIG.weather;
    const kinds = new Set<string>();
    const starts = [11, 222, 3333, 44444].map((seed) => {
      const log = watch(seed, 200);
      expect(log.length).toBeGreaterThan(4);
      log.forEach((e, i) => {
        expect(e.coming).toBe(i % 2 === 0);
        if (!e.coming) expect(e.kind).toBe(log[i - 1].kind);
        kinds.add(e.kind);
      });
      expect(log[0].at).toBeGreaterThanOrEqual(first.min - 0.1);
      expect(log[0].at).toBeLessThanOrEqual(first.max + 0.1);
      expect(log[1].at - log[0].at).toBeGreaterThanOrEqual(CONFIG.snow.lasts.min + build - 0.1);
      return Math.round(log[0].at * 10);
    });
    expect(new Set(starts).size).toBeGreaterThan(2);
    expect(kinds).toEqual(new Set(['storm', 'snow']));
  });

  it('makes 39% of jumps slip in snow, and none on dry ground', () => {
    const slips = (snow: number) => {
      const run = new Run(seeded(77));
      run.safeUntil = Infinity;
      let count = 0;
      for (let i = 0; i < 4000; i++) {
        run.snow = snow;
        run.jump();
        // The weather clock is held still so only this test decides whether it snows.
        Object.assign(run, { weatherIn: 1e9 });
        if (run.step(DT).some((e) => e.type === 'slip')) count++;
        while (!run.grounded || run.down) run.step(DT);
      }
      return count / 4000;
    };
    expect(slips(1)).toBeGreaterThan(0.36);
    expect(slips(1)).toBeLessThan(0.42);
    expect(slips(0)).toBe(0);
  });

  it('keeps Boo down after a slip, where an object costs one heart as usual', () => {
    const run = new Run(seeded(1));
    run.step(DT);
    run.snow = 1;
    run.slipChance = 1;
    run.rollers = [{ id: 999, kind: 'ball', r: KINDS.ball.r, v: 430, arrive: 0.5, look: 0, hop: 0, row: 1, poppedAt: null, state: 'coming', ghosted: false, hitAt: 0 }];
    while (run.t < 0.2) run.step(DT);
    run.jump();
    expect(run.step(DT).map((e) => e.type)).toEqual(['slip']);
    expect(run.down).toBe(true);
    const events: RunEvent[] = [];
    while (run.down) events.push(...run.step(DT));
    expect(run.y).toBe(0);
    expect(events.filter((e) => e.type === 'bump')).toHaveLength(1);
    expect(run.lives).toBe(CONFIG.lives - 1);
    run.slipChance = 0;
    run.jump();
    expect(run.step(DT).map((e) => e.type)).toEqual(['jump']);
  });

  it('makes everything 60% faster in a full storm', () => {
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
      const events = play(run, 150, () => (wobble() - 0.5) * 0.1);
      expect(events.filter((e) => e.type === 'bump'), `seed ${seed}`).toHaveLength(0);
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
    run.giftsOn = false;
    run.safeUntil = Infinity;
    for (let i = 0; i < 120 * 12; i++) run.step(DT);
    expect(run.score).toBe(0);
    expect(run.lives).toBe(CONFIG.lives);
  });
});
