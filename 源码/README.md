# 森林巴士站 3.4.18 源码

装扮页提供五款奶油甜品屋角色车和双站联名徽章。五种颜色独立穿脱，游戏重启后保留选择。棋盘、泊位和发车按颜色、方向和座位数使用同一套车皮。乘客依次进入一、二或三扇乘客窗。旧存档沿用已有解锁、兑换和穿戴记录。

森光湖畔的车站收藏有 20 件，樱川温泉有 10 件。红狐伞和树冠光晕共用收藏，两站可以各自摆放。兑换后会回到首页自动定位。当前位置已摆了别的装扮时，确认页会显示将被替换的物品，玩家仍可从收藏重新摆放。

与地标关联的装扮先在当前场景呈现。比如钟塔金针在未建塔时展示在右岸的小木钟上，钟塔建好后融入表盘。两站的摆放位置、建设前后形态与定位共用 `src/decor-scene.mjs`。

## 构建与试玩

使用 Node.js 22 或更高版本，在本目录执行以下命令。构建只需 Node.js，图片和声音的发布素材已随源码保留。

    node build.mjs
    node production/build-wardrobe-preview.mjs dist

默认输出至 `dist/`，包括离线试玩 HTML、独立存档的满建全景预览、`微信小游戏/` 目录和开发者工具项目配置。也可用 `node build.mjs 新目录` 指定输出位置。构建验证 200 站的编解码、素材完整性、2.75 MiB 主包上限和 6.50 MiB 总包上限。

装扮验收页内置第 11 站森光湖畔、第 101 站樱川温泉以及双站满建，可以直接兑换和收起装扮。切换验收档会重新加载该演示存档。

## 代码和资源

- `production/masters/v348/` 保存两站建设中和满建各自的竖屏原画与横向站区，共八张母图。安装 `sharp` 后运行 `node production/export-portrait-346.mjs`，可重建天空、水岸和缩放用图，同时更新微信 JPEG 和校验值。临水地标的倒影由 `src/station-reflections.mjs` 按已建槽位绘制。
- `production/export-decor-345.mjs` 由正式场景、咖啡桌特写和三张收藏母版导出 28 张近景，同时生成试玩 WebP、微信 JPEG、资源校验值和总览图。安装 `sharp` 与 `@napi-rs/canvas` 后可运行 `node production/export-decor-345.mjs`。图集与补画母版在 `production/masters/v345/`。
- `src/station-vista.mjs` 绘制两座车站的满建全景。`src/vista-timing.mjs` 控制人物步行、停留和场景互动时长。`src/station-decor.mjs` 记录可摆放的收藏及其在场景中的位置。普通试玩按单站实际建设进度切换，全景预览使用独立演示进度。
- `src/release-config.mjs` 汇总版本、资源分包、动画节奏和包体预算。温柔女声和动物站铃随主包提供，18 条辽宁口音指令生成的「东北老铁」独立放在 `voice-ext`。音频母带和制作说明在 [`production/masters/voice/`](production/masters/voice/东北报站-3.4.1.md)。
- `src/game.mjs` 连接棋盘、教学、计时、界面、音效与微信接口。`src/panorama.mjs` 按等比画卷设定拖动范围，`src/energy.mjs` 管咖啡和计时，`src/skins.mjs` 管车皮解锁。
- 奶油甜品屋的设定图、侧面和纵向座型图集位于 `production/masters/v3412/`。安装 `sharp` 后运行 `node production/export-coach-art.mjs`，会生成五幅商店立绘、45 张实局车图和微信资源校验值。车皮随 `line23` 分包分发。
- 构建后运行 `node production/build-coach-preview.mjs dist` 可生成五色同场试玩页。点「继续」进入第 61 站，试玩进度保存在该页面的内存中。
- `production/levels.json`、`production/pilot.json` 和 `production/line23.json` 保存三线关卡及验证路线。`production/line23.mjs` 可复现新增 80 站的生成结果。`production/fixtures/` 保存由旧版实际游戏入口生成的回归存档。
- `assets/` 是试玩素材。两座等比全景位于 `assets/worlds/`，两个局内空景位于 `assets/line23/scenes/`。本版场景原画与构建资料在 `production/masters/v342/`。上一版四张空景原图位于 `production/masters/v341/`。动物录音的来源、授权及制作方法见[录音出处](production/masters/calls/录音出处.md)。
- `wechat/` 是平台模板。仓库使用占位 AppID。构建体验版时，设置 `FOREST_WECHAT_APP_ID` 为有开发权限的小游戏 AppID，并在构建命令加入 `--trial`。默认广告位为空。构建可通过 `FOREST_WECHAT_REWARDED_AD` 配置激励广告位，通过 `FOREST_WECHAT_INTERSTITIAL_AD` 配置插屏广告位。当前单机版只展示本机战绩，关闭成绩上报、好友授权和读取。旧云存档代码位于 `cloudfunctions/syncSave/`，构建只提供本地存档。

3.4.4 增补的场景挂件在 `src/station-ornaments.mjs`，位置音效位于 `src/vista-sound.mjs`。收起、互换与购买共享 `src/station-decor.mjs` 的位置表。

## 运行验收

以下命令均在本目录执行。前两项只需 Node.js。

    node production/check.mjs
    node production/audio-check.mjs
    node production/vista-audio-check.mjs
    node production/panorama-input-346-check.mjs

界面和微信接口回归使用 Canvas。尚未安装时可运行 `npm install --no-save --package-lock=false @napi-rs/canvas`。先执行前面的构建，再运行以下命令。

    node production/boot-check.mjs dist
    node production/wechat-check.mjs dist
    node production/resume-rank-check.mjs dist
    node production/check-wechat-art.mjs dist
    node production/canvas-check.mjs
    node production/journey-check.mjs
    node production/win-reward-check.mjs
    node production/v34-check.mjs dist
    node production/home-342-check.mjs
    node production/vista-342-check.mjs
    node production/construction-342-check.mjs
    node production/home-draw-342-check.mjs
    node production/station-wardrobe-344-check.mjs
    node production/coach-skins-check.mjs

图像回归和流程回归命令均可传入用于保存截图的目录。调整本版车站图层后，使用 Python 与 Pillow 运行 `python production/export-worlds-342.py`，再构建双端。其他通用图片按原流程安装 `sharp` 并运行 `node production/export-wechat-art.mjs`。可用 `node production/report.mjs 关卡验收.html` 生成逐关说明。

## 手机验收

1. 使用同一台手机的正式 AppID 体验包通前两关，购买装扮，在第 3 关发两辆车，强制退出微信后重进，核对车票、装扮、星级及盘面。
2. 在两位真实好友都已完成一站的情况下打开「通车榜」，检查头像昵称。再用未授权的账号拒绝权限，检查本地搭子榜、设置返回时的刷新及正常游玩。
3. 在不同屏幕上开关图鉴和商店、进入关卡，确认游戏圈按钮随界面收起。微信公众平台的隐私指引须按实际功能核对好友互动授权。真实广告后的音频恢复须待有效广告位可用时测试。
4. 在中低端手机开启全部 6 层全景特效，测帧率、双车站弱网恢复、方言分包加载时间并保存海报。逐条听审东北报站的口音与语调。

镜头轮播和装扮穿脱可用 `node production/vista-camera-344-check.mjs` 和 `node production/station-wardrobe-344-check.mjs` 单独验收。
