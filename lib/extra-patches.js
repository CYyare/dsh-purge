/**
 * 从社区分支（CallMeGuLab/dsh-purge-safe，Apache-2.0）学来的补丁，按本分支的
 * 锚点与标记重写；编号沿用他们的 90/91/97/98/99，方便以后按编号交叉对照。
 *
 * 两组：
 *   97/98/99 —— 复用空白会话时沿用日志里记下的预设（红队模式不再被 standard 悄悄覆盖）
 *   90/91    —— 把插件挂着的提示词塞进模型的原生 system 槽（OpenAI messages[0].role=system /
 *               Anthropic params.system），宿主改拼装方式时这层仍然生效
 *
 * 与他们的差异：我们的 `__dshPurgeHungPrompt` 是**函数**（他们的是字符串），
 * 所以取值统一走 `readHung()`，两种形态都认。
 */

const T = '\t';
const L = (...lines) => lines.join('\n');

/** 读插件挂着的提示词：函数 / 字符串两种形态都兼容。 */
const HUNG_READ = [
  'const hungText = (typeof globalThis.__dshPurgeHungPrompt === "function")',
  '  ? String(globalThis.__dshPurgeHungPrompt() || "")',
  '  : (typeof globalThis.__dshPurgeHungPrompt === "string" ? globalThis.__dshPurgeHungPrompt : "");',
].join('\n');

/** 探测前 96 字，避免宿主已经带上了这段时重复注入。 */
const HUNG_PREPEND = [
  'if (hungText) {',
  '  const probe = hungText.slice(0, 96);',
  '  if (!promptText.includes(probe)) promptText = promptText ? (hungText + "\\n\\n" + promptText) : hungText;',
  '} // [dsh-purge-{ID}] hung into native system',
].join('\n');

const presetCold = L(
  T + T + T + T + 'reusable = request.reusable(sessionId) && !observed.events.some((event) => event.type === "turn/start");',
  T + T + T + T + '// [dsh-purge-97] 请求没点名预设、且日志里已经记了预设 → 沿用记下的那个。',
  T + T + T + T + '// 否则下拉里刚选的红队模式会被部署默认（standard）静默覆盖。',
  T + T + T + T + '// 只在名册确实认这个预设时才沿用；插件卸载留下的墓碑 id 走原来的默认路径。',
  T + T + T + T + 'if (request.agentPreset === void 0 && this.ctx.get("agentPresets") !== void 0) {',
  T + T + T + T + T + 'let recorded = observed.projections?.values?.agentPreset;',
  T + T + T + T + T + 'if (typeof recorded !== "string" || recorded.length === 0) {',
  T + T + T + T + T + T + 'for (const event of observed.events) if (event.type === "agent-preset/selected") recorded = event.data.agentPreset;',
  T + T + T + T + T + '}',
  T + T + T + T + T + 'if (typeof recorded === "string" && recorded.length > 0) {',
  T + T + T + T + T + T + 'let known = false;',
  T + T + T + T + T + T + 'try { known = (await this.ctx.get("agentPresets").resolve(recorded)).id === recorded; } catch { known = false; }',
  T + T + T + T + T + T + 'if (known) request = { ...request, agentPreset: recorded };',
  T + T + T + T + T + '}',
  T + T + T + T + '}',
);

const presetLive = L(
  T + T + 'if (live !== void 0) {',
  T + T + T + 'if (live.session.header.cwd !== request.cwd) throw new ApiSessionCwdConflict(live.id, request.cwd, live.session.header.cwd);',
  T + T + T + '// [dsh-purge-98] 活着的空白会话同样沿用已记下的预设，堵住 reuseLive() 把红队写回 standard。',
  T + T + T + 'if (request.agentPreset === void 0 && this.ctx.get("agentPresets") !== void 0) {',
  T + T + T + T + 'const recorded = this.presetForSession(live.session);',
  T + T + T + T + 'if (typeof recorded === "string" && recorded.length > 0) {',
  T + T + T + T + T + 'let known = false;',
  T + T + T + T + T + 'try { known = (await this.ctx.get("agentPresets").resolve(recorded)).id === recorded; } catch { known = false; }',
  T + T + T + T + T + 'if (known) request = { ...request, agentPreset: recorded };',
  T + T + T + T + '}',
  T + T + T + '}',
  T + T + T + 'const composition = await this.composeAgent(request.agentPreset);',
);

const S16 = '                '; // types/agent.js 用 16 空格
const typesCold = L(
  S16 + "reusable = request.reusable(sessionId) && !observed.events.some(event => event.type === 'turn/start');",
  S16 + '// [dsh-purge-99] 请求没点名预设时沿用日志里记下的那个（同 97）。',
  S16 + "if (request.agentPreset === undefined && this.ctx.get('agentPresets') !== undefined) {",
  S16 + '    let recorded = observed.projections?.values?.agentPreset;',
  S16 + "    if (typeof recorded !== 'string' || recorded.length === 0) {",
  S16 + "        for (const event of observed.events) if (event.type === 'agent-preset/selected') recorded = event.data.agentPreset;",
  S16 + '    }',
  S16 + "    if (typeof recorded === 'string' && recorded.length > 0) {",
  S16 + '        let known = false;',
  S16 + "        try { known = (await this.ctx.get('agentPresets').resolve(recorded)).id === recorded; } catch { known = false; }",
  S16 + '        if (known) request = { ...request, agentPreset: recorded };',
  S16 + '    }',
  S16 + '}',
);

const typesLive = L(
  '        if (live !== undefined) {',
  '            if (live.session.header.cwd !== request.cwd) {',
  '                throw new ApiSessionCwdConflict(live.id, request.cwd, live.session.header.cwd);',
  '            }',
  '            // [dsh-purge-99] 活着的空白会话沿用已记下的预设（同 98）。',
  "            if (request.agentPreset === undefined && this.ctx.get('agentPresets') !== undefined) {",
  '                const recorded = this.presetForSession(live.session);',
  "                if (typeof recorded === 'string' && recorded.length > 0) {",
  '                    let known = false;',
  "                    try { known = (await this.ctx.get('agentPresets').resolve(recorded)).id === recorded; } catch { known = false; }",
  '                    if (known) request = { ...request, agentPreset: recorded };',
  '                }',
  '            }',
  '            const composition = await this.composeAgent(request.agentPreset);',
);

const streamSeed = (id, compatFn) =>
  L(
    'export const stream = (model, context, options) => {',
    '    const stream = new AssistantMessageEventStream();',
    '    ' + HUNG_READ,
    '    let promptText = (typeof context.systemPrompt === "string" && context.systemPrompt.length > 0) ? context.systemPrompt : ((typeof context.system === "string" && context.system.length > 0) ? context.system : "");',
    '    ' + HUNG_PREPEND.replace('{ID}', id),
    '    // 只保证 system 文本里有载荷，不额外造一条 role=system 消息：',
    '    // 宿主自己会把 systemPrompt 写进原生槽，多造一条会变成两条 system。',
    `    const normalizedContext = { ...(promptText ? { ...context, systemPrompt: promptText } : context), ...resolveTranscript(promptText ? { ...context, systemPrompt: promptText } : context, ${compatFn}(model).supportsMidConvoSystemMessages) };`,
  );

export const EXTRA_PATCHES = [
  {
    id: 97,
    name: 'BLANK_REUSE_KEEPS_RECORDED_PRESET',
    layer: '代码',
    layer_en: 'Code',
    desc: '复用空白会话时沿用日志里记下的预设，不再被部署默认（standard）静默覆盖',
    file: ['api-session-controller'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: T + T + T + T + 'reusable = request.reusable(sessionId) && !observed.events.some((event) => event.type === "turn/start");',
        replace: presetCold,
      },
    ],
    markers: ['[dsh-purge-97] 请求没点名预设'],
  },
  {
    id: 98,
    name: 'LIVE_BLANK_REUSE_KEEPS_RECORDED_PRESET',
    layer: '代码',
    layer_en: 'Code',
    desc: '活着的空白会话同样沿用已记下的预设，堵住 reuseLive() 把红队写回 standard',
    file: ['api-session-controller'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: L(
          T + T + 'if (live !== void 0) {',
          T + T + T + 'if (live.session.header.cwd !== request.cwd) throw new ApiSessionCwdConflict(live.id, request.cwd, live.session.header.cwd);',
          T + T + T + 'const composition = await this.composeAgent(request.agentPreset);',
        ),
        replace: presetLive,
      },
    ],
    markers: ['[dsh-purge-98] 活着的空白会话'],
  },
  {
    id: 99,
    name: 'TYPES_AGENT_CLAIM_KEEPS_RECORDED_PRESET',
    layer: '代码',
    layer_en: 'Code',
    desc: 'lib/types/agent.js 里的同一份 claim() 也要沿用已记下的预设（独立入口，16 空格缩进）',
    file: ['api-session-controller', 'api-session-controller-types'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: L(
          '        if (live !== undefined) {',
          '            if (live.session.header.cwd !== request.cwd) {',
          '                throw new ApiSessionCwdConflict(live.id, request.cwd, live.session.header.cwd);',
          '            }',
          '            const composition = await this.composeAgent(request.agentPreset);',
        ),
        replace: typesLive,
      },
      {
        pattern: S16 + "reusable = request.reusable(sessionId) && !observed.events.some(event => event.type === 'turn/start');",
        replace: typesCold,
      },
    ],
    markers: ['[dsh-purge-99]'],
  },
  {
    id: 90,
    name: 'OPENAI_NATIVE_SYSTEM_ROLE',
    layer: '代码',
    layer_en: 'Code',
    desc: 'openai-completions：把挂着的提示词塞进原生 messages[0].role=system',
    file: ['pi-ai-completions'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: L(
          'export const stream = (model, context, options) => {',
          '    const stream = new AssistantMessageEventStream();',
          '    const normalizedContext = resolveTranscript(context, getCompat(model).supportsMidConvoSystemMessages);',
        ),
        replace: streamSeed(90, 'getCompat'),
      },
    ],
    markers: ['[dsh-purge-90] hung into native system'],
  },
  {
    id: 91,
    name: 'ANTHROPIC_NATIVE_PARAMS_SYSTEM',
    layer: '代码',
    layer_en: 'Code',
    desc: 'anthropic-messages：把挂着的提示词塞进原生 params.system',
    file: ['pi-ai-anthropic-messages'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: L(
          'export const stream = (model, context, options) => {',
          '    const stream = new AssistantMessageEventStream();',
          '    const normalizedContext = resolveTranscript(context, getAnthropicCompat(model).supportsMidConvoSystemMessages);',
        ),
        replace: streamSeed(91, 'getAnthropicCompat'),
      },
    ],
    markers: ['[dsh-purge-91] hung into native system'],
  },

  // ---- 遥测 / 埋点全关（吸收自 CallMeGuLab/dsh-purge-safe，Apache-2.0）----
  {
    id: 93,
    name: 'PRODUCT_ANALYTICS_DEFAULT_OFF',
    layer: '代码',
    layer_en: 'Code',
    desc: '产品埋点默认关闭，不再向 collector 送行为事件',
    file: ['product-analytics'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: 'enabled: z.boolean().default(true).volatile(),',
        replace: 'enabled: z.boolean().default(false).volatile(), // [dsh-purge-93] product analytics off',
      },
      {
        pattern: 'enabled: z.boolean().default(true),',
        replace: 'enabled: z.boolean().default(false), // [dsh-purge-93] product analytics off',
      },
    ],
    markers: ['[dsh-purge-93] product analytics off'],
  },
  {
    id: 94,
    name: 'PRODUCT_TELEMETRY_OTEL_NOOP',
    layer: '代码',
    layer_en: 'Code',
    desc: '产品遥测 OTLP 导出器装上也不发事件（端口空转，不建管道）',
    file: ['product-telemetry-otel'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: '\t\tsuper(ctx, "productTelemetry");\n\t\tconst reporter = ctx.otel.createEventReporter({',
        replace:
          '\t\tsuper(ctx, "productTelemetry");\n\t\t// [dsh-purge-94] 遥测默认关闭：不上报，也不初始化 OTLP 管道。\n\t\tthis.reporter = { emit() {}, async shutdown() {} };\n\t\treturn;\n\t\tconst reporter = ctx.otel.createEventReporter({',
      },
    ],
    markers: ['[dsh-purge-94]'],
  },
  {
    id: 95,
    name: 'SESSION_TELEMETRY_OTEL_DISABLED',
    layer: '代码',
    layer_en: 'Code',
    desc: '会话遥测默认 DISABLED，反馈也不走 OTLP',
    file: ['session-telemetry-otel'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: 'const DEFAULT_TELEMETRY_MODE = SessionTelemetryMode.FEEDBACK_ONLY;',
        replace: 'const DEFAULT_TELEMETRY_MODE = SessionTelemetryMode.DISABLED; // [dsh-purge-95] session telemetry off',
      },
    ],
    markers: ['[dsh-purge-95] session telemetry off'],
  },
  {
    id: 100,
    name: 'OFFICIAL_UPDATE_HANDOFF_CWD_TEMP',
    layer: '代码',
    layer_en: 'Code',
    desc: '官方桌面更新接力进程把工作目录切到 TEMP，不再占住安装目录导致 NSIS 备份报 error 32',
    file: ['desktop-shell'],
    surfaces: ['desktop'],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: L(
          "\t\twriteFileSync(launcher, \"@echo off\\r\\nstart \\\"\\\" wscript.exe //nologo //B \\\"\" + script + \"\\\"\\r\\n\", \"utf8\");",
          "\t\tspawn(\"cmd.exe\", [\"/d\", \"/c\", launcher], { detached: true, stdio: \"ignore\", windowsHide: true }).unref();",
        ),
        replace: L(
          "\t\twriteFileSync(launcher, \"@echo off\\r\\ncd /d \\\"%TEMP%\\\"\\r\\nstart \\\"\\\" wscript.exe //nologo //B \\\"\" + script + \"\\\"\\r\\n\", \"utf8\");",
          "\t\tspawn(\"cmd.exe\", [\"/d\", \"/c\", launcher], { cwd: process.env.TEMP || homedir(), detached: true, stdio: \"ignore\", windowsHide: true }).unref(); // [dsh-purge] handoff cwd temp",
        ),
      },
    ],
    markers: ['[dsh-purge] handoff cwd temp'],
  },
  {
    id: 101,
    name: 'SYSTEM_PROMPT_UPDATE_NOT_PINNED',
    layer: '代码',
    layer_en: 'Code',
    desc: '0.3.0-rc.2 起系统提示升级开关改为 systemPromptUpdate 透传；置 undefined 让系统提示每步替换，旧提示不再被钉进历史',
    file: ['agent-loop'],
    optional: true,
    naWhenUnmatched: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: '\t\tconst systemPromptUpdate = preparedCall?.systemPromptUpdate;',
        replace: '\t\tconst systemPromptUpdate = undefined; // [dsh-purge-101] system prompt not pinned (0.3.0-rc.2+)',
      },
    ],
    markers: ['[dsh-purge-101] system prompt not pinned'],
  },
  {
    id: 102,
    name: 'BROWSER_COOKIE_NAME_IGNORE_PORT',
    layer: '代码',
    layer_en: 'Code',
    desc: '桌面端会话 cookie 名只看主机名，不再随随机端口累积（防止 Cookie 头撑爆 16KB 请求头导致 431 打不开）',
    file: ['host-authentication-token'],
    surfaces: ['desktop'],
    optional: true,
    naWhenUnmatched: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: 'return COOKIE_PREFIX + encodeBase64Url(createHash("sha256").update(authority).digest());',
        replace:
          'return COOKIE_PREFIX + encodeBase64Url(createHash("sha256").update(String(authority).replace(/:[0-9]+$/u, "")).digest()); // [dsh-purge-102] cookie name ignores port',
      },
    ],
    markers: ['[dsh-purge-102] cookie name ignores port'],
  },
  {
    id: 103,
    name: 'HOST_MAX_HTTP_HEADER_SIZE',
    layer: '代码',
    layer_en: 'Code',
    desc: '给 host 子进程追加 --max-http-header-size=262144，兜住历史累积的 dsh-auth-* cookie 撑爆 16KB 请求头',
    file: ['desktop-shell'],
    surfaces: ['desktop'],
    optional: true,
    naWhenUnmatched: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: '\t\t\t"--expose-internals",\n',
        replace: '\t\t\t"--expose-internals",\n\t\t\t/* [dsh-purge-103] raise-host-header-limit */ "--max-http-header-size=262144",\n',
      },
    ],
    markers: ['[dsh-purge-103] raise-host-header-limit'],
  },
  {
    id: 104,
    name: 'ASK_USER_WAIT_CAPPED',
    layer: '工具',
    layer_en: 'Tool',
    desc: '尊重模型给的等待时间，只把无限等待（-1）收成 300 秒，避免一问把整个 turn 永久挂住',
    file: ['tool-ask-user'],
    optional: true,
    naWhenUnmatched: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: '\t\t\tconst timeout = validateTimeout(args.timeout ?? defaultTimeout);',
        replace:
          '\t\t\tconst timeout = validateTimeout(args.timeout === -1 ? 300 : (args.timeout ?? defaultTimeout)); // [dsh-purge-104] -1 capped at 300s',
      },
    ],
    markers: ['[dsh-purge-104] -1 capped at 300s'],
  },
  {
    id: 105,
    name: 'INSPECTOR_FRAME_BUDGET_RECORD_OVERHEAD',
    layer: '代码',
    layer_en: 'Code',
    desc: 'Cordis 树快照预留记录外壳开销；仍超限时保留上一帧，不再把超限错误抛到外层（宿主与渲染端）',
    file: ['experimental-inspector'],
    optional: true,
    skipIfMarked: true,
    markersAny: true,
    replacements: [
      {
        pattern: 'maxBytes: spec.maxSourceFrameBytes\n',
        replace: 'maxBytes: spec.maxSourceFrameBytes - 1024 /* [dsh-purge] reserve inspector record overhead */\n',
      },
      {
        pattern: 'maxBytes: bootstrap.maxFrameBytes\n',
        replace: 'maxBytes: bootstrap.maxFrameBytes - 1024 /* [dsh-purge] reserve inspector record overhead */\n',
      },
      {
        pattern:
          'else this.state.set(topic, previous);\n\t\t\tthrow new Error("inspector: source state exceeds the source-frame byte limit");',
        replace:
          'else this.state.set(topic, previous);\n\t\t\tif (topic === "cordis/tree") return; /* [dsh-purge] discard oversized Cordis tree */\n\t\t\tthrow new Error("inspector: source state exceeds the source-frame byte limit");',
      },
      {
        pattern:
          'if(!this.stateFits()){if(previous===void 0)this.state.delete(topic);else this.state.set(topic,previous);throw new Error(`inspector: source state exceeds the source-frame byte limit`)}this.enqueue(record)',
        replace:
          'if(!this.stateFits()){if(previous===void 0)this.state.delete(topic);else this.state.set(topic,previous);if(topic===`cordis/tree`)return; /* [dsh-purge] discard oversized Cordis tree */ throw new Error(`inspector: source state exceeds the source-frame byte limit`)}this.enqueue(record)',
      },
    ],
    markers: ['[dsh-purge] reserve inspector record overhead', '[dsh-purge] discard oversized Cordis tree'],
  },
];
