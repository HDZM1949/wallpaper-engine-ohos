# 鸿蒙（DSHM / OHOS）移动优先分支

> 基线：上游 tag `v1.5.4`（commit `08f47c6`，2026-12-13；与 npm 上已发布的
> 主包 / 子包 1.5.4 一致），MIT。刻意不用 2026-12-21 的 main：它已经比 1.5.4 发布版
> 领先数百个文件，而拆包安装时子包仍从 npm 拉 1.5.4，混用会错位。
> 本分支版本：`1.5.4-ohos.1`。首期只验收 **HarmonyOS 7 手机竖屏**（DSHM
> `0.2.3-alpha.3+dshm.28`，ArkWeb），平板 / 2in1 / 鸿蒙 PC 留到以后。

## 已经在真机验证过的能力

- 插件装得上、能挂载，DSHM 的 ArkWeb 能加载客户端 bundle。
- 本地 Wallpaper Engine 项目库能被扫描：图片、网页、场景（scene）项目都出现在清单里。
- 图片壁纸（`image-test`）可应用。
- 网页壁纸（`web-test`，WebGL/CSS/JS 实时页）能在聊天界面后面实时渲染。
- 视频壁纸（MP4）可播放，有声。
- 音频、鼠标/键盘桌面交互、Steam 创意工坊在手机上不工作（见下）。

## 本分支修了什么（都在源码里）

1. **`realpathSync.native` 兼容**（`lib/fs-paths.js`、`lib/serve.js`）
   DSHM 的 OpenHarmony Node 22 没有 `fs.realpathSync.native`。上游在包含性围栏里直接调用它，
   抛 `TypeError` 后被 fail-closed 当成“项目越界”，结果是扫描到了项目却全部丢弃。现在优先
   native、缺失时退回 JS `realpathSync`。
2. **本地库根目录**（`lib/wallpaper-scan.js`）
   OpenHarmony 下自动追加：
   - `/storage/Users/currentUser/Download/com.dshm.dshclient/wallpapers`
   - `/storage/Users/currentUser/DSHM/wallpapers`

   也支持 `DSH_WE_LOCAL_LIBRARY_ROOTS`（逗号/分号分隔绝对路径）覆盖/追加，以及上游原有的
   `DSH_WE_WALLPAPER_MACHINE_LIBRARY`。每个子目录放一个标准 WE 项目
   （`project.json` + 媒体文件）即可被识别。
3. **存在性探测改用 `stat()`**（`lib/kernel/host-kernel.js`）
   避免 OHOS hostfs 上 `access()` 的假阴性。
4. **移动优先精简行**（`cordis.patch.yml`）
   只挂载主行 + `media-bridge` 行。
   - 移除：`glass`、`fx`、`parallax`、`fonts`、`pet-link`、`about-notice`、`mascot-avatar`。
   - **为什么保留 `media-bridge`**：虽然它名字叫媒体桥，但上游 P-D 之后 `/inventory`、
     `/upload`、`/props`、`/media`、`/scene-files` 等核心壁纸路由整个族都住在它里面。
     关掉这一行会让壁纸库直接空掉。
5. **OpenHarmony 上禁用系统媒体采集**
   - 主包 `lib/kernel/config.js` 的 `readConfig()` 在 OpenHarmony 上把
     `settings.mediaIntegration` 强制读成 `false`、`settings.audioSource` 强制读成 `off`。
     上游 1.5.4 的 `ensureMedia()` 只有在 `audioSource === 'off'` 且
     `mediaIntegration === false` 时才直接返回；两项一起遮住后，从 GitHub 安装拉到的
     stock `media-bridge` 不会 spawn 桌面中间件或回落到 ffmpeg/Swift 音频采集，
     同时壁纸核心路由照常工作。
   - 本分支 `packages/media-bridge/lib/routes/now-playing.js` 里也加了同义平台 guard，
     将来把子包一起发布时是双保险。
6. **触屏隐藏创意工坊入口**（`src/core/we-base.js`、`src/picker/picker-modal.js`、
   `src/ui/quick-panel.js`）
   判断 `(pointer: coarse)` 且没有 `(any-pointer: fine)` 时，隐藏壁纸选择器里的“创意工坊”
   页签和侧栏的“创意工坊”二级页签。Windows/macOS/Linux 桌面行为不变（Steam 工坊仍保留）。
7. **滑杆防误触**（`src/styles/panel.js`）
   触屏上 sliders 高度加大并设 `touch-action: pan-y`，避免竖向滑动时误改数值。之前一次
   误触把 `layerPositionX` 拖到 97，导致实时壁纸整体右移。
8. **打包脚本适配 hmdfs**（`scripts/pack-release.mjs`）
   手机用户目录不支持 `chmod`，`cpSync` 会 EPERM；改成不保留权限的字节复制，并把 `npm pack`
   改为 `pnpm pack`（DSHM 自带的是 pnpm 9）。`engines.dsh` 也为 DSHM 预发布版本加了兼容项。

## 还没做 / 不在这一版

- 手机以外的屏（横屏、平板、折叠屏、鸿蒙 PC）的布局/位置/缩放适配。`layerPositionX=50`、
  `layerPositionY=50`、`layerScale=100` 是当前手机的基准。
- 场景壁纸（scene.pkg / WebWallGL）在手机上的真机压力测试（内存、发热、帧率）。
- 创意工坊、Steam 登录、DepotDownloader、ffmpeg 转码、系统音频、系统字体枚举：手机端不做。
- `composerNative` 默认值没改；`glass` 行已卸载，玻璃样式不会加载。
- 把分支发布到 GitHub/npm 并做“从插件页安装”的最终验收。

## 构建

在仓库根目录（DSHM 的 guest bash、Windows、Linux 均可，只要 Node ≥22.12）：

```bash
node scripts/build-client.mjs        # 生成 lib/client.js 与子包 lib/client.*.js
node scripts/pack-release.mjs        # 生成整套 release tgz（输出在 dist/release/set-*/）
```

本机验证过的环境是 DSHM 自带的 Node 22.23.5 + pnpm 9.15.9。

## 手机本地壁纸库

1. 在 Windows 的 Steam 库里找到 Wallpaper Engine 项目：
   - 安装版：`<Steam>\steamapps\common\wallpaper_engine\projects\defaultprojects\<项目>`
     或 `myprojects\<项目>`
   - 订阅的工坊项目：`<SteamLibrary>\steamapps\workshop\content\431960\<id>`
   - 每个项目必须带 `project.json`，视频带 `*.mp4`，图片带图片文件；scene 项目带 `scene.pkg`。
2. 把整个项目文件夹拷到手机：
   `内部存储/Download/com.dshm.dshclient/wallpapers/<项目名>/`
   （电脑通过 USB 访问手机时就是手机的“内部存储”）。
3. 回到 DSHM，插件会按扫描签名发现新增项；如没刷新，重启 DSHM。
4. 选择壁纸。若要写回 `/storage/Users/currentUser/DSHM/wallpapers`，也可以直接放一份。

微信/QQ 等传文件时注意不要把 `project.json` 压成单个文件或套多一层目录。

## 安装到 DSHM（待发布后）

本分支目前是本地源码 + release 包，**还没有发布到 npm。** 发布后（或先把仓库推到 GitHub）：

- 把仓库推到 GitHub 后，在 DSHM：设置 → 插件 → 安装，输入
  `github:你的用户名/dsh-plugin-wallpaper-engine-ohos`
- 或发布到 npm 后输入 `dsh-plugin-wallpaper-engine@1.5.4-ohos.1`

仓库根 `package.json` 已经把主包静态 import 的三个子包
（`about-notice`、`mascot-avatar`、`media-bridge`）放进 `dependencies`，GitHub 安装时会从
registry 拉取它们；其余子包按 `cordis.patch.yml` 不挂载。

> 替换现有 `1.5.4` 前，建议先在 DSHM 设置 → 插件里停用/卸载旧版并重启，装好本分支后再重启一次。
> 当前手机上正在跑的是“原版 1.5.4 + 本地热补丁”，与本分支行为接近，但本分支的裁剪行、
> 创意工坊隐藏、滑杆防误触需要正式安装后才会生效。

## 验证记录（本机）

- `node scripts/build-client.mjs`：成功，生成主包 2,936,214 B 的 `lib/client.js`。
- `node scripts/pack-release.mjs`：成功，生成 4 个 tgz（主包 1.5.4-ohos.1 +
  `about-notice` / `mascot-avatar` / `media-bridge` 三个 1.5.4 子包），
  产物在 `dist/release/set-*/`。
- 用临时脚本在 Node 22 上模拟缺少 `realpathSync.native`：`isContainedRealSync` 返回 true。
- 用 `DSH_WE_LOCAL_LIBRARY_ROOTS=<workspace>/wallpapers` 调 `enumerateWallpapersAsync`：
  找到 `deepseek 大肥鱼`（scene）、`OHOS Image Test`（image）、`OHOS Web Test`（web）。
- 真机（安装包热补丁）：图片导入成功；视频有声；网页壁纸实时渲染成功；水平偏移根因是
  `layerPositionX=97`，已由用户调回 50。
