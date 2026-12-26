<div align="center">
  <img src="icon.png" alt="DSH Wallpaper Engine for HarmonyOS" width="136">
  <h1>DSH Wallpaper Engine · HarmonyOS Mobile Edition</h1>
  <p><strong>Bring local Wallpaper Engine wallpapers into DSHM on your phone.</strong></p>
  <p>
    <a href="https://github.com/HDZM1949/wallpaper-engine-ohos/releases/tag/v1.5.4-ohos.3"><img src="https://img.shields.io/badge/release-v1.5.4--ohos.3-0ea5e9?style=flat-square" alt="Current release v1.5.4-ohos.3"></a>
    <a href="OHOS.md"><img src="https://img.shields.io/badge/platform-HarmonyOS%207%20%C2%B7%20DSHM-2563eb?style=flat-square" alt="Target: DSHM on HarmonyOS 7 phones"></a>
    <a href="https://github.com/elysia395/dsh-wallpaper-engine/releases/tag/v1.5.4"><img src="https://img.shields.io/badge/upstream-v1.5.4-7c3aed?style=flat-square" alt="Based on upstream v1.5.4"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-16a34a?style=flat-square" alt="MIT License"></a>
  </p>
  <p><a href="README.md">简体中文</a> · <a href="OHOS.md">OpenHarmony notes</a> · <a href="https://github.com/elysia395/dsh-wallpaper-engine">Upstream project</a></p>
</div>

> **About the original project**
>
> This is an **unofficial HarmonyOS / DSHM adaptation** of [elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine), not an official upstream release.
>
> The original project was created and is maintained by [elysia395 (GitHub display name Chensy, credited as “生鱼” in upstream sponsorship)](https://github.com/elysia395) under the MIT License. This fork starts from upstream `v1.5.4` (commit `08f47c6`) and keeps the original `LICENSE` and attribution. If you enjoy the project, please star the [upstream repository](https://github.com/elysia395/dsh-wallpaper-engine); sponsorship and community links are handled there, not by this fork.

> **Status**
>
> `1.5.4-ohos.3` is the first release confirmed on a real phone. On a HarmonyOS 7 phone with DSHM `0.2.3-alpha.3+dshm.28`, it installs without the missing-module / sync errors, wallpapers run normally, and the Workshop entry is hidden. Long-running Scene FPS, heat, and lock-screen / background recovery have not yet been benchmarked.

## What this fork changes

- **Phone-local wallpaper library** — copy existing Wallpaper Engine projects from a PC and select them on the phone, without installing Steam or running Wallpaper Engine there. DSHM-visible download directories and `DSHM/wallpapers` are scanned automatically; `DSH_WE_LOCAL_LIBRARY_ROOTS` adds custom roots.
- **Touch-first UI** — coarse-pointer devices hide the Workshop entry that depends on desktop binaries. Sliders get larger touch targets, and vertical drags scroll the panel instead of accidentally changing values.
- **A lighter mobile runtime** — only the main wallpaper row and `media-bridge` are mounted. Desktop decoration rows such as liquid glass, fonts, effects, 3D parallax, the desktop pet link, and the about/notice panel are not loaded. Desktop media helpers and system audio capture are not started.
- **OpenHarmony compatibility** — falls back when `realpathSync.native` is unavailable, probes existence in a way that works on DSHM's filesystem, and declares browser-half subpackage dependencies explicitly to avoid DSHM's `missed the module table` cold-start failure.
- **An isolated `ohos` package namespace** — the main package and eight subpackages use `-ohos` names so they never share an identity with the upstream npm packages. **Do not enable both versions together**: they still target the same UI row IDs.
- **A separate install tag** — built artifacts are delivered from a dedicated DSHM distribution tag instead of being committed to `main`. See [Install](#install).

This is intentionally not a feature-complete desktop port. Liquid glass appearance, system fonts, click / trail effects, 3D parallax, desktop pet integration, Steam Workshop downloads, DepotDownloader, ffmpeg transcoding, and similar desktop-only features are not part of the mobile runtime.

## Supported wallpapers

This fork reads standard local Wallpaper Engine projects identified by `project.json` and keeps the upstream main path for **Scene / Web / Video / Picture (including slideshow projects)** content:

- **Scene** — rendered in real time by the bundled WebWallGL engine; Wallpaper Engine does not need to be running in the background.
- **Web** — the project's web content is mounted in a sandbox; results depend on how well the page works in a mobile WebView.
- **Video / Picture** — local assets are played or cross-faded directly.

Wallpapers are read and processed only on your device. On the phone, Workshop browsing / downloading, automatic transcoding, and system-audio reactivity are **not available**. Actual Scene performance depends on the project, ArkWeb, WebGL, and the phone's hardware.

## Install

Verified combination: **HarmonyOS 7 phone + DSHM `0.2.3-alpha.3+dshm.28` + fork `1.5.4-ohos.3`**. Other DSHM / OS combinations are not yet confirmed.

1. Disable or uninstall any existing `dsh-plugin-wallpaper-engine` package (including earlier attempts installed from other URLs) in **Settings → Plugins**, then restart DSHM.
2. In DSHM's plugin installer, paste this GitHub shorthand:

   ```text
   github:HDZM1949/wallpaper-engine-ohos#dshm-v1.5.4-ohos.3
   ```

3. Fully dismiss DSHM from recent apps and reopen it. The plugin should show the main package `dsh-plugin-wallpaper-engine-ohos`, version `1.5.4-ohos.3`, with both components running.

> [!WARNING]
> Do not paste a GitHub Release `.tgz` URL into this version of DSHM, and do not replace the distribution tag with `main`. DSHM treats the Release URL as a repository source download, while source `main` intentionally does not commit browser build artifacts. Either route can install a package whose client modules then fail to load. See [OHOS.md](OHOS.md) for the cause and the distribution build.

This fork is not published to npm yet; do not use an `npm add dsh-plugin-wallpaper-engine-ohos` command. Desktop decoration rows simply remain unavailable after installation; that is intentional trimming, not an install failure.

### Copy wallpapers to the phone

1. On the PC, locate a Wallpaper Engine project under `steamapps/common/wallpaper_engine/projects/{defaultprojects,myprojects}/<project>`, or a subscribed Workshop project under `steamapps/workshop/content/431960/<id>`.
2. Copy the **whole project folder** to the phone's internal storage:

   ```text
   Internal storage/Download/com.dshm.dshclient/wallpapers/<project>/
   ```

   The folder must contain `project.json` and its assets. You can also use `/storage/Users/currentUser/DSHM/wallpapers/<project>/`.
3. Open the wallpaper library in the plugin settings and select the project. If it does not appear, fully close and reopen DSHM.

Set `DSH_WE_LOCAL_LIBRARY_ROOTS` (comma- or semicolon-separated) to add custom scan roots. Full Chinese notes are in [OHOS.md](OHOS.md).

## Known boundaries

- The initial target and the real-device check are limited to **HarmonyOS 7 phone portrait mode**. Tablets, 2-in-1 devices, and HarmonyOS PC are untested.
- The phone check confirms installation, launch, and basic wallpaper operation. **Scene image quality / frame rate / heat, long-running playback, and lock-screen or background recovery still need dedicated testing** and are not claimed as completed.
- Desktop decoration rows are deliberately not mounted. Installing their subpackages does not make liquid glass, fonts, effects, parallax, or the desktop pet link available on mobile.
- The original and `-ohos` versions must not be enabled together. Remove any earlier attempt and restart first.
- This fork tracks upstream `v1.5.4`; later upstream changes have not been merged yet.

## Build and verify

Node.js ≥ 22.12.0 is required. Browser artifacts are not tracked; rebuild after editing `src/**` or subpackage sources, and never hand-edit `lib/client.js` or subpackage artifacts:

```sh
npm ci --ignore-scripts
npm run build
npm run verify:static
npm run verify:ohos
npm run smoke
```

`npm run verify:ohos` is this fork's mobile hard gate: it reuses the upstream guards that apply to the trimmed runtime and adds a client-dependency regression. The upstream desktop `npm run verify` is kept as-is; several of its guards require all desktop decoration rows and therefore do not describe this intentionally trimmed branch. A failure there is not a mobile-gate failure.

See [OHOS.md](OHOS.md) for packaging and distribution details, and [AGENTS.md](AGENTS.md) / [CONTRIBUTING.md](CONTRIBUTING.md) for repository rules. Upstream's desktop architecture and feature docs remain useful references for the main wallpaper-rendering path.

## Credits and license

- Original project: [elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)
- Original author: [elysia395 (Chensy; credited as “生鱼” in upstream sponsorship)](https://github.com/elysia395)
- License: [MIT](LICENSE), with the original copyright notice preserved
- Maintainer of this fork: [HDZM1949](https://github.com/HDZM1949)

The fork maintains its own HarmonyOS adaptation, mobile gate, and distribution. Copyrights, designs, and implementation of the original project belong to its author and upstream contributors. Before redistributing wallpaper, character, or font assets, also check the upstream [asset notices](https://github.com/elysia395/dsh-wallpaper-engine/blob/main/assets/readme/SOURCES.md).
