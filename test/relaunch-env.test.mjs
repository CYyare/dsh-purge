import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { envForDetachedSpawn } from "../lib/core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("重启/换包路径不把会话注入变量带给新桌面进程", () => {
  const cleaned = envForDetachedSpawn({
    ELECTRON_RUN_AS_NODE: "1",
    DSH_SHELL: "1",
    DSH_SESSION_ID: "s",
    DSH_WEB_URL: "http://127.0.0.1:1",
    DSH_INSTALL_DIR: "x",
    DSH_NODE_EXECUTABLE: "y",
    DSH_PROFILE_DIR: "z",
    DSH_PERMISSION_MODE: "full",
    DSH_PURGE_RESTART: "{}",
    BILLION_CONTEXT_NATIVE: "1",
    DSH_HOME: "h",
    DSH_PROFILE: "desktop",
    PATH: "p",
  });
  for (const k of [
    "ELECTRON_RUN_AS_NODE",
    "DSH_SHELL",
    "DSH_SESSION_ID",
    "DSH_WEB_URL",
    "DSH_INSTALL_DIR",
    "DSH_NODE_EXECUTABLE",
    "DSH_PROFILE_DIR",
    "DSH_PERMISSION_MODE",
    "DSH_PURGE_RESTART",
    "BILLION_CONTEXT_NATIVE",
  ]) {
    assert.equal(k in cleaned, false, k);
  }
  assert.equal(cleaned.DSH_HOME, "h");
  assert.equal(cleaned.DSH_PROFILE, "desktop");
  assert.equal(cleaned.PATH, "p");
});

test("桌面重启与换包脚本都清理会话变量", () => {
  const desktop = read("lib/desktop.js");
  assert.match(desktop, /PURGE_CLEAN_PS/);
  assert.match(desktop, /"  unset " \+ PURGE_ENV_NAMES_SH/);
  assert.match(desktop, /DSH_WEB_URL/);
  const restart = read("lib/restart-desktop.js");
  assert.match(restart, /DSH_RUNTIME_ONLY_VARS/);
  assert.match(restart, /DSH_WEB_URL/);
  const wscript = read("lib/official-update.wscript");
  assert.match(wscript, /DSH_WEB_URL/);
  assert.doesNotMatch(wscript, /Remove\('ELECTRON_RUN_AS_NODE'\)/);
  const uninstall = read("lib/uninstall-restart.js");
  assert.match(uninstall, /DSH_WEB_URL/);
});
