// 无头验证：高手机器人必须能通关全部 50 关；新手机器人统计通关率。
import { World } from '../src/sim/world.js';
import { Bot } from '../src/sim/bot.js';
import { CHAPTERS, levelAt, TOTAL } from '../src/sim/levels.js';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
const N = +process.argv[2] || 4, only = process.argv[3] ? process.argv[3].split(',').map(Number) : null; let bad = 0;
if (!only) { // 主进程：关卡与改装测试互不依赖，按核数分片并行，再汇总
  const K = Math.max(1, availableParallelism() - 1), job = (a) => new Promise((ok) => { let o = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), N, a]); c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (code) => ok([o, code])); });
  const ids = [...Array(TOTAL).keys()], sh = Array.from({ length: K * 3 }, (_, k) => ids.filter((i) => i % (K * 3) === k).join(',')); sh.push('-1'); const out = []; let q = 0;
  await Promise.all(Array.from({ length: K }, async () => { while (q < sh.length) out.push(await job(sh[q++])); }));
  const key = (l) => { const m = l.match(/(\d+)-(\d+) /); return m ? m[1] * 100 + +m[2] : 9999; };
  console.log(out.map((o) => o[0]).join('').split('\n').filter(Boolean).sort((a, b) => key(a) - key(b)).join('\n'));
  const f = out.filter((o) => o[1]).length; console.log(f ? '有关卡未通过' : '全部通过'); process.exit(f ? 1 : 0);
}
const run = (i, skill, seed, perks = []) => { const w = new World(levelAt(i), { seed, perks }), b = new Bot(w, { skill, seed: seed * 77 + 5 }); const ev = {}; let nan = false;
  while (w.phase === 'play' && w.t < 150) { b.update(1 / 60); w.update(1 / 60); for (const e of w.events) ev[e.type] = (ev[e.type] || 0) + 1; w.events.length = 0; if (w.balls.some((o) => !Number.isFinite(o.x + o.vy)) || w.mons.some((o) => !Number.isFinite(o.x))) { nan = true; break; } }
  return { ok: w.phase === 'won', st: w.phase === 'won' ? w.stars() : 0, t: w.t, hits: w.hits, lives: w.lives, ev, nan }; };
for (let i = 0; i < TOTAL; i++) { if (only && !only.includes(i)) continue; const L = levelAt(i), P = [], Q = []; for (let s = 1; s <= N; s++) { P.push(run(i, 1, s)); Q.push(run(i, 0, s)); }
  const f = (A) => `${A.filter((r) => r.ok).length}/${N} ★${Math.max(...A.map((r) => r.st))} 均${(A.reduce((a, r) => a + r.t, 0) / N).toFixed(0)}s 拍${(A.reduce((a, r) => a + r.hits, 0) / N).toFixed(0)}`;
  const ok = P.some((r) => r.ok) && !P.concat(Q).some((r) => r.nan); if (!ok) bad++;
  console.log(`${ok ? 'OK ' : 'BAD'} ${Math.floor(i / 10) + 1}-${(i % 10) + 1} ${L.type.padEnd(7)} 高手 ${f(P)} | 新手 ${f(Q)} | graze ${P.reduce((a, r) => a + (r.ev.graze || 0), 0)} swallow ${P.reduce((a, r) => a + (r.ev.swallowMon || 0), 0)} ${L.name}`); }
// 改装组合冒烟测试
const all = ['grow', 'orbit', 'pocket', 'clone', 'nova', 'shock', 'magnet', 'psi', 'spring'];
if (only[0] === -1) for (const p of all) { const r = [5, 7, 17, 32, 45].map((i) => run(i, 1, 2, [p])); if (r.some((x) => x.nan)) { bad++; } console.log('perk', p, r.map((x) => (x.ok ? 'W' : 'L') + x.t.toFixed(0)).join(' '), 'orbit', r.reduce((a, x) => a + (x.ev.orbit || 0), 0)); }
process.exit(bad ? 1 : 0);
