// One game, from first step to last bump. No drawing or browser code here, so it can be tested.
import { CONFIG, isLarge, isPlant, KINDS, LARGE, type Kind, type LargeKind, type Power, type SmallKind } from '../config';

export interface Roller {
  id: number;
  kind: Kind;
  r: number;
  /** Speed toward Boo. */
  v: number;
  /** Time its center reaches her. Planning by arrival keeps faster objects from bunching up with slower ones. */
  arrive: number;
  look: number;
  /** How high it bounces as it comes. 0 means it only rolls. */
  hop: number;
  /** How many arrive together, on the first one of a group. 1 for all others. */
  row: number;
  /** For plants: when it shot out of the ground, or null while it is still under it. */
  poppedAt: number | null;
  /** A large one that bumped her just keeps going. */
  state: 'coming' | 'cleared' | 'bumped' | 'knocked';
  /** She passed through it while flashing, so it earns nothing. */
  ghosted: boolean;
  /** When it was bumped or knocked out. */
  hitAt: number;
}

/** A power-up racing toward Boo. */
export interface Gift {
  id: number;
  power: Power;
  v: number;
  arrive: number;
  state: 'coming' | 'taken' | 'missed';
}

export type Weather = 'storm' | 'snow';

export type RunEvent =
  | { type: 'jump'; double: boolean }
  | { type: 'land' }
  | { type: 'slide' }
  | { type: 'sprout'; roller: Roller }
  | { type: 'knock'; roller: Roller }
  | { type: 'weather'; kind: Weather; coming: boolean }
  | { type: 'slip' }
  | { type: 'power'; power: Power }
  | { type: 'heart' }
  | { type: 'pop'; roller: Roller }
  | { type: 'clear'; roller: Roller; score: number; cheer: boolean }
  | { type: 'bump'; roller: Roller; lives: number }
  | { type: 'over' };

/** Height of a bouncing object above the grass. Every bounce is timed so it is at its highest when it reaches Boo. */
export function hopHeight(o: Roller, t: number): number {
  if (!o.hop) return 0;
  const half = Math.sqrt((2 * o.hop) / CONFIG.hopGravity);
  const since = t - o.arrive + half;
  const fromTop = since - Math.floor(since / (2 * half)) * 2 * half - half;
  return Math.max(0, o.hop - (CONFIG.hopGravity * fromTop * fromTop) / 2);
}

export const needsDouble = (o: Roller) => isLarge(o.kind) || o.hop >= CONFIG.highHop.height || o.row >= CONFIG.rush.count;

/** Size from 0 (still underground) to 1. Only plants grow; everything else is always full size. */
export function grown(o: Roller, t: number): number {
  if (!isPlant(o.kind)) return 1;
  return o.poppedAt === null ? 0 : Math.min(1, (t - o.poppedAt) / CONFIG.sprout.grow);
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export class Run {
  /** Game time. It passes faster than real time in a storm, which is what speeds everything up. */
  t = 0;
  /** Strength of the storm, from 0 (clear) to 1. */
  storm = 0;
  /** How snowy it is, from 0 to 1. The ground is slick from halfway. */
  snow = 0;
  slipChance: number = CONFIG.snow.slipChance;
  /** When she last slipped, and when she is back on her feet. */
  slippedAt = -9;
  private downUntil = -1;
  /** Height of her feet above the grass. */
  y = 0;
  vy = 0;
  grounded = true;
  canDouble = false;
  canSlide = false;
  /** Diving into a slide, still in the air. */
  diving = false;
  private slideUntil = -1;
  private upAt = -1;
  lives: number = CONFIG.lives;
  score = 0;
  safeUntil = 0;
  over = false;
  rollers: Roller[] = [];
  gifts: Gift[] = [];
  /** Turned off in tests that check timing alone. */
  giftsOn = true;
  /** Real seconds left of each power. */
  rainbowLeft = 0;
  doubleLeft = 0;
  bubble = false;
  private giftIn: number = CONFIG.gift.first;

  private wantJumpUntil = -1;
  private nextArrival = CONFIG.firstArrival;
  private nextId = 1;
  private hadHighHop = false;
  private hadRush = false;
  /** Objects until the next large one, and the large kinds still to come before any repeats. */
  private largeIn = 0;
  private larges: LargeKind[] = [];
  private weather: Weather = 'storm';
  private badWeather = false;
  /** Real seconds until the weather turns, or starts to clear. */
  private weatherIn: number;
  private events: RunEvent[] = [];

  /** `reach` is the distance from Boo to where objects appear, so small screens get a gentler top speed. */
  constructor(private random: () => number = Math.random, public reach = 1200) {
    this.weatherIn = this.between(CONFIG.weather.first);
  }

  get speed(): number {
    const fair = Math.max(CONFIG.startSpeed, this.reach / 1.15);
    return Math.min(CONFIG.maxSpeed, fair, CONFIG.startSpeed + this.score * CONFIG.speedPerJump);
  }

  get safe(): boolean {
    return this.t < this.safeUntil;
  }

  /** Diving or sliding, when touching an object knocks it out. */
  get sliding(): boolean {
    return this.diving || this.t < this.slideUntil;
  }

  get gettingUp(): boolean {
    return !this.sliding && !this.down && this.t < this.upAt;
  }

  /** Flat on her back after a slip. */
  get down(): boolean {
    return this.t < this.downUntil;
  }

  /** How fast everything moves compared with clear weather. */
  get pace(): number {
    return 1 + CONFIG.storm.faster * this.storm;
  }

  /** Distance from Boo's center to the object's center (positive is still ahead). */
  distance(o: { v: number; arrive: number }): number {
    return o.v * (o.arrive - this.t);
  }

  jump(): void {
    if (!this.over) this.wantJumpUntil = this.t + CONFIG.jumpBuffer * this.pace;
  }

  /** Moves forward by `seconds` of real time and returns what happened. */
  step(seconds: number): RunEvent[] {
    this.events = [];
    if (this.over) return this.events;
    this.changeWeather(seconds);
    const dt = seconds * this.pace;
    this.t += dt;
    this.wearOff(seconds);
    this.moveBoo(dt);
    this.plan();
    this.checkGifts();
    this.checkRollers();
    return this.events;
  }

  private between(range: { min: number; max: number }): number {
    return lerp(range.min, range.max, this.random());
  }

  private changeWeather(seconds: number): void {
    const { build, between, snowChance } = CONFIG.weather;
    const toward = (level: number, on: boolean) => Math.max(0, Math.min(1, level + (on ? seconds : -seconds) / build));
    this.storm = toward(this.storm, this.badWeather && this.weather === 'storm');
    const snowing = this.badWeather && this.weather === 'snow';
    this.snow = snowing ? toward(this.snow, true) : Math.max(0, this.snow - seconds / CONFIG.snow.melt);
    this.weatherIn -= seconds;
    if (this.weatherIn > 0) return;
    this.badWeather = !this.badWeather;
    if (this.badWeather) this.weather = this.random() < snowChance ? 'snow' : 'storm';
    this.weatherIn = build + this.between(this.badWeather ? CONFIG[this.weather].lasts : between);
    this.events.push({ type: 'weather', kind: this.weather, coming: this.badWeather });
  }

  private wearOff(seconds: number): void {
    if (this.rainbowLeft > 0) {
      this.rainbowLeft = Math.max(0, this.rainbowLeft - seconds);
      if (!this.rainbowLeft) this.safeUntil = Math.max(this.safeUntil, this.t + CONFIG.safeAfterPower * this.pace);
    }
    this.doubleLeft = Math.max(0, this.doubleLeft - seconds);
  }

  private planGift(): void {
    const { between, speed } = CONFIG.gift;
    this.giftIn = Math.round(this.between(between));
    // Hearts turn up more when they are needed, and never when she is full.
    const hearts = this.lives >= CONFIG.maxLives ? 0 : this.lives < CONFIG.lives ? 3 : 1;
    const bag: Power[] = [...Array<Power>(hearts).fill('heart'), 'rainbow', 'bubble', 'double'];
    const power = bag[Math.min(bag.length - 1, Math.floor(this.random() * bag.length))];
    this.gifts.push({ id: this.nextId++, power, v: speed, arrive: this.nextArrival, state: 'coming' });
    this.nextArrival += this.gap();
  }

  private checkGifts(): void {
    const { r, height } = CONFIG.gift;
    for (const g of this.gifts) {
      if (g.state !== 'coming') continue;
      const d = this.distance(g);
      const dx = Math.max(0, Math.abs(d) - CONFIG.playerHalfWidth);
      const dy = Math.max(0, this.y - height);
      if (dx * dx + dy * dy < r * r) {
        g.state = 'taken';
        this.take(g.power);
      } else if (d < -(CONFIG.playerHalfWidth + r)) {
        g.state = 'missed';
      }
    }
    this.gifts = this.gifts.filter((g) => g.state !== 'taken' && this.distance(g) > -900);
  }

  private take(power: Power): void {
    if (power === 'heart') this.lives = Math.min(CONFIG.maxLives, this.lives + 1);
    else if (power === 'rainbow') this.rainbowLeft = CONFIG.rainbowLasts;
    else if (power === 'double') this.doubleLeft = CONFIG.doubleLasts;
    else this.bubble = true;
    this.events.push({ type: 'power', power });
  }

  private moveBoo(dt: number): void {
    const wants = this.t <= this.wantJumpUntil;
    if (this.grounded && this.t >= this.upAt && wants && this.snow >= 0.5 && this.random() < this.slipChance) {
      this.wantJumpUntil = -1;
      this.slippedAt = this.t;
      this.downUntil = this.t + CONFIG.snow.down;
      this.upAt = this.downUntil;
      this.events.push({ type: 'slip' });
    } else if (this.grounded && this.t >= this.upAt && wants) {
      this.vy = CONFIG.jumpSpeed;
      this.grounded = false;
      this.canDouble = true;
      this.wantJumpUntil = -1;
      this.events.push({ type: 'jump', double: false });
    } else if (!this.grounded && this.canDouble && this.t <= this.wantJumpUntil) {
      this.vy = CONFIG.doubleJumpSpeed;
      this.canDouble = false;
      this.canSlide = true;
      this.wantJumpUntil = -1;
      this.events.push({ type: 'jump', double: true });
    } else if (!this.grounded && this.canSlide && this.t <= this.wantJumpUntil) {
      this.vy = -CONFIG.slide.diveSpeed;
      this.canSlide = false;
      this.diving = true;
      this.wantJumpUntil = -1;
      this.events.push({ type: 'slide' });
    }
    if (this.grounded) return;
    this.y += this.vy * dt - (CONFIG.gravity * dt * dt) / 2;
    this.vy -= CONFIG.gravity * dt;
    if (this.y <= 0) {
      this.y = 0;
      this.vy = 0;
      this.grounded = true;
      this.canSlide = false;
      if (this.diving) {
        this.diving = false;
        this.slideUntil = this.t + CONFIG.slide.lasts;
        this.upAt = this.slideUntil + CONFIG.slide.getUp;
      }
      this.events.push({ type: 'land' });
    }
  }

  private plan(): void {
    // An object must be planned before it is due on screen, even the slowest one.
    const lead = (this.reach + 120) / Math.min(this.speed * 0.9, CONFIG.large.speed) + 0.1;
    while (this.nextArrival - this.t < lead) {
      if (this.giftsOn && this.giftIn <= 0) {
        this.planGift();
        continue;
      }
      this.giftIn--;
      this.largeIn--;
      if (this.planSpecial()) continue;
      const kind = this.pick(false);
      const hop = this.pickHop(kind);
      const high = hop >= CONFIG.highHop.height;
      if (high) this.nextArrival += CONFIG.highHopRoom;
      this.add(kind, this.nextArrival, this.speed, hop);
      if (!hop && KINDS[kind].groups && this.score >= CONFIG.pairsFrom && this.random() < CONFIG.pairChance) {
        const first = this.rollers[this.rollers.length - 1];
        first.row = 2;
        this.nextArrival += CONFIG.pairGap;
        this.add(this.pick(true), this.nextArrival, this.speed, 0, first.v);
      }
      this.nextArrival += this.gap() + (high ? CONFIG.highHopRoom : 0);
    }
  }

  private gap(): number {
    const k = Math.min(1, this.score / CONFIG.gapRampJumps);
    const min = lerp(CONFIG.gapStart.min, CONFIG.gapHard.min, k);
    const max = lerp(CONFIG.gapStart.max, CONFIG.gapHard.max, k);
    return lerp(min, max, this.random()) + (this.badWeather && this.weather === 'snow' ? CONFIG.snow.room : 0);
  }

  /** Now and then, something large, a row of five or a plant takes the next spot. */
  private planSpecial(): boolean {
    const { rush, sprout, large, highHopRoom } = CONFIG;
    // Not in snow: a slip would make even a perfect jump fail.
    if (this.score >= large.from && this.largeIn <= 0 && !(this.badWeather && this.weather === 'snow')) {
      this.largeIn = Math.round(this.between(large.between));
      this.nextArrival += large.room;
      this.add(this.pickLarge(), this.nextArrival, this.speed, 0);
      this.nextArrival += this.gap() + large.room;
      return true;
    }
    if (this.score >= rush.from && (!this.hadRush || this.random() < rush.chance)) {
      this.hadRush = true;
      this.nextArrival += highHopRoom;
      for (let i = 0; i < rush.count; i++) {
        // One shared speed, so the row stays evenly spaced.
        this.add(this.pick(true), this.nextArrival + i * rush.gap, this.speed, 0, this.speed);
        if (i === 0) this.rollers[this.rollers.length - 1].row = rush.count;
      }
      this.nextArrival += (rush.count - 1) * rush.gap + this.gap() + highHopRoom;
      return true;
    }
    if (this.score >= sprout.from && this.random() < sprout.chance) {
      this.add(this.random() < 0.5 ? 'mushroom' : 'sunflower', this.nextArrival, this.speed, 0);
      this.nextArrival += this.gap();
      return true;
    }
    return false;
  }

  /** Goes through all the large kinds in a random order before any comes back. */
  private pickLarge(): LargeKind {
    if (!this.larges.length) this.larges = Object.keys(LARGE) as LargeKind[];
    return this.larges.splice(Math.min(this.larges.length - 1, Math.floor(this.random() * this.larges.length)), 1)[0];
  }

  private pick(groupsOnly: boolean): SmallKind {
    const open = (Object.keys(KINDS) as SmallKind[]).filter((k) => !KINDS[k].sprout && KINDS[k].from <= this.score && (!groupsOnly || KINDS[k].groups));
    return open[Math.min(open.length - 1, Math.floor(this.random() * open.length))];
  }

  private pickHop(kind: SmallKind): number {
    const { lowHop, highHop } = CONFIG;
    // A bouncing egg is so small that a perfect single jump could almost clear it, so eggs only bounce low.
    if (kind !== 'egg' && this.score >= highHop.from && (!this.hadHighHop || this.random() < highHop.chance)) {
      this.hadHighHop = true;
      return highHop.height;
    }
    if (KINDS[kind].groups && this.score >= lowHop.from && this.random() < lowHop.chance) return lowHop.height;
    return 0;
  }

  private add(kind: Kind, arrive: number, speed: number, hop: number, v = isLarge(kind) ? CONFIG.large.speed : speed * KINDS[kind].speed): void {
    const r = isLarge(kind) ? (LARGE[kind].tall * LARGE[kind].scale) / 2 : KINDS[kind].r;
    this.rollers.push({ id: this.nextId++, kind, r, v, arrive, look: this.random(), hop, row: 1, poppedAt: null, state: 'coming', ghosted: false, hitAt: 0 });
  }

  private checkRollers(): void {
    for (const o of this.rollers) {
      if (o.state !== 'coming') continue;
      const d = this.distance(o);
      if (isPlant(o.kind) && o.poppedAt === null) {
        if (o.arrive - this.t > CONFIG.sprout.pop * this.pace) continue;
        o.poppedAt = this.t;
        this.events.push({ type: 'sprout', roller: o });
      }
      const size = o.r * grown(o, this.t);
      const large = isLarge(o.kind);
      const circles = isLarge(o.kind)
        ? LARGE[o.kind].hits.map((hit) => hit.map((n) => n * LARGE[o.kind as LargeKind].scale))
        : [[0, size + hopHeight(o, this.t), size * CONFIG.forgiveness]];
      const back = Math.max(...circles.map(([x, , r]) => x + r));
      if (circles.some(([x, y, r]) => this.touches(d + x, y, r))) {
        if ((this.sliding && !large) || this.rainbowLeft > 0) {
          o.state = 'knocked';
          o.hitAt = this.t;
          this.events.push({ type: 'knock', roller: o });
          this.earn(o);
        } else if (this.safe) {
          o.ghosted = true;
        } else if (this.bubble) {
          this.bubble = false;
          this.safeUntil = this.t + CONFIG.safeAfterPower * this.pace;
          o.state = large ? 'bumped' : 'knocked';
          o.hitAt = this.t;
          this.events.push({ type: 'pop', roller: o });
        } else {
          this.bump(o);
          if (this.over) return;
        }
      } else if (d < -(CONFIG.playerHalfWidth + back)) {
        o.state = 'cleared';
        if (o.ghosted) continue;
        this.earn(o);
      }
    }
    this.rollers = this.rollers.filter((o) => (o.state === 'knocked' || (o.state === 'bumped' && !isLarge(o.kind)) ? this.t - o.hitAt < 2 : this.distance(o) > -900));
  }

  /** Whether Boo overlaps a circle `dx` ahead of her with its center `height` above the grass. */
  private touches(dx: number, height: number, r: number): boolean {
    const x = Math.max(0, Math.abs(dx) - CONFIG.playerHalfWidth);
    const y = Math.max(0, this.y - height, height - (this.y + CONFIG.playerHeight));
    return x * x + y * y < r * r;
  }

  private earn(o: Roller): void {
    const before = this.score;
    this.score += this.doubleLeft > 0 ? 2 : 1;
    // Counting by two can step right over a round number, so look at whether one was passed.
    const passed = (every: number) => Math.floor(this.score / every) > Math.floor(before / every);
    this.events.push({ type: 'clear', roller: o, score: this.score, cheer: passed(CONFIG.cheerEvery) });
    if (passed(CONFIG.heartEvery) && this.lives < CONFIG.maxLives) {
      this.lives++;
      this.events.push({ type: 'heart' });
    }
  }

  private bump(o: Roller): void {
    o.state = 'bumped';
    o.hitAt = this.t;
    this.lives--;
    this.safeUntil = this.t + CONFIG.safeAfterBump * this.pace;
    this.events.push({ type: 'bump', roller: o, lives: this.lives });
    if (this.lives <= 0) {
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }
}
