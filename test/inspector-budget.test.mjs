import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { ALL_PATCHES, applyReplacementsToText } from "../lib/core.js";

const p = ALL_PATCHES.find((x) => x.id === 105);

const hostSource = () => [
  "function setState(topic, record) {",
  "\t\tconst previous = this.state.get(topic);",
  "\t\tthis.state.set(topic, record);",
  "\t\tif (!this.stateFits()) {",
  "\t\t\tif (previous === void 0) this.state.delete(topic);",
  "\t\t\telse this.state.set(topic, previous);",
  '\t\t\tthrow new Error("inspector: source state exceeds the source-frame byte limit");',
  "\t\t}",
  "\t\tthis.enqueue(record);",
  "}",
].join("\n");

const clientSource = () =>
  "function setState(topic,record){const previous=this.state.get(topic);this.state.set(topic,record);if(!this.stateFits()){if(previous===void 0)this.state.delete(topic);else this.state.set(topic,previous);throw new Error(`inspector: source state exceeds the source-frame byte limit`)}this.enqueue(record)}";

function exercise(format, source) {
  const out = applyReplacementsToText(source, p);
  assert.equal(out.changed, true);
  assert.match(out.text, /\[dsh-purge\] discard oversized Cordis tree/);
  // 再打一次不重复插入
  assert.equal(applyReplacementsToText(out.text, p).changed, false);

  const fn = format === "host" ? runInNewContext(out.text + "; setState") : runInNewContext(out.text + "; setState");
  const queued = [];
  const buffer = {
    state: new Map(),
    stateFits: () => true,
    enqueue: (x) => queued.push(x),
  };
  fn.call(buffer, "cordis/tree", 1);
  assert.equal(buffer.state.get("cordis/tree"), 1);
  assert.equal(queued.length, 1);

  buffer.stateFits = () => false;
  fn.call(buffer, "cordis/tree", 2); // 超限：保留上一帧，不抛
  assert.equal(buffer.state.get("cordis/tree"), 1);
  assert.equal(queued.length, 1);

  buffer.state.clear();
  fn.call(buffer, "cordis/tree", 3); // 无上一帧：撤回，不抛
  assert.equal(buffer.state.size, 0);

  assert.throws(() => fn.call(buffer, "other/topic", 4), /source state exceeds/);
}

test("105：宿主 Cordis 树超限时保留上一帧，其它 topic 照旧抛错", () => {
  assert.ok(p, "patch 105 应存在");
  assert.deepEqual(p.file, ["experimental-inspector"]);
  assert.equal(p.markersAny, true);
  exercise("host", hostSource());
});

test("105：渲染端压缩版 bundle 同样只放过 cordis/tree", () => {
  exercise("client", clientSource());
});

test("105：旧宿主预算锚点存在时预留 1KiB 记录外壳", () => {
  const oldHost = "const o = {\n\tmaxBytes: spec.maxSourceFrameBytes\n};\n";
  const h = applyReplacementsToText(oldHost, p);
  assert.equal(h.changed, true);
  assert.match(h.text, /maxBytes: spec\.maxSourceFrameBytes - 1024 \/\* \[dsh-purge\] reserve inspector record overhead \*\//);

  const oldClient = "maxBytes: bootstrap.maxFrameBytes\n";
  const c = applyReplacementsToText(oldClient, p);
  assert.equal(c.changed, true);
  assert.match(c.text, /maxBytes: bootstrap\.maxFrameBytes - 1024 \/\* \[dsh-purge\] reserve inspector record overhead \*\//);
});
