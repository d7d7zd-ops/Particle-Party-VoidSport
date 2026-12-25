import { PADDLE_Y, W, MAX_ANGLE, HOLD_ANGLE, BASE_SPEED, TIER_MUL } from './config.js';

/** 自动玩家：用 trace 枚举出球角挑最优，供关卡验证、演示模式使用。skill=0 新手（只软挡），1 高手。 */
export class Bot {
  constructor(world, { skill = 1, seed = 3 } = {}) { this.w = world; this.skill = skill; this.wait = 0.5; this.plan = null; this.s = seed; this.target = 0; }
  rnd() { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }
  score(a, x, tier) {
    const w = this.w, sp = BASE_SPEED * TIER_MUL[tier];
    const tr = w.trace({ x, y: PADDLE_Y + 0.5, vx: Math.sin(a) * sp, vy: Math.cos(a) * sp, tier, r: 0.3, kind: 'ball', ignite: 0, spin: 0, since: 0 }, 3.4, { step: 1 / 70 });
    const e = tr.end; let s = this.rnd() * (this.skill ? 8 : 60); if (!e) return s;
    if (e.k === 'hole') s += w.type === 'feed' ? 200 : -60; else if (e.k === 'mon') { s += 60 - tr.t * 6; if (e.m.m === 'guard' && tier < 3 && tr.vy > 0) s -= 45; } else if (e.k === 'prism') s += tier > 1 && w.type !== 'feed' ? 70 : 5; else if (e.k === 'switch') s += w.type === 'sweep' ? 40 : -20; else if (e.k === 'bomb') s += 55; else if (e.k === 'goal') s += 100 - Math.random() * 0;
    return s;
  }
  best(x, tier, range) { let ba = 0, bs = -1e9; for (let i = 0; i < 25; i++) { const a = -range + (2 * range * i) / 24, s = this.score(a, x, tier); if (s > bs) { bs = s; ba = a; } } return ba; }
  update(dt) {
    const w = this.w, c = w.cat;
    if (w.phase !== 'play') return;
    if (w.hold) { this.wait -= dt; if (this.aim == null) this.aim = this.best(c.x, w.hold.ball.tier, HOLD_ANGLE - 0.05); w.hold.a += (this.aim - w.hold.a) * Math.min(1, dt * 7); if (this.wait < 0) { w.hold.a = this.aim; this.aim = null; this.wait = 0.6; w.launch(); } return; }
    let b = null, bt = 1e9; for (const o of w.balls) if (o.vy < 0 && !o.held && !o.gold && !(o.back && w.type === 'barrage')) { const t = (o.y - PADDLE_Y - 0.48) / -o.vy; if (t > -0.05 && t < bt) { bt = t; b = o; } }
    if (!b) { this.plan = null; return; }
    if (bt < 0.7 || w.type === 'barrage') {
      const land = w.trace(b, 1.4, { step: 1 / 90, through: true }), lx = land.end && land.end.k === 'paddle' ? land.x : b.x + b.vx * Math.max(0, bt);
      if (!this.plan || this.plan.b !== b) { const tier = Math.min(3, b.tier + (this.skill ? 1 : 0)); this.plan = { b, a: b.kind === 'bullet' ? 0 : this.best(lx, tier, 0.8), err: (this.rnd() - 0.5) * (this.skill ? 0.1 : 1.6) }; }
      const inA = Math.atan2(b.vx, -b.vy), t = Math.max(-0.9, Math.min(0.9, (this.plan.a - inA * 0.18) / (0.82 * MAX_ANGLE)));
      this.target = Math.max(-W + 1, Math.min(W - 1, lx - t * c.hw + this.plan.err));
    }
    const mx = (this.skill ? 16 : 8) * dt; c.tx += Math.max(-mx, Math.min(mx, this.target - c.tx));
    if (this.skill && bt < 0.09 && w.parryUsed && w.whiff <= 0 && Math.abs(b.x - c.x) < c.hw + 0.3) w.pressParry();
  }
}
