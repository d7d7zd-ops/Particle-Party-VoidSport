// 全局手感参数。单位：世界单位（场地宽 10），秒。
export const W = 5;            // 场地半宽
export const TOP = 8.2;        // 顶墙
export const PADDLE_Y = -5.2;  // 球拍面
export const NET_Y = -8.3;     // 激光保护网
export const DEAD_Y = -9.6;    // 彻底掉出
export const MON_FLOOR = -2.6; // 怪物活动下界

export const BALL_R = 0.3;
export const BASE_SPEED = 8.6;
export const TIER_MUL = [1, 1, 1.35, 1.7];
export const TIER_DMG = [0, 1, 2, 4];

export const PADDLE_HW = 1.38;     // 球拍半宽
export const PARRY_WINDOW = 0.15;  // 完美弹反提前量
export const PARRY_LATE = 0.06;    // 迟按宽容
export const MAX_ANGLE = 1.02;     // 拍边最大出球角（弧度，相对竖直）
export const HOLD_ANGLE = 1.25;    // 持球瞄准最大角

export const HOLE_R = 0.62;
export const HOLE_RING = 2.75;
export const HOLE_G = 1.5;        // 引力强度（≈让球拐 90° 的擦边距离）
export const REVERSE_TIME = 3;
export const NET_HITS = 12;        // 多少连击充满保护网
export const STEP = 1 / 240;

// 怪物属性
export const MON = {
  slime:  { hp: 2, r: 0.55, mass: 1.0, pts: 100 },
  puff:   { hp: 1, r: 0.48, mass: 0.7, pts: 80 },
  ufo:    { hp: 2, r: 0.6,  mass: 1.2, pts: 150 },
  guard:  { hp: 3, r: 0.62, mass: 1.7, pts: 200 },
  bucket: { hp: 6, r: 0.68, mass: 2.4, pts: 250 },
  octo:   { hp: 4, r: 0.66, mass: 1e6, pts: 220 },
};

export const PERKS = {
  grow:   { name: '越擦越嗨', school: 'grav', desc: '每擦过一次引力圈，球体积 +25%、冲击力翻倍，最高叠 3 层' },
  orbit:  { name: '公转绞肉机', school: 'grav', desc: '金焰球进入黑洞圈会先公转 2 圈卷走怪物，再沿切线暴射' },
  pocket: { name: '口袋微黑洞', school: 'grav', desc: '完美弹反后，首个被撞的怪物脚下裂开 2.5 秒的迷你黑洞' },
  clone:  { name: '量子分身拍', school: 'smash', desc: '每次完美弹反，向对称方向多射出一颗幻影球' },
  nova:   { name: '超新星起步', school: 'smash', desc: '发球直接就是紫电球，完美弹反时机放宽 40%' },
  shock:  { name: '连锁冲击波', school: 'smash', desc: '金焰球每次撞击都炸开震波，把附近怪物推向黑洞' },
  magnet: { name: '肉垫磁吸', school: 'ctrl', desc: '按住屏幕可吸住来球，带球瞄准再松手，预测线大幅加长' },
  psi:    { name: '念力弧线', school: 'ctrl', desc: '球飞行时左右滑动手指，隔空把球路搓弯' },
  spring: { name: '蹦床保险网', school: 'ctrl', desc: '保护网每 6 秒自动恢复，漏下的球升一阶弹回场内' },
};
export const SCHOOLS = { grav: '引力魔术师', smash: '暴力狂拍', ctrl: '花式控球' };
