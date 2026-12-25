const KEY = 'meow-void-ball/v1';
const DEF = { stars: {}, coins: 0, paddles: ['paw'], holes: ['galaxy'], paddle: 'paw', hole: 'galaxy', perks: {}, sfx: true, music: true, vib: true, quality: -1, seen: {}, best: {} };
let data; try { data = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { data = { ...DEF }; }
export const save = data;
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 隐私模式：仅本次有效 */ } };
export const unlockedTo = () => { let n = 0; while (data.stars[n]) n++; return n; };
export const PADDLES = [{ id: 'paw', name: '粉嫩猫肉垫', note: '啪叽一声，软软的', cost: 0 }, { id: 'pingpong', name: '红双面乒乓拍', note: '清脆的抽杀音', cost: 200 }, { id: 'pan', name: '厨房平底锅', note: '哐——！附赠煎蛋', cost: 400 }, { id: 'saber', name: '光剑逗猫棒', note: '嗡嗡的激光音', cost: 700 }];
export const HOLES = [{ id: 'galaxy', name: '糖果星河', note: '原味小黑洞', cost: 0 }, { id: 'yarn', name: '毛线团漩涡', note: '越卷越乱', cost: 200 }, { id: 'boba', name: '波霸奶茶杯口', note: '珍珠会转圈', cost: 400 }, { id: 'vinyl', name: '霓虹黑胶唱片', note: '每分钟 33 转', cost: 700 }];
