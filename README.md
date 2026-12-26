<div align="center">
  <img src="icon.png" alt="DSH Wallpaper Engine 鸿蒙移动版" width="136">
  <h1>DSH Wallpaper Engine · 鸿蒙移动版</h1>
  <p><strong>把 Wallpaper Engine 的本地壁纸，带进手机上的 DSHM 对话界面。</strong></p>
  <p>
    <a href="https://github.com/HDZM1949/wallpaper-engine-ohos/releases/tag/v1.5.4-ohos.3"><img src="https://img.shields.io/badge/release-v1.5.4--ohos.3-0ea5e9?style=flat-square" alt="当前版本 v1.5.4-ohos.3"></a>
    <a href="OHOS.md"><img src="https://img.shields.io/badge/platform-HarmonyOS%207%20%C2%B7%20DSHM-2563eb?style=flat-square" alt="目标平台：HarmonyOS 7 手机上的 DSHM"></a>
    <a href="https://github.com/elysia395/dsh-wallpaper-engine/releases/tag/v1.5.4"><img src="https://img.shields.io/badge/upstream-v1.5.4-7c3aed?style=flat-square" alt="基于上游 v1.5.4"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-16a34a?style=flat-square" alt="MIT License"></a>
  </p>
  <p><a href="README.en.md">English</a> · <a href="OHOS.md">鸿蒙适配说明</a> · <a href="https://github.com/elysia395/dsh-wallpaper-engine">上游原作</a></p>
</div>

> **原作说明**
>
> 本项目是 [elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine) 的**非官方鸿蒙 / DSHM 适配分支**，不是上游官方发行版。
>
> 原作由 [elysia395（GitHub 显示名 Chensy，上游赞赏署名“生鱼”）](https://github.com/elysia395) 创作并维护，采用 MIT License。本分支基于上游 `v1.5.4`（commit `08f47c6`）改造，保留原有 `LICENSE` 与署名。喜欢这个项目，请优先给[上游原作](https://github.com/elysia395/dsh-wallpaper-engine)点个 Star；赞赏与社区渠道以上游 README 为准，本分支不单独收款。

> **当前状态**
>
> `1.5.4-ohos.3` 是**首个真机验证可用版**。已在 HarmonyOS 7 手机上通过 DSHM `0.2.3-alpha.3+dshm.28` 确认：可安装，无模块缺失或同步报错，壁纸正常运行，创意工坊入口已隐藏。长时间 Scene 渲染的帧率、发热以及锁屏 / 后台恢复尚未做专项测量。

## 这版有什么不同

- **手机本地壁纸库**：把电脑上已有的 Wallpaper Engine 项目复制进手机即可选用，不需要在手机里安装 Steam 或启动 Wallpaper Engine。自动扫描 DSHM 可见的下载目录和 `DSHM/wallpapers`，也支持 `DSH_WE_LOCAL_LIBRARY_ROOTS`。
- **触屏优先**：在只有粗指针的手机 / 平板上自动隐藏依赖桌面二进制的创意工坊入口；放大滑杆触控区域，并让纵向滑动优先滚动面板，减少误触改值。
- **为手机减负的精简运行时**：只挂载壁纸主行与 `media-bridge` 行，不加载液态玻璃、字体、特效、3D 视差、桌宠联动、公告等桌面装饰行，也不启动桌面媒体 helper 或系统音频采集。
- **OpenHarmony 细节兼容**：绕过 OpenHarmony 上缺失的 `realpathSync.native`，用更适合宿主文件系统的存在性探测，并把带浏览器半边的子包依赖显式声明，避免 DSHM 冷启动时出现 `missed the module table`。
- **独立 `ohos` 命名空间**：主包与 8 个子包统一使用 `-ohos` 包名，不再和上游 npm 包共用身份，避免更新时互相覆盖。**不要和原版同时启用**，两套的行 id 与界面落点仍然相同。
- **独立安装分发**：为本分支的 DSHM 安装维护单独的分发 tag，不把构建产物提交进 `main`。当前可用入口见下方[安装](#安装)。

本项目刻意不是桌面版功能的全集：液态玻璃外观、系统字体、点击 / 拖尾特效、3D 视差、桌宠联动、Steam 创意工坊下载、DepotDownloader、ffmpeg 转码等桌面能力未纳入移动运行时。

## 支持的壁纸

从本机目录读取标准 Wallpaper Engine 项目（以 `project.json` 识别），保留上游主链路的 **Scene / Web / 视频 / 图片（含幻灯片项目）** 能力：

- **Scene**：由内置 WebWallGL 实时渲染，不需要 Wallpaper Engine 在后台运行；
- **Web**：项目内网页在沙箱中挂载，效果取决于网页对移动端 WebView 的适配；
- **视频 / 图片**：直接使用本地资源播放或轮播。

壁纸只在你的设备上读取和处理。手机端**不提供创意工坊浏览 / 下载 / 自动转码 / 系统音频反应**；复杂 Scene 项目在手机上的实际表现也会受 ArkWeb、WebGL 与硬件性能影响。

## 安装

当前已验证：**HarmonyOS 7 手机 + DSHM `0.2.3-alpha.3+dshm.28` + 本分支 `1.5.4-ohos.3`**。其他 DSHM / 系统版本尚未确认。

1. 先在 **设置 → 插件** 中停用或卸载旧的原版 `dsh-plugin-wallpaper-engine`（包括此前用其它地址安装的版本），然后重启 DSHM。
2. 打开 DSHM 的安装插件入口，粘贴下面的 GitHub 简写：

   ```text
   github:HDZM1949/wallpaper-engine-ohos#dshm-v1.5.4-ohos.3
   ```

3. 安装完成后，从后台彻底划掉 DSHM 再重新打开。插件详情应显示主包 `dsh-plugin-wallpaper-engine-ohos`、版本 `1.5.4-ohos.3`，两个组件均在运行。

> [!WARNING]
> 不要安装当前 DSHM 不支持的 GitHub Release `.tgz` 链接，也不要把地址里的分发 tag 换成 `main`。当前 DSHM 会把 Release 链接误作仓库源码页下载，而源码 `main` 按仓库规则不携带浏览器产物，都会造成“装上了但模块没加载”。原因、分发构建方式和排障步骤见 [OHOS.md](OHOS.md#手机安装dshm)。

本分支目前没有发布到 npm，不要使用 `npm add dsh-plugin-wallpaper-engine-ohos` 一类命令。安装完成后，其余原有的桌面装饰行会自动进入“不可用”状态；这是本分支有意裁剪，不是安装失败。

### 把壁纸放进手机

1. 在电脑的 Steam 库中找到 Wallpaper Engine 项目：安装版通常在 `steamapps/common/wallpaper_engine/projects/{defaultprojects,myprojects}/<项目>`，已订阅的创意工坊项目通常在 `steamapps/workshop/content/431960/<id>`。
2. 把**整个项目文件夹**复制到手机内部存储：

   ```text
   内部存储/Download/com.dshm.dshclient/wallpapers/<项目名>/
   ```

   文件夹里应有 `project.json` 和对应资源。也可以改放到 `/storage/Users/currentUser/DSHM/wallpapers/<项目名>/`。
3. 回到 DSHM，打开插件设置里的壁纸库，选择刚放进来的项目。若列表没有刷新，彻底关闭 DSHM 后重开。

需要自定义扫描目录时，可设置 `DSH_WE_LOCAL_LIBRARY_ROOTS`（多个目录用逗号或分号分隔）。完整说明见 [OHOS.md](OHOS.md#手机本地壁纸库)。

## 已知边界

- 当前首期目标与真机验证范围是 **HarmonyOS 7 手机竖屏**；平板、2in1 与鸿蒙 PC 未验证。
- 真机已经确认“能安装、能启动、基本壁纸功能正常”；**Scene 壁纸的画质 / 帧率 / 发热、长时间播放、锁屏或切后台后的恢复**仍待专项测试，不应把本版当作已经完成这些验收。
- 桌面装饰行不挂载是有意为之。即使装有对应子包，也不要在移动端期待液态玻璃、字体、特效、视差或桌宠联动可用。
- 原版与 `-ohos` 版不能同时启用；如果误装过旧版，请先停用 / 卸载旧版并重启，再安装本分支。
- 本分支基于上游 `v1.5.4`，上游之后的更新尚未合入。

## 开发与验证

需要 Node.js ≥ 22.12.0。浏览器端产物不入库，修改 `src/**` 或子包源码后必须先重建，不要手改 `lib/client.js` 或子包产物：

```sh
npm ci --ignore-scripts
npm run build
npm run verify:static
npm run verify:ohos
npm run smoke
```

- `npm run verify:ohos` 是本分支的移动硬门：复用上游适用于移动端的守卫，并增加客户端依赖回归；桌面专用守卫在脚本中具名排除。
- 上游桌面口径的 `npm run verify` 仍保留原样，其中若干守卫要求挂载全部桌面装饰行，**不适用于这个有意裁剪的移动分支**，不能把它的失败误判为移动门禁失败。
- 构建、分发 tag、签名与媒体组件细节见 [OHOS.md](OHOS.md)；贡献约定见 [AGENTS.md](AGENTS.md) 与 [CONTRIBUTING.md](CONTRIBUTING.md)。上游的桌面架构与完整功能文档仍是理解壁纸渲染主链路的参考。

## 原作与许可

- 原作：[elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)
- 原作者：[elysia395（Chensy；上游赞赏署名“生鱼”）](https://github.com/elysia395)
- 许可：[MIT License](LICENSE)（保留原作版权声明）
- 本分支维护者：[HDZM1949](https://github.com/HDZM1949)

本分支的鸿蒙适配代码、移动门禁和分发方式由分支维护者负责；原作的版权、设计与实现归原作者及上游贡献者所有。再次分发壁纸、角色或字体素材前，请同时核对上游的[素材说明](https://github.com/elysia395/dsh-wallpaper-engine/blob/main/assets/readme/SOURCES.md)。
