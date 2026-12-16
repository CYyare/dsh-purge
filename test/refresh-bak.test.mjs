// 回归：无 marker 的补丁产物不能被当成"官方新版"覆盖掉 .dshpurge.bak 原件。
process.env.DSH_SURFACE = 'desktop';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ALL_PATCHES,
  backupAll,
  applyPatches,
  refreshStaleBaksForUpgrade,
  targetFiles,
} from '../lib/core.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(here, '..', 'fixtures', 'dsh-0.2.2-rc.5');

function makeHost() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'purge-refresh-'));
  for (const rel of [
    'dsh-agent-instructions/lib/index.js',
    'dsh-web-app/cordis.patch.yml',
    'dsh-headless/cordis.patch.yml',
  ]) {
    const src = path.join(FIXTURE, ...rel.split('/'));
    if (!fs.existsSync(src)) continue;
    const dst = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  return root;
}

test('二次 apply 不会把无 marker 的补丁产物写进备份', async () => {
  const root = makeHost();
  const files = targetFiles(root, '');
  const targets = [...new Set(Object.values(files).flatMap((v) => (Array.isArray(v) ? v : v ? [v] : [])))]
    .filter((fp) => fp && fs.existsSync(fp));
  assert.ok(targets.length > 0, '至少要定位到 fixture 文件');

  const original = new Map(targets.map((fp) => [fp, fs.readFileSync(fp)]));
  await backupAll(root, ALL_PATCHES, { dshHome: root });
  await applyPatches(root, ALL_PATCHES);
  const refreshed = refreshStaleBaksForUpgrade(root);
  assert.deepEqual(refreshed, [], '已打补丁的文件不应触发备份刷新');
  for (const fp of targets) {
    const bak = `${fp}.dshpurge.bak`;
    if (!fs.existsSync(bak)) continue;
    assert.ok(fs.readFileSync(bak).equals(original.get(fp)), `备份应保持原件: ${path.basename(fp)}`);
  }
});

test('官方换新文件时仍会刷新过期备份', async () => {
  const root = makeHost();
  const files = targetFiles(root, '');
  const targets = [...new Set(Object.values(files).flatMap((v) => (Array.isArray(v) ? v : v ? [v] : [])))]
    .filter((fp) => fp && fs.existsSync(fp));
  await backupAll(root, ALL_PATCHES, { dshHome: root });
  const fp = targets.find((t) => fs.existsSync(`${t}.dshpurge.bak`));
  assert.ok(fp, '需要至少一个已建备份的文件');
  const newer = `${fs.readFileSync(fp, 'utf8')}\n// official-new-version\n`;
  fs.writeFileSync(fp, newer);
  const refreshed = refreshStaleBaksForUpgrade(root);
  assert.ok(refreshed.includes(fp), '新版本文件应刷新备份');
  assert.equal(fs.readFileSync(`${fp}.dshpurge.bak`, 'utf8'), newer);
});
