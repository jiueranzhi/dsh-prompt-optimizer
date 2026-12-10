#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_NAME = 'dsh-prompt-optimizer';
const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const profileDir = process.env.DSH_PROFILE_DIR || join(homedir(), '.dsh', 'profiles', 'desktop');
const manifestPath = join(profileDir, 'package.json');
const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry');
const uninstall = args.has('--uninstall');

if (!existsSync(manifestPath)) {
  console.error('未找到 DSH 桌面 profile：' + manifestPath);
  console.error('请先启动一次 DSH 桌面端，或用 DSH_PROFILE_DIR 指定 profile 目录。');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.dependencies ??= {};
manifest.dsh ??= {};
manifest.dsh.profile ??= {};
manifest.dsh.profile.bundles ??= [];

const linkSpec = 'link:' + repoRoot.replace(/\\/g, '/');
const changed = [];

if (uninstall) {
  if (manifest.dependencies[PACKAGE_NAME]) {
    delete manifest.dependencies[PACKAGE_NAME];
    changed.push('移除依赖 ' + PACKAGE_NAME);
  }
  const before = manifest.dsh.profile.bundles.length;
  manifest.dsh.profile.bundles = manifest.dsh.profile.bundles.filter((id) => id !== PACKAGE_NAME);
  if (manifest.dsh.profile.bundles.length !== before) changed.push('移除 bundle ' + PACKAGE_NAME);
} else {
  if (manifest.dependencies[PACKAGE_NAME] !== linkSpec) {
    manifest.dependencies[PACKAGE_NAME] = linkSpec;
    changed.push('依赖 ' + PACKAGE_NAME + ' -> ' + linkSpec);
  }
  if (!manifest.dsh.profile.bundles.includes(PACKAGE_NAME)) {
    manifest.dsh.profile.bundles.push(PACKAGE_NAME);
    changed.push('bundle 列表追加 ' + PACKAGE_NAME);
  }
}

if (changed.length === 0) {
  console.log('profile 已是目标状态，无需修改。');
  process.exit(0);
}

console.log((dryRun ? '[dry-run] ' : '') + '将修改 ' + manifestPath + '：');
for (const line of changed) console.log('  - ' + line);
if (dryRun) process.exit(0);

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log('已写入 profile 清单。');

const install = spawnSync(process.env.ComSpec || 'cmd.exe', ['/c', 'pnpm', 'install'], {
  cwd: profileDir,
  stdio: 'inherit',
});
if (install.status !== 0) {
  console.error('pnpm install 失败（exit ' + install.status + '），请在该目录手动执行 pnpm install。');
  process.exit(install.status ?? 1);
}

console.log('');
console.log('安装完成。请重启 DSH 桌面端（或重新加载引擎）以加载插件。');
console.log('桌面端入口：设置 -> Prompt Optimizer；工具：prompt_optimizer。');
