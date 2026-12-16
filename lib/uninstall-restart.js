import fs from "node:fs";
import net from "node:net";
import { spawn } from "node:child_process";

const encoded = process.env.DSH_PURGE_RESTART;
if (!encoded) process.exit(1);

let info;
try {
  info = JSON.parse(encoded);
} catch {
  process.exit(1);
}

const port = Number(info.port) || 3080;
const host = typeof info.host === "string" && info.host ? info.host : "127.0.0.1";
const cleanup = Array.isArray(info.cleanup) ? info.cleanup : [];

function spawnEnv() {
  const env = { ...process.env };
  const drop = new Set([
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
  ]);
  for (const key of Object.keys(env)) {
    const up = key.toUpperCase();
    if (drop.has(up) || up.startsWith("DSH_PURGE_")) delete env[key];
  }
  if (!env.DSH_PROFILE) env.DSH_PROFILE = "desktop";
  return env;
}

function portFree() {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port }, () => {
      socket.destroy();
      resolve(false);
    });
    socket.on("error", () => resolve(true));
  });
}

async function waitFree() {
  for (let i = 0; i < 80; i++) {
    if (await portFree()) return true;
    await new Promise((r) => setTimeout(r, 120));
  }
  return false;
}

function rmTree(dir) {
  if (!dir) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 120 });
  } catch {
    // 锁着就留下
  }
}

const ok = await waitFree();
if (!ok) process.exit(1);

for (const dir of cleanup) rmTree(dir);
if (info.helper) {
  try {
    fs.unlinkSync(info.helper);
  } catch {
    // ignore
  }
}

const child = spawn(info.execPath, info.argv, {
  detached: true,
  stdio: "ignore",
  cwd: info.cwd || process.cwd(),
  env: spawnEnv(),
  windowsHide: true,
  shell: false,
});
child.on("error", () => process.exit(1));
child.unref();
await new Promise((r) => setTimeout(r, 400));
process.exit(0);
