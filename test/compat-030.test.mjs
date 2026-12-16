// 0.3.0 兼容层的结构测试：不依赖完整 0.3 树，只验接线与元数据。
process.env.DSH_SURFACE = 'desktop';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ALL_PATCHES, targetFiles } from '../lib/core.js';
import { augmentPatches030, ENTRIES, RETIRED_IF_MISSING } from '../lib/compat-030.js';

test('0.3.0 兼容层注册了所有需要换锚的补丁', () => {
  const ids = Object.keys(ENTRIES).map(Number).sort((a, b) => a - b);
  assert.deepEqual(ids, [12, 13, 14, 18, 40, 55, 56, 72, 74, 77, 87, 88, 91, 98]);
  for (const id of ids) {
    assert.ok(Array.isArray(ENTRIES[id]) && ENTRIES[id].length > 0, `#${id} 没有 replacements`);
  }
});

test('56/77 在 0.3.0 下改成 retiredIfMissing，而不是固定 retired', () => {
  const list = [
    { id: 56, retired: true, replacements: [], markers: ['x'] },
    { id: 77, retired: true, replacements: [], markers: ['y'] },
    { id: 55, file: 'agent-loop', replacements: [], markers: ['z'] },
  ];
  augmentPatches030(list);
  const p56 = list.find((p) => p.id === 56);
  const p77 = list.find((p) => p.id === 77);
  assert.deepEqual(Object.keys(RETIRED_IF_MISSING).map(Number).sort((a, b) => a - b), [56, 77]);
  assert.equal(p56.retired, undefined);
  assert.ok(p56.retiredIfMissing, '56 应带 retiredIfMissing');
  assert.equal(p77.retired, undefined);
  assert.ok(p77.retiredIfMissing, '77 应带 retiredIfMissing');
  const p55 = list.find((p) => p.id === 55);
  assert.ok(p55.file.includes('system-prompt'), '55 需要追加 system-prompt 文件键');
});

test('ALL_PATCHES 里 56/77 带 retiredIfMissing，14 的 marker 取 or', () => {
  for (const id of [56, 77]) {
    const p = ALL_PATCHES.find((x) => x.id === id);
    assert.ok(p && p.retiredIfMissing, `#${id} 应有 retiredIfMissing`);
  }
  const p14 = ALL_PATCHES.find((x) => x.id === 14);
  assert.ok(p14.markers.includes('[dsh-purge] escalation grant unconditional'));
  assert.equal(p14.markersAny, true);
});

test('targetFiles 能扫到 0.3.0 的 shared-*.js 与 ptc registry 文件', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dshpurge-030t-'));
  const ai = path.join(root, 'node_modules', '@deepseek-ai');
  const files = [
    'dsh-tools/lib/index.js',
    'dsh-tools/lib/shared-DQyaYz78.js',
    'dsh-tool-executor-ptc/lib/index.js',
    'dsh-tool-registry-ptc/lib/index.js',
    'dsh-tool-registry-ptc/lib/types/ptc.js',
  ];
  for (const rel of files) {
    const fp = path.join(ai, rel);
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, 'export const x = 1;\n');
  }
  try {
    const tf = targetFiles(ai, root);
    const tools = [].concat(tf['dsh-tools'] || []);
    assert.ok(tools.some((fp) => fp.replace(/\\/g, '/').includes('shared-DQyaYz78.js')), 'dsh-tools 缺 shared-*.js');
    const ptc = [].concat(tf['dsh-tools-ptc'] || []);
    assert.ok(ptc.some((fp) => fp.replace(/\\/g, '/').includes('dsh-tool-registry-ptc/lib/index.js')));
    assert.ok(ptc.some((fp) => fp.replace(/\\/g, '/').includes('dsh-tool-registry-ptc/lib/types/ptc.js')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('补丁 100 已注册且只动桌面壳', () => {
  const p = ALL_PATCHES.find((x) => x.id === 100);
  assert.ok(p, '缺 #100');
  assert.equal(p.name, 'OFFICIAL_UPDATE_HANDOFF_CWD_TEMP');
  assert.deepEqual([].concat(p.file), ['desktop-shell']);
  assert.ok(p.markers.includes('[dsh-purge] handoff cwd temp'));
  const pat = JSON.stringify(p);
  assert.ok(pat.includes('cwd: process.env.TEMP || homedir()'));
  assert.ok(pat.includes('cd /d'));
});
