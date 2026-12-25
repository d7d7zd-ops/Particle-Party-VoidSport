import './style.css';
import { Stage } from './render/stage.js';
import { View } from './render/view.js';
import { World } from './sim/world.js';
import { Bot } from './sim/bot.js';
import { CHAPTERS, levelAt, TOTAL } from './sim/levels.js';
import { PERKS } from './sim/config.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { save, store, unlockedTo, PADDLES, HOLES } from './save.js';

const canvas = document.getElementById('c'), stage = new Stage(canvas), snd = new Sound();
const mobile = matchMedia('(pointer:coarse)').matches; let autoQ = 2;
stage.setQuality(save.quality < 0 ? autoQ : save.quality); const view = new View(stage);
for (const k of ['sfx', 'music', 'vib']) snd[k] = save[k];
const holeIdx = () => HOLES.findIndex((h) => h.id === save.hole);
const dress = () => { if (view.cat.skin !== save.paddle) view.cat.setPaddle(save.paddle); view.holeSkin = holeIdx(); snd.skin = save.paddle; }; dress();

const G = { state: 'menu', idx: 0, world: null, bot: null, paused: false, scale: 1, stop: 0, slow: 0, endShown: false, first: 0 };
const chapterOf = (i) => Math.floor(i / 10);
const perksWanted = (i) => Math.floor((i % 10) / 2); // 第 3/5/7/9 关前各拿一次改装

const ui = new UI(document.getElementById('ui'), (a, v) => {
  snd.unlock();
  switch (a) {
    case 'ui': snd.play({ type: 'ui' }); break;
    case 'play': start(+v); break;
    case 'menu': toMenu(); break;
    case 'map': toMap(); break;
    case 'chap': ui.map(+v); view.bg.setChapter(+v); snd.song = +v; break;
    case 'shop': toShop(); break; case 'tab': ui.shop(v); heroPose('shop', v); break;
    case 'skin': buy(v); break;
    case 'settings': ui.settings(); break; case 'close': ui.close(); break;
    case 'toggle': save[v] = !save[v]; snd.set(v, save[v]); store(); document.querySelectorAll(`[data-a=toggle][data-v=${v}]`).forEach((b) => { b.classList.toggle('on', save[v]); b.setAttribute('aria-pressed', save[v]); }); break;
    case 'quality': save.quality = +v; store(); stage.setQuality(save.quality < 0 ? autoQ : save.quality); ui.settings(); break;
    case 'pause': pause(true); break; case 'resume': pause(false); break;
    case 'retry': begin(G.idx); break; case 'quit': toMap(chapterOf(G.idx)); break; case 'next': start(G.idx + 1); break;
    case 'perk': { const c = chapterOf(G.idx); (save.perks[c] = save.perks[c] || []).push(v); store(); start(G.idx); break; }
  }
});

function heroPose(k, tab) {
  const g = stage.goal; g.speed = 4; g.tilt = 0.1; g.roll = 0;
  if (k === 'shop') { const h = tab === 'hole'; g.x = 0; g.y = h ? -1.6 : -5.6; g.zoom = h ? 1.22 : 1.75; view.heroY = -3.6; }
  else { g.x = 0; g.y = -0.6; g.zoom = 1.02; view.heroY = -3.3; }
  view.heroS = 1.35;
}
function leaveGame() { G.world = null; G.bot = null; G.paused = false; G.slow = 0; stage.dark = 0; snd.slow(false); ui.close(); view.leaveMenu(); view.clear(); }
function toMenu() { if (G.world) leaveGame(); G.state = 'menu'; stage.dark = 0; view.bg.setChapter(ui.ch); snd.song = ui.ch; heroPose('menu'); ui.menu(); }
function toMap(c) { if (G.world) leaveGame(); G.state = 'menu'; ui.close(); if (c != null) ui.ch = c; heroPose('menu'); stage.goal.y = 14; view.bg.setChapter(ui.ch); snd.song = ui.ch; ui.map(ui.ch); }
function toShop() { heroPose('shop', ui.tab); ui.shop(); }
function buy(id) {
  const tab = ui.tab, L = tab === 'paddle' ? PADDLES : HOLES, own = tab === 'paddle' ? save.paddles : save.holes, it = L.find((s) => s.id === id);
  if (!own.includes(id)) { if (save.coins < it.cost) { ui.toast(`还差 ${it.cost - save.coins} 条小鱼干`); return; } save.coins -= it.cost; own.push(id); view.confetti(); snd.play({ type: 'win' }); }
  save[tab] = id; store(); dress(); view.cat.cheer(1.2); if (tab === 'paddle') snd.bat(1); ui.shop();
}

function start(i) {
  i = Math.min(i, TOTAL - 1); G.idx = i; const c = chapterOf(i); if (i % 10 === 0) save.perks[c] = []; // 从章首出发 = 新一轮改装
  const have = save.perks[c] || []; if (have.length < perksWanted(i)) { const pool = Object.keys(PERKS).filter((p) => !have.includes(p)); for (let k = pool.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [pool[k], pool[j]] = [pool[j], pool[k]]; } if (!G.world) { ui.clear(); } ui.perk(pool.slice(0, 3)); return; }
  begin(i);
}
function begin(i) {
  ui.close(); G.idx = i; const L = levelAt(i), c = chapterOf(i); ui.ch = c; view.leaveMenu(); view.clear();
  const w = (G.world = new World(L, { perks: save.perks[c] || [], seed: (Math.random() * 1e9) | 0 })); w.wait = 0.9; view.load(w, c); dress(); snd.song = c; snd.slow(false); snd.pause(false);
  G.state = 'play'; G.paused = false; G.endShown = false; G.slow = 0; G.stop = 0; stage.dark = 0; stage.heat = 0; const g = stage.goal; g.x = 0; g.y = 0.15; g.zoom = 1; g.tilt = 0.17; g.speed = 5; stage.view.zoom = 0.86; stage.view.tilt = 0.45;
  ui.hud(w, i); ui.intro(L, i); G.hintT = 1.7; G.hint = L.tip ? [L.tip, L.type === 'barrage' ? 'tap' : i === 0 || i === 2 ? 'drag' : i === 1 ? 'tap' : ''] : null; if (new URLSearchParams(location.search).has('bot')) G.bot = new Bot(w, { skill: 1 });
}
function pause(p) { if (G.state !== 'play' || G.endShown) return; G.paused = p; snd.pause(p); if (p) ui.pause(levelAt(G.idx), G.idx, save.perks[chapterOf(G.idx)] || []); else ui.close(); }

function finish() {
  const w = G.world; G.endShown = true; const win = w.phase === 'won', L = w.level; ui.hint('');
  if (!win) { ui.result({ win, tip: { feed: '看虚线：从侧面绕，让引力帮你拐弯', sweep: '球碰拍前一瞬松手或轻点，球会升阶变重', boss: '擦着黑洞打弧线，Boss 就猜不到落点', barrage: '' }[L.type] }); return; }
  const st = w.stars(), old = save.stars[G.idx] || 0, gain = w.coins * 3 + st * 10 + (st > old ? (st - old) * 15 : 0); save.stars[G.idx] = Math.max(old, st); save.coins += gain; save.seen['c' + chapterOf(G.idx)] = 1; store();
  const m = L.type === 'barrage' ? `漏弹 ${w.missed}` : L.type === 'boss' ? `失误 ${w.hurt} 次` : `用了 ${w.hits} 拍`; ui.result({ win, stars: st, score: w.score, combo: w.maxCombo, perfects: w.perfects, gain, last: G.idx === TOTAL - 1, crown: st === 3 ? m : `${m}，${L.type === 'barrage' ? '漏弹不超过' : L.type === 'boss' ? '失误不超过' : ''} ${L.par[0]} ${L.type === 'feed' || L.type === 'sweep' ? '拍内拿皇冠' : '拿皇冠'}` }); for (let i = 1; i <= st; i++) setTimeout(() => snd.play({ type: 'star', n: i }), 200 + i * 220);
}

// ———— 输入 ————
const pos = (e) => { const p = stage.toWorld(e.clientX, e.clientY); return [p.x, p.y]; }; let pid = null, lt = 0;
canvas.addEventListener('pointerdown', (e) => { snd.unlock(); if (G.state !== 'play' || G.paused || !G.world || G.bot || pid !== null) return; pid = e.pointerId; try { canvas.setPointerCapture(pid); } catch (x) { /* 合成事件 */ } const p = pos(e); lt = performance.now(); G.world.pointerDown(p[0], p[1]); });
canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== pid || !G.world) return; const p = pos(e), n = performance.now(); G.world.pointerMove(p[0], p[1], (n - lt) / 1000); lt = n; });
const up = (e) => { if (e.pointerId !== pid) return; pid = null; G.world && G.world.pointerUp(); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === pid) { pid = null; if (G.world) G.world.ptr.down = false; } });
const keys = {}; addEventListener('keydown', (e) => { if (e.repeat) return; keys[e.code] = 1; snd.unlock(); if (G.state !== 'play') return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (G.world && !G.paused) G.world.action(); } if (e.code === 'Escape' || e.code === 'KeyP') pause(!G.paused); }); addEventListener('keyup', (e) => { keys[e.code] = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); snd.c && snd.c.suspend(); } else snd.c && snd.c.resume(); });
addEventListener('resize', () => stage.resize()); addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (e.target === canvas) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', (e) => e.preventDefault());

// ———— 事件表现 ————
const SKIP_SND = new Set(['swing', 'serve']); const TN = ['', '蓝波球', '紫电球', '金焰超新星'];
function events(w) {
  for (const e of w.events) {
    view.onEvent(e); if (!SKIP_SND.has(e.type)) snd.play(e); const at = (dy = 0.7) => stage.toScreen(e.x, e.y + dy);
    switch (e.type) {
      case 'perfect': G.stop = 0.05; ui.pop(at(1.1), e.bullet ? '反弹！' : w.perfects % 3 === 1 ? TN[e.tier] : '完美！', 't' + e.tier); if (G.idx === 1) G.learn = 1; break;
      case 'graze': ui.pop(at(), `引力点火 ${Math.min(720, e.deg)}°`, 'gold'); break; case 'feed': ui.pop(at(1.2), '嗝~', 'burp'); break; case 'swallowMon': ui.pop(at(1.2), '嗝~', 'burp'); break; case 'gulp': ui.pop(at(1), '咕嘟', 'burp'); break;
      case 'net': ui.pop(at(0.9), '救回来了', 'mint'); break; case 'lost': ui.pop([innerWidth / 2, innerHeight * 0.6], '漏球啦', 'red'); break; case 'hot': ui.pop(at(), '红温极限球！', 'red'); break; case 'goal': ui.pop(stage.toScreen(e.x, 4.6), e.dmg > 1 ? '双倍重创！' : '打穿了！', 'gold'); G.stop = 0.09; break; case 'smash': ui.pop(at(-1.4), '扣杀！', 'red'); break; case 'switch': ui.pop(at(), '反转！', 'mint'); G.stop = 0.06; break; case 'bomb': G.stop = 0.05; break; case 'growHole': ui.pop(at(1.6), '长大一圈', 'mint'); break; case 'hungry': ui.pop([innerWidth / 2, innerHeight * 0.4], '小黑洞饿急了', 'burp'); break; case 'prism': ui.pop(at(), '一变三！', 'gold'); break; case 'coin': if (e.n === 5 || e.n === 10) ui.pop(at(), `小鱼干 ×${e.n}`, 'gold'); break;
      case 'launch': ui.hint(''); G.hint = null; break; case 'finisher': G.slow = 1.15; G.slowAt = [e.x, e.y]; snd.slow(true); break; case 'win': G.slow = Math.min(G.slow, 0.35); break;
    }
  } w.events.length = 0;
}

// ———— 主循环 ————
let last = performance.now(), slowF = 0, okF = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, (now - last) / 1000); // rAF 时间戳可能早于 performance.now()
  last = now; const dt = Math.min(raw, 0.05); tick(dt);
  if (save.quality < 0 && !document.hidden && raw < 0.3 && ++frames > 60) { if (raw > 1 / 42) slowF++; else slowF = Math.max(0, slowF - 0.5); if (slowF > 45 && autoQ > 0) { autoQ--; slowF = 0; frames = 0; stage.setQuality(autoQ); } }
}
function tick(dt) {
  const w = G.world; let sdt = dt;
  if (w && !G.paused) {
    if (G.stop > 0) { G.stop -= dt; sdt = dt * 0.04; } if (G.slow > 0) { G.slow -= dt; sdt *= 0.35; const g = stage.goal; g.speed = 6; g.zoom = 1.42; g.x = G.slowAt[0] * 0.55; g.y = G.slowAt[1] * 0.55; stage.dark = Math.min(0.55, stage.dark + dt * 4); if (G.slow <= 0) snd.slow(false); } else { stage.dark = Math.max(0, stage.dark - dt * 2.5); if (w.phase === 'play') { const g = stage.goal; g.zoom = 1; g.x = w.cat.x * 0.05; g.y = 0.15; g.speed = 4; } }
    const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); if (kx) w.slide(kx * dt * (w.hold ? 2.4 : 13));
    w.wait -= dt; if (w.wait <= 0 || w.hold) { if (G.bot) G.bot.update(sdt); w.update(sdt); } events(w); ui.tick(w); snd.intense = w.type === 'boss' || w.combo > 5 ? 1 : 0; if (G.hint && (G.hintT -= dt) < 0) { ui.hint(...G.hint); G.hint = null; G.hintOff = 6; } if (G.hintOff > 0 && (G.hintOff -= dt) <= 0) ui.hint('');
    if (w.phase !== 'play' && !G.endShown && w.t > w.endT + (w.phase === 'won' ? (w.boss ? 2.2 : 1.35) : 0.9)) finish();
  } else if (G.paused) sdt = 0;
  view.update(sdt, dt); stage.render();
}
toMenu(); if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) Object.assign(window, { G, view, stage, save, begin, tick, ui, toMap, snd });
document.getElementById('boot').remove(); requestAnimationFrame(frame);
