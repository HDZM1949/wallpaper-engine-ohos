#!/usr/bin/env node
/**
 * OHOS 移动分支回归：带浏览器半边的子包在工厂求值期 `require("<主包>")`。
 * DSHM 0.2.3 的冷启动在现场出现 `require("dsh-plugin-wallpaper-engine-ohos") missed
 * the module table`：boot 图把 media-bridge 排在主包之前。仅写 `dsh.client.inject`
 * 在上游新宿主可由 arrival 补顺序；旧宿主还需要把这条静态 require 写进
 * `dsh.client.external`，让图真正按主包先于消费者排序。
 *
 * 本判据逐个子包检查 inject + external 双声明，并核对构建产物确实 require 主包。
 * 负对照从真实清单删除 external，同一条判据必须点名。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const main = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

function violations(entry) {
  const out = [];
  const inject = Array.isArray(entry.client?.inject) ? entry.client.inject : [];
  const external = Array.isArray(entry.client?.external) ? entry.client.external : [];
  if (!inject.includes(main.name)) out.push(entry.name + ': dsh.client.inject 缺 ' + main.name);
  if (!external.includes(main.name)) out.push(entry.name + ': dsh.client.external 缺 ' + main.name);
  if (!entry.artifactExists) out.push(entry.name + ': 客户端产物不存在');
  if (!entry.requiresMain) out.push(entry.name + ': 客户端产物没有 require("' + main.name + '")，本判据需同步');
  return out;
}

const entries = [];
for (const dir of readdirSync(join(ROOT, 'packages')).sort()) {
  const packageDir = join(ROOT, 'packages', dir);
  if (!statSync(packageDir).isDirectory() || !existsSync(join(packageDir, 'package.json'))) continue;
  const pkg = JSON.parse(readFileSync(join(packageDir, 'package.json'), 'utf8'));
  if (pkg.dsh?.client === undefined) continue;
  const clientRel = String(pkg.exports?.['./client'] || '').replace(/^\.\//, '');
  const artifact = clientRel ? join(packageDir, clientRel) : '';
  const artifactExists = Boolean(artifact && existsSync(artifact));
  const text = artifactExists ? readFileSync(artifact, 'utf8') : '';
  entries.push({
    name: pkg.name,
    client: pkg.dsh.client,
    artifactExists,
    requiresMain: text.includes('require("' + main.name + '")') || text.includes("require('" + main.name + "')"),
  });
}

const errors = entries.flatMap(violations);
if (entries.length < 6) errors.push('带 dsh.client 的子包只有 ' + entries.length + ' 个（覆盖面地板 6）');
if (errors.length) {
  console.error(errors.map((line) => '✗ ' + line).join('\n'));
  process.exit(1);
}

// 负对照：拿真实的第一条当作基线，只删 external；同一判据必须报出且只报该包。
const sample = entries[0];
const mutated = { ...sample, client: { ...sample.client, external: [] } };
const negative = violations(mutated);
if (negative.length !== 1 || !negative[0].includes('external')) {
  console.error('✗ 负对照失败：删掉 external 没有被同一条判据点名 → ' + JSON.stringify(negative));
  process.exit(1);
}
console.log('OHOS CLIENT DEPENDENCY CHECKS PASSED (' + entries.length + ' 个带浏览器半边的子包均有 inject + external + 实际 require 主包；负对照有牙)');
