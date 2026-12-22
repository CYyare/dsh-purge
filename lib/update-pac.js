// Read-only Windows AutoConfigURL (PAC) discovery for update requests.
// Evaluates the PAC script in a sandboxed VM for one target URL, never changes
// the machine's proxy settings, and never sends update credentials to the PAC URL.
import dns from 'node:dns';
import net from 'node:net';
import os from 'node:os';
import vm from 'node:vm';

const MAX_PAC_BYTES = 1024 * 1024;
const PAC_TIMEOUT_MS = 4000;
const PAC_EVAL_TIMEOUT_MS = 1500;
const PAC_CACHE_MS = 30000;
const pacCache = new Map();

const MONTHS = {JAN:0,FEB:1,MAR:2,APR:3,MAY:4,JUN:5,JUL:6,AUG:7,SEP:8,OCT:9,NOV:10,DEC:11};
const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];

function safeMessage(error) {
  return String(error && error.message ? error.message : error).replace(/[\r\n]+/g,' ').slice(0, 160);
}

function monthIndex(value) {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(MONTHS, value.toUpperCase()) ? MONTHS[value.toUpperCase()] : -1;
}

function hostLevels(host) {
  return String(host).split('.').length - 1;
}

function shExpPattern(pattern) {
  return new RegExp('^' + String(pattern).replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*').replace(/\?/g,'.') + '$');
}

function ipv4ToInt(ip) {
  const parts = String(ip).split('.');
  if (parts.length !== 4 || parts.some(p => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return null;
  return parts.reduce((acc,p) => acc * 256 + Number(p), 0);
}

function localAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const entry of list || []) if (entry && entry.family === 'IPv4' && !entry.internal) return entry.address;
  }
  return '127.0.0.1';
}

function stripGmt(args) {
  const list = Array.from(args);
  const gmt = typeof list[list.length - 1] === 'string' && list[list.length - 1].toUpperCase() === 'GMT';
  if (gmt) list.pop();
  return {list, gmt};
}

function clock(gmt) {
  const d = new Date();
  return gmt
    ? {y:d.getUTCFullYear(),mo:d.getUTCMonth(),d:d.getUTCDate(),wd:d.getUTCDay(),h:d.getUTCHours(),mi:d.getUTCMinutes(),s:d.getUTCSeconds()}
    : {y:d.getFullYear(),mo:d.getMonth(),d:d.getDate(),wd:d.getDay(),h:d.getHours(),mi:d.getMinutes(),s:d.getSeconds()};
}

function between(value, a, b, max) {
  if (a <= b) return value >= a && value <= b;
  return value >= a || value <= b;
}

function timeInRange(args) {
  const {list, gmt} = stripGmt(args);
  if (list.some(v => typeof v !== 'number' || !Number.isFinite(v))) return false;
  const now = clock(gmt);
  const seconds = now.h * 3600 + now.mi * 60 + now.s;
  const range = (h1, m1, s1, h2, m2, s2) => {
    const a = h1 * 3600 + m1 * 60 + s1, b = h2 * 3600 + m2 * 60 + s2;
    return between(seconds, a, b, 86400);
  };
  if (list.length === 1) return now.h === list[0];
  if (list.length === 2) return range(list[0], 0, 0, list[1], 0, 0);
  if (list.length === 3) return now.h === list[0] && now.mi === list[1] && now.s === list[2];
  if (list.length === 4) return range(list[0], list[1], 0, list[2], list[3], 0);
  if (list.length === 6) return range(list[0], list[1], list[2], list[3], list[4], list[5]);
  return false;
}

function dateInRange(args) {
  const {list, gmt} = stripGmt(args);
  const now = clock(gmt);
  const isMonth = v => typeof v === 'string';
  const months = list.filter(isMonth).map(monthIndex);
  if (months.some(m => m < 0)) return false;
  const nums = list.filter(v => !isMonth(v));
  if (nums.some(v => typeof v !== 'number' || !Number.isFinite(v))) return false;
  const cur = now.mo * 31 + now.d;
  const md = (m, d) => m * 31 + d;
  if (list.length === 1) {
    if (isMonth(list[0])) return now.mo === months[0];
    return list[0] > 31 ? now.y === list[0] : now.d === list[0];
  }
  if (list.length === 2) {
    if (isMonth(list[0]) && isMonth(list[1])) return between(now.mo, months[0], months[1], 11);
    if (nums.length === 2 && nums[0] <= 31 && nums[1] <= 31) return between(now.d, Math.min(nums[0],nums[1]), Math.max(nums[0],nums[1]), 31);
    if (nums.length === 2) return now.y >= Math.min(nums[0],nums[1]) && now.y <= Math.max(nums[0],nums[1]);
    return false;
  }
  if (list.length === 3 && months.length === 1) {
    const year = nums.find(n => n > 31), day = nums.find((n, i) => n <= 31 && i !== nums.indexOf(year));
    return now.y === year && now.mo === months[0] && now.d === day;
  }
  if (list.length === 4) {
    if (months.length === 2 && nums.length === 2 && nums.every(n => n > 31)) {
      return now.y >= Math.min(nums[0],nums[1]) && now.y <= Math.max(nums[0],nums[1]) && between(now.mo, months[0], months[1], 11);
    }
    if (months.length === 1 && nums.length === 3) {
      return now.mo === months[0] && between(now.d, Math.min(nums[1],nums[2]), Math.max(nums[1],nums[2]), 31);
    }
    const pair = (a, b) => isMonth(a) && !isMonth(b) ? {m:monthIndex(a),d:b} : !isMonth(a) && isMonth(b) ? {m:monthIndex(b),d:a} : null;
    const first = pair(list[0], list[1]), second = pair(list[2], list[3]);
    if (first && second) {
      const a = md(first.m, first.d), b = md(second.m, second.d);
      return a <= b ? cur >= a && cur <= b : cur >= a || cur <= b;
    }
    return false;
  }
  if (list.length === 6 && months.length === 2 && nums.length === 4) {
    const full = (m, rest) => {
      const year = rest.find(n => n > 31);
      const day = rest.find(n => n <= 31);
      if (year === undefined || day === undefined) return null;
      return {m, d:day, y:year};
    };
    let i = 0; const parts = [];
    while (i < list.length) {
      if (isMonth(list[i])) { const step = []; step.push(monthIndex(list[i++])); while (i < list.length && step.length < 3 && !isMonth(list[i])) step.push(list[i++]); parts.push(full(step[0], step.slice(1))); }
      else { const num = []; while (i < list.length && num.length < 3 && !isMonth(list[i])) num.push(list[i++]); if (i < list.length && isMonth(list[i])) { const m = monthIndex(list[i++]); parts.push(full(m, num)); } }
    }
    if (parts.length === 2 && parts[0] && parts[1]) {
      const a = Date.UTC(parts[0].y, parts[0].m, parts[0].d), b = Date.UTC(parts[1].y, parts[1].m, parts[1].d), t = Date.UTC(now.y, now.mo, now.d);
      return a <= b ? t >= a && t <= b : t >= a || t <= b;
    }
  }
  return false;
}

export function createPacSandbox() {
  // DNS helpers are intentionally synchronous-free: hostname-based rules that
  // need DNS are treated as "no match" instead of blocking the event loop.
  return {
    isPlainHostName: host => !String(host).includes('.'),
    dnsDomainIs: (host, domain) => String(host).length >= String(domain).length && String(host).slice(-String(domain).length) === String(domain),
    localHostOrDomainIs: (host, hostdom) => host === hostdom || String(hostdom).startsWith(String(host) + '.'),
    dnsDomainLevels: hostLevels,
    isResolvable: () => false,
    dnsResolve: () => null,
    isInNet: (host, pattern, mask) => {
      const ip = ipv4ToInt(host);
      if (ip === null) return false;
      const netInt = ipv4ToInt(pattern), maskInt = ipv4ToInt(mask);
      if (netInt === null || maskInt === null) return false;
      return (ip & maskInt) === (netInt & maskInt);
    },
    myIpAddress: localAddress,
    shExpMatch: (str, shexp) => {
      try { return shExpPattern(shexp).test(String(str)); } catch { return false; }
    },
    weekdayRange: function () {
      const {list, gmt} = stripGmt(arguments);
      if (!list.length) return false;
      const a = DAYS.indexOf(String(list[0]).toUpperCase()), b = list.length > 1 && typeof list[1] === 'string' ? DAYS.indexOf(String(list[1]).toUpperCase()) : a;
      if (a < 0 || b < 0) return false;
      const wd = clock(gmt).wd;
      return a <= b ? wd >= a && wd <= b : wd >= a || wd <= b;
    },
    timeRange: function () { return timeInRange(arguments); },
    dateRange: function () { return dateInRange(arguments); },
    alert: () => {},
  };
}

export function evaluatePac(text, url, {timeout = PAC_EVAL_TIMEOUT_MS} = {}) {
  const target = url instanceof URL ? url : new URL(String(url));
  if (typeof text !== 'string' || !text.trim()) throw Error('PAC 内容为空');
  if (Buffer.byteLength(text, 'utf8') > MAX_PAC_BYTES) throw Error('PAC 内容过大');
  const context = vm.createContext(createPacSandbox(), {name:'dsh-purge-pac'});
  context.__dshPurgeUrl = target.href;
  context.__dshPurgeHost = target.hostname;
  try {
    new vm.Script(text, {filename:'proxy.pac'}).runInContext(context, {timeout});
    const result = new vm.Script('FindProxyForURL(__dshPurgeUrl, __dshPurgeHost)', {filename:'proxy.pac-call'}).runInContext(context, {timeout});
    if (typeof result !== 'string') throw Error('FindProxyForURL 未返回字符串');
    return result;
  } catch (error) {
    if (error && error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw Error('PAC 脚本执行超时');
    throw Error(`PAC 脚本无法运行：${safeMessage(error)}`);
  }
}

export function selectPacProxy(result) {
  if (typeof result !== 'string' || !result.trim()) throw Error('PAC 未返回代理指令');
  let unsupported = '';
  for (const raw of result.split(';')) {
    const item = raw.trim();
    if (!item) continue;
    if (/^DIRECT$/i.test(item)) return '';
    const match = /^(PROXY|HTTP|HTTPS|SOCKS|SOCKS4|SOCKS5)\s+(\S+)$/i.exec(item);
    if (!match) { unsupported = item.split(/\s+/)[0]; continue; }
    const kind = match[1].toUpperCase();
    if (kind === 'SOCKS4') { unsupported = kind; continue; }
    const protocol = kind.startsWith('SOCKS') ? 'socks5://' : 'http://';
    let parsed;
    try { parsed = new URL(protocol + match[2]); } catch { unsupported = kind; continue; }
    if (!parsed.hostname || !parsed.port) { unsupported = kind; continue; }
    return protocol + parsed.host;
  }
  throw Error(`PAC 返回的代理指令不受支持${unsupported ? '（' + unsupported + '）' : ''}；请为更新请求设置 PURGE_HTTPS_PROXY 或 HTTPS_PROXY`);
}

export async function fetchPacText(pacUrl, {signal, fetchImpl = globalThis.fetch, timeout = PAC_TIMEOUT_MS, maxBytes = MAX_PAC_BYTES} = {}) {
  let parsed;
  try { parsed = new URL(pacUrl); } catch { throw Error('PAC 地址无效'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw Error('PAC 地址仅支持 HTTP/HTTPS');
  if (typeof fetchImpl !== 'function') throw Error('PAC 下载不可用');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  timer.unref?.();
  const forward = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forward, {once:true});
  }
  try {
    const res = await fetchImpl(parsed.href, {method:'GET', redirect:'follow', signal:controller.signal});
    if (!res.ok) throw Error(`HTTP ${res.status}`);
    const declared = Number(res.headers?.get?.('content-length') ?? 0);
    if (declared > maxBytes) throw Error('内容过大');
    if (!res.body) return await res.text();
    let size = 0; const chunks = [];
    for await (const chunk of res.body) {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : Buffer.from(chunk);
      size += buf.length;
      if (size > maxBytes) throw Error('内容过大');
      chunks.push(buf);
    }
    return Buffer.concat(chunks).toString('utf8');
  } catch (error) {
    if (signal?.aborted) throw Error('更新请求超时');
    if (controller.signal.aborted) throw Error('PAC 下载失败（超时）');
    throw Error(`PAC 下载失败（${safeMessage(error)}）`);
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', forward);
  }
}

export async function resolvePacProxy(pacUrl, url, {signal, fetchImpl, timeout = PAC_TIMEOUT_MS, now = Date.now, cache = true} = {}) {
  const target = url instanceof URL ? url : new URL(String(url));
  const key = String(pacUrl);
  let text;
  const cached = cache ? pacCache.get(key) : undefined;
  if (cached && now() - cached.at < PAC_CACHE_MS) text = cached.text;
  if (text === undefined) {
    text = await fetchPacText(key, {signal, fetchImpl, timeout});
    if (cache) {
      pacCache.set(key, {at:now(), text});
      if (pacCache.size > 8) pacCache.delete(pacCache.keys().next().value);
    }
  }
  return selectPacProxy(evaluatePac(text, target));
}

export function clearPacCache() { pacCache.clear(); }
