window.__ModuleLoader__.load({
	id: "@lim324/dsh-video-summary",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.jsx
var index_exports = {};
__export(index_exports, {
  PANEL_ID: () => PANEL_ID,
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/Panel.jsx
var import_react2 = require("react");

// src/client/format.js
function formatClock(seconds) {
  const value = Math.max(0, Math.round(Number(seconds) || 0));
  const h2 = Math.floor(value / 3600);
  const m = Math.floor(value % 3600 / 60);
  const s = value % 60;
  const ss = String(s).padStart(2, "0");
  return h2 > 0 ? `${h2}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
function formatWhen(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = /* @__PURE__ */ new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  if (sameDay) return `\u4ECA\u5929 ${hh}:${mm}`;
  const yesterday = new Date(now.getTime() - 864e5);
  if (date.toDateString() === yesterday.toDateString()) return `\u6628\u5929 ${hh}:${mm}`;
  const sameYear = date.getFullYear() === now.getFullYear();
  const md = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return sameYear ? `${md} ${hh}:${mm}` : `${date.getFullYear()}-${md}`;
}
var STATUS = {
  working: { text: "\u8F6C\u5F55\u4E2D", tone: "busy" },
  transcribed: { text: "\u5F85\u603B\u7ED3", tone: "warn" },
  summarized: { text: "\u5DF2\u603B\u7ED3", tone: "done" },
  failed: { text: "\u5931\u8D25", tone: "error" }
};
function statusOf(status, fallback) {
  return STATUS[status] ?? { text: fallback || status || "\u672A\u77E5", tone: "idle" };
}
function stageOf(stage) {
  return {
    meta: "\u53D6\u5143\u6570\u636E",
    subtitle: "\u627E\u5B57\u5E55",
    audio: "\u4E0B\u97F3\u9891",
    transcribe: "\u8F6C\u5F55\u4E2D"
  }[stage] ?? "";
}
function coverUrl(url) {
  if (!url) return "";
  return String(url).replace(/^http:/i, "https:");
}
function coverSrc(url, width = 0) {
  const clean = width ? thumbUrl(url, width) : coverUrl(url);
  if (!clean) return "";
  return `/v-sum/cover?u=${encodeURIComponent(clean)}`;
}
function thumbUrl(url, width = 160) {
  const clean = coverUrl(url);
  if (!clean) return "";
  return clean.includes("hdslb.com") ? `${clean.split("@")[0]}@${width}w_${Math.round(width * 0.62)}h_1c.webp` : clean;
}

// src/client/markdown.js
var import_react = require("react");
function inline(text, keyPrefix) {
  const nodes = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let index = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-i${index++}`;
    if (token.startsWith("**")) {
      nodes.push((0, import_react.createElement)("strong", { key }, token.slice(2, -2)));
    } else if (token.startsWith("`")) {
      nodes.push((0, import_react.createElement)("code", { key, className: "vs-code" }, token.slice(1, -1)));
    } else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      nodes.push(
        (0, import_react.createElement)(
          "a",
          { key, href: link?.[2] ?? "#", target: "_blank", rel: "noreferrer noopener", className: "vs-link" },
          link?.[1] ?? token
        )
      );
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes.length > 0 ? nodes : [text];
}
function renderMarkdown(source) {
  const lines = String(source ?? "").replace(/\r/g, "").split("\n");
  const blocks = [];
  let list = null;
  let paragraph = [];
  let code = null;
  let key = 0;
  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    blocks.push((0, import_react.createElement)("p", { key: `p${key++}`, className: "vs-p" }, inline(paragraph.join(" "), `p${key}`)));
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      (0, import_react.createElement)(
        Tag,
        { key: `l${key++}`, className: "vs-md-list" },
        list.items.map((item, i) => (0, import_react.createElement)("li", { key: `li${i}` }, inline(item, `l${key}-${i}`)))
      )
    );
    list = null;
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (code !== null) {
      if (/^\s*```/.test(line)) {
        blocks.push((0, import_react.createElement)("pre", { key: `c${key++}`, className: "vs-pre" }, code.join("\n")));
        code = null;
      } else {
        code.push(raw);
      }
      continue;
    }
    if (/^\s*```/.test(line)) {
      flushParagraph();
      flushList();
      code = [];
      continue;
    }
    if (line.trim() === "") {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(6, heading[1].length + 2);
      blocks.push((0, import_react.createElement)(`h${level}`, { key: `h${key++}`, className: `vs-h vs-h${level}` }, inline(heading[2], `h${key}`)));
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push((0, import_react.createElement)("blockquote", { key: `q${key++}`, className: "vs-quote" }, inline(line.replace(/^>\s?/, ""), `q${key}`)));
      continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(line.trim())) {
      flushParagraph();
      flushList();
      blocks.push((0, import_react.createElement)("hr", { key: `hr${key++}`, className: "vs-hr" }));
      continue;
    }
    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }
    paragraph.push(line.trim());
  }
  if (code !== null) blocks.push((0, import_react.createElement)("pre", { key: `c${key++}`, className: "vs-pre" }, code.join("\n")));
  flushParagraph();
  flushList();
  return blocks;
}

// src/client/Panel.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var FILTERS = [
  { key: "all", label: "\u5168\u90E8" },
  { key: "summarized", label: "\u5DF2\u603B\u7ED3" },
  { key: "transcribed", label: "\u5F85\u603B\u7ED3" },
  { key: "failed", label: "\u5931\u8D25" }
];
async function getJson(path, options) {
  const res = await fetch(path, { cache: "no-store", ...options });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.ok === false) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}
function StatusBadge({ status, stage, statusText }) {
  const meta = statusOf(status, statusText);
  const extra = status === "working" ? stageOf(stage) : "";
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: `vs-badge vs-badge-${meta.tone}`, children: [
    meta.text,
    extra ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("em", { children: extra }) : null
  ] });
}
function HealthStatus({ health, onRetry }) {
  if (!health) return null;
  const backend = health.probe?.asr;
  const modelName = String(backend?.model?.label ?? "").split("/").pop().replace(/^whisper-/, "");
  const detail = [
    `yt-dlp: ${health.probe?.ytDlp?.path ?? "\u672A\u627E\u5230"}${health.probe?.ytDlp?.version ? ` (${health.probe.ytDlp.version})` : ""}`,
    `ffmpeg: ${health.probe?.ffmpeg?.path ?? "\u672A\u627E\u5230"}`,
    `\u8F6C\u5F55\u540E\u7AEF: ${backend ? `${backend.backend}(${backend.python})` : "\u65E0"}`,
    `\u6A21\u578B: ${backend?.model?.path ?? "\u65E0"}`,
    `\u6570\u636E\u76EE\u5F55: ${health.dataDir ?? ""}`
  ].join("\n");
  if (health.probe?.ready) {
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "vs-health", title: detail, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "vs-dot" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "vs-health-text", children: [
        "\u5C31\u7EEA \xB7 ",
        backend.backend === "mlx" ? "MLX(GPU)" : "CPU",
        " \xB7 ",
        modelName
      ] })
    ] });
  }
  const missing = [
    !health.probe?.ytDlp?.ok ? "yt-dlp" : "",
    !health.probe?.asr ? "mlx-whisper / faster-whisper" : ""
  ].filter(Boolean);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "vs-health vs-health-bad", title: detail, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "vs-dot vs-dot-bad" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "vs-health-text", children: [
      "\u73AF\u5883\u7F3A ",
      missing.join(" / ") || "\u4F9D\u8D56",
      ",\u8F6C\u5F55\u4F1A\u5931\u8D25"
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-link-btn", onClick: onRetry, children: "\u91CD\u65B0\u63A2\u6D4B" })
  ] });
}
function VideoPanel({ startSummary, openExternal, openSession }) {
  const [items, setItems] = (0, import_react2.useState)([]);
  const [loading, setLoading] = (0, import_react2.useState)(true);
  const [error, setError] = (0, import_react2.useState)("");
  const [query, setQuery] = (0, import_react2.useState)("");
  const [filter, setFilter] = (0, import_react2.useState)("all");
  const [health, setHealth] = (0, import_react2.useState)(null);
  const [compose, setCompose] = (0, import_react2.useState)("");
  const [detailId, setDetailId] = (0, import_react2.useState)("");
  const [detail, setDetail] = (0, import_react2.useState)(null);
  const [detailError, setDetailError] = (0, import_react2.useState)("");
  const [detailLoading, setDetailLoading] = (0, import_react2.useState)(false);
  const [copied, setCopied] = (0, import_react2.useState)(false);
  const pollRef = (0, import_react2.useRef)(null);
  const refresh = (0, import_react2.useCallback)(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const data = await getJson("/v-sum/library");
      setItems(Array.isArray(data.items) ? data.items : []);
      setError("");
    } catch (err) {
      if (!quiet) setError(String(err?.message ?? err));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);
  const loadHealth = (0, import_react2.useCallback)(async () => {
    try {
      const data = await getJson("/v-sum/health");
      setHealth(data);
    } catch {
      setHealth(null);
    }
  }, []);
  (0, import_react2.useEffect)(() => {
    refresh();
    loadHealth();
  }, [refresh, loadHealth]);
  (0, import_react2.useEffect)(() => {
    clearInterval(pollRef.current);
    const busy = items.some((item) => item.status === "working");
    pollRef.current = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      refresh({ quiet: true });
    }, busy ? 3e3 : 2e4);
    return () => clearInterval(pollRef.current);
  }, [items, refresh]);
  (0, import_react2.useEffect)(() => {
    if (!detailId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError("");
    getJson(`/v-sum/item?id=${encodeURIComponent(detailId)}`).then((data) => {
      if (!cancelled) setDetail(data);
    }).catch((err) => {
      if (!cancelled) setDetailError(String(err?.message ?? err));
    }).finally(() => {
      if (!cancelled) setDetailLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [detailId]);
  const counts = (0, import_react2.useMemo)(() => {
    return {
      all: items.length,
      summarized: items.filter((item) => item.status === "summarized").length,
      transcribed: items.filter((item) => item.status === "transcribed").length,
      failed: items.filter((item) => item.status === "failed").length
    };
  }, [items]);
  const filtered = (0, import_react2.useMemo)(() => {
    const keyword = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.status !== filter) return false;
      if (!keyword) return true;
      return String(item.title ?? "").toLowerCase().includes(keyword) || String(item.author ?? "").toLowerCase().includes(keyword) || String(item.summary ?? "").toLowerCase().includes(keyword);
    });
  }, [items, filter, query]);
  const submitCompose = (event) => {
    event?.preventDefault?.();
    const url = compose.trim();
    if (!url) return;
    const ok = startSummary(url);
    if (ok) setCompose("");
  };
  const removeItem = async (item) => {
    const label = item.title || item.id;
    if (!window.confirm(`\u5220\u9664\u8FD9\u6761\u603B\u7ED3?

${label}

(\u8F6C\u5F55\u7A3F\u6587\u4EF6\u4E5F\u4F1A\u4E00\u8D77\u5220\u6389)`)) return;
    try {
      await getJson(`/v-sum/item?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
      if (detailId === item.id) setDetailId("");
      await refresh({ quiet: true });
    } catch (err) {
      window.alert(`\u5220\u9664\u5931\u8D25:${err?.message ?? err}`);
    }
  };
  const copyTranscript = async () => {
    const segments = detail?.transcript?.segments ?? [];
    if (segments.length === 0) return;
    const text = segments.map((seg) => `[${formatClock(seg.start)}] ${seg.text}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-root", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("style", { children: STYLES }),
    detailId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      DetailView,
      {
        detail,
        loading: detailLoading,
        error: detailError,
        copied,
        onCopy: copyTranscript,
        onBack: () => setDetailId(""),
        onOpenVideo: (url) => openExternal(url),
        onOpenSession: (id) => openSession(id),
        onSummarize: (url) => startSummary(url),
        onDelete: (item) => removeItem(item)
      }
    ) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { className: "vs-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-head-main", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", { className: "vs-title", children: "\u89C6\u9891\u603B\u7ED3" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "vs-sub", children: counts.all > 0 ? `${counts.all} \u6761\u8BB0\u5F55 \xB7 ${counts.summarized} \u7BC7\u603B\u7ED3` : "\u8FD8\u6CA1\u6709\u8BB0\u5F55" })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-head-actions", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "input",
            {
              className: "vs-input vs-search",
              placeholder: "\u641C\u7D22\u6807\u9898 / \u4F5C\u8005 / \u603B\u7ED3",
              value: query,
              onChange: (event) => setQuery(event.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-btn", onClick: () => refresh(), title: "\u5237\u65B0", children: "\u5237\u65B0" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { className: "vs-compose", onSubmit: submitCompose, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "input",
          {
            className: "vs-input vs-compose-input",
            placeholder: "\u7C98\u8D34\u89C6\u9891\u94FE\u63A5(B\u7AD9 / YouTube / \u6296\u97F3 \u2026),\u56DE\u8F66\u65B0\u5F00\u4F1A\u8BDD\u5F00\u59CB\u603B\u7ED3",
            value: compose,
            onChange: (event) => setCompose(event.target.value)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", className: "vs-btn vs-btn-primary", disabled: !compose.trim(), children: "\u5F00\u59CB\u603B\u7ED3" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-tabs", children: [
        FILTERS.map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "button",
          {
            type: "button",
            className: `vs-tab ${filter === tab.key ? "is-active" : ""}`,
            onClick: () => setFilter(tab.key),
            children: [
              tab.label,
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("em", { children: counts[tab.key] ?? 0 })
            ]
          },
          tab.key
        )),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HealthStatus, { health, onRetry: loadHealth })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-list", children: [
        loading && items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-empty", children: "\u52A0\u8F7D\u4E2D\u2026" }) : null,
        error ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-error", children: [
          "\u8BFB\u53D6\u8BB0\u5F55\u5931\u8D25:",
          error,
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-link-btn", onClick: () => refresh(), children: "\u91CD\u8BD5" })
        ] }) : null,
        !loading && filtered.length === 0 && !error ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-empty", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-empty-title", children: items.length === 0 ? "\u8FD8\u6CA1\u6709\u603B\u7ED3\u8FC7\u89C6\u9891" : "\u6CA1\u6709\u5339\u914D\u7684\u8BB0\u5F55" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-empty-hint", children: [
            "\u5728\u4E0A\u9762\u7684\u8F93\u5165\u6846\u7C98\u4E00\u4E2A\u89C6\u9891\u94FE\u63A5\u56DE\u8F66:\u4F1A\u65B0\u5F00\u4E00\u4E2A DSH \u4F1A\u8BDD,\u6A21\u578B\u8C03\u7528 ",
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: "video_summary" }),
            " \u8F6C\u5F55\u3001 \u5199\u5B8C\u603B\u7ED3\u518D\u5B58\u56DE\u8FD9\u91CC\u3002\u4E5F\u53EF\u4EE5\u76F4\u63A5\u5BF9 agent \u8BF4\u300C\u603B\u7ED3\u8FD9\u4E2A\u89C6\u9891:<\u94FE\u63A5>\u300D\u3002"
          ] })
        ] }) : null,
        filtered.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", { className: "vs-card", onClick: () => setDetailId(item.id), children: [
          item.cover ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "img",
            {
              className: "vs-cover",
              src: coverSrc(item.cover, 160),
              alt: "",
              loading: "lazy",
              referrerPolicy: "no-referrer",
              onError: (event) => {
                event.currentTarget.style.visibility = "hidden";
              }
            }
          ) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-cover vs-cover-empty" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-card-main", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-card-top", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: "vs-card-title", children: item.title || "(\u65E0\u6807\u9898)" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusBadge, { status: item.status, stage: item.stage, statusText: item.statusText })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-card-sub", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.platformText || item.platform || "\u89C6\u9891" }),
              item.author ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
                "\xB7 ",
                item.author
              ] }) : null,
              item.duration ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
                "\xB7 ",
                item.durationText || formatClock(item.duration)
              ] }) : null,
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
                "\xB7 ",
                formatWhen(item.createdAt)
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "vs-card-summary", children: item.summary ? item.summary.replace(/[#>*`\-]/g, "").replace(/\s+/g, " ").slice(0, 220) : item.error ? `\u5931\u8D25:${item.error}` : item.status === "working" ? "\u6B63\u5728\u4E0B\u8F7D / \u8F6C\u5F55,\u5B8C\u6210\u540E\u8FD9\u91CC\u4F1A\u51FA\u73B0\u6587\u7A3F\u4E0E\u603B\u7ED3\u2026" : "\u5DF2\u6709\u8F6C\u5F55\u7A3F,\u8FD8\u6CA1\u5199\u603B\u7ED3\u3002" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-card-foot", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "vs-card-stat", children: [
                item.chars ? `${item.chars} \u5B57` : "",
                item.chars && item.segments ? " \xB7 " : "",
                item.segments ? `${item.segments} \u6BB5` : "",
                item.source ? ` \xB7 ${item.source === "asr" ? item.asrBackend === "mlx" ? "MLX" : "Whisper" : "\u5B57\u5E55"}` : ""
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: "vs-card-actions", onClick: (event) => event.stopPropagation(), children: [
                item.url ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-link-btn", onClick: () => openExternal(item.url), children: "\u539F\u89C6\u9891 \u2197" }) : null,
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-link-btn vs-danger", onClick: () => removeItem(item), children: "\u5220\u9664" })
              ] })
            ] })
          ] })
        ] }, item.id))
      ] })
    ] })
  ] });
}
function DetailView({ detail, loading, error, copied, onCopy, onBack, onOpenVideo, onOpenSession, onSummarize, onDelete }) {
  const item = detail?.item;
  const segments = detail?.transcript?.segments ?? [];
  const [showAll, setShowAll] = (0, import_react2.useState)(false);
  (0, import_react2.useEffect)(() => {
    setShowAll(false);
  }, [item?.id]);
  const visible = showAll ? segments : segments.slice(0, 80);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { className: "vs-head vs-detail-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-back", onClick: onBack, children: "\u2190 \u8FD4\u56DE" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-head-main", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", { className: "vs-title vs-detail-title", children: item?.title || (loading ? "\u52A0\u8F7D\u4E2D\u2026" : "(\u65E0\u6807\u9898)") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "vs-sub", children: [
          item?.platformText || item?.platform,
          item?.author,
          item?.durationText,
          item?.chars ? `${item.chars} \u5B57` : "",
          item?.createdAt ? formatWhen(item.createdAt) : ""
        ].filter(Boolean).join(" \xB7 ") })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-head-actions", children: [
        item?.sessionId ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-btn", onClick: () => onOpenSession(item.sessionId), children: "\u56DE\u5230\u4F1A\u8BDD" }) : null,
        item?.url ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-btn", onClick: () => onOpenVideo(item.url), children: "\u539F\u89C6\u9891 \u2197" }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-btn vs-danger", onClick: () => item && onDelete(item), children: "\u5220\u9664" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-detail", children: [
      error ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-error", children: [
        "\u8BFB\u53D6\u8BE6\u60C5\u5931\u8D25:",
        error
      ] }) : null,
      loading && !item ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-empty", children: "\u52A0\u8F7D\u4E2D\u2026" }) : null,
      item ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
        item.status === "working" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-warn", children: [
          "\u6B63\u5728",
          stageOf(item.stage) || "\u5904\u7406",
          "\u2026\u9762\u677F\u4F1A\u81EA\u52A8\u5237\u65B0,\u4E0D\u7528\u7B49\u5728\u8FD9\u91CC\u3002"
        ] }) : null,
        item.status === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-error", children: [
          "\u4E0A\u6B21\u5931\u8D25:",
          item.error || "\u672A\u77E5\u9519\u8BEF"
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-detail-body", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-detail-main", children: [
            item.summary ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-summary", children: renderMarkdown(item.summary) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-empty vs-empty-inline", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-empty-title", children: "\u8FD8\u6CA1\u6709\u603B\u7ED3" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "vs-empty-hint", children: "\u6587\u7A3F\u5DF2\u7ECF\u5728\u8BB0\u5F55\u91CC\u4E86\u3002\u65B0\u5F00\u4E00\u4E2A\u4F1A\u8BDD\u8BF4\u4E00\u53E5\u300C\u7528\u5DF2\u6709\u6587\u7A3F\u5199\u603B\u7ED3\u300D\u5373\u53EF;\u6216\u8005\u76F4\u63A5\u70B9\u4E0B\u9762\u6309\u94AE\u3002" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "vs-btn vs-btn-primary", onClick: () => onSummarize(item.url), children: "\u8BA9 AI \u5199\u603B\u7ED3" })
            ] }),
            Array.isArray(item.takeaways) && item.takeaways.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: "vs-takeaways", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", { className: "vs-h", children: "\u8981\u70B9" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { className: "vs-list", children: item.takeaways.map((takeaway, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: takeaway }, index)) })
            ] }) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("aside", { className: "vs-detail-side", children: [
            item.cover ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "img",
              {
                className: "vs-detail-cover",
                src: coverSrc(item.cover),
                alt: "",
                referrerPolicy: "no-referrer",
                onError: (event) => {
                  event.currentTarget.style.visibility = "hidden";
                }
              }
            ) : null,
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", { className: "vs-kv", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "\u72B6\u6001" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusBadge, { status: item.status, stage: item.stage, statusText: detail?.statusText }) }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "\u6765\u6E90" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: item.source === "asr" ? "\u672C\u5730 Whisper \u8F6C\u5F55" : item.source ? "\u5E73\u53F0\u5B57\u5E55" : "\u2014" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "\u8BED\u8A00" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: item.lang || "\u2014" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "\u6587\u7A3F" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { children: item.chars ? `${item.chars} \u5B57 / ${segments.length} \u6BB5` : "\u2014" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", { children: "\u8BB0\u5F55" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", { className: "vs-mono", children: item.id })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", { className: "vs-transcript", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("summary", { children: [
            "\u8F6C\u5F55\u7A3F",
            segments.length ? `(${segments.length} \u6BB5)` : "(\u7A7A)",
            segments.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              "button",
              {
                type: "button",
                className: "vs-link-btn",
                onClick: (event) => {
                  event.preventDefault();
                  onCopy();
                },
                children: copied ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u5168\u6587"
              }
            ) : null
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-transcript-body", children: [
            visible.map((segment, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "vs-seg", children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "vs-seg-time", children: formatClock(segment.start) }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "vs-seg-text", children: segment.text })
            ] }, index)),
            segments.length > visible.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: "vs-btn vs-more", onClick: () => setShowAll(true), children: [
              "\u5C55\u5F00\u5269\u4F59 ",
              segments.length - visible.length,
              " \u6BB5"
            ] }) : null
          ] })
        ] })
      ] }) : null
    ] })
  ] });
}
function VideoIcon({ size = 18, active = false }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "span",
    {
      style: {
        color: active ? "var(--dsw-alias-brand-primary)" : "inherit",
        display: "inline-flex",
        alignItems: "center"
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "1.8",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2.5" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 9.5l4.5 2.5L10 14.5z", fill: "currentColor", stroke: "none" })
          ]
        }
      )
    }
  );
}
var STYLES = `
.vs-root{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);
  color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.vs-head{flex:none;display:flex;align-items:center;gap:12px;
  padding:14px max(24px,calc((100% - 1040px)/2)) 10px}
.vs-head-main{min-width:0;flex:1;display:flex;align-items:baseline;gap:10px}
.vs-title{margin:0;font-size:16px;font-weight:600;letter-spacing:.2px}
.vs-detail-title{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vs-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vs-head-actions{display:flex;align-items:center;gap:8px;flex:none}
.vs-input{height:30px;padding:0 10px;border-radius:var(--dsw-radius-sm);
  border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);
  color:var(--dsw-alias-label-primary);font-size:12.5px;outline:none;transition:border-color .15s}
.vs-input:focus{border-color:var(--dsw-alias-brand-primary)}
.vs-input::placeholder{color:var(--dsw-alias-label-caption)}
.vs-search{width:180px}
.vs-btn{height:30px;padding:0 12px;border-radius:var(--dsw-radius-sm);border:1px solid var(--dsw-alias-border-l2);
  background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12.5px;
  cursor:pointer;transition:background .15s,color .15s,border-color .15s;white-space:nowrap}
.vs-btn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.vs-btn:disabled{opacity:.45;cursor:not-allowed}
.vs-btn-primary{background:var(--dsw-alias-brand-primary);border-color:transparent;
  color:var(--dsw-alias-bg-base);font-weight:500}
.vs-btn-primary:hover{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);opacity:.88}
.vs-btn.vs-btn-primary:disabled{opacity:1;background:var(--dsw-alias-bg-layer-1);
  border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary);cursor:not-allowed}
.vs-danger{color:var(--dsw-alias-state-error-primary)}
.vs-btn.vs-danger{border-color:var(--dsw-alias-border-l1)}
.vs-compose{flex:none;display:flex;gap:8px;padding:0 max(24px,calc((100% - 1040px)/2)) 12px}
.vs-compose-input{flex:1;height:34px;font-size:13px}
.vs-tabs{flex:none;display:flex;align-items:center;gap:2px;padding:0 max(24px,calc((100% - 1040px)/2));
  border-bottom:1px solid var(--dsw-alias-border-l1)}
.vs-tab{flex:none;height:32px;padding:0 10px;border:0;background:transparent;color:var(--dsw-alias-label-tertiary);
  font-size:12.5px;cursor:pointer;border-bottom:2px solid transparent;display:inline-flex;align-items:center;gap:5px}
.vs-tab em{font-style:normal;font-size:11px;color:var(--dsw-alias-label-caption)}
.vs-tab:hover{color:var(--dsw-alias-label-primary)}
.vs-tab.is-active{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary)}
.vs-health{margin-left:auto;flex:0 1 auto;min-width:0;display:inline-flex;align-items:center;gap:6px;
  font-size:11px;color:var(--dsw-alias-label-caption);padding-left:14px;white-space:nowrap}
.vs-health-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.vs-health-bad{color:var(--dsw-alias-state-error-primary)}
.vs-dot-bad{background:var(--dsw-alias-state-error-primary);
  box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-error-primary) 18%,transparent)}
.vs-warn{flex:none;display:flex;align-items:center;gap:6px;font-size:11.5px;margin:10px 0;
  color:var(--dsw-alias-state-error-primary);justify-content:flex-start}
.vs-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-business-primary);
  box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-business-primary) 18%,transparent)}
.vs-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;
  padding:12px max(24px,calc((100% - 1040px)/2)) 24px}
.vs-card{display:flex;gap:12px;padding:10px;border:1px solid var(--dsw-alias-border-l1);
  border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);cursor:pointer;
  transition:border-color .15s,background .15s}
.vs-card:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base)}
.vs-cover{flex:none;width:132px;height:82px;border-radius:var(--dsw-radius-sm);object-fit:cover;
  background:var(--dsw-alias-bg-base)}
.vs-cover-empty{background:var(--dsw-alias-bg-base);border:1px dashed var(--dsw-alias-border-l1)}
.vs-card-main{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px}
.vs-card-top{display:flex;align-items:flex-start;gap:8px}
.vs-card-title{margin:0;font-size:13.5px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-primary);
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;flex:1}
.vs-card-sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary);display:flex;gap:5px;flex-wrap:wrap}
.vs-card-summary{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.55;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vs-card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px}
.vs-card-stat{font-size:11px;color:var(--dsw-alias-label-caption)}
.vs-card-actions{display:flex;gap:10px}
.vs-badge{flex:none;height:20px;padding:0 7px;border-radius:999px;font-size:11px;line-height:20px;
  border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);
  background:var(--dsw-alias-bg-base);white-space:nowrap}
.vs-badge em{font-style:normal;margin-left:4px;color:var(--dsw-alias-label-caption)}
.vs-badge-done{color:var(--dsw-alias-state-business-primary);border-color:currentColor}
.vs-badge-warn{color:var(--dsw-alias-label-secondary)}
.vs-badge-busy{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.vs-badge-error{color:var(--dsw-alias-state-error-primary);border-color:currentColor}
.vs-link-btn{padding:0;border:0;background:transparent;color:var(--dsw-alias-brand-primary);
  font-size:11.5px;cursor:pointer}
.vs-link-btn:hover{opacity:.8}
.vs-link-btn.vs-danger{color:var(--dsw-alias-state-error-primary)}
.vs-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
  padding:56px 24px;color:var(--dsw-alias-label-tertiary);text-align:center}
.vs-empty-inline{padding:32px 0;align-items:flex-start;text-align:left}
.vs-empty-title{font-size:13px;color:var(--dsw-alias-label-secondary)}
.vs-empty-hint{font-size:12px;line-height:1.7;max-width:560px}
.vs-empty-hint code{background:var(--dsw-alias-bg-layer-1);padding:1px 4px;border-radius:4px;font-size:11.5px}
.vs-error{color:var(--dsw-alias-state-error-primary);font-size:12px;padding:10px max(24px,calc((100% - 1040px)/2))}
.vs-back{height:28px;padding:0 8px 0 4px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;
  color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer;flex:none}
.vs-back:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.vs-detail-head{border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:10px}
.vs-detail{flex:1;min-height:0;overflow-y:auto;padding:14px max(24px,calc((100% - 1040px)/2)) 40px}
.vs-detail-body{display:flex;gap:20px;align-items:flex-start}
.vs-detail-main{flex:1;min-width:0}
.vs-detail-side{flex:none;width:208px}
.vs-detail-cover{width:100%;border-radius:var(--dsw-radius-md);margin-bottom:10px;background:var(--dsw-alias-bg-layer-1)}
.vs-kv{display:grid;grid-template-columns:44px 1fr;gap:4px 8px;margin:0;font-size:11.5px}
.vs-kv dt{color:var(--dsw-alias-label-caption)}
.vs-kv dd{margin:0;color:var(--dsw-alias-label-secondary);word-break:break-all}
.vs-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px}
.vs-summary{font-size:13.5px;line-height:1.75;color:var(--dsw-alias-label-primary)}
.vs-p{margin:0 0 10px}
.vs-h{margin:16px 0 8px;font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}
.vs-h3{margin:14px 0 6px;font-size:13.5px}
.vs-h4{margin:14px 0 6px;font-size:13.5px}
.vs-h5,.vs-h6{margin:12px 0 6px;font-size:13px;color:var(--dsw-alias-label-secondary)}
.vs-md-list{margin:0 0 10px;padding-left:20px}
.vs-md-list li{margin:3px 0}
.vs-quote{margin:0 0 10px;padding:6px 10px;border-left:3px solid var(--dsw-alias-border-l2);
  color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border-radius:0 var(--dsw-radius-sm) var(--dsw-radius-sm) 0}
.vs-pre{margin:0 0 10px;padding:10px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);
  overflow-x:auto;font-size:12px}
.vs-code{background:var(--dsw-alias-bg-layer-1);padding:1px 4px;border-radius:4px;font-size:12px;
  font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.vs-link{color:var(--dsw-alias-brand-primary);text-decoration:none}
.vs-link:hover{text-decoration:underline}
.vs-hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:14px 0}
.vs-takeaways{margin-top:18px;padding-top:12px;border-top:1px solid var(--dsw-alias-border-l1)}
.vs-transcript{margin-top:18px;border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px}
.vs-transcript summary{display:flex;align-items:center;gap:10px;cursor:pointer;font-size:12.5px;
  color:var(--dsw-alias-label-secondary);list-style:none}
.vs-transcript summary::-webkit-details-marker{display:none}
.vs-transcript summary:before{content:"\u25B8";color:var(--dsw-alias-label-caption);transition:transform .15s}
.vs-transcript[open] summary:before{transform:rotate(90deg)}
.vs-transcript-body{margin-top:10px;max-height:420px;overflow-y:auto;font-size:12px;
  display:flex;flex-direction:column;gap:4px}
.vs-seg{display:flex;gap:10px}
.vs-seg-time{flex:none;width:44px;color:var(--dsw-alias-label-caption);font-variant-numeric:tabular-nums}
.vs-seg-text{color:var(--dsw-alias-label-secondary)}
.vs-more{margin:8px 0}
`;

// src/client/prompt.js
function buildPrompt(url) {
  return [
    `\u603B\u7ED3\u8FD9\u4E2A\u89C6\u9891:${url}`,
    "",
    "\u6D41\u7A0B:",
    "1. \u8C03\u7528 video_summary({ url }) \u62FF\u8F6C\u5F55\u7A3F(\u5DE5\u5177\u4F1A\u81EA\u5DF1\u4E0B\u8F7D\u97F3\u9891/\u6293\u5B57\u5E55\u5E76\u8F6C\u5F55,\u53EF\u80FD\u8981\u7B49\u4E00\u4E24\u5206\u949F);",
    "2. \u8BFB\u5B8C\u6574\u4EFD\u6587\u7A3F,\u5199\u4E00\u4EFD\u4E2D\u6587\u603B\u7ED3:\u5F00\u5934 2~4 \u53E5\u7ED3\u8BBA,\u7136\u540E\u6309\u65F6\u95F4\u8F74\u5206\u6BB5,\u6700\u540E\u5217 3~6 \u6761\u8981\u70B9;",
    "3. \u8C03\u7528 video_summary_save({ id, summary, takeaways }) \u628A\u603B\u7ED3\u5B58\u8FDB\u300C\u89C6\u9891\u603B\u7ED3\u300D\u9762\u677F\u3002"
  ].join("\n");
}

// src/client/index.jsx
var PANEL_ID = "video-summary";
var inject = ["slots"];
function apply(ctx) {
  let workspace;
  ctx.inject(["uiWorkspace"], (child) => {
    workspace = child.uiWorkspace;
    return () => {
      workspace = void 0;
    };
  });
  const openExternal = (url) => {
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };
  const openSession = (sessionId) => {
    if (!sessionId || !workspace || typeof workspace.openSession !== "function") return false;
    try {
      workspace.openSession(sessionId);
      return true;
    } catch (error) {
      ctx.logger?.error?.("video-summary: openSession failed: %o", error);
      return false;
    }
  };
  const startSummary = (url) => {
    const target = String(url ?? "").trim();
    if (!target) return false;
    if (!workspace || typeof workspace.startSession !== "function") {
      openExternal(target);
      return false;
    }
    try {
      workspace.startSession(void 0, {
        prompt: buildPrompt(target),
        clearPreviousDraft: true
      });
      return true;
    } catch (error) {
      ctx.logger?.error?.("video-summary: startSession failed: %o", error);
      openExternal(target);
      return false;
    }
  };
  ctx.slots.inject(
    "sidebar.panellist",
    () => ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL_ID,
        order: 17,
        label: "\u89C6\u9891\u603B\u7ED3"
      },
      VideoIcon
    )
  );
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      {
        name: "main",
        key: PANEL_ID,
        inject: () => ({ startSummary, openExternal, openSession })
      },
      VideoPanel
    )
  );
}

		return module.exports;
	}
});

