# 鸿蒙（DSHM / OHOS）移动优先分支

> 基线：上游 tag `v1.5.4`（commit `08f47c6`），MIT。
> 本分支版本：`1.5.4-ohos.3`。首期验收目标是 **HarmonyOS 7 手机竖屏**上的 DSHM
> （ArkWeb）；平板 / 2in1 / 鸿蒙 PC 留到以后。

## 包名：与上游完全隔离

为了避免与 npm 上仍在维护的原版共用包名（更新会互相覆盖，同名同版本子包也会被包管理器
当成同一个包），本分支的主包和全部 8 个子包统一使用 `ohos` 命名空间，版本同为
`1.5.4-ohos.3`：

| 用途 | 包名 |
|---|---|
| 主包 | `dsh-plugin-wallpaper-engine-ohos` |
| 子包 | `dsh-plugin-wallpaper-engine-ohos-{about-notice,fonts,fx,glass,mascot-avatar,media-bridge,parallax,pet-link}` |

主包清单、宿主静态 import、客户端 `require(...)`、`dsh.client.inject` / `external`、主 patch
的行 `name`、构建产物 id、测试与发布脚本均已同步改为新名字。**不是只改 package.json 的
name**：子包对主包的同步 `require("dsh-plugin-wallpaper-engine-ohos")` 必须与主包注册 id
逐字一致，否则会重新出现 `missed the module table`。

新包名意味着记录依赖时不会覆盖上游的 `dsh-plugin-wallpaper-engine`。但两套插件占据相同的
UI 面，且本分支的 patch 行 id 仍与上游同名，**不要把两套同时启用**。

## 手机安装（DSHM）

### 为什么不能直接粘贴 Release 的 `.tgz` 地址

DSHM `0.2.3-alpha.3+dshm.28` 的进程内安装器会先把 GitHub URL 当仓库页面解析：

- `/releases/download/.../x.tgz` 会被归一成仓库 `HEAD`，实际下载
  `https://codeload.github.com/HDZM1949/wallpaper-engine-ohos/tar.gz/HEAD`；
- 它不执行 `prepack`，也不读取该 `.tgz` 附件。

该源码快照里没有按仓库规则不入库的 `lib/client.js`，版本号却已经是 `1.5.4-ohos.2`，
因此会装成“版本对、浏览器半边缺失”的假安装，并报 `require(... ) missed the module table`。
而且该安装器不支持任意 `.tgz` 直链或 URL 型子依赖，子包也不是从 npm 安装（新包名尚未发布
到 npm）。

### 可用的安装方式：生成的 DSHM 分发包 tag

本分支把构建好的主包与运行所需的三个子包放在一个独立的、只放构建产物的 Git tag
`dshm-v1.5.4-ohos.3` 里（不是源码 main 分支，也没把产物提交进 main）：

- 含 `lib/client.js` 等全部浏览器端产物；
- 含实际运行所需的 `about-notice` / `mascot-avatar` / `media-bridge` 三个已构建子包；
- 主包通过相对路径导入子包（不依赖 npm 上不存在的 `-ohos` 子包）；
- `webwallgl` 与 `x11` 仍由 DSHM 安装器从 npm 获取。

在 DSHM 中安装：

1. 先在「设置 → 插件」停用/卸载之前装过的旧包
   `dsh-plugin-wallpaper-engine`（包括曾用 v2 地址误装的版本）；重启 DSHM。
2. 打开安装插件，粘贴以下 GitHub 简写（或等价的仓库 `tree` 地址）：

   ```text
   github:HDZM1949/wallpaper-engine-ohos#dshm-v1.5.4-ohos.3
   ```

3. 装好后彻底划掉 DSHM 重开。插件详情应显示主包名
   `dsh-plugin-wallpaper-engine-ohos`、版本 `1.5.4-ohos.3`，两个组件运行中。
4. 若页面仍显示同步失败，先确认旧 `dsh-plugin-wallpaper-engine` 已卸载并已重启。

GitHub Release 的 `.tgz` 资产仍按构建脚本发布给能正确处理 tarball 的安装方式，但当前
DSHM 插件页不能靠它安装。

## 本分支相对上游 v1.5.4 的改动

- **OpenHarmony 兼容**：`fs.realpathSync.native` 缺失时回退到 JS `realpathSync`；存在性探测
  用 `stat()` 替代可能假阴性的 `access()`。
- **移动优先精简行**：`cordis.patch.yml` 只挂主行和 `media-bridge` 行；workshop、桌宠、
  字体 / 玻璃 / 特效 / 视差等桌面装饰行不加载。
- **禁用系统媒体采集**：OpenHarmony 上主包把媒体集成 / 音频源读成关闭；`media-bridge`
  自身也早退，不 spawn 桌面 helper。
- **本地库**：自动扫描手机 `Download/com.dshm.dshclient/wallpapers` 等目录，也支持
  `DSH_WE_LOCAL_LIBRARY_ROOTS`。
- **触屏体验**：隐藏创意工坊入口，放大滑杆并限制为纵向滚动，避免滑动误改数值。
- **客户端依赖显式化**：带浏览器半边的子包声明 `dsh.client.external`，并让发布构建的
  所有产物 id 与 `require` 使用新的主包名。
- **独立命名空间**：包名与版本统一为 `1.5.4-ohos.3`，不再和原版共享包身份。
- **移动 CI**：`npm run verify:ohos` 复用上游适用守卫并加客户端依赖回归；桌面专用的
  14 个全量契约守卫在脚本里具名排除。`npm run verify` 仍是上游桌面口径。

## 手机本地壁纸库

1. 在 Windows 的 Steam 库里找到 Wallpaper Engine 项目：
   - 安装版：`<Steam>\steamapps\common\wallpaper_engine\projects\defaultprojects\<项目>`
     或 `myprojects\<项目>`
   - 订阅的工坊项目：`<SteamLibrary>\steamapps\workshop\content\431960\<id>`
   - 每个项目必须带 `project.json`；视频带 `*.mp4`，图片带图片文件；scene 项目带 `scene.pkg`。
2. 把整个项目文件夹拷到手机：
   `内部存储/Download/com.dshm.dshclient/wallpapers/<项目名>/`
3. 回到 DSHM，插件按扫描签名发现新增项；如没刷新，重启 DSHM。
4. 选择壁纸。也可放在 `/storage/Users/currentUser/DSHM/wallpapers`。

## 构建与验证

```bash
npm ci --ignore-scripts
npm run build                 # lib/client.js 与子包 lib/client.*.js（按新包名/id）
npm run verify:static
npm run verify:ohos           # 移动门禁
npm run smoke
node scripts/pack-release.mjs --output dist/release
```

Dshm 分包 tag 不是源码 main；它是用主包已构建文件与三个已构建子包生成的运行时分发树。
本地隔离 DSH `0.2.3-alpha.3` 已用该树打开页面：boot graph 里主包在
`dsh-plugin-wallpaper-engine-ohos-media-bridge` 之前，后者带 `external`，无
`missed the module table`。真机安装与实际 scene 画面 / 帧率 / 发热 / 后台恢复仍待用
手机验证。

## 已知边界

- 当前仅面向 Steam 本地已有项目；手机端不做创意工坊 / DepotDownloader / ffmpeg 转码 /
  系统音频采集 / 系统字体枚举。
- 真实 scene 壁纸在手机上的渲染压力、触屏交互与后台恢复仍待复测。
- 原版 npm 包与新 `-ohos` 包不要同时启用；UI 和行 id 没有做双份隔离。
