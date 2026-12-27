// Every number that changes how the game feels. Distances are in "meadow units":
// the screen is usually 720 units tall, and Boo is about 125 units tall.
export const CONFIG = {
  lives: 3,
  /** Extra hearts can go this high. */
  maxLives: 5,
  /** Every this many jumps earns a heart. */
  heartEvery: 25,

  /** Power-ups. They race in so fast that the way to catch one is to stand still. */
  gift: {
    speed: 1500,
    r: 32,
    /** Height of its center: Boo's tummy. Jumping goes over it. */
    height: 60,
    /** Objects before the first one, and between later ones. */
    first: 4,
    between: { min: 7, max: 12 },
  },
  /** Real seconds. */
  rainbowLasts: 7,
  doubleLasts: 10,
  /** Seconds of safety when the bubble pops or the rainbow runs out. */
  safeAfterPower: 0.8,
  /** Seconds of flashing after a bump, when nothing can hurt her. */
  safeAfterBump: 1.5,

  gravity: 2700,
  /** One jump reaches 150 units. */
  jumpSpeed: 900,
  /** The second jump, pressed in the air. Together they reach about 285. */
  doubleJumpSpeed: 860,
  /** The third press in the air: Boo dives down and slides, knocking out whatever she touches. */
  slide: {
    diveSpeed: 1700,
    /** Seconds of sliding once she reaches the grass. */
    lasts: 0.6,
    /** Seconds to get back up. She can be bumped and can't jump, so tapping nonstop is not a way to win. */
    getUp: 0.28,
  },
  /** A press this many seconds before landing still counts as a jump. */
  jumpBuffer: 0.14,

  /** How fast objects come toward her, in units per second. */
  startSpeed: 430,
  maxSpeed: 820,
  /** Extra speed for each object cleared. */
  speedPerJump: 5,

  /** Seconds between arrivals (random between min and max): at the start, and once it is hardest. */
  gapStart: { min: 1.7, max: 2.5 },
  gapHard: { min: 1.1, max: 1.8 },
  /** Objects cleared before gaps are at their tightest. */
  gapRampJumps: 60,
  /** Five small objects in a tight row. Only a well-timed double jump carries Boo over all of them. */
  rush: { from: 10, chance: 0.1, count: 5, gap: 0.15 },

  /** Plants that shoot out of the ground right in front of Boo. */
  sprout: {
    from: 4,
    chance: 0.17,
    /** The dirt wiggles this many real seconds before the plant would reach her, as a hint. */
    wiggle: 1.5,
    /** It shoots up this many real seconds before it would reach her, storm or not. */
    pop: 0.85,
    /** Seconds to grow to full size. */
    grow: 0.2,
    /** Plants are rooted, so they come at the speed of the ground, a bit slower than rolling objects. */
    speed: 0.68,
  },

  /** Big animals and giant objects. How exact the jump must be is set by `scale` in LARGE below. */
  large: {
    from: 12,
    /** Objects between one and the next. */
    between: { min: 7, max: 11 },
    /** They keep one speed all game, so the timing to learn stays the same. */
    speed: 640,
    /** Extra seconds on both sides. */
    room: 0.5,
  },

  /** Low bounces: one well-timed jump still clears them. */
  lowHop: { from: 5, chance: 0.25, height: 40 },
  /** High bounces: too high for one jump, too low to run under, so they take a double jump. */
  highHop: { from: 7, chance: 0.3, height: 108 },
  hopGravity: 1500,
  /** Extra seconds on both sides of a high bounce, because a double jump takes longer. */
  highHopRoom: 0.35,

  /** Storms and snow come at random, one at a time. All times here are real seconds. */
  weather: {
    /** Time before the first bad weather, and between spells of it. */
    first: { min: 15, max: 35 },
    between: { min: 22, max: 50 },
    /** Time to build up, and to clear away again. */
    build: 2.2,
    /** How often it is snow. The rest are storms. */
    snowChance: 0.5,
  },
  storm: {
    /** Everything moves this much faster at full strength: objects, bounces, Boo and the ground. */
    faster: 0.6,
    /** Time at full strength. */
    lasts: { min: 9, max: 14 },
  },
  snow: {
    lasts: { min: 4, max: 6 },
    /** Seconds to melt away. */
    melt: 1,
    /** Chance that a jump from the slick ground turns into a slip. */
    slipChance: 0.39,
    /** Seconds she is down after a slip. Objects bump her as usual. */
    down: 0.6,
    /** Extra seconds between objects while it snows, so there is time to recover from a slip. */
    room: 0.4,
  },

  /** Quiet time before the first object. */
  firstArrival: 2.8,

  /** Two small objects close together: when they begin, how often, and how far apart in seconds. */
  pairsFrom: 15,
  pairChance: 0.22,
  pairGap: 0.15,

  /** Celebrate every this many jumps. */
  cheerEvery: 10,

  /** Half of Boo's width for bumps. Smaller than she looks, so near misses are kind. */
  playerHalfWidth: 20,
  /** How tall Boo is for bumps. */
  playerHeight: 118,
  /** Bump size of an object compared with how it looks. */
  forgiveness: 0.78,
} as const;

/** heart: one more heart. rainbow: nothing hurts. bubble: blocks one bump. double: jumps count twice. */
export type Power = 'heart' | 'rainbow' | 'bubble' | 'double';

/** Small things can be jumped, and knocked out with a slide. */
export type SmallKind = 'egg' | 'ball' | 'tire' | 'yarn' | 'melon' | 'mushroom' | 'sunflower';
/** Large things take a near-perfect double jump, and a slide does nothing to them. */
export type LargeKind = 'elephant' | 'cow' | 'hippo' | 'snail' | 'bale' | 'pumpkin';
export type Kind = SmallKind | LargeKind;

/** Size (radius), roll speed compared with the others, how many jumps before it can appear, and if it can come in pairs and rows. */
export const KINDS: Record<SmallKind, { r: number; speed: number; from: number; groups: boolean; sprout?: boolean }> = {
  egg: { r: 27, speed: 0.94, from: 0, groups: true },
  ball: { r: 32, speed: 1, from: 0, groups: true },
  tire: { r: 42, speed: 1.08, from: 3, groups: false },
  yarn: { r: 29, speed: 0.97, from: 8, groups: true },
  mushroom: { r: 32, speed: CONFIG.sprout.speed, from: 0, groups: false, sprout: true },
  sunflower: { r: 33, speed: CONFIG.sprout.speed, from: 0, groups: false, sprout: true },
  melon: { r: 38, speed: 1.04, from: 14, groups: false },
};

export interface Large {
  name: string;
  /** Size compared with how it is drawn. This also sets how exact the jump must be. */
  scale: number;
  /** Height as drawn, before scaling. */
  tall: number;
  /** Radius, for things that roll. */
  rolls?: number;
  /** Circles that bump Boo: sideways from its middle (positive is its back end), height and radius, before scaling. */
  hits: readonly (readonly [x: number, y: number, r: number])[];
}

export const LARGE: Record<LargeKind, Large> = {
  elephant: { name: 'Elephant', scale: 1.18, tall: 188, hits: [[-62, 138, 41], [5, 122, 58], [50, 118, 58]] },
  cow: { name: 'Cow', scale: 1.15, tall: 195, hits: [[-80, 146, 34], [-10, 114, 52], [56, 114, 52]] },
  hippo: { name: 'Hippo', scale: 1.19, tall: 190, hits: [[-60, 142, 38], [-84, 112, 34], [5, 110, 66], [52, 106, 62]] },
  snail: { name: 'Giant snail', scale: 1.36, tall: 194, hits: [[26, 108, 80], [-92, 76, 28]] },
  bale: { name: 'Giant hay bale', scale: 1.37, tall: 190, rolls: 95, hits: [[0, 95, 88]] },
  pumpkin: { name: 'Giant pumpkin', scale: 1.37, tall: 190, rolls: 95, hits: [[0, 95, 88]] },
};

export const isLarge = (kind: Kind): kind is LargeKind => kind in LARGE;
export const isPlant = (kind: Kind): boolean => !isLarge(kind) && !!KINDS[kind].sprout;
