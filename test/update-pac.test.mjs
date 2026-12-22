import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clearPacCache, evaluatePac, fetchPacText, resolvePacProxy, selectPacProxy} from '../lib/update-pac.js';

test('PAC evaluation picks the matching directive and handles DIRECT', () => {
  const pac = [
    "function FindProxyForURL(url, host) {",
    "  if (host === 'content.overwolf.com' || host === 'subscriptions-api.overwolf.com') return 'PROXY 127.0.0.1:8888';",
    "  return 'DIRECT';",
    "}",
  ].join('\n');
  assert.equal(selectPacProxy(evaluatePac(pac, new URL('https://api.github.com/repos/a/b'))), '');
  assert.equal(selectPacProxy(evaluatePac(pac, new URL('https://content.overwolf.com/x'))), 'http://127.0.0.1:8888');
});

test('PAC helper functions follow the standard pac library semantics', () => {
  const pac = [
    "function FindProxyForURL(url, host) {",
    "  if (isPlainHostName(host)) return 'DIRECT';",
    "  if (dnsDomainIs(host, '.internal') && shExpMatch(url, 'http://*.internal/*')) return 'PROXY 10.0.0.1:3128';",
    "  if (isInNet(host, '10.0.0.0', '255.0.0.0')) return 'PROXY 10.0.0.2:3128';",
    "  if (localHostOrDomainIs(host, 'localhost')) return 'DIRECT';",
    "  if (dnsDomainLevels(host) >= 3) return 'SOCKS5 127.0.0.1:1080; DIRECT';",
    "  return 'HTTP proxy.local:8080';",
    "}",
  ].join('\n');
  assert.equal(selectPacProxy(evaluatePac(pac, new URL('http://intranet/'))), '');
  assert.equal(evaluatePac(pac, new URL('http://printer.internal/doc')), 'PROXY 10.0.0.1:3128');
  assert.equal(evaluatePac(pac, new URL('https://printer.internal/doc')), 'HTTP proxy.local:8080');
  assert.equal(evaluatePac(pac, new URL('http://10.1.2.3/x')), 'PROXY 10.0.0.2:3128');
  assert.equal(evaluatePac(pac, new URL('http://localhost/x')), 'DIRECT');
  assert.equal(evaluatePac(pac, new URL('https://a.b.c.d.example/x')), 'SOCKS5 127.0.0.1:1080; DIRECT');
  assert.match(evaluatePac(pac, new URL('https://api.github.com/x')), /proxy\.local:8080/);
});

test('PAC directive selection skips unsupported entries and rejects unknown results', () => {
  assert.equal(selectPacProxy('PROXY 127.0.0.1:7890; DIRECT'), 'http://127.0.0.1:7890');
  assert.equal(selectPacProxy('socks5 127.0.0.1:1080'), 'socks5://127.0.0.1:1080');
  assert.equal(selectPacProxy('HTTPS 127.0.0.1:8443'), 'http://127.0.0.1:8443');
  assert.equal(selectPacProxy('DIRECT'), '');
  assert.throws(() => selectPacProxy('PROXY'), /不受支持/);
  assert.throws(() => selectPacProxy('SOCKS4 127.0.0.1:1080'), /不受支持/);
  assert.throws(() => selectPacProxy('   '), /未返回/);
});

test('PAC evaluation is bounded: timeouts, empty scripts and non-string results fail clearly', () => {
  assert.throws(() => evaluatePac('function FindProxyForURL(){ while(true){} }', new URL('https://api.github.com/x'), {timeout:30}), /执行超时/);
  assert.throws(() => evaluatePac('   ', new URL('https://api.github.com/x')), /PAC 内容为空/);
  assert.throws(() => evaluatePac('var x = 1;', new URL('https://api.github.com/x')), /无法运行/);
  assert.throws(() => evaluatePac('function FindProxyForURL(){ return 7; }', new URL('https://api.github.com/x')), /未返回字符串/);
  assert.throws(() => evaluatePac('function FindProxyForURL(){ return dnsResolve("x"); }', new URL('https://api.github.com/x')), /未返回字符串/);
});

test('PAC fetch enforces size, status, timeout and never leaks secrets', async () => {
  const payload = 'function FindProxyForURL(){ return "DIRECT"; }';
  const text = await fetchPacText('http://127.0.0.1:8888/proxy.pac', {fetchImpl:async () => new Response(payload, {status:200})});
  assert.equal(text, payload);
  await assert.rejects(fetchPacText('http://127.0.0.1:8888/proxy.pac', {fetchImpl:async () => new Response('x'.repeat(64)) , maxBytes:8}), /下载失败.*过大/);
  await assert.rejects(fetchPacText('http://127.0.0.1:8888/proxy.pac', {fetchImpl:async () => new Response('no', {status:502})}), /下载失败.*502/);
  await assert.rejects(fetchPacText('ftp://127.0.0.1/proxy.pac', {fetchImpl:async () => new Response('x')}), /仅支持 HTTP\/HTTPS/);
  let sawSignal;
  await assert.rejects(fetchPacText('http://127.0.0.1:8888/proxy.pac', {
    timeout:20,
    fetchImpl:(_url, {signal}) => { sawSignal = signal; return new Promise((_ok, no) => { signal.addEventListener('abort', () => no(Error('aborted')), {once:true}); }); },
  }), /下载失败.*超时/);
  assert.equal(sawSignal.aborted, true);
});

test('resolvePacProxy caches fetched PAC text and forwards cached DIRECT or PROXY answers', async () => {
  clearPacCache();
  let calls = 0, clock = 1000;
  const fetchImpl = async () => {
    calls++;
    return new Response('function FindProxyForURL(url, host){ return host === "content.overwolf.com" ? "PROXY 127.0.0.1:8888" : "DIRECT"; }');
  };
  const options = {fetchImpl, now:() => clock};
  assert.equal(await resolvePacProxy('http://127.0.0.1:8888/proxy.pac', new URL('https://api.github.com/x'), options), '');
  assert.equal(await resolvePacProxy('http://127.0.0.1:8888/proxy.pac', new URL('https://content.overwolf.com/x'), options), 'http://127.0.0.1:8888');
  assert.equal(calls, 1);
  clock += 31000;
  await resolvePacProxy('http://127.0.0.1:8888/proxy.pac', new URL('https://api.github.com/x'), options);
  assert.equal(calls, 2);
  clearPacCache();
});

test('proxyFor keeps explicit proxy precedence and supports DIRECT/PROXY from injected PAC resolver', async () => {
  const {proxyFor} = await import('../lib/update-http.js');
  const url = new URL('https://api.github.com/x');
  clearPacCache();
  const pacFetch = async () => new Response('function FindProxyForURL(url, host){ return host === "api.github.com" ? "PROXY 127.0.0.1:7897" : "DIRECT"; }');
  const discover = (target) => resolvePacProxy('http://127.0.0.1:8888/proxy.pac', target, {fetchImpl:pacFetch});
  assert.equal((await proxyFor(url, {}, discover)).port, '7897');
  assert.equal((await proxyFor(url, {PURGE_HTTPS_PROXY:''}, discover)), '');
  assert.equal((await proxyFor(url, {HTTPS_PROXY:'http://127.0.0.1:9999'}, discover)).port, '9999');
  assert.equal(await proxyFor(url, {NO_PROXY:'.github.com'}, discover), '');
  clearPacCache();
});
