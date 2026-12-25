// One game, from first step to last bump. No drawing or browser code here, so it can be tested.
import { CONFIG, KINDS, type Kind } from '../config';

export interface Roller {
  id: number;
  kind: Kind;
  r: number;
  /** Speed toward Tilly. */
  v: number;
  /** Time its center reaches her. Planning by arrival keeps faster objects from bunching up with slower ones. */
  arrive: number;
  look: number;
  state: 'coming' | 'cleared' | 'bumped';
  /** She passed through it while flashing, so it earns nothing. */
  ghosted: boolean;
  bumpedAt: number;
}

export type RunEvent =
  | { type: 'jump' }
  | { type: 'land' }
  | { type: 'clear'; roller: Roller; score: number; cheer: boolean }
  | { type: 'bump'; roller: Roller; lives: number }
  | { type: 'over' };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export class Run {
  t = 0;
  /** Height of her feet above the grass. */
  y = 0;
  vy = 0;
  grounded = true;
  lives: number = CONFIG.lives;
  score = 0;
  safeUntil = 0;
  over = false;
  rollers: Roller[] = [];

  private wantJumpUntil = -1;
  private nextArrival = CONFIG.firstArrival;
  private nextId = 1;
  private events: RunEvent[] = [];

  /** `reach` is the distance from Tilly to where objects appear, so small screens get a gentler top speed. */
  constructor(private random: () => number = Math.random, public reach = 1200) {}

  get speed(): number {
    const fair = Math.max(CONFIG.startSpeed, this.reach / 1.15);
    return Math.min(CONFIG.maxSpeed, fair, CONFIG.startSpeed + this.score * CONFIG.speedPerJump);
  }

  get safe(): boolean {
    return this.t < this.safeUntil;
  }

  /** Distance from Tilly's center to the object's center (positive is still ahead). */
  distance(o: Roller): number {
    return o.v * (o.arrive - this.t);
  }

  jump(): void {
    if (!this.over) this.wantJumpUntil = this.t + CONFIG.jumpBuffer;
  }

  /** Moves time forward and returns what happened. */
  step(dt: number): RunEvent[] {
    this.events = [];
    if (this.over) return this.events;
    this.t += dt;
    this.moveTilly(dt);
    this.plan();
    this.checkRollers();
    return this.events;
  }

  private moveTilly(dt: number): void {
    if (this.grounded && this.t <= this.wantJumpUntil) {
      this.vy = CONFIG.jumpSpeed;
      this.grounded = false;
      this.wantJumpUntil = -1;
      this.events.push({ type: 'jump' });
    }
    if (this.grounded) return;
    this.y += this.vy * dt - (CONFIG.gravity * dt * dt) / 2;
    this.vy -= CONFIG.gravity * dt;
    if (this.y <= 0) {
      this.y = 0;
      this.vy = 0;
      this.grounded = true;
      this.events.push({ type: 'land' });
    }
  }

  private plan(): void {
    // An object must be planned before it is due on screen, even the slowest one.
    const lead = this.reach / (this.speed * 0.9) + 0.1;
    while (this.nextArrival - this.t < lead) {
      const kind = this.pick(false);
      this.add(kind, this.nextArrival, this.speed);
      if (KINDS[kind].small && this.score >= CONFIG.pairsFrom && this.random() < CONFIG.pairChance) {
        const first = this.rollers[this.rollers.length - 1];
        this.nextArrival += CONFIG.pairGap;
        this.add(this.pick(true), this.nextArrival, this.speed, first.v);
      }
      const k = Math.min(1, this.score / CONFIG.gapRampJumps);
      const min = lerp(CONFIG.gapStart.min, CONFIG.gapHard.min, k);
      const max = lerp(CONFIG.gapStart.max, CONFIG.gapHard.max, k);
      this.nextArrival += lerp(min, max, this.random());
    }
  }

  private pick(smallOnly: boolean): Kind {
    const open = (Object.keys(KINDS) as Kind[]).filter((k) => KINDS[k].from <= this.score && (!smallOnly || KINDS[k].small));
    return open[Math.min(open.length - 1, Math.floor(this.random() * open.length))];
  }

  private add(kind: Kind, arrive: number, speed: number, v = speed * KINDS[kind].speed): void {
    this.rollers.push({ id: this.nextId++, kind, r: KINDS[kind].r, v, arrive, look: this.random(), state: 'coming', ghosted: false, bumpedAt: 0 });
  }

  private checkRollers(): void {
    for (const o of this.rollers) {
      if (o.state !== 'coming') continue;
      const d = this.distance(o);
      const r = o.r * CONFIG.forgiveness;
      const dx = Math.max(0, Math.abs(d) - CONFIG.playerHalfWidth);
      const dy = Math.max(0, this.y - o.r);
      if (dx * dx + dy * dy < r * r) {
        if (this.safe) {
          o.ghosted = true;
        } else {
          this.bump(o);
          if (this.over) return;
        }
      } else if (d < -(CONFIG.playerHalfWidth + r)) {
        o.state = 'cleared';
        if (o.ghosted) continue;
        this.score++;
        this.events.push({ type: 'clear', roller: o, score: this.score, cheer: this.score % CONFIG.cheerEvery === 0 });
      }
    }
    this.rollers = this.rollers.filter((o) => (o.state === 'bumped' ? this.t - o.bumpedAt < 2 : this.distance(o) > -900));
  }

  private bump(o: Roller): void {
    o.state = 'bumped';
    o.bumpedAt = this.t;
    this.lives--;
    this.safeUntil = this.t + CONFIG.safeAfterBump;
    this.events.push({ type: 'bump', roller: o, lives: this.lives });
    if (this.lives <= 0) {
      this.over = true;
      this.events.push({ type: 'over' });
    }
  }
}
