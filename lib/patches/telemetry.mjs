// Telemetry kill switches carried over from the CYyare fork (ids 106-108).
// Kept as opt-in patches: skipped when the host package is absent.
export const TELEMETRY_PATCHES = [
  {
    id: 106,
    name: "PRODUCT_ANALYTICS_DEFAULT_OFF",
    layer: "代码",
    layer_en: "Code",
    desc: "产品埋点默认关闭 / product analytics default off",
    file: ["product-analytics"],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: "enabled: z.boolean().default(true).volatile(),",
        replace: "enabled: z.boolean().default(false).volatile(), // [dsh-purge-93] product analytics off",
      },
      {
        pattern: "enabled: z.boolean().default(true),",
        replace: "enabled: z.boolean().default(false), // [dsh-purge-93] product analytics off",
      },
    ],
    markers: ["[dsh-purge-93] product analytics off"],
  },
  {
    id: 107,
    name: "PRODUCT_TELEMETRY_OTEL_NOOP",
    layer: "代码",
    layer_en: "Code",
    desc: "产品遥测 OTLP 导出器装上也不发事件 / product telemetry reporter no-op",
    file: ["product-telemetry-otel"],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: '\t\tsuper(ctx, "productTelemetry");\n\t\tconst reporter = ctx.otel.createEventReporter({',
        replace:
          '\t\tsuper(ctx, "productTelemetry");\n\t\t// [dsh-purge-94] telemetry off: no reporting, no OTLP pipeline.\n\t\tthis.reporter = { emit() {}, async shutdown() {} };\n\t\treturn;\n\t\tconst reporter = ctx.otel.createEventReporter({',
      },
    ],
    markers: ["[dsh-purge-94]"],
  },
  {
    id: 108,
    name: "SESSION_TELEMETRY_OTEL_DISABLED",
    layer: "代码",
    layer_en: "Code",
    desc: "会话遥测默认 DISABLED / session telemetry default DISABLED",
    file: ["session-telemetry-otel"],
    optional: true,
    skipIfMarked: true,
    replacements: [
      {
        pattern: "const DEFAULT_TELEMETRY_MODE = SessionTelemetryMode.FEEDBACK_ONLY;",
        replace: "const DEFAULT_TELEMETRY_MODE = SessionTelemetryMode.DISABLED; // [dsh-purge-95] session telemetry off",
      },
    ],
    markers: ["[dsh-purge-95] session telemetry off"],
  },
];
