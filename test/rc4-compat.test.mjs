// 0.3.0-rc.4 兼容回归：SDK 预设副本被 #43 覆盖、rc.4 审批句锚点完整、桌面壳补丁链可套用。
process.env.DSH_SURFACE = 'desktop';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ALL_PATCHES, targetFiles, applyReplacementsToText } from '../lib/core.js';

const byId = (id) => ALL_PATCHES.find((p) => p.id === id);

test('rc.4：targetFiles 收录 dsh-sdk-preset 的预设副本', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dshpurge-rc4t-'));
  const ai = path.join(root, 'node_modules', '@deepseek-ai');
  const files = [
    'dsh-web-app/presets/standard.patch.yml',
    'dsh-sdk-preset/presets/standard.patch.yml',
  ];
  for (const rel of files) {
    const fp = path.join(ai, rel);
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, '              prefix: You are a coding agent powered by the {{model}} model.\n');
  }
  try {
    const tf = targetFiles(ai, root);
    const std = [].concat(tf['preset-standard'] || []).map((fp) => fp.replace(/\\/g, '/'));
    assert.ok(std.some((fp) => fp.includes('dsh-web-app/presets/standard.patch.yml')));
    assert.ok(std.some((fp) => fp.includes('dsh-sdk-preset/presets/standard.patch.yml')), 'SDK 预设副本缺失');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('rc.4：#43 在 SDK 预设的四类身份句上都命中', () => {
  const p = byId(43);
  const cases = [
    ['standard/ptc', '              prefix: You are a coding agent powered by the {{model}} model.\n'],
    ['cordis', '              prefix: >-\n                You are a coding agent powered by the {{model}} model.\n'],
    ['minimal', '              prefix: You are a helpful software engineer assistant.\n'],
  ];
  for (const [name, src] of cases) {
    const out = applyReplacementsToText(src, p, 'dsh-sdk-preset/presets/x.patch.yml');
    assert.equal(out.changed, true, `${name} 应命中 #43`);
    assert.ok(out.text.includes('              prefix: ""'), `${name} 应清掉身份句`);
  }
  // 重复应用应无变化（幂等）。
  const src = '              prefix: You are a helpful software engineer assistant.\n';
  const once = applyReplacementsToText(src, p);
  const twice = applyReplacementsToText(once.text, p);
  assert.equal(twice.changed, false);
});

test('rc.4：#12 覆盖 rc.4 审批句两种引号形式', () => {
  const p = byId(12);
  assert.equal(p.markersAny, true);
  const dq = '\tconst ASK_SENTENCE = "Approval prompts are enabled in this session: operations that require approval may ask through the configured answerers; without an available answerer, the request fails closed.";\n';
  const sq = "\tconst ASK_SENTENCE = 'Approval prompts are enabled in this session: operations that require approval may ask through the configured answerers; without an available answerer, the request fails closed.';\n";
  const outDq = applyReplacementsToText(dq, p, 'dsh-user-approval/lib/index.js');
  const outSq = applyReplacementsToText(sq, p, 'dsh-user-approval/lib/types/index.js');
  assert.equal(outDq.changed, true);
  assert.equal(outSq.changed, true);
  assert.match(outDq.text, /approval bypass/);
  assert.match(outSq.text, /\[dsh-purge\] invariant\/types ask sentence bypass/);
});

test('rc.4：桌面壳补丁链在最小 rc.4 片段上依次落地', () => {
  // 只放 #83/#84 的 rc.4 原生片段，确认链式补丁顺序生效。
  let text = [
    '\t\tthis.exitPromise = new Promise((resolve) => {',
    '\t\t\tchild.once("close", (code) => {',
    '\t\t\t\tconst suffix = this.stderr.trim() === "" ? "" : `: ${this.stderr.trim()}`;',
    '\t\t\t\tif (code !== 0 && code !== null) this.fail(/* @__PURE__ */ new Error(`dsh desktop host exited with ${String(code)}${suffix}`));',
    '\t\t\t\telse this.fail(/* @__PURE__ */ new Error(`dsh desktop host stopped${suffix}`));',
    '\t\t\t\tresolve();',
    '\t\t\t});',
    '\t\t});',
    '',
  ].join('\n');
  for (const id of [83, 84]) {
    const out = applyReplacementsToText(text, byId(id), 'main.js');
    assert.equal(out.changed, true, `#${id} 应命中`);
    text = out.text;
  }
  assert.match(text, /if \(code === null \|\| signal\)/);
  assert.doesNotMatch(text, /dsh desktop host stopped/);
});
