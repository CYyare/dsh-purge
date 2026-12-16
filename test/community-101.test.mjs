import test from "node:test";
import assert from "node:assert/strict";
import { ALL_PATCHES, applyReplacementsToText } from "../lib/core.js";

const byId = (id) => ALL_PATCHES.find((p) => p.id === id);

test("85：把旧的 followup 强制改回原生 steer/followup 分支", () => {
  const p = byId(85);
  assert.equal(p.naWhenUnmatched, true);
  const before = "\t\t\t\t\tagent.followup(message); // [dsh-purge-85] user prompt always next-turn (kill steer→next-step race)\n";
  const out = applyReplacementsToText(before, p);
  assert.equal(out.changed, true);
  assert.match(out.text, /if \(request\.mode === "steer"\) agent\.steer\(message\);/);
  assert.match(out.text, /else agent\.followup\(message\); \/\/ \[dsh-purge-85\] native steer restored/);
});

test("85：从未打过的原版代码不动（naWhenUnmatched 兜底）", () => {
  const p = byId(85);
  const fresh = '\t\t\t\t\tif (request.mode === "steer") agent.steer(message);\n\t\t\t\t\telse agent.followup(message);\n';
  const out = applyReplacementsToText(fresh, p);
  assert.equal(out.changed, false);
  assert.equal(out.text, fresh);
});

test("86：队列 steer 与公共 steer() 都恢复原生行为", () => {
  const p = byId(86);
  assert.equal(p.naWhenUnmatched, true);
  const ctl = "\t\t\t\tagent.followup(message); // [dsh-purge-86] queue steer → next-turn\n";
  const cOut = applyReplacementsToText(ctl, p);
  assert.match(cOut.text, /agent\.steer\(message\); \/\/ \[dsh-purge-86\] native steer restored/);

  const loop = '\tsteer(input) {\n\t\tthis.send(input, "next-step", true); // [dsh-purge-86] steer() stays next-step for send_message\n\t}\n';
  const lOut = applyReplacementsToText(loop, p);
  assert.match(lOut.text, /\[dsh-purge-86\] native steer restored/);
  assert.doesNotMatch(lOut.text, /steer\(\) stays next-step/);
});

test("101：systemPromptUpdate 置 undefined（0.3.0-rc.2+ 不把系统提示钉进历史）", () => {
  const p = byId(101);
  const before = "\t\tconst systemPromptUpdate = preparedCall?.systemPromptUpdate;\n";
  const out = applyReplacementsToText(before, p);
  assert.equal(out.changed, true);
  assert.match(out.text, /const systemPromptUpdate = undefined; \/\/ \[dsh-purge-101\]/);
});

test("102：cookie 名不再包含端口", () => {
  const p = byId(102);
  const before = '\treturn COOKIE_PREFIX + encodeBase64Url(createHash("sha256").update(authority).digest());\n';
  const out = applyReplacementsToText(before, p);
  assert.equal(out.changed, true);
  assert.match(out.text, /replace\(\/:\[0-9\]\+\$\/u, ""\)/);
  assert.match(out.text, /\[dsh-purge-102\]/);
});

test("103：host 子进程加上请求头上限参数", () => {
  const p = byId(103);
  const before = '\t\t\t"--expose-internals",\n';
  const out = applyReplacementsToText(before, p);
  assert.equal(out.changed, true);
  assert.match(out.text, /--max-http-header-size=262144/);
  assert.match(out.text, /\[dsh-purge-103\]/);
});

test("104：ask_user 的 -1 收成 300 秒，其余等待时间照旧", () => {
  const p = byId(104);
  const before = "\t\t\tconst timeout = validateTimeout(args.timeout ?? defaultTimeout);\n";
  const out = applyReplacementsToText(before, p);
  assert.equal(out.changed, true);
  assert.match(out.text, /args\.timeout === -1 \? 300 : \(args\.timeout \?\? defaultTimeout\)/);
  assert.match(out.text, /\[dsh-purge-104\]/);
});
