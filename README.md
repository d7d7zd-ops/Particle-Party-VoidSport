# 喵星黑洞球

竖屏单指手机小游戏：踩滑板的太空猫把毛线能量球（和敌人的子弹）弹反加速，借小黑洞的引力打出香蕉球，把外星怪扫进黑洞。

Three.js + WebAudio。模型、贴图、音效、音乐全部由代码生成，唯一的外部素材是标题字体（站酷快乐体，SIL OFL）。构建产物是一个约 0.9 MB 的单文件 `dist/index.html`。

## 运行

```bash
npm install
```
```bash
npm run dev
```
手机与电脑同一局域网时，打开终端里显示的 Network 地址即可试玩。`npm run build` 产出 `dist/index.html`，放到任意静态托管即可。

## 操作

| 动作 | 触屏 | 键盘 |
| --- | --- | --- |
| 滑行 / 瞄准 | 按住任意位置拖动 | ← → |
| 发球 | 松手 | 空格 |
| 完美弹反 | 球触拍前 0.15 秒内松手、轻点或上挑 | 空格 |
| 暂停 | 左上角 | Esc |

## 结构

- `src/sim/`：纯逻辑物理世界，不依赖渲染，可在 Node 里运行。`config.js` 是全部手感参数，`levels.js` 是 5 章 50 关，`bot.js` 是自动玩家。
- `src/render/`：`stage`（HDR、泛光、调色）、`background`（星云烘焙、引力网格）、`cat` / `actors`（角色与机关）、`fx`（粒子、尾迹）、`view`（状态与事件转画面）。
- `src/audio.js` 合成音效与配乐，`src/ui.js` 界面，`src/save.js` 本地存档与皮肤表。

## 测试与调试

`npm test` 让高手和新手两种机器人各打每一关 4 次，按 CPU 核数并行；高手有任何一关打不过就判失败。改手感或关卡后请跑一遍。

页面地址加 `?bot` 可看机器人自动打，加 `?debug` 会在控制台暴露 `G`、`view`、`begin(关卡序号)` 等。

改了界面文案后，要用 `tools/subset-font.sh <ZCOOLKuaiLe-Regular.ttf>` 重新裁剪字体，否则新字会退回系统字体。
