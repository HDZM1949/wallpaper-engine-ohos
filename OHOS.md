# 鸿蒙（DSHM / OHOS）移动优先分支

> 基线：上游 tag `v1.5.4`（commit `08f47c6`，2026-12-13；与 npm 上已发布的
> 主包 / 子包 1.5.4 一致），MIT。刻意不用 2026-12-21 的 main：它已经比 1.5.4 发布版
> 领先数百个文件，而拆包安装时子包仍从 npm 拉 1.5.4，混用会错位。
> 本分支版本：`1.5.4-ohos.2`。首期只验收 **HarmonyOS 7 手机竖屏**（DSHM
> `0.2.3-alpha.3+dshm.28`，ArkWeb），平板 / 2in1 / 鸿蒙 PC 留到以后。

## 基线已经在真机验证过的能力（原版 1.5.4 + 热补丁，不是 ohos.2 正式包）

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
9. **客户端静态依赖显式化**（`packages/{media-bridge,fonts,fx,glass,parallax,pet-link}/package.json`）
   这六个子包的客户端工厂在求值期执行 `require("dsh-plugin-wallpaper-engine")`。除了上游的
   `dsh.client.inject`，现在同时写入 `dsh.client.external: ["dsh-plugin-wallpaper-engine"]`。
   ohos.1 在 DSHM 上出现 `require("dsh-plugin-wallpaper-engine") missed the module table`：
   隔离探测的 boot 图把 media-bridge 排在主包之前；补 `external` 后主包稳定排在前，
   DSH 0.2.3 / 0.3 的探测都通过。`test/verify-ohos-client-deps.mjs` 是这项的回归守卫。
10. **发布主包引用同一 Release 的子包资产**（`scripts/pack-release.mjs`）
    主包 `.tgz` 的三个运行子包依赖不再指向 npm 上的 stock 1.5.4，而是指向同一 release
    目录下的已构建 `.tgz`。这样装主包时就会拿到带 `external` 修正的 media-bridge，
    不会被 stock 子包重新带坏。`pnpm 9.15.9` 已用本地 HTTP 镜像验证；DSH 0.3 自带的
    pnpm 11 默认 `blockExoticSubdeps` 会拒绝 URL 型子依赖，所以这份移动构建面向 DSHM，不是桌面 DSH。
11. **移动分支 CI 门禁**（`test/verify-ohos.mjs`、`.github/workflows/verify.yml`）
    CI 的 full 腿改跑 `npm run verify:ohos`：复用上游 `verify` 的有序清单，具名排除 14 个
    按桌面全量契约写死的守卫（9 行 / 8 子包同号 / 全量发布集 / 旧生成索引），另加客户端依赖回归。
    CI 也不再跑 `verify:bridge` 的 provision 端到端：系统媒体采集在 OHOS 上明确禁用，
    该通道不属于移动门禁；`verify:ohos` 里仍有适用性守卫的 media-bridge 软档。
    上游 `npm run verify` 与 `verify:all` 保留原样，不把它们记为全绿。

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

本机验证过的环境是 DSHM 自带的 Node 22.23.5 + pnpm 9.15.9。Windows 上不能依赖 DSHM
自带 `bash` / `busybox`：打包脚本改用系统 `tar.exe`（bsdtar）直接生成 gzip 压缩包，DSHM
路径继续沿用原来的流式打包。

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

## 安装到 DSHM

目标版本是 **`1.5.4-ohos.2`**。`1.5.4-ohos.1` 已被本版替代：它把 `media-bridge` 等子包留给
npm stock 1.5.4，而 stock 包没有本分支的 `external` 声明，DSHM 上会在客户端启动时报
`require("dsh-plugin-wallpaper-engine") missed the module table`。

**不要把 GitHub 仓库地址当作可安装包直装。** 2026-12-26 用 DSHM 同款 pnpm 9.15.9
实测：`pnpm add github:HDZM1949/wallpaper-engine-ohos` 会从 codeload 拉源码 tarball，
不执行 `prepack`；显式写 `git+https://github.com/…` 也会被 pnpm 归一成同一个源码 tarball。
装出的主包缺少 `lib/client.js`，浏览器半边无法加载。该产物按仓库规则不入库，只在构建 /
发布时生成，所以这不是“换一个 Git 地址”能解决的问题。

请用 GitHub Release `v1.5.4-ohos.2` 的**主包 `.tgz` URL**（或下载后的本地绝对路径）：
`https://github.com/HDZM1949/wallpaper-engine-ohos/releases/download/v1.5.4-ohos.2/dsh-plugin-wallpaper-engine-1.5.4-ohos.2.tgz`

- 主包清单里的 `about-notice` / `mascot-avatar` / `media-bridge` 依赖已改为同一 Release 的资产 URL；
  安装主包会自动取到本分支构建的三个子包。`webwallgl`、`x11` 仍从 npm 取。
- pnpm 9.15.9 已验证这种 URL 型子依赖可以解析；DSHM 插件页是否同样接受 HTTPS tgz URL 仍需真机确认。
  DSH 0.3 自带的 pnpm 11 默认会以 `ERR_PNPM_EXOTIC_SUBDEP` 拒绝这种子依赖，这份资产不用于桌面 DSH。
- 发布到 npm 不是本分支当前路径：同名包属于上游不能覆盖，改名还要同步客户端模块 id 与
  子包 `require(...)`。

> 替换现有 `1.5.4` 前，建议先在 DSHM 设置 → 插件里停用/卸载旧版并重启，装好本分支后再重启一次。
> 当前手机上正在跑的是“原版 1.5.4 + 本地热补丁”，与本分支行为接近，但本分支的裁剪行、
> 创意工坊隐藏、滑杆防误触需要正式安装后才会生效。

## 验证记录

### DSHM 真机（原版 1.5.4 + 热补丁，不是本分支正式安装）

- 图片导入成功；视频有声；网页壁纸实时渲染成功；水平偏移根因是 `layerPositionX=97`，
  已由用户调回 50。
- 用临时脚本在 Node 22 上模拟缺少 `realpathSync.native`：`isContainedRealSync` 返回 true。
- 用 `DSH_WE_LOCAL_LIBRARY_ROOTS=<workspace>/wallpapers` 调 `enumerateWallpapersAsync`：
  找到 `deepseek 大肥鱼`（scene）、`OHOS Image Test`（image）、`OHOS Web Test`（web）。

### 电脑端接手验证（Windows，2026-12-26）

- 环境：Node v24.19.0 / npm 12.2.3。`npm ci --ignore-scripts`、`npm run lint`、
  `npm run typecheck` 均通过；`package-lock.json` 已随根清单版本 / 依赖变化重新锁定。
- `npm run verify:static`、`npm run smoke` 通过；移动门禁 `npm run verify:ohos`
  111 步全过（110 条适用上游步骤 + 客户端依赖回归，14 条桌面专用具名排除）。
- `node scripts/build-client.mjs`：成功，主包 `lib/client.js` 为 2,936,619 B；
  `verify-client-sync` 通过。
- `node scripts/pack-release.mjs --output dist/release`：成功，生成 4 个 tgz（主包
  1.5.4-ohos.2 + `about-notice` / `mascot-avatar` / `media-bridge` 三个 1.5.4 子包），
  产物在 `dist/release/set-*/` 最新的一组。
- 用 pnpm 9.15.9 在临时 consumer 安装主包 tgz 成功；装出的 `lib/client.js` 为
  2,936,619 B。ohos.2 又用本地 HTTP 镜像验证：主包的 URL 型子依赖能安装，带出的
  media-bridge 清单含 `dsh.client.external: ["dsh-plugin-wallpaper-engine"]`。
- 隔离 DSH 0.3 / DSH 0.2.3-alpha.3 探测（本地 staging 镜像）抓取 `__DSH_BOOT__`：
  修正后主包排在 media-bridge 之前，后者带 `external`；无头 Edge 加载页面没有
  `missed the module table`（仅有已卸载 fonts 行的 fontsets 404）。这两个桌面探测为安装
  URL 型子依赖在临时 profile 打开了 `blockExoticSubdeps: false`；DSHM 的 pnpm 9.15.9
  不需要这个开关。
- 真机尝试 ohos.1（主包 URL）时出现 `require("dsh-plugin-wallpaper-engine") missed the
  module table`，设置与侧栏均未出现；ohos.2 是修复该问题后的待复测版本，尚未收到真机成功确认。
- 独立 OHOS 冒烟通过：缺少 `realpathSync.native` 时路径围栏可回退；OpenHarmony 下
  `readConfig()` 把 `mediaIntegration` / `audioSource` 读成 `false` / `off` 且不改盘上原值；
  本地库根仅在 OpenHarmony 追加；`media-bridge` 的 `ensureMedia()` 在 OHOS 不读配置、
  不启动媒体后端。模拟使用 `Object.defineProperty(process, 'platform', …)` + 模块导出。
- **上游全量守卫尚未全绿**：`npm run verify:all` 仍会在 `verify-component-visibility`
  因主动裁掉组件行而短路。CI 改跑 `npm run verify:ohos`，具名排除 14 个按上游
  “9 行 / 8 子包同号 / 全量发布集”旧契约报错的桌面专用守卫，并增加客户端 external 回归。
  上游守卫本身没有改写，`npm run verify` 仍会暴露这些预期差异。
- 另有一个已修真实回归 `verify-scene-live`：它单独 eval `quick-panel.js` 时没有
  `weTouchOnly` 预置；已加独立求值兼容并重建，重跑 916 项通过。
