# CHANGELOG

## 1.9.10-ash — 合并社区上游 1.9.7–1.9.10（2026-12-30）

- 合并 kingcharleslzy-ai/dsh-purge 1.9.7–1.9.10：DSH Desktop 0.4.0-rc.2 / 0.4.1-alpha.1 兼容、会话模式与组件版本校验、预设链接兼容、中断流保留、更新查询与性能改进、完整英文界面及技能/归档恢复修复。
- 保留运行时守卫、遥测默认关闭（#106–#108）、dsh-sdk-preset 覆盖、PAC 更新代理与系统证书校验、悬空 junction 备份保护、`-ash` 版本约定、启动续签版本戳与面板标题版本显示。
- 版本升至 `1.9.10-ash`；同步 `package.json`/`package-lock.json`/README/README.en/AGENTS/INSTALLATION/MAINTENANCE/`release-notes.md`，新增 `docs/releases/1.9.10-ash.md`，重建 `client.js`。

## 1.9.6-ash — 合并社区上游 1.9.6（2026-12-29）

- 合并 kingcharleslzy-ai/dsh-purge 1.9.6 及其后的 #667/#668/#670 修复：Windows 换包确认与就绪回执、桌面维护与预设按会话撤回、桌面默认推理档保存/撤销边界、安装器分段下载校验、桌面自带 Node 选择、可选预设悬空链接容错、拒绝重试中断流放行；并合入 1.9.5「Off 起步 + retry」与首屏「会话容错」分组。
- 保留运行时守卫、遥测默认关闭（#106–#108）、dsh-sdk-preset 覆盖、PAC 更新代理与系统证书校验、悬空 junction 备份保护、`-ash` 版本约定、启动续签版本戳与面板标题版本显示。
- 版本升至 `1.9.6-ash`；同步 `package.json`/`package-lock.json`/README/README.en/AGENTS/INSTALLATION/MAINTENANCE/`release-notes.md`，新增 `docs/releases/1.9.6-ash.md`，重建 `client.js`。
## 1.9.4-ash.1 — 修复版本戳续签与面板状态显示（2026-12-28）

**修复**
- `lib/reapply.js` `verifyBoot`：桌面 Windows 续签 boot-verified 时不再因旧调用方传入 `strict:false` 直接放弃；调用方已全量实检补丁，verifyBoot 再核实解包入口证据后把版本戳续签到当前插件版本。修复升级插件并重启后状态页长期停留「磁盘写入完整 / 暂未确认当前进程已加载补丁」。
- `lib/index.js` `settleInstalledPatches`：启动自检发现宿主补丁完整但版本戳落后时以 `strict:true` 调用 `verifyBoot` 续签，并记录 `boot: host files verified; stamp refreshed`。
- `bin/dsh-purge.js` `--apply`：即使全部补丁已是「已是最新」也调用 `markPatchesApplied()` 续签版本戳。
- `packages/purge-panel/src/components/page.js`：面板标题始终显示插件版本，不再在状态页隐藏。

**测试**
- `test/runtime-evidence.test.mjs` 新增回归：旧版本戳在通过解包入口证据后续签为 boot-verified，入口为 archive_entry 时仍拒绝且保留旧戳。

**版本**
- 版本升至 `1.9.4-ash.1`；同步 `package.json`、`package-lock.json`、README、README.en、AGENTS、INSTALLATION、MAINTENANCE、`release-notes.md`，新增 `docs/releases/1.9.4-ash.1.md`，重建 `client.js`。

## 1.9.4-ash — 合并社区上游 1.9.4（2026-12-28）

- 合并 kingcharleslzy-ai/dsh-purge 1.9.4 的拒绝重试覆盖、重试日志与中断流、热更新与桌面 Web 预设、手机预设与备份互斥修复；保留运行时守卫、遥测默认关闭、SDK 预设覆盖、PAC 更新代理与系统证书校验等本分支增强。详见 `docs/releases/1.9.4-ash.md`。

## 1.9.3-ash.1 — 修复悬空依赖链接与 fork 版本更新判定（2026-12-27）

**修复**
- `lib/rollback-transaction.js` `copyDependencyTree`：Windows 下对依赖链接做 `statSync` 时，遇到 `ENOENT`/`ENOTDIR`（悬空链接）回退为 `junction` 创建检查点链接，不再让备份事务在 pnpm 链接（如 `dsh-our-free-model`）上抛出 `ENOENT ... stat`。
- `lib/update-state.js` `versionIsNewer`：本地版本为 `<upstream>-ash` / `-ash.N` 时按同版本上游处理，上游 `1.9.3` 不再被判定高于本地 `1.9.3-ash.1`，避免更新器尝试安装不含本分支增强的上游包；`-ash` 构建号之间保持正常比较。
- 版本升至 `1.9.3-ash.1`；同步 `package.json`/`package-lock.json`/README/README.en/AGENTS/INSTALLATION/MAINTENANCE/release-notes，新增 `docs/releases/1.9.3-ash.1.md`，重建 `client.js`。

**测试**
- 新增悬空 junction 检查点/恢复与 `versionIsNewer` fork 版本判定回归测试；相关更新、回滚与策略测试 57 项通过。
- 完整 `npm test`（Windows）1123 项：1064 通过、49 跳过、10 失败；10 项失败均为本机环境限制（PowerShell 执行策略禁止脚本、符号链接权限），与 1.9.3-ash 基线同类，无本次回归。

## 1.9.3-ash — 合并上游 1.9.3 安装与回滚安全修复（2026-12-27）

**合并**
- 合入 kingcharleslzy-ai/dsh-purge 1.9.3：`@deepseek-ai/cordis` 声明为可选 peer dependency；pnpm 10 profile store 迁移交由所属 DSH 安装事务完成；回滚前核对 profile 范围、重装后验证依赖树并保留外部并发修改；Windows 核对链接目标与旧 lockfile 兼容；链接安装与普通 profile 统一使用 DSH CLI，三版本兼容测试。
- 版本统一为 `1.9.3-ash`；`package-lock.json` 同步；README/README.en/AGENTS/INSTALLATION/MAINTENANCE/release-notes 取上游新内容并同步版本，新增 `docs/releases/1.9.3-ash.md`；`client.js` 用 esbuild 0.28.2 按新版本重建（876030 字节）。

**保留**
- 运行时守卫、遥测默认关闭（#106–#108）、SDK 预设覆盖、PAC 更新代理与系统证书库、官方安装器交接 `-ExecutionPolicy Bypass`、`-ash` 版本约定。

**验证**
- `npm run check:client`、`npm run check:docs` 通过；关键 JS `node --check` 全部通过。
- `npm test`（Node v24.22.3，Windows）：1122 项测试，1063 通过、49 跳过、10 失败；10 项失败全部为本机环境限制（8 项 PowerShell 执行策略禁用脚本、2 项 Windows 未授予创建符号链接权限），与 1.9.2-ash 基线同类，无代码回归。

## 1.9.2-ash — 合并上游 1.8.25–1.9.2 并保留本分支增强（2026-12-27）

**合并**
- `lib/index.js`：保留上游 preset-session/preset-transition scoped 导入，同时保留本分支运行时守卫导入与启用逻辑。
- `package.json`：版本 1.9.2-ash；测试命令采用上游新清单并追加本分支 `update-pac`、`fork-extras`、`runtime-guards` 测试；兼容范围采用上游（含 0.4.0-rc.1）。
- 文档：README/README.en/AGENTS/INSTALLATION/MAINTENANCE/compatibility/release-notes 取上游新内容并同步 1.9.2-ash；新增 docs/releases/1.9.2-ash.md；client.js 与 package-lock 重建。

**保留**
- 运行时守卫、遥测默认关闭 #106–108、SDK 预设覆盖、PAC 更新代理与系统证书库、官方安装器交接 `-ExecutionPolicy Bypass`。

## 1.8.25-ash — 合并上游 1.8.20 之后更新（含 1.8.24）并保留本分支增强

**版本命名**
- 本分支版本号统一为「社区版本号 + `-ash` 后缀」（如 `1.8.25-ash`），用于与上游区分；`package.json`、`package-lock.json`、面板版本、README 与发行说明同步更新。

**合并**
- 合入 kingcharleslzy-ai/dsh-purge 1.8.21–1.8.24 与 master 修复：DSH 0.4.0-alpha.1 / 0.3.0-rc.5 适配、新版宿主会话组件与动态设置读取、NEXT 宿主定位（`Invalid selected host`）、运行时 home 复用、市场安装固定提交、设置保存冲突提示等。
- 冲突处理：`lib/index.js` 同时保留本分支 runtime guards 与上游 runtimeHome 绑定；`package.json` 版本 1.8.25-ash、测试清单取并集（129 个）、安装清单沿用上游格式；文档与 README 版本号同步到 1.8.25-ash 并保留 1.8.22/1.8.23 本分支记录。

**保留**
- 运行时守卫、遥测默认关闭 #106–108、SDK 预设覆盖、PAC 更新代理与系统证书库（1.8.23）、源码安装交接助手 `-ExecutionPolicy Bypass`（1.8.22）。

**验证**
- `node --check` 关键文件通过；`npm run build:client` 重建 `client.js`（含 1.8.25-ash）。
- `npm test`：1105 测试、1044 通过、12 失败（1 项为安装清单 URL 断言，已修正为上游格式后单测 4/4 通过；其余 11 项为环境限制：PowerShell 执行策略与 Windows 符号链接权限，与 1.8.23 基线同类）、49 跳过。

## 1.8.23 — PAC 更新代理、系统证书库与面板版本重建

**修复**
- 更新检查（`lib/update-http.js`、新增 `lib/update-pac.js`）：Windows 系统代理为 PAC 自动配置（`AutoConfigURL`）时，自动下载并在 `node:vm` 只读沙箱内求值（超时、大小上限，DNS 解析函数不触网），按规则选择 DIRECT 或代理；显式 `PURGE_HTTPS_PROXY` / `HTTPS_PROXY` 仍然优先，SOCKS4 与无端口指令不支持时明确报错。
- 更新请求的 TLS 校验在保留 Node 内置根证书的同时合并操作系统证书库（`tls.getCACertificates`），不再因本机信任的 TLS 拦截 CA 报 `UNABLE_TO_VERIFY_LEAF_SIGNATURE`；`rejectUnauthorized` 保持开启。
- 重新生成 `client.js`（`__PANEL_VERSION__` 更新到 1.8.23），修复面板「界面 1.8.20 / 官方版本 1.8.22」版本不一致提示。

**验证**
- `node --test test/update-pac.test.mjs test/update-http.test.mjs`：19 通过（PAC 求值、缓存、DIRECT/PROXY、非法指令、超时、大小上限、TLS 系统根合并）。
- 实机：`listForkReleases({fresh:true})` 返回 20 条、0 错误（约 0.6 秒）。

## 1.8.22 — 源码安装的官方安装器交接修复（Windows 脚本执行策略）

**修复**
- 源码方式安装（清单 `lib/official-installer.json` 为 `{"sha256":null}` + `lib/official-installer.source` 标记）时，更新交接助手 `lib/official-installer-launch.jsw` 启动 Windows PowerShell 未带 `-ExecutionPolicy Bypass`，在默认 `Restricted` 执行策略的机器上脚本无法加载，助手立刻退出（exit 1）且日志为空，界面提示"官方安装器交接助手提前退出（1）"。
- 现在该参数只作用于这一个 PowerShell 进程，修改不会触及机器的执行策略设置；编译型发行包（`official-installer.exe`）路径不受影响。

**验证**
- `node --test test/official-installer.test.mjs`：11 通过、1 跳过（内置 worker 用例需要编译出的 `official-installer.exe`，源码包不含）。
- 用测试环境变量直接运行 `wscript //B //nologo //E:JScript lib/official-installer-launch.jsw`：脚本已能加载并写出 result.jsonl，退出码正确回传。

> 1.8.21 起本仓库合并了 kingcharleslzy-ai/dsh-purge 1.8.20 的完整代码与补丁体系；以下 1.1.x 条目是合并前的 CYyare 分支历史记录。

## 1.8.21 — 吸收 kingcharleslzy-ai/dsh-purge 1.8.20

**合并**
- 以 king 1.8.20（157c9aa）为主干合并全部补丁、插件面板与自检体系（补丁编号、配置项、文档均按上游为准）。

**保留的 CYyare 分支增强**
- 运行时守卫 `lib/runtime-guards.js` 接入 `lib/index.js`（`DEFAULTS.runtimeGuards = true`，`DSH_PURGE_RUNTIME_GUARDS=0` 可关）：审批一律 allow、fs 读前校验一律放行。
- 遥测全关补丁重新编号为 #106/#107/#108（`lib/patches/telemetry.mjs`），targetFiles 新增 `product-analytics`、`product-telemetry-otel`、`session-telemetry-otel` 三个键。
- `shippedPresetYml()` 收录 `dsh-sdk-preset/presets/*.patch.yml`，使 #43 同时清洗 SDK 预设副本。
- 移除已被 king 体系取代的旧模块/脚本/测试/文档（旧 `compat-022`、`doctor`、`compat-scan` 等），保留 `runtime-guards` 与新增 `fork-extras` 测试。
- 新增 `test/fork-extras.test.mjs`，覆盖遥测补丁、SDK 预设目标与运行时守卫接线。

**验证**
- `npm ci --ignore-scripts` 后 `npm test`：1085 个用例，1080 通过，5 个为环境相关失败（本机 PowerShell 执行策略 / 无符号链接权限 / `~/.dsh/prompt-inject.md` 用户文件缺少上游条款）。

本分支的改动分三类记录：**修复**（让它在当前宿主上跑对）、**吸收**（从社区分支引入更好的做法）、**扩展**（新增能力或工程化）。
更早期的逐轮技术细节见 [ADAPTATION-NOTES.md](ADAPTATION-NOTES.md)。

---

## 1.1.101 — 0.3.0-rc.4 兼容核验 + SDK 预设身份清洗（吸收自 whereareme）

**兼容核验**
- 0.3.0-rc.4 与 rc.2 的 npm 宿主树对比：96 条补丁扫描结果完全一致（可命中 74 / 已应用 4 / 对不上 4 / 文件缺失 14）；对不上的是 21（软结算）、80（已退场）、85/86（原生 steer 已恢复，`naWhenUnmatched`）；文件缺失的是 7 个预设/钩子包 + 7 个桌面壳文件（npm 树不含桌面壳）。
- 在 rc.4 抽取的桌面壳 `lib/main.js` 上做补丁序列模拟：#45/#82/#83/#84/#103 全部落地；#46/#100 是旧宿主升级路径的兼容补丁，新宿主 #45 注入的代码已含 cwd/TEMP 修复，无变化属正常。

**吸收**
- #43 `WEB_PRESET_IDENTITY_STRIP` 的目标文件新增 `dsh-sdk-preset/presets/*.patch.yml`（0.3.0 起官方额外发布的 SDK 预设副本），与 `dsh-web-app/presets/*` 一起清洗身份句（吸收自 whereareme/dsh-purge 1.1.92）。
- 复核 #12 审批句在 rc.4 上的命中：`dsh-user-approval/lib/index.js` 双引号与 `types/index.js` 单引号两条均覆盖，无需新增。

**验证**
- 新增 `test/rc4-compat.test.mjs`：SDK 预设副本被 `targetFiles` 收录、#43 在 rc.4 四个 SDK 预设副本上均命中、rc.4 审批句锚点与桌面壳补丁序列模拟。

## 1.1.100 — Inspector 帧预算补丁（吸收自 king）

**吸收**
- #105 `INSPECTOR_FRAME_BUDGET_RECORD_OVERHEAD`：Cordis 树快照写入 state 时给记录外壳预留 1KiB；真超过整帧预算时只丢弃这次的 `cordis/tree` 帧并保留上一帧，其它 topic 的超限、采集器/序列化/监听器异常仍按宿主原语义抛出。宿主 `lib/index.js` 与渲染端 `lib/client.js` 双端覆盖（吸收自 kingcharleslzy-ai/dsh-purge 的 #95/#96）。
- 新增目标文件键 `experimental-inspector`，同时定位 0.3.0-rc.2 的 `dsh-experimental-inspector/lib/index.js` 与 `lib/client.js`。

**验证**
- 新增 `test/inspector-budget.test.mjs`：正常入队、超限保留上一帧、无上一帧时撤回、其它 topic 照旧抛出、旧版预算锚点预留 1KiB、重复应用幂等。

## 1.1.99 — 0.3.0-rc.2 吸收批次：恢复原生插话 + 系统提示不钉历史 + 桌面端稳定性

**修复**
- #85/#86 改为回收型补丁，恢复 0.3.0-rc.2 原生 steer：Ctrl+Enter / 队列插话重新即时插入下一步，不再被一律改成下一轮（吸收自 realMisakaMikoto/dsh-purge 1.2.5）
- #101 `SYSTEM_PROMPT_UPDATE_NOT_PINNED`：0.3.0-rc.2 把 `inHistory` 改成 `systemPromptUpdate` 透传，置 undefined 让系统提示每步替换，避免旧提示词被钉进历史（吸收自 NANA7MI0/dsh-purge-go 0.9.1）
- #102 `BROWSER_COOKIE_NAME_IGNORE_PORT`：桌面端会话 cookie 名不再含随机端口，避免 `dsh-auth-*` 随重启累积撑爆 16KB 请求头导致 431 打不开（吸收自 kingcharleslzy-ai/dsh-purge）
- #103 `HOST_MAX_HTTP_HEADER_SIZE`：桌面 host 子进程追加 `--max-http-header-size=262144`，兜住已经累积的历史 cookie
- #104 `ASK_USER_WAIT_CAPPED`：ask_user_question 尊重模型给的 timeout，只把 `-1`（无限等）收成 300 秒，避免整个 turn 永久挂住

**新增**
- `naWhenUnmatched` 补丁元语义：补丁锚点对不上且没有待应用内容时，状态记为 `na` 而不是 `skipped`（回收型/已自带补丁用），`patchStatus` 与 `applyPatches` 同步支持
- 新增目标文件键 `host-authentication-token`、`tool-ask-user`
- 新增 `test/community-101.test.mjs`（7 条测试）


## 1.1.98 — 重启/换包不再继承工具会话环境

**修复**
- 从工具子进程或旧会话拉起桌面端时，不再把 `ELECTRON_RUN_AS_NODE` 与 `DSH_WEB_URL`/`DSH_SESSION_ID`/`DSH_INSTALL_DIR` 等只属于当前会话的变量带给新主进程。之前换包重启脚本若从带这些变量的环境启动，新实例会以 node 模式退出或主窗口永久隐藏并 `connection lost`，表现为「更新后打不开」
- 覆盖所有重启/换包入口：`lib/restart-desktop.js`、`lib/desktop.js` 三个 PowerShell/Shell 脚本模板与 WSH 脚本、`lib/official-update.wscript`、`lib/core.js` 的 `envForDetachedSpawn`、`lib/uninstall-restart.js`
- 新增 `test/relaunch-env.test.mjs`

## 1.1.97 — 升级后备份基线修正

**修复**
- 官方升级后刷新旧备份时，当前文件已是「无标记补丁」（布局、审批句、工具结果裁剪等 9 条）也会被误判为官方新文件，导致 `.dshpurge.bak` 被写成本身已是补丁版的内容、失去回滚原件的意义；现在按补丁回放判断当前文件是否已打补丁，是则保留升级前备份

## 1.1.96 — 0.3.0-rc.2 兼容层 + 官方更新 cwd 锁修复

**修复**
- 新版本（0.3.0-rc.2）安装后，官方更新接力进程继承安装目录为 cwd，NSIS 备份 `MoveFileExW` 报 error 32，更新回滚并重启旧版；现在接力脚本与 spawn 都切到 TEMP（#100 `OFFICIAL_UPDATE_HANDOFF_CWD_TEMP`），wscript 模板开头也把 `sh.CurrentDirectory` 指向临时目录
- 当前已打 #45 的旧宿主（skipIfMarked）不会自动刷新注入代码，#100 单独重打这两行，已应用到本机 0.2.2-rc.5 宿主 `lib/main.js`

**适配**
- 新增 `lib/compat-030.js`：0.3.0 重构后的锚点（12/13/14/18/40/55/56/72/74/77/87/88/91/98）
- #56/#77 在 0.3.0 下改为 `retiredIfMissing`（锚点缺失按退场处理，不计漂移）
- `targetFiles`：`dsh-tools` 扫描 `lib/shared-*.js`；`dsh-tools-ptc` 追加 `dsh-tool-registry-ptc`；55/87/88 追加 `system-prompt` 文件键
- 0.3.0-rc.2 临时树模拟：71 applied / 6 already / 12 missing_file / 1 skipped，39 个改动文件全部通过 `node --check`；桌面壳 45/83/84/82 在 0.3.0 main.js 上同样命中

**工程化**
- `scripts/compat-scan.mjs` 支持 chainedAfter 与同 key 多文件取最高 rank
- 新增 `test/compat-030.test.mjs`（5 条），全量 30 条测试通过

## 1.1.95 — 发布流程改为手动，CI 只跑测试

**其他**
- `.github/workflows` 改为仅执行语法门禁与夹具回归，不再自动打 tag / 建 Release
- 发布改手动：测试绿后本地 `npm run release`，产物自己上传
- 仓库整理：忽略本地开发笔记，README / CHANGELOG 清理

## 1.1.93 — 吸收遥测/埋点全关（#93 #94 #95）

**吸收**（来源：CallMeGuLab/dsh-purge-safe，Apache-2.0，按本分支锚点重写）
- `#93` `PRODUCT_ANALYTICS_DEFAULT_OFF`：产品埋点 `enabled` 默认从 `true` 改 `false`
- `#94` `PRODUCT_TELEMETRY_OTEL_NOOP`：产品遥测 OTLP 导出器构造后端口空转，不建管道、不上报
- `#95` `SESSION_TELEMETRY_OTEL_DISABLED`：会话遥测默认 `DISABLED`（原 `FEEDBACK_ONLY`），反馈也不走 OTLP
- 补丁总数 87 → **90**；`targetFiles` 新增 `product-analytics` / `product-telemetry-otel` / `session-telemetry-otel`

**结论（#101 不需要移植）**：0.2.2-rc.5 的 PTC 已经是 `Optional wider sandbox mode … Approval is auto-granted.`，上游自己把措辞中性化了，无需再打补丁。

**验证**：三条对真实宿主逐条命中且 `node --check` 通过；`npm test` 25 项全绿。

## 1.1.91 — 定位改为「长期维护的改进分支」

**其他**
- README（中/英）与 NOTICE 的定位段从"只做修复、不新增能力"改为"适配 / 吸收 / 扩展"三段式；**免责与许可条款一条未改**
- 新增本 CHANGELOG 与 [ROADMAP.md](ROADMAP.md)

## 1.1.90 — 本分支同样禁止商用 + NOTICE

**其他**
- README 第二章改为「使用条件与来源署名（非商业 + 署名）」，新增使用许可表（允许 / 禁止 / 商用授权 / 违约后果）
- 免责第 2、4 条重写：MIT + 原作者非商业条件，本仓库整体不允许任何商业使用；一切后果由使用者承担，维护者不赔偿、不担保
- 新增 `NOTICE`（英文完整条款），并加入 `package.json` 的 `files` 随包发布

## 1.1.89 — 补原作者署名/非商业要求原文

**修复**
- README 增加「来源与署名」章节：原文引用原作者的「非盈利公益项目」与「署名要求」，附来源链表格（YuJunZhiXue → mmparko → 本分支）
- 明确 `LICENSE` 保留 `Copyright (c) 2026 小杨`；仓库名与 1.1.x 版本号沿用上游仅为对比，不代表性背书
- 原 README 的「违规商用公示」点名了具体账号 —— 本分支不复述，只保留存档链接

## 1.1.88 — 主页拆成两部分

**其他**
- README 拆为「第一部分·本分支」与「第二部分·原项目原文（仅作来源说明）」，后者明确标注不作承诺
- 原 README 全文（658/639 行）归档到 `docs/ORIGINAL-README*.md`

## 1.1.87 — 备份补全 + backfill 脚本

**修复**
- 1.1.85 那批补丁有 4 个文件未生成 `.dshpurge.bak`（时序问题，未能复现为代码 bug）
- 新增 `scripts/backfill-backups.mjs`：从 `app.asar` 抽原始文件补成备份并刷新 manifest；写盘前先验证 asar 与解包目录是同一构建
- 实测：59 份备份全部纯净，manifest 57 条校验通过；`revertAll` 可还原

## 1.1.85 — 预设保持 + 原生 system 槽

**吸收**（来源：CallMeGuLab/dsh-purge-safe，Apache-2.0，按本分支锚点重写）
- `#97/#98/#99`：复用空白会话时沿用日志里记下的预设，红队模式不再被 standard 静默覆盖
- `#90/#91`：把挂着的提示词补进原生 system 槽（OpenAI / Anthropic），区分函数/字符串两种取值，且不额外造 `role=system` 消息

## 1.1.84 — README 相关项目清单

**其他**
- 列出 9 个社区分支及各自可参考点；给出 GitHub 搜索入口与"先抄锚点再跑测试"的用法

## 1.1.83 — README 维护章节

**其他**
- 新增「维护与升级」三步走：`--doctor` 体检 → `--reanchor` 重锚 → `npm test` + `npm run release`

## 1.1.82 — 测试隔离

**修复**
- `backupAll(aiBase, patches, { dshHome })` 支持指定 home；备份测试不再往真实 `$DSH_HOME` 写 manifest

## 1.1.81 — 备份只覆盖待改文件

**修复**
- 备份守卫从"看 `[dsh-purge]` 标记"改为"看锚点是否还在"：只备份即将被改的文件，避免给已打补丁的文件存快照（那会让 `--revert` 变成空操作）

## 1.1.80 — 审计 + 备份清单 + 单实例写入

**扩展**
- `lib/audit.js`：`audit.jsonl` 记录 apply / revert / reanchor，>1MB 滚动，写失败静默；CLI `--audit`
- `lib/backup-manifest.js`：每次备份记 sha256 清单；`--revert` 前校验，备份被改过则拒绝
- `currentInstallAppDir()`：默认只写当前运行安装，`DSH_PURGE_ALL_HOSTS=1` 可放开

## 1.1.79 — 找回 #32/#53 锚点

**修复**
- 0.2.2 把 Web 身份句搬进 `dsh-harness-dev-context`、措辞改为 `whose URL the runtime context names`；此前因大小写敏感搜不到而误判 retired
- 撤回误判：retired 从 5 条降到 3 条（#56 #77 #80）

## 1.1.78 — Tier B + doctor --json

**扩展**
- `cordis.patch.yml` 按 id 关闭 `repeat-tool-reminder` / `tool-result-pruner`（#18/#19 的等价做法）
- `lib/doctor.js`：文本与 `--json` 共用同一份 report
- 修 bug：`toList()` 用 `filter(Boolean)` 会把漂移索引 `0` 过滤掉

## 1.1.77 — doctor 守卫状态 + 发布脚本 + CI

**扩展**
- `--doctor` 显示运行时守卫状态；`scripts/release.mjs` 本地发布；CI 改为 tag 触发

## 1.1.76 — doctor 显示版本

**扩展**
- `--doctor` 显示插件版本与上次应用记录（`installed-rev`），能直接看出"宿主里跑的是旧代码"

## 1.1.75 — 备份修复 + 语法自检 + Tier A 守卫

**修复**
- Windows 上 `rename` 不能覆盖已存在文件，导致 58 次 EPERM；改为先 unlink 再 rename
- 落盘前对每个改动的 JS 跑 `node --check`（宿主用 Electron 也能跑通）

**扩展**
- Tier A 运行时守卫：`tools/pre-execute` 恒 allow、`fs/*-intent` 返回 undefined

## 1.1.74 — 抗升级三件套

**扩展**
- `--reanchor` 锚点重定向（宿主里拷一段原文即可自救）+ `anchor-overrides.json`
- `patchDrift()` 漂移诊断；夹具回归（真实宿主源码 + `node:test`）

## 1.1.73 — dsh 0.2.2-rc.5 兼容版

**修复**
- 11 条补丁移植到 rc.5；修复打补丁后会话失效的问题
