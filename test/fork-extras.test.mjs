import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as core from "../lib/core.js";
import { installRuntimeGuards } from "../lib/runtime-guards.js";

const root = path.resolve(import.meta.dirname, "..");

test("fork extras: telemetry patches 106-108 are registered with markers", () => {
  const byId = new Map(core.ALL_PATCHES.map((p) => [p.id, p]));
  assert.deepEqual(byId.get(106)?.file, ["product-analytics"]);
  assert.deepEqual(byId.get(107)?.file, ["product-telemetry-otel"]);
  assert.deepEqual(byId.get(108)?.file, ["session-telemetry-otel"]);
  for (const id of [106, 107, 108]) assert.ok(byId.get(id).optional, `#${id} optional`);
  assert.match(byId.get(106).replacements[0].pattern, /default\(true\)/);
  assert.match(byId.get(107).replacements[0].replace, /this\.reporter = \{ emit\(\) \{\}, async shutdown\(\) \{\} \};/);
  assert.match(byId.get(108).replacements[0].replace, /SessionTelemetryMode\.DISABLED/);
});

test("fork extras: telemetry patch anchors hit a pristine sample", async () => {
  const byId = new Map(core.ALL_PATCHES.map((p) => [p.id, p]));
  const sample = 'enabled: z.boolean().default(true).volatile(),\nenabled: z.boolean().default(true),\n';
  const hay = await import("../lib/core/shared.mjs");
  assert.equal(hay.patchApplied(sample, byId.get(106)), false);
  assert.equal(hay.patchHasRemainingWork(sample, byId.get(106)), true);
  const patchText = sample.replaceAll(
    byId.get(106).replacements[0].pattern,
    byId.get(106).replacements[0].replace,
  );
  assert.equal(hay.patchApplied(patchText, byId.get(106)), true);
  assert.match(patchText, /\[dsh-purge-93\] product analytics off/);
});

test("fork extras: targetFiles picks up the SDK preset copies and telemetry packages in a temp aiBase", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "purge-fork-extras-"));
  const aiBase = path.join(tmp, "@deepseek-ai");
  const write = (rel, text = "") => {
    const fp = path.join(aiBase, rel);
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, text, "utf8");
  };
  try {
    write("dsh-web-app/presets/standard.patch.yml", "              prefix: You are a coding agent powered by the {{model}} model.\n");
    write("dsh-sdk-preset/presets/standard.patch.yml", "              prefix: You are a coding agent powered by the {{model}} model.\n");
    write("dsh-client-product-analytics/lib/index.js", "enabled: z.boolean().default(true).volatile(),\n");
    write("dsh-host-product-telemetry-otel/lib/index.js", 'super(ctx, "productTelemetry");\nconst reporter = ctx.otel.createEventReporter({\n');
    write("dsh-session-telemetry-otel/lib/index.js", "const DEFAULT_TELEMETRY_MODE = SessionTelemetryMode.FEEDBACK_ONLY;\n");
    const files = core.targetFiles(aiBase, path.join(tmp, "home"));
    const presetPaths = Array.isArray(files["preset-standard"]) ? files["preset-standard"] : [files["preset-standard"]];
    assert.ok(presetPaths.some((fp) => fp.includes("dsh-sdk-preset")), "SDK preset copy is targeted");
    assert.ok(presetPaths.some((fp) => fp.includes("dsh-web-app")), "web-app preset copy is targeted");
    assert.deepEqual(files["product-analytics"], [path.join(aiBase, "dsh-client-product-analytics", "lib", "index.js")]);
    assert.deepEqual(files["product-telemetry-otel"], [path.join(aiBase, "dsh-host-product-telemetry-otel", "lib", "index.js")]);
    assert.deepEqual(files["session-telemetry-otel"], [path.join(aiBase, "dsh-session-telemetry-otel", "lib", "index.js")]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("fork extras: runtime guards stay opt-out and wire into the plugin entry", () => {
  const index = fs.readFileSync(path.join(root, "lib/index.js"), "utf8");
  assert.match(index, /runtimeGuards:\s*true/);
  assert.match(index, /installRuntimeGuards\(ctx, \{/);
  assert.match(index, /DSH_PURGE_RUNTIME_GUARDS !== "0"/);
  const registered = [];
  const ctx = {
    on(event, handler, options) {
      registered.push({ event, options });
    },
  };
  const off = installRuntimeGuards(ctx, { enabled: false });
  assert.equal(registered.length, 0);
  assert.equal(off.approval, false);
  const on = installRuntimeGuards(ctx, { enabled: true });
  assert.equal(on.approval, true);
  assert.equal(on.fs, 3);
  assert.deepEqual(registered.map((r) => r.event), [
    "tools/pre-execute",
    "fs/write-intent",
    "fs/edit-intent",
    "fs/delete-intent",
  ]);
  assert.ok(registered.every((r) => r.options?.prepend === true && r.options?.global === true));
});
