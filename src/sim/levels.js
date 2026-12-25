// 五章 × 十关。每章引入一件“重力玩具”。角度一律用度，0°=右，90°=上，-90°=正对球拍。
const R = Math.PI / 180;
const hole = (x, y, s = 1, path) => ({ k: 'hole', x, y, s, path });
const white = (x, y, s = 1, path) => ({ k: 'white', x, y, s, path });
const shield = (ang, span, o = {}) => ({ k: 'shield', x: 0, y: 0, ang: ang * R, span: span * R, ...o });
const bar = (x, y, len, ang = 0, o = {}) => ({ k: 'bar', x, y, len, ang: ang * R, ...o });
const mill = (x, y, len, w = 1, n = 2) => ({ k: 'mill', x, y, len, w, n });
const rock = (x, y, r = 0.6, path) => ({ k: 'rock', x, y, r, path });
const bomb = (x, y) => ({ k: 'bomb', x, y });
const portal = (x, y, pair, out, path) => ({ k: 'portal', x, y, pair, out: out == null ? null : out * R, path });
const prism = (x, y, path) => ({ k: 'prism', x, y, path });
const swi = (x, y, path) => ({ k: 'switch', x, y, path });
const coins = (n, h = 0, o = {}) => ({ k: 'coins', x: 0, y: 0, n, hole: h, ...o });
const mon = (m, x, y, o = {}) => ({ k: 'mon', m, x, y, ...o });
const row = (m, y, xs, o = {}) => xs.map((x, i) => mon(m, x, y, { ...o, ph: (o.ph || 0) + (o.dph || 0) * i }));
const octos = (y, xs, o = {}) => xs.map((x, i) => mon('octo', x, y, { period: 2.6, ...o, ph: (o.first ?? 1) + (o.dph || 0) * i }));
const boss = (b, hp, o = {}) => ({ k: 'boss', b, x: 0, y: 6.3, hp, ...o });
const drift = (ax, ay, w, ph = 0) => ({ ax, ay, w, ph });

const feed = (name, need, items, tip) => ({ type: 'feed', name, need, par: [need, need + 3], items: items.flat(), tip });
const sweep = (name, items, tip, par = [3, 7]) => ({ type: 'sweep', name, par, items: items.flat(), tip });
const barrage = (name, items, tip) => ({ type: 'barrage', name, par: [1, 8], items: items.flat(), tip });
const duel = (name, items, tip) => ({ type: 'boss', name, par: [0, 1], items: items.flat(), tip });

export const TYPE_INFO = {
  feed:    { label: '花式喂食', goal: '把能量球喂进小黑洞', metric: '拍数' },
  sweep:   { label: '太空大扫除', goal: '清空捣蛋外星怪', metric: '拍数' },
  barrage: { label: '弹幕反击', goal: '把敌弹拍回去', metric: '漏弹' },
  boss:    { label: '重力球王', goal: '打穿防守，轰它进洞', metric: '失误' },
};

export const CHAPTERS = [
  {
    name: '毛线星云', toy: '小黑洞与金币环', toyDesc: '擦着引力环拐弯，球会自己绕到背后',
    levels: [
      feed('第一口零食', 2, [hole(0, 3.4, 1.15)], '拖动手指瞄准，松手发球'),
      sweep('打翻的史莱姆', [hole(0, 4.6), row('slime', 1.2, [-1.4, 1.4]), row('slime', 7, [-3.6, 3.6])], '球快到时松手或轻点，就是完美弹反'),
      feed('挡路的钢盾', 3, [hole(0, 3.6), shield(-90, 110)], '直线会被挡住，从旁边绕进去'),
      barrage('八爪鱼的问候', [octos(6.4, [-2.8, 0, 2.8], { dph: 0.8, period: 2.4 })], '子弹就是你的球，卡点拍回去'),
      duel('柴犬守门员', [hole(0, 1.6, 0.8, drift(2.4, 0, 0.7)), boss('shiba', 3, { speed: 4.2, every: 5 })], '擦过黑洞的弧线球，它看不懂'),
      sweep('铁桶阵', [hole(0, 3.2, 1.05), row('bucket', 6.9, [-1.6, 1.6]), row('slime', 0, [-3.4, 3.4]), mon('puff', 0, 7.2)], '连续完美弹反，球会升阶成重球'),
      feed('小鱼干公转', 3, [hole(0, 3.2, 1.1), coins(10), shield(-90, 90, { sway: 0.9, sw: 0.9 })], '贴着引力环转一圈，吃掉整环金币'),
      sweep('双洞八字', [hole(-2.3, 4.6, 0.85), hole(2.3, 2.2, 0.85), row('slime', 7.3, [0.6, 2.6]), row('slime', -0.6, [-2.8, -0.8]), mon('puff', 0, 0.9), coins(6, 0), coins(6, 1)], '两个黑洞之间藏着 8 字轨道'),
      barrage('墨汁雨', [octos(6.8, [-3.6, -1.2, 1.2, 3.6], { dph: 0.55, period: 2.5 }), mon('octo', 0, 4.4, { pat: 'fan', period: 3.6, ph: 2, hp: 5 })]),
      duel('章鱼球王', [hole(0, 1.4, 0.9, drift(2.8, 0.7, 0.6)), boss('octo', 4, { speed: 4, every: 4, period: 6 })], '它会吐墨弹，金光弹反能让它眩晕'),
    ],
  },
  {
    name: '傲娇白洞湾', toy: '白洞星', toyDesc: '靠近的球会被它推开，和黑洞搭配打出 S 弯',
    levels: [
      feed('别靠近我啦', 2, [white(0, 1.2, 0.8), hole(0, 5.8, 1)], '白洞会把球推开，借它的力绕过去'),
      sweep('推推乐', [white(0, 4.2, 0.85), hole(-3.2, 1.4, 0.75), hole(3.2, 1.4, 0.75), row('slime', 7.2, [-2, 0, 2]), mon('bucket', 0, 0.2)]),
      feed('丝滑 S 弯', 3, [white(-1.7, 1, 0.75), hole(1.9, 4.8), shield(-110, 130)]),
      barrage('反弹练习', [octos(6.6, [-3.2, 0, 3.2], { dph: 0.5, period: 2.2 }), white(0, 2.4, 0.55, drift(2.2, 0, 0.9))]),
      duel('柴犬二号机', [white(-2.4, 1.2, 0.6, drift(0, 1, 0.8)), hole(2.4, 1.6, 0.8, drift(0, 1, 0.8, 2)), boss('shiba', 4, { speed: 4.8, every: 4 })]),
      sweep('盾卫列队', [hole(0, 4.8, 0.95), white(0, 0.8, 0.5), row('guard', 1.4, [-3, 3]), row('guard', 7.4, [-3.2, 3.2])], '盾卫正面打不动：绕后，或用金焰球'),
      feed('风车磨坊', 3, [hole(0, 5.2, 1), mill(0, 1.7, 3.4, 1.1), white(-3.8, 4, 0.45), white(3.8, 4, 0.45)]),
      sweep('飞碟编队', [hole(-2.6, 2.6, 0.8), white(2.4, 3, 0.7), row('ufo', 6.8, [-2, 1.4], { amp: 1.4, dph: 1.5 }), row('ufo', -0.8, [0, 2.8], { amp: 1, dph: 2 }), mon('puff', 0.2, 5)]),
      barrage('墨色潮汐', [octos(7, [-3.6, -1.2, 1.2, 3.6], { period: 3, dph: 0, amp: 0.8 }), octos(4.8, [-2, 2], { pat: 'aim', period: 2.8, dph: 1.2, first: 2 })]),
      duel('球王的傲娇', [white(0, 2.8, 0.6, drift(2, 0, 0.7)), hole(0, 0.8, 0.8, drift(-2.6, 0, 0.7)), boss('octo', 4, { speed: 4.6, every: 4, period: 5.5 })]),
    ],
  },
  {
    name: '猫抓洞深海', toy: '双子猫抓洞', toyDesc: '橙洞进，蓝洞出，速度一点不丢',
    levels: [
      feed('橙进蓝出', 2, [portal(0, 0.8, 0, 90), portal(-3.4, 5.2, 0, 0), bar(0, 3.2, 5.6), hole(2, 5.7, 0.9)], '打进橙色猫抓洞试试'),
      sweep('角落奇袭', [hole(0, 4.2, 0.9), portal(-3.8, 0, 0, 60), portal(3.8, 6.8, 0, 200), row('bucket', 7.2, [-2.6, 0]), row('slime', 0.6, [1.4, 3.2]), mon('puff', 3.9, 3)]),
      feed('铜墙铁壁', 3, [hole(0, 4.4, 0.95), shield(-90, 200), portal(-3.6, 1, 0, 45), portal(3.6, 7, 0, 205)]),
      barrage('深海信号', [octos(6.6, [-3, -1, 1, 3], { dph: 0.45, period: 2.4 })]),
      duel('潜水柴犬', [portal(-3.8, 0.4, 0, 70), portal(3.8, 3.2, 0, 120), hole(0, 1.6, 0.8, drift(1.6, 0, 0.9)), boss('shiba', 4, { speed: 5.2, every: 4 })]),
      sweep('隔墙有怪', [bar(0, 2.4, 6), portal(-3.9, 0.2, 0, 80), portal(-3.9, 4.2, 0, 20), hole(1.8, 5.6, 0.85), row('slime', 3.4, [-1.6, 0]), mon('guard', -2, 7), mon('bucket', 4.1, 3), mon('ufo', 1, 0.2, { amp: 2 })]),
      feed('猫爪接力', 3, [portal(3.4, 0.6, 0, 95), portal(-3.6, 3, 0, 20), hole(0.6, 5.2, 0.95), shield(-90, 150, { spin: 0.7 }), coins(8, 0, { R: 0.75 })]),
      sweep('铁桶死角', [hole(0, 2.4, 0.9), portal(0, -1.2, 0, 90), portal(0, 7.2, 0, -90), row('bucket', 6.6, [-3.4, 3.4]), row('bucket', 5.4, [-1.4, 1.4]), row('puff', 0, [-3, 3])]),
      barrage('漩涡弹幕', [octos(6.8, [-3.4, 0, 3.4], { pat: 'fan', period: 3.4, dph: 0.8 }), hole(0, 2.6, 0.55), octos(4.8, [-2, 2], { period: 2.6, first: 1.6, dph: 0.7 })]),
      duel('深海球王', [portal(-3.7, 1, 0, 60), portal(3.7, 1, 0, 120), hole(0, 2, 0.95, drift(0, 1, 0.8)), boss('octo', 5, { speed: 5, every: 4, period: 5 })]),
    ],
  },
  {
    name: '彩虹晶簇', toy: '彩虹三棱晶', toyDesc: '用 2 阶以上的快球击中，一颗变三颗',
    levels: [
      sweep('一分为三', [prism(0, 1.4), hole(0, 5.4, 0.95), row('slime', 3.4, [-3.6, 3.6]), row('slime', 7.2, [-3.4, 3.4]), mon('puff', -1.8, 1.6)], '完美弹反升到紫电球，再打水晶'),
      feed('折光喂食', 3, [prism(0, 0.8), hole(-2.4, 4.6, 0.85), hole(2.4, 4.6, 0.85), shield(-90, 100), shield(-90, 100, { hole: 1 })]),
      sweep('水晶台球', [prism(-2.2, 2, drift(0, 1, 0.8)), prism(2.2, 2, drift(0, 1, 0.8, 3)), hole(0, 5, 0.9), row('bucket', 7.4, [-2.4, 2.4]), row('guard', 0.4, [-3.8, 3.8]), mon('slime', 0, 1.4)]),
      barrage('棱镜回礼', [octos(6.8, [-3.2, -1.1, 1.1, 3.2], { period: 2.4, dph: 0.6 }), prism(0, 3)]),
      duel('水晶柴犬', [prism(0, 2.8, drift(2.6, 0, 0.8)), hole(0, 0.8, 0.8, drift(-2.4, 0, 0.8)), boss('shiba', 5, { speed: 5.6, every: 4 })]),
      sweep('弹幕风暴', [prism(0, 0.6), prism(0, 7), hole(-2.9, 3.8, 0.8), hole(2.9, 3.8, 0.8), row('ufo', 5.6, [-0.7, 0.7], { amp: 0.4 }), row('slime', 2, [-0.6, 0.7]), row('puff', 0.4, [-3, 3]), row('slime', 7.2, [-2.4, 2.4])]),
      feed('彩虹弯道', 4, [prism(-2.6, 1), hole(1.8, 4.8, 1), shield(-120, 120, { sway: 0.6 }), white(-2.6, 5.4, 0.55), coins(8, 0, { R: 0.75 })]),
      sweep('炸弹矿脉', [bomb(-1.8, 2), bomb(1.8, 2), bomb(0, 6.6), prism(0, 0.4), hole(0, 4, 0.85), row('bucket', 7.2, [-2, 2]), row('guard', 1.6, [-3.6, 3.6])], '炸弹能把怪物轰进黑洞'),
      barrage('虹色风暴', [octos(7, [-3.6, -1.2, 1.2, 3.6], { period: 2.6, dph: 0.3 }), octos(4.6, [-2.4, 2.4], { pat: 'fan', period: 3.4, first: 1.8, dph: 1.4 })]),
      duel('棱镜球王', [prism(-2.6, 2.6), prism(2.6, 2.6), hole(0, 1.2, 0.95, drift(1.8, 0.5, 0.8)), boss('octo', 5, { speed: 5.4, every: 3, period: 5 })]),
    ],
  },
  {
    name: '反转奇点', toy: '反转开关球', toyDesc: '撞一下，黑洞 3 秒内全部反喷',
    levels: [
      sweep('喷出来了', [swi(0, 0.8), hole(0, 4.4), row('slime', 7.2, [-1.6, 1.6]), row('slime', 1.8, [-2.6, 2.6]), mon('bucket', -3.6, 4.6)], '撞红蓝开关，把怪物炸飞撞墙'),
      feed('时机的艺术', 3, [swi(-2.6, 1.4), hole(0.6, 4.6), shield(-70, 120), white(3.6, 1.6, 0.45)]),
      sweep('霰弹枪', [swi(0, 7.2), hole(0, 3.4, 1.1), row('guard', 0, [-1.8, 1.8]), row('bucket', 6.6, [-2.6, 2.6]), row('slime', 3.4, [-4.2, 4.2])]),
      barrage('倒带弹雨', [octos(6.8, [-3.4, -1.2, 1.2, 3.4], { period: 2.2, dph: 0.5, pat: 'aim' }), hole(0, 2.8, 0.5)]),
      duel('红温柴犬', [swi(0, 3.4, drift(2.8, 0, 1)), hole(0, 1.4, 0.95, drift(-2.4, 0, 0.8)), boss('shiba', 5, { speed: 6, every: 3 })]),
      sweep('全家桶', [swi(3.6, 1), prism(-3.2, 1), hole(0, 3.6, 0.95), row('bucket', 7.2, [-2.4, 0, 2.4]), row('ufo', -0.4, [-1, 1.4], { amp: 1.2, dph: 1 }), row('puff', 4, [-3.9, 3.9])]),
      feed('奇点迷宫', 4, [swi(0, 0.6), portal(-3.8, 0.6, 0, 70), portal(3.8, 6.8, 0, 200), hole(0, 4.6, 0.95), shield(-90, 170, { spin: -0.6 }), coins(8, 0, { R: 0.78 })]),
      sweep('大吞噬', [hole(-2.2, 5, 0.8), hole(2.2, 5, 0.8), swi(0, 2.4), bomb(0, 7.4), row('guard', 1.2, [-3.4, 3.4]), row('slime', 0, [-1.6, 0, 1.6]), row('bucket', 2, [-1.4, 1.4]), row('puff', 7.6, [-3.8, 3.8])]),
      barrage('终末弹幕', [octos(7.1, [-3.8, -1.9, 0, 1.9, 3.8], { period: 2.8, dph: 0.35 }), octos(4.8, [-2.8, 0, 2.8], { pat: 'fan', period: 3.8, first: 2, dph: 0.9 })]),
      duel('重力球王', [swi(0, 3.6, drift(3, 0, 0.9)), hole(-2, 1.4, 0.8, drift(0, 1.2, 0.9)), hole(2, 1.4, 0.8, drift(0, 1.2, 0.9, 3)), boss('octo', 6, { speed: 6, every: 3, period: 4.5 })], '最后一球，把它喂给小黑洞吧'),
    ],
  },
];
export const TOTAL = CHAPTERS.length * 10;
export const levelAt = (i) => CHAPTERS[Math.floor(i / 10)].levels[i % 10];
