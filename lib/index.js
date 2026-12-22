// src/host/index.js
import { mkdir as mkdir3, readFile as readFile3, rename as rename2, rm as rm2, writeFile as writeFile2 } from "node:fs/promises";
import { createHash } from "node:crypto";
import { homedir as homedir2 } from "node:os";
import { join as join3 } from "node:path";
import { defineTool } from "@deepseek-ai/dsh-tools";

// src/host/store.js
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
var VERSION = 1;
var MAX_ITEMS = 500;
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
var Store = class {
  /**
   * @param file 记录文件绝对路径
   * @param options.max 最多保留多少条
   * @param options.log 日志接口(默认 console)
   */
  constructor(file, { max = MAX_ITEMS, log = console } = {}) {
    this.file = file;
    this.max = max;
    this.log = log;
    this.records = [];
    this.loaded = false;
    this.loadFailed = false;
    this.pending = Promise.resolve();
  }
  async ensureLoaded() {
    if (this.loaded || this.loadFailed) return;
    try {
      const raw = await readFile(this.file, "utf8");
      const data = JSON.parse(raw);
      const items = Array.isArray(data?.items) ? data.items : [];
      this.records = items.filter((item) => item && typeof item.id === "string" && item.id).map((item) => ({ ...item })).sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
      this.loaded = true;
    } catch (error) {
      if (error?.code === "ENOENT") {
        this.loaded = true;
        this.records = [];
        return;
      }
      this.loadFailed = true;
      this.log.warn?.(`video-summary: \u8BFB\u53D6 ${this.file} \u5931\u8D25,\u672C\u6B21\u4F1A\u8BDD\u62D2\u7EDD\u5199\u76D8: ${error?.message ?? error}`);
    }
  }
  /** 只读快照(按时间倒序) */
  list() {
    return this.records.map((item) => ({ ...item }));
  }
  get(id) {
    const hit = this.records.find((item) => item.id === id);
    return hit ? { ...hit } : null;
  }
  findByKey(key) {
    if (!key) return null;
    const hit = this.records.find((item) => item.key === key);
    return hit ? { ...hit } : null;
  }
  /**
   * 合并写一条记录(id 相同则局部更新),返回写入后的记录。
   * @param patch 至少包含 id
   */
  async upsert(patch) {
    await this.ensureLoaded();
    const id = String(patch?.id ?? "").trim();
    if (!id) throw new Error("upsert \u9700\u8981 id");
    if (this.loadFailed) throw new Error("\u8BB0\u5F55\u6587\u4EF6\u635F\u574F,\u5DF2\u505C\u6B62\u5199\u5165(\u8BF7\u5148\u4FEE\u597D library.json)");
    const at = nowIso();
    const index = this.records.findIndex((item) => item.id === id);
    let record;
    if (index >= 0) {
      record = { ...this.records[index], ...patch, id, updatedAt: at };
      this.records[index] = record;
    } else {
      record = { createdAt: at, status: "working", ...patch, id, updatedAt: at };
      this.records.unshift(record);
    }
    this.records.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
    if (this.records.length > this.max) this.records.length = this.max;
    await this.flush();
    return { ...record };
  }
  async remove(id) {
    await this.ensureLoaded();
    if (this.loadFailed) throw new Error("\u8BB0\u5F55\u6587\u4EF6\u635F\u574F,\u5DF2\u505C\u6B62\u5199\u5165");
    const before = this.records.length;
    this.records = this.records.filter((item) => item.id !== id);
    if (this.records.length !== before) await this.flush();
    return before !== this.records.length;
  }
  /** 落盘:先备份上一版,再 tmp + rename */
  async flush() {
    if (!this.loaded || this.loadFailed) return;
    this.pending = this.pending.then(async () => {
      const payload = JSON.stringify({ version: VERSION, items: this.records }, null, 1);
      await mkdir(dirname(this.file), { recursive: true });
      try {
        await copyFile(this.file, `${this.file}.bak`);
      } catch {
      }
      const tmp = join(dirname(this.file), `.library.${process.pid}.${Date.now()}.tmp`);
      await writeFile(tmp, payload, "utf8");
      await rename(tmp, this.file);
    });
    return this.pending;
  }
};

// src/host/pipeline.js
import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, mkdir as mkdir2, readdir, readFile as readFile2, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, dirname as dirname2, join as join2 } from "node:path";
import { fileURLToPath } from "node:url";
var UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";
var ASR_SCRIPT = fileURLToPath(new URL("./asr.py", import.meta.url));
var ASR_MLX_SCRIPT = fileURLToPath(new URL("./asr_mlx.py", import.meta.url));
var EXTRA_PATHS = [
  "/opt/homebrew/bin",
  "/usr/local/bin",
  "/usr/bin",
  "/bin",
  join2(homedir(), "anaconda3", "bin"),
  join2(homedir(), ".local", "bin"),
  join2(homedir(), ".pyenv", "shims")
];
var MODEL_CANDIDATES = [
  "mobiuslabsgmbh--faster-whisper-large-v3-turbo",
  "deepdml--faster-whisper-large-v3-turbo-ct2",
  "Systran--faster-whisper-large-v3",
  "mobiuslabsgmbh--faster-whisper-large-v3",
  "Systran--faster-whisper-medium",
  "Systran--faster-whisper-small",
  "Systran--faster-whisper-base"
];
var LANG_PREFERENCE = ["zh-Hans", "zh-CN", "zh", "zh-Hant", "zh-TW", "en", "en-US"];
function pathDirs() {
  const fromEnv = String(process.env.PATH ?? "").split(delimiter).filter(Boolean);
  return [.../* @__PURE__ */ new Set([...fromEnv, ...EXTRA_PATHS])];
}
async function isExecutable(path) {
  try {
    await access(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
async function findBinary(name2, hint) {
  if (hint) {
    if (await isExecutable(hint)) return hint;
    const guess = join2(hint, name2);
    if (await isExecutable(guess)) return guess;
  }
  for (const dir of pathDirs()) {
    const full = join2(dir, name2);
    if (await isExecutable(full)) return full;
  }
  return "";
}
function run(command, args, { signal, timeoutMs = 12e4, cwd, env } = {}) {
  return new Promise((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const child = spawn(command, args, {
      cwd,
      env: env ?? process.env,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", onAbort);
      if (error) reject(error);
      else resolve({ stdout, stderr, code: child.exitCode ?? 0 });
    };
    const timer = timeoutMs ? setTimeout(() => {
      child.kill("SIGKILL");
      finish(new Error(`\u547D\u4EE4\u8D85\u65F6(${Math.round(timeoutMs / 1e3)}s): ${command} ${args.join(" ")}`));
    }, timeoutMs) : null;
    const onAbort = () => {
      child.kill("SIGKILL");
      const error = new Error("\u5DF2\u53D6\u6D88");
      error.name = "AbortError";
      finish(error);
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener?.("abort", onAbort, { once: true });
    child.stdout?.on("data", (chunk) => {
      stdout += chunk;
      if (stdout.length > 32 * 1024 * 1024) {
        child.kill("SIGKILL");
        finish(new Error("\u5B50\u8FDB\u7A0B\u8F93\u51FA\u8FC7\u5927"));
      }
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk;
      if (stderr.length > 4 * 1024 * 1024) stderr = stderr.slice(-1024 * 1024);
    });
    child.on("error", (error) => finish(error));
    child.on("close", (code) => {
      if (code !== 0) {
        const tail = stderr.trim().split("\n").slice(-6).join(" | ");
        return finish(new Error(`${command} \u9000\u51FA\u7801 ${code}${tail ? `: ${tail}` : ""}`));
      }
      finish();
    });
  });
}
function canonicalUrl(input) {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(spm|vd_source|share_source|share_medium|share_plat|share_tag|timestamp|unique_k|from|seid|bbid|ts|trackid|track_id|image_material_id|from_bcg|creative_id|title_encode|title_material_id|linked_creative_id|caid|resource_id|source_id|request_id|from_spmid)$/i.test(key)) {
        url.searchParams.delete(key);
      }
    }
    url.hash = "";
    return url.toString();
  } catch {
    return input;
  }
}
function bilibiliKey(url) {
  const text = String(url);
  const bv = /(BV[0-9A-Za-z]{10})/.exec(text)?.[1];
  if (bv) return { key: `bilibili:${bv}`, platform: "bilibili", url: `https://www.bilibili.com/video/${bv}` };
  const av = /\/av(\d+)/i.exec(text)?.[1];
  if (av) return { key: `bilibili:av${av}`, platform: "bilibili", url: `https://www.bilibili.com/video/av${av}` };
  return null;
}
function youtubeKey(url) {
  const text = String(url);
  const id = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(text)?.[1] ?? "";
  if (!id) return null;
  return { key: `youtube:${id}`, platform: "youtube", url: `https://www.youtube.com/watch?v=${id}` };
}
async function normalizeInput(input, { signal } = {}) {
  const raw = String(input ?? "").trim();
  if (!raw) throw new Error("\u94FE\u63A5\u662F\u7A7A\u7684");
  let url = canonicalUrl(raw);
  if (/b23\.tv|bili2233\.cn|bili22\.cn|bili23\.cn/i.test(new URL(url).hostname)) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA },
        redirect: "follow",
        signal: signal ?? AbortSignal.timeout(15e3)
      });
      url = canonicalUrl(res.url || url);
    } catch (error) {
      if (error?.name === "AbortError") throw error;
    }
  }
  const bili = bilibiliKey(url);
  if (bili) return { ...bili, raw };
  const yt = youtubeKey(url);
  if (yt) return { ...yt, raw };
  return { key: "", platform: "", url, raw };
}
function pickAuthor(raw) {
  return raw?.uploader || raw?.channel || raw?.creator || raw?.uploader_id || "";
}
function normalizeMeta(raw, fallback) {
  const key = fallback?.key || (raw?.extractor_key === "BiliBili" && raw?.id ? `bilibili:${raw.id}` : "") || (raw?.id ? `${String(raw.extractor_key ?? "video").toLowerCase()}:${raw.id}` : "");
  const platform = fallback?.platform || (raw?.extractor_key === "BiliBili" ? "bilibili" : String(raw?.extractor_key ?? raw?.extractor ?? "video").toLowerCase());
  const published = raw?.upload_date ? `${raw.upload_date}` : "";
  return {
    key,
    platform,
    url: raw?.webpage_url || fallback?.url || "",
    title: raw?.title || raw?.fulltitle || "",
    author: pickAuthor(raw),
    duration: Number(raw?.duration ?? 0) || 0,
    cover: raw?.thumbnail ?? "",
    publishedAt: /^\d{8}$/.test(published) ? `${published.slice(0, 4)}-${published.slice(4, 6)}-${published.slice(6)}` : "",
    description: String(raw?.description ?? "").slice(0, 2e3),
    subtitles: raw?.subtitles ?? {},
    automaticCaptions: raw?.automatic_captions ?? {},
    raw
  };
}
async function fetchMeta({ url, ytDlp, signal }) {
  const { stdout } = await run(
    ytDlp,
    ["-J", "--no-warnings", "--no-playlist", "--socket-timeout", "20", "--retries", "2", url],
    { signal, timeoutMs: 18e4 }
  );
  let raw;
  try {
    raw = JSON.parse(stdout);
  } catch {
    throw new Error("yt-dlp \u8FD4\u56DE\u7684\u5143\u6570\u636E\u4E0D\u662F\u5408\u6CD5 JSON(\u7AD9\u70B9\u53EF\u80FD\u6539\u4E86\u9875\u9762\u7ED3\u6784)");
  }
  if (raw?.entries?.length) raw = raw.entries[0];
  return normalizeMeta(raw, { url });
}
function pickSubtitleTrack(meta, preferLangs = LANG_PREFERENCE) {
  const groups = [
    { kind: "manual", dict: meta.subtitles ?? {} },
    { kind: "auto", dict: meta.automaticCaptions ?? {} }
  ];
  for (const { kind, dict } of groups) {
    const langs = Object.keys(dict).filter((lang) => lang && !/^live_chat/i.test(lang));
    for (const want of preferLangs) {
      const hit = langs.find((lang) => lang.toLowerCase() === want.toLowerCase()) ?? langs.find((lang) => lang.toLowerCase().startsWith(want.toLowerCase() + "-"));
      if (!hit) continue;
      const formats = Array.isArray(dict[hit]) ? dict[hit] : [];
      const vtt = formats.find((f) => f?.ext === "vtt" && f?.url) ?? formats.find((f) => f?.url);
      if (vtt?.url) return { kind, lang: hit, url: vtt.url, ext: vtt.ext ?? "" };
    }
  }
  return null;
}
function decodeEntities(text) {
  return text.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
}
function parseTimestamp(value) {
  const parts = value.trim().split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}
function parseVtt(text) {
  const blocks = String(text).replace(/\r/g, "").split(/\n{2,}/);
  const segments = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim() !== "");
    if (lines.length === 0) continue;
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex < 0) continue;
    const [from, to] = lines[timingIndex].split("-->");
    const start = parseTimestamp(from);
    const end = parseTimestamp(String(to).trim().split(/\s+/)[0]);
    const body = lines.slice(timingIndex + 1).join(" ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (!body) continue;
    const clean = decodeEntities(body);
    const previous = segments[segments.length - 1];
    if (previous && previous.text === clean) {
      previous.end = Math.max(previous.end, end);
      continue;
    }
    if (previous && clean.startsWith(previous.text) && clean.length > previous.text.length) {
      previous.text = clean;
      previous.end = Math.max(previous.end, end);
      continue;
    }
    segments.push({ start, end, text: clean });
  }
  return segments;
}
async function fetchSubtitles({ meta, signal, preferLangs }) {
  const track = pickSubtitleTrack(meta, preferLangs);
  if (!track) return null;
  const res = await fetch(track.url, {
    headers: { "user-agent": UA, accept: "*/*" },
    signal: signal ?? AbortSignal.timeout(3e4)
  });
  if (!res.ok) throw new Error(`\u5B57\u5E55\u4E0B\u8F7D\u5931\u8D25 HTTP ${res.status}`);
  const body = await res.text();
  const segments = parseVtt(body);
  const chars = segments.reduce((sum, seg) => sum + seg.text.length, 0);
  if (segments.length === 0 || chars < 80) return null;
  return { segments, lang: track.lang, kind: track.kind };
}
async function findAudioFile(workDir) {
  const entries = await readdir(workDir).catch(() => []);
  const audio = entries.find((name2) => /^audio\.(m4a|webm|mp3|opus|aac|ogg|wav)$/i.test(name2));
  if (!audio) return "";
  const full = join2(workDir, audio);
  const info = await stat(full).catch(() => null);
  return info && info.size > 1024 ? full : "";
}
async function ensureAudio({ url, ytDlp, workDir, signal }) {
  await mkdir2(workDir, { recursive: true });
  const cached = await findAudioFile(workDir);
  if (cached) return { path: cached, cached: true };
  await run(
    ytDlp,
    [
      "-f",
      "bestaudio/best",
      "--no-playlist",
      "--no-warnings",
      "--no-part",
      "--socket-timeout",
      "20",
      "--retries",
      "3",
      "-o",
      join2(workDir, "audio.%(ext)s"),
      url
    ],
    { signal, timeoutMs: 20 * 6e4 }
  );
  const path = await findAudioFile(workDir);
  if (!path) throw new Error("\u97F3\u9891\u4E0B\u8F7D\u5B8C\u6210\u4F46\u6CA1\u627E\u5230\u6587\u4EF6");
  return { path, cached: false };
}
async function runAsr({ audio, asr, ffmpegDir, lang, workDir, signal }) {
  await mkdir2(workDir, { recursive: true });
  const out = join2(workDir, "transcript.json");
  const script = asr.backend === "mlx" ? ASR_MLX_SCRIPT : ASR_SCRIPT;
  const candidates = [lang, "zh", "en"].filter(Boolean);
  let lastError = null;
  for (const candidate of candidates) {
    try {
      const env = { ...process.env };
      if (ffmpegDir) env.PATH = `${ffmpegDir}${delimiter}${env.PATH ?? ""}`;
      const args = [script, "--audio", audio, "--model", asr.model.path, "--lang", candidate, "--out", out];
      await run(asr.python, args, { signal, timeoutMs: 45 * 6e4, env });
      const parsed = JSON.parse(await readFile2(out, "utf8"));
      return { segments: parsed.segments ?? [], lang: parsed.lang ?? candidate, duration: parsed.duration };
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      lastError = error;
    }
  }
  throw lastError ?? new Error("\u8F6C\u5F55\u5931\u8D25");
}
var HF_CACHE_ROOT = () => join2(process.env.HF_HOME || join2(homedir(), ".cache", "huggingface"), "hub");
function mlxVenvPythons(config) {
  const homeVenv = join2(process.env.DSH_HOME || join2(homedir(), ".dsh"), "video-summary", "venv", "bin", "python");
  const roots = [
    config.dataDir,
    process.env.VIDEO_SUMMARY_DIR,
    process.env.VIDEO_SUMMARY_VENV,
    join2(process.env.DSH_HOME || join2(homedir(), ".dsh"), "video-summary")
  ].filter(Boolean);
  return [.../* @__PURE__ */ new Set([...roots.map((root) => root.endsWith("python") ? root : join2(root, "venv", "bin", "python")), homeVenv])];
}
async function resolveMlxModel(config) {
  const configured = config.mlxModel || "";
  if (configured) {
    try {
      if ((await stat(configured)).isDirectory()) return { path: configured, label: "mlx(local)" };
    } catch {
    }
    return { path: configured, label: configured };
  }
  const preferred = [
    "mlx-community--whisper-large-v3-turbo",
    "mlx-community--whisper-large-v3-mlx",
    "mlx-community--whisper-large-v3"
  ];
  const cacheRoot = HF_CACHE_ROOT();
  const present = await readdir(cacheRoot).catch(() => []);
  const ordered = [
    ...preferred.filter((name2) => present.includes(`models--${name2}`)),
    ...present.filter((name2) => /^models--mlx-community--.*whisper/.test(name2)).map((name2) => name2.replace(/^models--/, ""))
  ];
  for (const repo of ordered) {
    const revisions = await readdir(join2(cacheRoot, `models--${repo}`, "snapshots")).catch(() => []);
    for (const revision of revisions) {
      const dir = join2(cacheRoot, `models--${repo}`, "snapshots", revision);
      const ok = await Promise.all(["config.json", "weights.safetensors"].map((f) => access(join2(dir, f), constants.R_OK).then(() => true).catch(() => false)));
      if (ok.every(Boolean)) return { path: dir, label: repo.replace("--", "/") };
    }
  }
  return null;
}
async function resolveMlx(config) {
  const candidates = [
    config.mlxPythonPath,
    process.env.VIDEO_SUMMARY_MLX_PYTHON,
    ...mlxVenvPythons(config)
  ].filter(Boolean);
  const model = await resolveMlxModel(config);
  if (!model) return null;
  for (const candidate of candidates) {
    if (!await isExecutable(candidate)) continue;
    try {
      const { stdout } = await run(candidate, ["-c", "import sys,mlx_whisper;print(sys.version.split()[0])"], {
        timeoutMs: 12e4
      });
      return { backend: "mlx", python: candidate, version: stdout.trim(), model };
    } catch (error) {
      void error;
    }
  }
  return null;
}
async function resolvePython(config) {
  const hinted = config.pythonPath || process.env.VIDEO_SUMMARY_PYTHON || "";
  const candidates = [];
  if (hinted) candidates.push(hinted);
  try {
    const versions = await readdir(join2(homedir(), ".pyenv", "versions"));
    versions.sort((a, b) => b.localeCompare(a, void 0, { numeric: true })).forEach((version) => candidates.push(join2(homedir(), ".pyenv", "versions", version, "bin", "python")));
  } catch {
  }
  candidates.push(join2(homedir(), "anaconda3", "bin", "python"));
  for (const name2 of ["python3", "python"]) {
    const found = await findBinary(name2);
    if (found) candidates.push(found);
  }
  const seen = /* @__PURE__ */ new Set();
  for (const candidate of candidates) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    if (!await isExecutable(candidate)) continue;
    try {
      const { stdout } = await run(candidate, ["-c", "import sys,faster_whisper;print(sys.version.split()[0])"], {
        timeoutMs: 25e3
      });
      return { path: candidate, version: stdout.trim(), ok: true };
    } catch (error) {
      void error;
    }
  }
  return { path: "", version: "", ok: false, error: "\u627E\u4E0D\u5230\u88C5\u4E86 faster_whisper \u7684 python" };
}
async function resolveModel(config) {
  const configured = config.whisperModel || process.env.VIDEO_SUMMARY_MODEL || "";
  if (configured && configured !== "auto") {
    if (configured.includes("/") && !configured.startsWith("/")) return { path: configured, label: configured };
    try {
      if ((await stat(configured)).isDirectory()) return { path: configured, label: configured };
    } catch {
    }
    return { path: `Systran/faster-whisper-${configured}`, label: configured };
  }
  const cacheRoot = HF_CACHE_ROOT();
  const present = await readdir(cacheRoot).catch(() => []);
  const ordered = [
    ...MODEL_CANDIDATES.filter((name2) => present.includes(`models--${name2}`)),
    ...present.filter((name2) => /^models--.*faster-whisper-(large-v3-turbo|large-v3|medium|small|base)$/.test(name2)).map((name2) => name2.replace(/^models--/, "")).filter((name2) => !MODEL_CANDIDATES.includes(name2))
  ];
  for (const repo of ordered) {
    const snapshots = join2(cacheRoot, `models--${repo}`, "snapshots");
    const revisions = await readdir(snapshots).catch(() => []);
    for (const revision of revisions) {
      const dir = join2(snapshots, revision);
      try {
        await access(join2(dir, "model.bin"), constants.R_OK);
        return { path: dir, label: repo.replace("--", "/") };
      } catch {
      }
    }
  }
  return { path: "Systran/faster-whisper-small", label: "small(\u9700\u8054\u7F51\u4E0B\u8F7D)", missing: true };
}
async function probeEnvironment(config = {}) {
  const preferred = config.asrBackend || "auto";
  const [ytDlpPath, ffmpegPath, fasterPython, fasterModel, mlx] = await Promise.all([
    findBinary("yt-dlp", config.ytDlpPath),
    findBinary("ffmpeg", config.ffmpegPath),
    resolvePython(config),
    resolveModel(config),
    preferred === "faster-whisper" ? Promise.resolve(null) : resolveMlx(config)
  ]);
  let ytDlpVersion = "";
  if (ytDlpPath) {
    try {
      const { stdout } = await run(ytDlpPath, ["--version"], { timeoutMs: 2e4 });
      ytDlpVersion = stdout.trim();
    } catch {
    }
  }
  let asr = null;
  if (mlx) asr = mlx;
  else if (preferred !== "mlx" && fasterPython.ok) {
    asr = { backend: "faster-whisper", python: fasterPython.path, version: fasterPython.version, model: fasterModel };
  }
  return {
    ytDlp: { ok: Boolean(ytDlpPath), path: ytDlpPath, version: ytDlpVersion },
    ffmpeg: { ok: Boolean(ffmpegPath), path: ffmpegPath },
    python: fasterPython,
    model: fasterModel,
    asr,
    ready: Boolean(ytDlpPath && asr)
  };
}
async function transcribeUrl({ url, workDir, config = {}, probe, signal, onStage, meta: presetMeta }) {
  const ytDlp = probe.ytDlp.path;
  if (!ytDlp) throw new Error("\u627E\u4E0D\u5230 yt-dlp,\u8BF7\u5148\u5B89\u88C5(brew install yt-dlp)");
  if (!probe.asr) throw new Error("\u627E\u4E0D\u5230\u53EF\u7528\u7684\u8F6C\u5F55\u540E\u7AEF:\u88C5 mlx-whisper(\u89C1 README)\u6216 faster-whisper");
  let meta = presetMeta ?? null;
  if (!meta) {
    await onStage?.("meta");
    meta = await fetchMeta({ url, ytDlp, signal });
  }
  await onStage?.("subtitle");
  const preferLangs = Array.isArray(config.preferLangs) && config.preferLangs.length ? config.preferLangs : LANG_PREFERENCE;
  try {
    const subs = await fetchSubtitles({ meta, signal, preferLangs });
    if (subs) {
      return { meta, segments: subs.segments, lang: subs.lang, source: subs.kind === "manual" ? "subtitle" : "auto-subtitle" };
    }
  } catch (error) {
    if (error?.name === "AbortError") throw error;
  }
  await onStage?.("audio");
  const { path: audioPath } = await ensureAudio({ url: meta.url || url, ytDlp, workDir, signal });
  await onStage?.("transcribe");
  const lang = config.asrLang || "zh";
  const asr = await runAsr({
    audio: audioPath,
    asr: probe.asr,
    ffmpegDir: probe.ffmpeg.ok ? dirname2(probe.ffmpeg.path) : "",
    lang,
    workDir,
    signal
  });
  return { meta, segments: asr.segments, lang: asr.lang, source: "asr", audioPath };
}
function formatTranscript(segments, { maxChars = 24e3, offset = 0 } = {}) {
  const blocks = [];
  let bucket = null;
  for (const segment of segments) {
    if (!segment?.text) continue;
    const start = Number(segment.start ?? 0);
    if (!bucket || start - bucket.start > 55) {
      bucket = { start, parts: [segment.text] };
      blocks.push(bucket);
    } else {
      bucket.parts.push(segment.text);
    }
  }
  const lines = blocks.map((block) => `[${clock(block.start)}] ${block.parts.join(" ")}`);
  const full = lines.join("\n");
  const total = full.length;
  const from = Math.max(0, Math.min(offset, total));
  const slice = full.slice(from, from + maxChars);
  return {
    text: slice,
    total,
    offset: from,
    nextOffset: from + slice.length < total ? from + slice.length : 0,
    truncated: from + slice.length < total || from > 0
  };
}
function clock(seconds) {
  const value = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(value / 3600);
  const m = Math.floor(value % 3600 / 60);
  const s = value % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
async function cleanupWork(workDir) {
  await rm(workDir, { recursive: true, force: true }).catch(() => {
  });
}

// src/host/index.js
var name = "video-summary";
var inject = ["tools", "webServer"];
var UA2 = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";
var DSH_HOME = process.env.DSH_HOME || join3(homedir2(), ".dsh");
var DEFAULT_DATA_DIR = join3(DSH_HOME, "video-summary");
var STATUS_TEXT = {
  working: "\u8F6C\u5F55\u4E2D",
  transcribed: "\u5F85\u603B\u7ED3",
  summarized: "\u5DF2\u603B\u7ED3",
  failed: "\u5931\u8D25"
};
function dataDirOf(config) {
  return config?.dataDir || process.env.VIDEO_SUMMARY_DIR || DEFAULT_DATA_DIR;
}
function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload)
  });
  res.end(payload);
}
function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > limit) {
        reject(new Error("\u8BF7\u6C42\u4F53\u8FC7\u5927"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}
function hashId(input) {
  return createHash("sha1").update(String(input)).digest("hex").slice(0, 12);
}
function idOf(key, url) {
  const clean = String(key || "").replace(/[^0-9A-Za-z:\-_.]/g, "");
  if (clean.length >= 6) return clean.slice(0, 80).toLowerCase();
  return `url-${hashId(url)}`;
}
function platformText(platform) {
  const map = { bilibili: "B\u7AD9", youtube: "YouTube", douyin: "\u6296\u97F3", xiaoyuzhou: "\u5C0F\u5B87\u5B99" };
  return map[String(platform).toLowerCase()] || platform || "\u89C6\u9891";
}
function apply(ctx, config = {}) {
  const log = ctx.logger ?? console;
  const dataDir = dataDirOf(config);
  const store = new Store(join3(dataDir, "library.json"), { log });
  const transcriptDir = join3(dataDir, "transcripts");
  const workRoot = join3(dataDir, "work");
  const maxChars = Math.max(4e3, Number(config.maxChars) || 24e3);
  let probeCache = { at: 0, value: null, pending: null };
  const getProbe = async (force = false) => {
    if (!force && probeCache.value && Date.now() - probeCache.at < 6e4) return probeCache.value;
    if (probeCache.pending) return probeCache.pending;
    probeCache.pending = probeEnvironment(config).then((value) => {
      probeCache = { at: Date.now(), value, pending: null };
      return value;
    }).catch((error) => {
      probeCache.pending = null;
      throw error;
    });
    return probeCache.pending;
  };
  const inflight = /* @__PURE__ */ new Map();
  async function writeTranscript(id, payload) {
    await mkdir3(transcriptDir, { recursive: true });
    const file = join3(transcriptDir, `${id}.json`);
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile2(tmp, JSON.stringify(payload), "utf8");
    await rename2(tmp, file);
    return file;
  }
  async function readTranscript(id) {
    try {
      const raw = await readFile3(join3(transcriptDir, `${id}.json`), "utf8");
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  function packet(record, segments, { note = "", includeSummary = true } = {}) {
    const formatted = formatTranscript(segments ?? [], { maxChars });
    const header = [
      `# ${record.title || "(\u65E0\u6807\u9898)"}`,
      [
        platformText(record.platform),
        record.author ? `\u4F5C\u8005 ${record.author}` : "",
        record.duration ? `\u65F6\u957F ${clock(record.duration)}` : "",
        record.source ? `\u6587\u7A3F\u6765\u6E90 ${record.source === "asr" ? "\u672C\u5730 Whisper \u8F6C\u5F55" : "\u5E73\u53F0\u5B57\u5E55"}` : ""
      ].filter(Boolean).join(" \xB7 "),
      `\u8BB0\u5F55 id: ${record.id}`,
      record.url ? `\u94FE\u63A5: ${record.url}` : ""
    ].filter(Boolean).join("\n");
    const parts = [header, "", `## \u8F6C\u5F55\u7A3F(\u5168\u6587 ${formatted.total} \u5B57)`, formatted.text];
    if (formatted.truncated) {
      parts.push(
        "",
        `> \u6587\u7A3F\u592A\u957F\u53EA\u7ED9\u4E86\u524D ${formatted.text.length} \u5B57;\u7EE7\u7EED\u8BFB\u8C03\u7528 video_summary_transcript({ id: "${record.id}", offset: ${formatted.nextOffset} })\u3002`
      );
    }
    if (includeSummary && record.summary) {
      parts.push("", "## \u5DF2\u6709\u603B\u7ED3", record.summary);
    }
    parts.push(
      "",
      "---",
      includeSummary && record.summary ? "\u8FD9\u6761\u89C6\u9891\u4E4B\u524D\u603B\u7ED3\u8FC7:\u76F4\u63A5\u628A\u5DF2\u6709\u603B\u7ED3\u8F6C\u8FF0\u7ED9\u7528\u6237;\u60F3\u91CD\u65B0\u8F6C\u5F55\u5E76\u66F4\u65B0\u603B\u7ED3\u5C31\u518D\u8C03\u7528 video_summary({ url, force: true })\u3002" : `\u4E0B\u4E00\u6B65:\u5199\u4E00\u4EFD\u4E2D\u6587\u603B\u7ED3(\u5148\u7ED9 2~4 \u53E5\u7ED3\u8BBA,\u518D\u6309\u65F6\u95F4\u8F74\u5206\u6BB5,\u6700\u540E\u5217\u8981\u70B9/\u7ACB\u573A/\u9700\u8981\u6CE8\u610F\u7684\u5730\u65B9),\u7136\u540E\u8C03\u7528 video_summary_save({ id: "${record.id}", summary: "<\u603B\u7ED3 markdown>" }) \u5B58\u8FDB\u9762\u677F\u3002`
    );
    return {
      id: record.id,
      key: record.key ?? "",
      title: record.title ?? "",
      author: record.author ?? "",
      platform: record.platform ?? "",
      url: record.url ?? "",
      cover: record.cover ?? "",
      duration: Math.round(Number(record.duration) || 0),
      durationText: clock(record.duration ?? 0),
      source: record.source ?? "",
      lang: record.lang ?? "",
      chars: Number(record.chars) || 0,
      segments: Array.isArray(segments) ? segments.length : 0,
      truncated: formatted.truncated,
      existing: Boolean(includeSummary && record.summary),
      note,
      text: parts.join("\n")
    };
  }
  ctx.tools.register(
    defineTool({
      name: "video_summary",
      description: "\u628A\u4E00\u4E2A\u89C6\u9891\u94FE\u63A5\u53D8\u6210\u53EF\u603B\u7ED3\u7684\u8F6C\u5F55\u7A3F:\u81EA\u52A8\u53D6\u5143\u6570\u636E \u2192 \u6709\u5E73\u53F0\u5B57\u5E55\u5C31\u7528\u5B57\u5E55,\u6CA1\u6709\u5C31\u4E0B\u97F3\u9891\u5E76\u7528\u672C\u5730 faster-whisper \u8F6C\u5F55 \u2192 \u5199\u5165\u300C\u89C6\u9891\u603B\u7ED3\u300D\u9762\u677F\u7684\u4E00\u6761\u8BB0\u5F55,\u8FD4\u56DE\u5E26\u65F6\u95F4\u6233\u7684\u6587\u7A3F\u3002\u62FF\u5230\u6587\u7A3F\u540E\u8BF7\u76F4\u63A5\u5199\u4E2D\u6587\u603B\u7ED3(\u7ED3\u8BBA + \u65F6\u95F4\u8F74 + \u8981\u70B9),\u518D\u8C03\u7528 video_summary_save \u628A\u5B83\u5B58\u8FDB\u540C\u4E00\u6761\u8BB0\u5F55\u3002\u652F\u6301 B\u7AD9 / YouTube \u4EE5\u53CA yt-dlp \u80FD\u5904\u7406\u7684\u5927\u591A\u6570\u7AD9\u70B9;\u540C\u4E00\u94FE\u63A5\u7B2C\u4E8C\u6B21\u8C03\u7528\u4F1A\u76F4\u63A5\u8FD4\u56DE\u5DF2\u5B58\u8BB0\u5F55(\u4F20 force=true \u53EF\u5F3A\u5236\u91CD\u65B0\u8F6C\u5F55)\u3002",
      parameters: {
        url: {
          type: "string",
          required: true,
          description: "\u89C6\u9891\u94FE\u63A5\u3002B\u7AD9\u53EF\u4F20 BV \u53F7\u94FE\u63A5\u6216 b23.tv \u77ED\u94FE,YouTube \u53EF\u4F20 youtu.be \u77ED\u94FE\u3002"
        },
        force: {
          type: "boolean",
          description: "\u5DF2\u6709\u603B\u7ED3\u4E5F\u91CD\u65B0\u8F6C\u5F55(\u9ED8\u8BA4 false:\u76F4\u63A5\u56DE\u653E\u5DF2\u5B58\u8BB0\u5F55)"
        },
        lang: {
          type: "string",
          description: "ASR \u8BED\u8A00\u63D0\u793A,\u9ED8\u8BA4 zh"
        }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            id: { type: "string", required: true },
            key: { type: "string", required: true },
            title: { type: "string", required: true },
            author: { type: "string", required: true },
            platform: { type: "string", required: true },
            url: { type: "string", required: true },
            cover: { type: "string", required: true },
            duration: { type: "integer", required: true },
            durationText: { type: "string", required: true },
            source: { type: "string", required: true },
            lang: { type: "string", required: true },
            chars: { type: "integer", required: true },
            segments: { type: "integer", required: true },
            truncated: { type: "boolean", required: true },
            existing: { type: "boolean", required: true },
            note: { type: "string", required: true },
            text: { type: "string", required: true }
          }
        },
        render: (_args, value) => [{ type: "text", text: value.text }]
      },
      async execute(args, exec) {
        const signal = exec.signal;
        const input = String(args.url ?? "").trim();
        if (!input) throw new Error("url \u4E0D\u80FD\u4E3A\u7A7A");
        const sessionId = exec.agent?.session?.id ?? "";
        const force = args.force === true;
        const normalized = await normalizeInput(input, { signal });
        await store.ensureLoaded();
        if (normalized.key && !force) {
          const existing = store.findByKey(normalized.key);
          if (existing) {
            const stored = await readTranscript(existing.id);
            if (existing.summary && existing.status === "summarized") {
              return packet(existing, stored.segments ?? [], {
                note: "\u5DF2\u5B58\u5728\u603B\u7ED3,\u76F4\u63A5\u56DE\u653E;\u9700\u8981\u91CD\u65B0\u8F6C\u5F55\u8BF7\u4F20 force=true"
              });
            }
            if (existing.status === "transcribed" && stored) {
              return packet(existing, stored.segments ?? [], {
                note: "\u590D\u7528\u4E86\u5DF2\u6709\u8F6C\u5F55\u7A3F(\u8FD9\u6761\u8FD8\u6CA1\u5199\u603B\u7ED3);\u76F4\u63A5\u628A\u603B\u7ED3\u5199\u51FA\u6765\u5E76\u8C03\u7528 video_summary_save"
              });
            }
          }
        }
        const probe = await getProbe();
        if (!probe.ytDlp.ok) throw new Error("\u627E\u4E0D\u5230 yt-dlp:\u5148 `brew install yt-dlp`(\u6216\u914D\u7F6E ytDlpPath)");
        if (!probe.python.ok) throw new Error(probe.python.error || "\u627E\u4E0D\u5230\u88C5\u4E86 faster_whisper \u7684 python");
        const joinedKey = normalized.key || normalized.url;
        if (inflight.has(joinedKey)) return inflight.get(joinedKey);
        const task = (async () => {
          const provisionalId = normalized.key ? idOf(normalized.key, normalized.url) : "";
          let id = provisionalId;
          let record = null;
          const workingPatch = (extra = {}) => store.upsert({
            id,
            key: normalized.key || joinedKey,
            url: normalized.url,
            platform: normalized.platform || "",
            status: "working",
            stage: "meta",
            sessionId: sessionId || void 0,
            ...force ? { summary: "", takeaways: [] } : {},
            ...extra
          });
          if (provisionalId) record = await workingPatch({ title: "" });
          try {
            const meta = await fetchMeta({ url: normalized.url, ytDlp: probe.ytDlp.path, signal });
            const finalId = idOf(meta.key || normalized.key || normalized.url, normalized.url);
            if (provisionalId && finalId !== provisionalId) {
              await store.remove(provisionalId);
              id = finalId;
            }
            id = finalId;
            record = await store.upsert({
              id,
              key: meta.key || joinedKey,
              platform: meta.platform || normalized.platform || "",
              url: meta.url || normalized.url,
              title: meta.title,
              author: meta.author,
              duration: meta.duration,
              cover: meta.cover,
              publishedAt: meta.publishedAt,
              status: "working",
              stage: "meta",
              sessionId: sessionId || record?.sessionId || void 0,
              summary: force ? "" : record?.summary ?? "",
              ...force ? { takeaways: [] } : {}
            });
            const workDir = join3(workRoot, id);
            const result = await transcribeUrl({
              url: meta.url || normalized.url,
              workDir,
              config: { ...config, asrLang: args.lang || config?.asrLang },
              probe,
              signal,
              meta,
              onStage: async (stage) => {
                await store.upsert({ id, stage, status: "working" });
              }
            });
            const segments = result.segments ?? [];
            const chars = segments.reduce((sum, seg) => sum + String(seg.text ?? "").length, 0);
            if (chars === 0) throw new Error("\u8F6C\u5F55\u7ED3\u679C\u4E3A\u7A7A(\u89C6\u9891\u6CA1\u6709\u97F3\u8F68,\u6216\u7AD9\u70B9\u62E6\u4E86\u4E0B\u8F7D)");
            await writeTranscript(id, {
              lang: result.lang,
              duration: result.meta?.duration ?? meta.duration,
              source: result.source,
              segments
            });
            record = await store.upsert({
              id,
              status: "transcribed",
              stage: "",
              source: result.source,
              asrBackend: result.source === "asr" ? probe.asr?.backend ?? "" : "",
              lang: result.lang,
              chars,
              segments: segments.length,
              error: ""
            });
            if (config.keepAudio !== true) await cleanupWork(workDir);
            return packet(record, segments);
          } catch (error) {
            if (error?.name === "AbortError") {
              await store.upsert({ id, status: "failed", stage: "", error: "\u5DF2\u53D6\u6D88" }).catch(() => {
              });
              throw error;
            }
            log.warn?.(`video-summary: ${id} \u5931\u8D25: ${error?.stack ?? error}`);
            if (id) await store.upsert({ id, status: "failed", stage: "", error: String(error?.message ?? error) }).catch(() => {
            });
            throw error;
          } finally {
            inflight.delete(joinedKey);
          }
        })();
        inflight.set(joinedKey, task);
        return task;
      }
    })
  );
  ctx.tools.register(
    defineTool({
      name: "video_summary_save",
      description: "\u628A\u5199\u597D\u7684\u603B\u7ED3\u5B58\u8FDB\u300C\u89C6\u9891\u603B\u7ED3\u300D\u9762\u677F\u5BF9\u5E94\u7684\u90A3\u6761\u8BB0\u5F55(video_summary \u8FD4\u56DE\u7684 id)\u3002\u5199\u5B8C\u603B\u7ED3\u540E\u5FC5\u987B\u8C03\u7528\u4E00\u6B21,\u5426\u5219\u9762\u677F\u91CC\u53EA\u6709\u6587\u7A3F\u3001\u6CA1\u6709\u603B\u7ED3\u3002\u603B\u7ED3\u7528 markdown:\u5148 2~4 \u53E5\u7ED3\u8BBA,\u518D\u6309\u65F6\u95F4\u8F74\u5206\u6BB5,\u53EF\u9644 takeaways \u8981\u70B9\u6570\u7EC4\u3002",
      parameters: {
        id: { type: "string", required: true, description: "video_summary \u8FD4\u56DE\u7684\u8BB0\u5F55 id" },
        summary: { type: "string", required: true, description: "markdown \u603B\u7ED3\u6B63\u6587(\u5EFA\u8BAE 300~3000 \u5B57)" },
        takeaways: {
          type: "array",
          description: "\u53EF\u9009:3~8 \u6761\u4E00\u53E5\u8BDD\u8981\u70B9",
          items: { type: "string" }
        }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            ok: { type: "boolean", required: true },
            id: { type: "string", required: true },
            title: { type: "string", required: true },
            url: { type: "string", required: true },
            status: { type: "string", required: true },
            summaryChars: { type: "integer", required: true }
          }
        },
        render: (_args, value) => [
          {
            type: "text",
            text: `\u5DF2\u4FDD\u5B58\u603B\u7ED3:\u300A${value.title || value.id}\u300B${value.summaryChars} \u5B57 \xB7 \u9762\u677F\u300C\u89C6\u9891\u603B\u7ED3\u300D\u91CC\u53EF\u67E5\u770B`
          }
        ]
      },
      async execute(args) {
        const id = String(args.id ?? "").trim();
        await store.ensureLoaded();
        const existing = store.get(id);
        if (!existing) throw new Error(`\u6CA1\u6709\u8FD9\u6761\u8BB0\u5F55:${id}(\u5148\u8C03\u7528 video_summary \u62FF id)`);
        const summary = String(args.summary ?? "").trim();
        if (summary.length < 10) throw new Error("summary \u592A\u77ED\u4E86,\u81F3\u5C11\u5199 10 \u4E2A\u5B57");
        const takeaways = Array.isArray(args.takeaways) ? args.takeaways.map((item) => String(item).trim()).filter(Boolean).slice(0, 12) : [];
        const record = await store.upsert({ id, summary, takeaways, status: "summarized", stage: "", error: "" });
        return {
          ok: true,
          id,
          title: record.title ?? "",
          url: record.url ?? "",
          status: record.status,
          summaryChars: summary.length
        };
      }
    })
  );
  ctx.tools.register(
    defineTool({
      name: "video_summary_list",
      description: "\u5217\u51FA\u300C\u89C6\u9891\u603B\u7ED3\u300D\u9762\u677F\u91CC\u5DF2\u6709\u7684\u8BB0\u5F55(\u6309\u65F6\u95F4\u5012\u5E8F),\u53EF\u6309\u6807\u9898/\u4F5C\u8005\u5173\u952E\u8BCD\u8FC7\u6EE4\u3002\u60F3\u77E5\u9053\u67D0\u4E2A\u89C6\u9891\u662F\u5426\u603B\u7ED3\u8FC7\u3001\u62FF\u4E86\u54EA\u4E9B id \u65F6\u7528\u3002",
      parameters: {
        query: { type: "string", description: "\u6807\u9898/\u4F5C\u8005\u5173\u952E\u8BCD,\u53EF\u7A7A" },
        limit: { type: "integer", description: "\u6700\u591A\u8FD4\u56DE\u51E0\u6761,\u9ED8\u8BA4 20,\u4E0A\u9650 50" }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            total: { type: "integer", required: true },
            items: {
              type: "array",
              required: true,
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  id: { type: "string", required: true },
                  title: { type: "string", required: true },
                  author: { type: "string", required: true },
                  platform: { type: "string", required: true },
                  durationText: { type: "string", required: true },
                  status: { type: "string", required: true },
                  createdAt: { type: "string", required: true },
                  summaryHead: { type: "string", required: true },
                  url: { type: "string", required: true }
                }
              }
            }
          }
        },
        render: (_args, value) => {
          if (value.items.length === 0) return [{ type: "text", text: "\u8FD8\u6CA1\u6709\u4EFB\u4F55\u8BB0\u5F55\u3002" }];
          const lines = value.items.map(
            (item) => `- [${item.status}] ${item.title || "(\u65E0\u6807\u9898)"}${item.author ? ` \xB7 ${item.author}` : ""}${item.durationText ? ` \xB7 ${item.durationText}` : ""} \u2014 id=${item.id}`
          );
          return [{ type: "text", text: `${value.total} \u6761\u8BB0\u5F55:
${lines.join("\n")}` }];
        }
      },
      async execute(args) {
        await store.ensureLoaded();
        const query = String(args.query ?? "").trim().toLowerCase();
        const limit = Math.min(50, Math.max(1, Number(args.limit) || 20));
        const all = store.list();
        const filtered = query ? all.filter(
          (item) => String(item.title ?? "").toLowerCase().includes(query) || String(item.author ?? "").toLowerCase().includes(query) || String(item.summary ?? "").toLowerCase().includes(query)
        ) : all;
        return {
          total: filtered.length,
          items: filtered.slice(0, limit).map((item) => ({
            id: item.id,
            title: item.title ?? "",
            author: item.author ?? "",
            platform: item.platform ?? "",
            durationText: clock(item.duration ?? 0),
            status: STATUS_TEXT[item.status] ?? item.status ?? "",
            createdAt: item.createdAt ?? "",
            summaryHead: String(item.summary ?? "").replace(/\s+/g, " ").slice(0, 120),
            url: item.url ?? ""
          }))
        };
      }
    })
  );
  ctx.tools.register(
    defineTool({
      name: "video_summary_transcript",
      description: "\u6309 id \u8BFB\u67D0\u6761\u8BB0\u5F55\u7684\u8F6C\u5F55\u7A3F(\u53EF\u5206\u6BB5\u8BFB)\u3002video_summary \u8FD4\u56DE\u7684\u6587\u7A3F\u88AB\u622A\u65AD\u3001\u6216\u8FC7\u4E00\u4F1A\u513F\u8981\u56DE\u770B\u7EC6\u8282\u65F6\u7528\u3002",
      parameters: {
        id: { type: "string", required: true, description: "\u8BB0\u5F55 id" },
        offset: { type: "integer", description: "\u4ECE\u7B2C\u51E0\u4E2A\u5B57\u5F00\u59CB\u8BFB,\u9ED8\u8BA4 0" },
        maxChars: { type: "integer", description: "\u672C\u6B21\u6700\u591A\u8BFB\u591A\u5C11\u5B57,\u9ED8\u8BA4 12000" }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            id: { type: "string", required: true },
            title: { type: "string", required: true },
            total: { type: "integer", required: true },
            offset: { type: "integer", required: true },
            nextOffset: { type: "integer", required: true },
            text: { type: "string", required: true }
          }
        },
        render: (_args, value) => [{ type: "text", text: value.text }]
      },
      async execute(args) {
        const id = String(args.id ?? "").trim();
        const stored = await readTranscript(id);
        if (!stored) throw new Error(`\u6CA1\u6709 ${id} \u7684\u8F6C\u5F55\u7A3F(video_summary \u8DD1\u8FC7\u624D\u4F1A\u6709)`);
        const offset = Math.max(0, Number(args.offset) || 0);
        const limit = Math.min(maxChars, Math.max(1e3, Number(args.maxChars) || 12e3));
        const formatted = formatTranscript(stored.segments ?? [], { maxChars: limit, offset });
        return {
          id,
          title: store.get(id)?.title ?? "",
          total: formatted.total,
          offset: formatted.offset,
          nextOffset: formatted.nextOffset,
          text: formatted.text
        };
      }
    })
  );
  const coverCache = /* @__PURE__ */ new Map();
  const COVER_CACHE_MAX = 160;
  const COVER_CACHE_BYTES = 96 * 1024 * 1024;
  let coverBytes = 0;
  function coverReferer(url) {
    let host = "";
    try {
      host = new URL(url).hostname;
    } catch {
      return "";
    }
    if (/hdslb\.com$|bilibili\.com$|biliimg\.com$/.test(host)) return "https://www.bilibili.com/";
    if (/ytimg\.com$|youtube\.com$|ggpht\.com$|googleusercontent\.com$/.test(host)) return "https://www.youtube.com/";
    if (/douyinpic\.com$|douyinstatic\.com$|douyin\.com$/.test(host)) return "https://www.douyin.com/";
    return "";
  }
  function isPrivateHost(host) {
    if (!host) return true;
    if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) return true;
    if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
    if (host === "0.0.0.0" || host === "::1" || host === "[::1]") return true;
    return false;
  }
  function rememberCover(url, body, type) {
    coverCache.set(url, { at: Date.now(), body, type });
    coverBytes += body.length;
    while (coverBytes > COVER_CACHE_BYTES || coverCache.size > COVER_CACHE_MAX) {
      const oldest = coverCache.keys().next().value;
      if (oldest === void 0) break;
      coverBytes -= coverCache.get(oldest)?.body?.length ?? 0;
      coverCache.delete(oldest);
    }
  }
  const disposers = [];
  disposers.push(
    ctx.webServer.register({
      kind: "exact",
      path: "/v-sum/health",
      handler: async (req, res) => {
        if (req.method !== "GET") return sendJson(res, 405, { ok: false, error: "method not allowed" });
        try {
          const probe = await getProbe(true);
          await store.ensureLoaded();
          return sendJson(res, 200, {
            ok: true,
            probe,
            dataDir,
            counts: {
              total: store.records.length,
              summarized: store.records.filter((item) => item.status === "summarized").length,
              working: store.records.filter((item) => item.status === "working").length
            }
          });
        } catch (error) {
          return sendJson(res, 500, { ok: false, error: String(error?.message ?? error) });
        }
      }
    })
  );
  disposers.push(
    ctx.webServer.register({
      kind: "exact",
      path: "/v-sum/library",
      handler: async (req, res) => {
        if (req.method !== "GET") return sendJson(res, 405, { ok: false, error: "method not allowed" });
        try {
          await store.ensureLoaded();
          const url = new URL(req.url ?? "/v-sum/library", "http://localhost");
          const query = String(url.searchParams.get("q") ?? "").trim().toLowerCase();
          const all = store.list();
          const items = query ? all.filter(
            (item) => String(item.title ?? "").toLowerCase().includes(query) || String(item.author ?? "").toLowerCase().includes(query) || String(item.summary ?? "").toLowerCase().includes(query)
          ) : all;
          return sendJson(res, 200, {
            ok: true,
            items: items.map((item) => ({
              id: item.id,
              key: item.key ?? "",
              platform: item.platform ?? "",
              platformText: platformText(item.platform),
              url: item.url ?? "",
              title: item.title ?? "",
              author: item.author ?? "",
              duration: Number(item.duration) || 0,
              durationText: clock(item.duration ?? 0),
              cover: item.cover ?? "",
              status: item.status ?? "",
              statusText: STATUS_TEXT[item.status] ?? item.status ?? "",
              stage: item.stage ?? "",
              source: item.source ?? "",
              asrBackend: item.asrBackend ?? "",
              lang: item.lang ?? "",
              chars: Number(item.chars) || 0,
              segments: Number(item.segments) || 0,
              summary: item.summary ?? "",
              takeaways: Array.isArray(item.takeaways) ? item.takeaways : [],
              error: item.error ?? "",
              sessionId: item.sessionId ?? "",
              createdAt: item.createdAt ?? "",
              updatedAt: item.updatedAt ?? "",
              publishedAt: item.publishedAt ?? ""
            }))
          });
        } catch (error) {
          return sendJson(res, 500, { ok: false, error: String(error?.message ?? error) });
        }
      }
    })
  );
  disposers.push(
    ctx.webServer.register({
      kind: "exact",
      path: "/v-sum/cover",
      handler: async (req, res) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          return sendJson(res, 405, { ok: false, error: "method not allowed" });
        }
        let target = "";
        try {
          const url = new URL(req.url ?? "/v-sum/cover", "http://localhost");
          target = String(url.searchParams.get("u") ?? "").trim();
          const parsed = new URL(target);
          if (!/^https?:$/.test(parsed.protocol)) throw new Error("\u53EA\u652F\u6301 http/https");
          if (isPrivateHost(parsed.hostname)) throw new Error("\u4E0D\u4EE3\u7406\u5185\u7F51\u5730\u5740");
        } catch (error) {
          return sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
        }
        const cached = coverCache.get(target);
        if (cached && Date.now() - cached.at < 7 * 24 * 36e5) {
          res.writeHead(200, {
            "content-type": cached.type,
            "cache-control": "public, max-age=86400",
            "content-length": cached.body.length
          });
          return res.end(req.method === "HEAD" ? void 0 : cached.body);
        }
        try {
          const upstream = await fetch(target, {
            headers: {
              "user-agent": UA2,
              referer: coverReferer(target),
              accept: "image/avif,image/webp,image/*,*/*;q=0.8"
            },
            redirect: "follow",
            signal: AbortSignal.timeout(15e3)
          });
          if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
          const type = upstream.headers.get("content-type") ?? "image/jpeg";
          if (!type.startsWith("image/")) throw new Error(`\u4E0D\u662F\u56FE\u7247:${type}`);
          const body = Buffer.from(await upstream.arrayBuffer());
          if (body.length > 8 * 1024 * 1024) throw new Error("\u56FE\u7247\u8FC7\u5927");
          rememberCover(target, body, type);
          res.writeHead(200, {
            "content-type": type,
            "cache-control": "public, max-age=86400",
            "content-length": body.length
          });
          return res.end(req.method === "HEAD" ? void 0 : body);
        } catch (error) {
          return sendJson(res, 502, { ok: false, error: String(error?.message ?? error) });
        }
      }
    })
  );
  disposers.push(
    ctx.webServer.register({
      kind: "exact",
      path: "/v-sum/item",
      handler: async (req, res) => {
        const url = new URL(req.url ?? "/v-sum/item", "http://localhost");
        const id = String(url.searchParams.get("id") ?? "").trim();
        if (req.method === "GET") {
          if (!id) return sendJson(res, 400, { ok: false, error: "id required" });
          await store.ensureLoaded();
          const item = store.get(id);
          if (!item) return sendJson(res, 404, { ok: false, error: "not found" });
          const stored = await readTranscript(id);
          return sendJson(res, 200, {
            ok: true,
            item,
            statusText: STATUS_TEXT[item.status] ?? item.status,
            platformText: platformText(item.platform),
            transcript: {
              lang: stored?.lang ?? "",
              source: stored?.source ?? "",
              segments: stored?.segments ?? []
            }
          });
        }
        if (req.method === "DELETE") {
          if (!id) return sendJson(res, 400, { ok: false, error: "id required" });
          const removed = await store.remove(id);
          await rm2(join3(transcriptDir, `${id}.json`), { force: true }).catch(() => {
          });
          await cleanupWork(join3(workRoot, id));
          return sendJson(res, 200, { ok: true, removed });
        }
        if (req.method === "POST") {
          try {
            const body = JSON.parse(await readBody(req)) ?? {};
            const target = String(body.id ?? id).trim();
            if (!target) return sendJson(res, 400, { ok: false, error: "id required" });
            const existing = store.get(target);
            if (!existing) return sendJson(res, 404, { ok: false, error: "not found" });
            const patch = { id: target };
            if (typeof body.sessionId === "string" && body.sessionId) patch.sessionId = body.sessionId.slice(0, 100);
            if (typeof body.summary === "string") patch.summary = body.summary.slice(0, 2e5);
            if (Array.isArray(body.takeaways)) {
              patch.takeaways = body.takeaways.map((item) => String(item).slice(0, 300)).slice(0, 12);
            }
            const record = await store.upsert(patch);
            return sendJson(res, 200, { ok: true, item: record });
          } catch (error) {
            return sendJson(res, 500, { ok: false, error: String(error?.message ?? error) });
          }
        }
        return sendJson(res, 405, { ok: false, error: "method not allowed" });
      }
    })
  );
  ctx.effect?.(() => () => {
    for (const dispose of disposers.splice(0)) {
      try {
        dispose();
      } catch {
      }
    }
  }, "video-summary: dispose routes");
}
export {
  apply,
  inject,
  name
};
