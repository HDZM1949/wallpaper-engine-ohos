#!/usr/bin/env node
/**
 * verify-ohos.mjs — 鸿蒙移动裁剪分支的 CI 硬档入口。
 *
 * 上游 `npm run verify` 仍保留原样，供桌面端完整分支使用；其中一组守卫把
 * “主 patch 必须挂 9 行、8 个子包全部同号、发布集必须全量”写成硬契约。
 * 本分支有意只挂主行 + media-bridge、只打 3 个必需子包，并把主包依赖固定到
 * 同一 GitHub Release 的子包资产，因此这些守卫按旧契约必红，不能作为本分支
 * 的合并门。这里复用 run-guards 的有序清单，只排除那份**具名、可审计**的
 * 上游桌面专用清单，其余步骤照常串行执行，首个硬档失败即原码退出。
 *
 * 这不是把 `npm run verify` 判绿：它仍会跑上游全量并暴露差异。CI 的 mobile
 * 分支跑到这里；以后若把某个被排除的能力重新挂载，必须从清单里删掉该项。
 *
 * Usage: node test/verify-ohos.mjs [--list]
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNNER = join(ROOT, 'test', 'run-guards.mjs');
const LIST_ONLY = process.argv.includes('--list');
const EXTRA_STEPS = ['test/verify-ohos-client-deps.mjs'];

/** 上游“全桌面发布形态”守卫；文件与原因一一对应，避免按正则静默排除。 */
const DESKTOP_ONLY = new Map([
  ['test/verify-component-visibility.mjs', '锁定上游 9 行组件挂载；本分支只挂主行 + media-bridge'],
  ['test/verify-package-publish.mjs', '按 8 子包发布形态校验，且把 OHOS 固定路径判为真实用户路径'],
  ['test/verify-release-set.mjs', '期待 8 子包全量发布集；本分支只打 3 个子包并指向同一 Release 的 URL'],
  ['test/verify-route-index.mjs', '旧生成索引 / 孤儿路由对账包含已卸载的桌面行'],
  ['test/verify-inject-contracts.mjs', '要求已卸载 about-notice / mascot-avatar 行的注入点'],
  ['test/verify-token-domain.mjs', '按旧路由索引的总条数断言'],
  ['test/verify-component-face.mjs', '要求所有组件入口都已在主 patch 里'],
  ['test/verify-token-contract.mjs', '旧生成物包含已卸载桌面子包的门控计数'],
  ['test/verify-route-ownership.mjs', '断言 packages 下每个子包都被主 patch 行认领'],
  ['test/verify-subpackage-boot.mjs', '要求 8 个子包全部被主 patch 插入'],
  ['test/verify-subpackage-client-half.mjs', '要求 6 个带浏览器半边的子包全部被挂载'],
  ['test/verify-subpackage-toggle-roundtrip.mjs', '含字体行开关往返，而本分支不挂 fonts 行'],
  ['test/verify-subpackage-manifests.mjs', '要求所有子包 version 与主包同号且全部有行'],
  ['test/tools/packages.mjs', '发现层自检地板按上游 9 行 / 8 子包设定'],
]);

function fail(message, code = 1) {
  console.error('verify:ohos: ' + message);
  process.exit(code);
}

const listed = spawnSync(process.execPath, [RUNNER, 'verify', '--list-json'], {
  cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
});
if (listed.error) fail('无法启动 run-guards 清单：' + listed.error.message);
if (listed.status !== 0) fail('run-guards 清单退出码 = ' + listed.status + '\n' + (listed.stderr || ''));
let steps;
try {
  steps = JSON.parse(listed.stdout).steps;
} catch (error) {
  fail('run-guards 清单不是 JSON：' + error.message);
}
if (!Array.isArray(steps) || steps.length === 0) fail('run-guards 返回空清单');
const listedFiles = new Set(steps.map((s) => s.file).filter(Boolean));
const stale = [...DESKTOP_ONLY.keys()].filter((file) => !listedFiles.has(file));
if (stale.length > 0) fail('桌面专用排除项已不在 verify 清单里，必须删掉过期的具名豁免：\n  ' + stale.join('\n  '));
const runnable = steps.filter((s) => !DESKTOP_ONLY.has(s.file));
const excluded = steps.filter((s) => DESKTOP_ONLY.has(s.file));
const queue = [...EXTRA_STEPS.map((file) => ({ file, args: [], tier: 'hard', command: 'node ' + file })), ...runnable];

if (LIST_ONLY) {
  for (const [file, reason] of DESKTOP_ONLY) console.log('SKIP ' + file + ' — ' + reason);
  for (const s of queue) console.log('RUN  ' + s.command);
  console.log(`verify:ohos: ${queue.length} run, ${excluded.length} desktop-only excluded`);
  process.exit(0);
}

console.log(`▶ verify:ohos —— ${queue.length} 步（mobile-lite；上游桌面专用 ${excluded.length} 步具名排除）`);
for (const [file, reason] of DESKTOP_ONLY) console.log('  ↷ 跳过 ' + file + ' — ' + reason);
for (let i = 0; i < queue.length; i++) {
  const s = queue[i];
  console.log(`\n── [${i + 1}/${queue.length}] ${s.command}`);
  let argv;
  if (s.npm) {
    argv = [process.env.npm_execpath || join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'), 'run', s.npm];
  } else if (s.tier === 'soft') {
    argv = [join(ROOT, 'test', 'warn-only.mjs'), ...(s.probe ? ['--probe-spawn'] : []), s.file, ...(s.args || [])];
  } else {
    argv = [join(ROOT, s.file), ...(s.args || [])];
  }
  const child = spawnSync(process.execPath, argv, { cwd: ROOT, stdio: 'inherit' });
  if (child.error) fail(`[${i + 1}/${queue.length}] 无法启动 ${s.file}：${child.error.message}`);
  if (child.status !== 0 && s.tier !== 'soft') {
    console.error(`✗ verify:ohos [${i + 1}/${queue.length}] ${s.file} 退出码 = ${child.status} ⇒ 短路`);
    process.exit(child.status ?? 1);
  }
  if (child.status !== 0) {
    console.log(`⚠ [${i + 1}/${queue.length}] 软档守卫原退出码 = ${child.status}（不阻断）`);
  }
}
console.log(`\n✓ verify:ohos 全部门禁通过（${queue.length} 步；上游桌面专用 ${excluded.length} 步已具名排除）`);
process.exit(0);
