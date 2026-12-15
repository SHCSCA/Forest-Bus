# 森林巴士站 3.9.4 源码

配乐输出统一降低 1 分贝，玩家设置百分比不变。音量回归仍按下列流程执行。

## 3.9.3 小音箱与音量回归

- `node production/music-balance-check.mjs` 检查五章 PCM 路径的首拍、小扬声器频段电平及不同派车状态的波动。配合 `node production/music-scenes-check.mjs` 验证五章乐谱、音乐与音效独立调节、写入及重启。
- 运行 `node production/music-check.mjs`、`node production/audio-check.mjs`、`node production/wechat-action-audio-check.mjs`、`node production/vista-audio-check.mjs` 核对合成、原生音效、降级、暂停和系统中断。
- 安卓真机验收时固定常用设备音量，检查初次触摸、车站进入第一章、第一次发车、连续派车、停手四秒、连发、报站和结算。调低操作音效时音乐及报站应维持原音量。重启后检查分项音量、静音和上次棋盘。离线滤波仅用于同段比较，实际机型仍需试听。

## 3.9.2 验收

- 典藏详情页可选择各档荣誉和联名，免费试驾使用临时搭配。运行 `node production/collector-combo-check.mjs` 和 `node production/trail-preview-check.mjs`，检查五色典藏的主拖尾、三件叠加、多人同时上车、普通和顺风绿波的离站耗时、泊位复用和试驾不落盘。真机上重点看多车同时离站的帧率、方向可读性和减少动态开关。

- 每色按 3 款常规车和 1 款伙伴车展示。伙伴领取、穿戴继续读写同一份好感记录，水豚的收集目标仍为 15 件常规车皮。运行 `node production/partner-shop-check.mjs`、`node production/friend-art-check.mjs`。
- 荣誉特效在 1、4、12 枚周章时解锁，沿用已有档位和开关。运行 `node production/honor-visibility-check.mjs`，核对周主题和停车时无荣誉贴片、满载离站播放、减少动态时隐藏。

- 车皮沿用原编号与穿戴槽。检查 `production/coach-size-check.mjs`、`production/coach-motion-check.mjs` 和 `production/crest-tail-check.mjs`。在「减少动态」开关的两种状态下观察联名尾迹。
- 保留已有音频开关和总音量。背景音乐与车站报站的独立音量默认为 80% 和 60%。用 `node production/audio-check.mjs`、`node production/music-scenes-check.mjs` 检查调节、切换和重启。真机上还要听低音量开局、连发和结算。
- 从「挑战 → 一步解谜」以及好友同题卡进入，答对任意一题可在北京时间当天自选一份补给。发出、取消、打开分享卡均不触发发奖。使用 `node production/hand-invite-check.mjs` 和 `node production/hand-gift-check.mjs` 检查同题、跨日、保存和防重领。真机上检查微信好友对话中的卡片和接收方题号。

## 3.9.1 本地体验检查

- 首次触碰后在车站听一段《森光候车》，切换装扮和手账时保持同一首曲子。进关后按章节恢复原有旋律与速度。同章下一关保留节拍。连续派车时伴奏加入，停止操作约 4 秒且派车动画结束后伴奏淡出。回站后接续车站乐句。
- 音乐用 `node production/music-check.mjs` 和 `node production/music-scenes-check.mjs` 验证。手机上另听首次操作、报站、暂停、切后台、系统音频中断、激励视频关闭和静音恢复。
- 主线和每日加急各走两步，从暂停菜单保存并回站。重新打开后分别检查棋盘、剩余时间和撤回。每日进度只在当天有效。运行 `node production/pause-check.mjs` 和 `node production/challenge-entry-check.mjs` 验证菜单和入口。

## 体验版与正式版发布前的存档验收

在本目录运行下列命令。首次构建先运行 `pnpm install --frozen-lockfile`。构建依赖 Terser 只用于精简生成的微信 JavaScript 模块，不改存档格式。

1. 使用原小游戏的 AppID 和该环境的广告配置。体验版用 `node build.mjs dist/trial --trial`，正式候选包用 `node build.mjs dist/release --release`。两者都要设置 `FOREST_WECHAT_APP_ID` 并匹配旧版应用标识。不要在仓库中提交这些值。
2. 构建会运行 `production/save-recovery-check.mjs` 和 `production/release-save-check.mjs`。后者用八版历史样本直接执行生成的微信入口，验证原棋盘、过关、资产、设置、撤回历史、重启、主备副本和单侧受损恢复。只有检查全部成功才可使用该构建。
3. 上传体验版前和正式版提审前分别运行 `node production/verify-upload.mjs <实际微信工程根目录>`。它在临时目录重新构建，并对实际项目的 AppID、入口、存档升级及代码指纹进行独立核对。此命令只读待上传工程，不会上传。直接在开发者工具内上传不会替代这个步骤。两次之间改过代码或换过目录，必须重验对应包。
4. 使用同一台保留旧进度的手机、同一微信账号和相同小游戏。从有过关、换装、建设和未完成棋盘的状态升级。核对车票、星级、道具、车皮持有与穿戴、建造、设置、挑战、当前站和上次棋盘。接走一车，切后台并重新打开，确认最新一步保留，奖励未重复领取。记录包版本、校验指纹及真机结果。存在差异或无法验证时暂停对外发布。
5. 发现读写异常时保留存储，按界面重试。切勿把清缓存或空档初始化当作修复。单机版的主档、备份和迁移原档都在同一设备的本地空间。全部空间丢失或换设备后无云端恢复能力。

存档继续使用 `forest-bus-v3.snapshot-v1`，格式为 schema 3。主档新增序号和校验码。同前缀下 `snapshot-v1-backup` 是完整副本，`snapshot-v1-original` 保存首次迁移的原档。另保留旧分键以支持之前的版本。存储异常、新版存档和并发冲突的界面可用 `node production/save-screen-check.mjs` 验证。

## 伙伴补领与首页验收

    node build.mjs dist/review-3.9.0
    node production/build-growth-preview.mjs dist/review-3.9.0 --hearts
    node production/heart-reward-check.mjs
    node production/heart-play-check.mjs
    node production/friend-art-check.mjs
    node production/flower-boat-check.mjs
    node production/timer-header-check.mjs

好感预览使用内存存档。补领测试覆盖旧进度、领取后重启、写入中断和版本回退。实机升级测试请保留原有存储。

## 车皮与一手挑战验收

    node build.mjs dist/review-3.9.0
    node production/build-coach-preview.mjs dist/review-3.9.0 --compare33
    node production/build-coach-preview.mjs dist/review-3.9.0 --hand
    node production/build-coach-preview.mjs dist/review-3.9.0 --parade
    node production/coach-motion-check.mjs
    node production/skin-tier-check.mjs
    node production/coach-size-check.mjs
    node production/coach-skins-check.mjs
    node production/one-hand-logic-check.mjs
    node production/one-hand-game-check.mjs
    node production/music-check.mjs
    node production/suggestions-check.mjs
    node production/share-return-check.mjs

打开生成的「第33站车身对照」页面，点「发车 · 第 33 站」。此页的五连胜和穿戴只在内存中生效。左上黄车已穿戴，中央红车保持原样。更换车图后，用生产 PNG 和 WebP 重测 2、4、6 座和四个方向的可见边缘。以透明度至少 128 的像素为准，独立排除投影、车牌、连胜金冠、钥匙和乘客。校准表位于 src/coach-geometry.mjs。

第 33 站对照页可切换车皮。对照原车检查车身、车门、乘客窗和点击范围。车牌另外绘制，行驶方向由关卡车辆数据决定。

「一手挑战」预览页直接进入第 1 题，刷新即重置。正式入口位于首页左侧。src/one-hand.mjs 用关卡和已有发车顺序还原 101 个局面。第 1 至 68 题为入门，第 69 至 101 题为同色进阶。分享参数为 `from=hand&puzzle=题号&v=1`。已解题号保存在 progress.oneHand 中，保持题号稳定以兼容存档及已分享的题目。

逻辑验收对所有题分别验证正确路线和错误选项的所有后续分支。交互验收从有主线进度的快照启动，检查车身及底部点击、解锁、重复答题、分享、全部通关演示和主线恢复。两项交互及车皮绘制脚本可在最后传入截图目录。

## 站长信箱

1. 玩家在「车站设置 → 提建议」选择未用的六位建议票号，将号码和建议一起写进微信反馈。游戏不保存反馈正文。
2. 运营人员在微信后台查看反馈，打开[回执助手](production/站长信箱-回执助手.html)，只输入票号，核对后手动回复玩家。助手只在本地工作，与微信包分离。
3. 玩家在原存档点「已有回执，领取咖啡」。每个正确回执加一杯，最高五杯。满杯时本次不核销，消耗后可再领。三张票用完依然可以继续建议。

原生按钮只打开微信反馈页，进入和退出均不发奖。单机存档以三张票记录已领次数，无法在清档或换机后按微信身份去重。票号和回执用于小额答谢，不能作为身份校验或付费凭证。离线试玩仅展示入口说明。

## 车站与装扮

五色各有三款车皮，同色穿一款，双站联名徽章可以叠加。棋盘、泊位和发车按颜色、方向和座位数使用同一套车皮。乘客依次进入一、二或三扇乘客窗。旧存档保留已有解锁、兑换和穿戴记录，已完成的主线站点可补领奖励。

| 档位 | 系列 | 获取方式 |
| --- | --- | --- |
| 常见 | 林间邮班 | 第 5 站红蓝任选其一，第 20 站集齐红蓝。黄、绿、紫分别在第 10、11、61 站获得。 |
| 稀有 | 奶油甜品屋 | 保留原有兑换和达成条件。抹茶卷水豚也可通过答对 5 道同色进阶题获得。 |
| 典藏 | 奶油童话 | 答对 3、8、15、24、33 道不同的同色进阶题，依次解锁红、蓝、黄、绿、紫。红色也可答对 5 道不同的入门题获得。 |
| 伙伴专属 | 满心车皮 | 在成长簿中领取对应伙伴的第 5 颗心奖励。已达成的进度可以补领。 |

森光湖畔的车站收藏有 20 件，樱川温泉有 10 件。红狐伞和树冠光晕共用收藏，两站可以各自摆放。兑换后会回到首页自动定位。当前位置已摆了别的装扮时，确认页会显示将被替换的物品，玩家仍可从收藏重新摆放。

与地标关联的装扮先在当前场景呈现。比如钟塔金针在未建塔时展示在右岸的小木钟上，钟塔建好后融入表盘。两站的摆放位置、建设前后形态与定位共用 `src/decor-scene.mjs`。

## 构建与试玩

使用 Node.js 22 或更高版本，在本目录执行以下命令。图片和声音的发布素材已随源码保留。

    pnpm install --frozen-lockfile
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
