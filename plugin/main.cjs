"use strict";
// AionUI Mission Control - Main Process Plugin

const i18n = require("./i18n.cjs");

function aionMissionControlMain({ app, appPath, ipcMain, shell, httpRequest, userDataDir, isTrustedSender: hostTrustedSender } = {}) {
  const fs = require("node:fs");
  const path = require("node:path");
  const os = require("node:os");
  const crypto = require("node:crypto");
  const { execFile, spawn } = require("node:child_process");
  const { fileURLToPath } = require("node:url");

  const resolvedUserData =
    userDataDir ||
    (app && typeof app.getPath === "function" ? app.getPath("userData") : path.join(os.homedir(), ".aionui-suite"));
  const resolvedAppPath =
    appPath || (app && typeof app.getAppPath === "function" ? app.getAppPath() : process.cwd());
  const resourcesDir = path.dirname(resolvedAppPath);

  const suiteDataDir = path.join(resolvedUserData, "aionui-suite");
  const cfgPath = path.join(suiteDataDir, "suite-config.json");
  const defaultTasksPath = path.join(suiteDataDir, "tasks.json");
  const dbPath = path.join(resolvedUserData, "aionui", "aionui-backend.db");
  const bundledHubIndex = path.join(resourcesDir, "hub", "index.json");
  const builtinSkillsDir = path.join(resolvedUserData, "aionui", "builtin-skills");
  const userSkillsDir = path.join(resolvedUserData, "aionui", "skills");
  const ollamaHost = (process.env.OLLAMA_HOST || "http://127.0.0.1:11434").replace(/\/+$/, "");

  const DEFAULT_CFG = {
    autoTranslate: true,
    defaultOllamaModel: "",
    customTasksPath: "",
    ollamaStartScript: "",
    customSkillDirs: [],
    githubToken: "",
    freeApi: {
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-2.5-flash",
      apiKey: "",
    },
  };

  function getGitHubHeaders() {
    const cfg = readCfg();
    const tok = String(cfg.githubToken || process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "").trim();
    const h = { "User-Agent": "AionUI-Mission-Control/1.2" };
    if (tok) h.Authorization = `Bearer ${tok}`;
    return h;
  }

  function sanitizeCfgForRenderer(cfg) {
    const c = { ...(cfg || readCfg()) };
    c.hasGithubToken = Boolean(c.githubToken || process.env.GITHUB_TOKEN || process.env.GH_TOKEN);
    delete c.githubToken;
    return c;
  }

  function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

  function readCfg() {
    try {
      if (fs.existsSync(cfgPath)) {
        const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
        return { ...DEFAULT_CFG, ...raw, freeApi: { ...DEFAULT_CFG.freeApi, ...(raw.freeApi || {}) } };
      }
    } catch {}
    return { ...DEFAULT_CFG, freeApi: { ...DEFAULT_CFG.freeApi } };
  }

  function writeCfg(patch) {
    const next = { ...readCfg(), ...patch, freeApi: { ...readCfg().freeApi, ...(patch?.freeApi || {}) } };
    ensureDir(suiteDataDir);
    const tmp = cfgPath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n", "utf8");
    fs.renameSync(tmp, cfgPath);
    return next;
  }

  function isTrustedSender(event) {
    if (typeof hostTrustedSender === "function") return Boolean(hostTrustedSender(event));
    try {
      if (!event?.senderFrame || event.senderFrame !== event.sender?.mainFrame) return false;
      const u = new URL(event.senderFrame.url);
      if (u.protocol === "file:" && resolvedAppPath) {
        return (
          path.resolve(fileURLToPath(u)).toLowerCase() ===
          path.resolve(resolvedAppPath, "out/renderer/index.html").toLowerCase()
        );
      }
      if (u.protocol === "aionui:") return true;
      return (u.protocol === "http:" || u.protocol === "https:") && (u.hostname === "127.0.0.1" || u.hostname === "localhost");
    } catch {
      return false;
    }
  }

  const portableRoot = resolvedAppPath ? path.dirname(path.dirname(path.dirname(resolvedAppPath))) : "";

  function buildChildEnv() {
    const env = { ...process.env, AGY_CLI_DISABLE_AUTO_UPDATE: "true" };
    if (portableRoot) {
      const codexHome = path.join(portableRoot, "Codex", "Home");
      if (!env.CODEX_HOME && fs.existsSync(codexHome)) env.CODEX_HOME = codexHome;
      const agyProfile = path.join(portableRoot, "Antigravity", "Data", "Profile");
      if (fs.existsSync(agyProfile)) {
        env.USERPROFILE = agyProfile;
        if (process.platform === "win32") {
          const parsed = path.parse(agyProfile);
          if (parsed.root) {
            env.HOMEDRIVE = parsed.root.replace(/\\$/, "");
            env.HOMEPATH = agyProfile.slice(env.HOMEDRIVE.length);
          }
        }
      }
    }
    return env;
  }

  function buildWinCmdArgs(bin, args = [], utf8 = true) {
    const q = s => {
      const str = String(s ?? "");
      return /[\s"&|<>^()%]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const cmdLine = [q(bin), ...args.map(q)].join(" ");
    const prefix = utf8 ? "chcp 65001>nul 2>nul & " : "";
    return ["/d", "/s", "/c", `"${prefix}${cmdLine}"`];
  }

  function execCmdSafe(bin, args, timeout = 6000, envOverride = null) {
    return new Promise(resolve => {
      const useCmd = process.platform === "win32" && /\.(cmd|bat)$/i.test(bin);
      const file = useCmd ? "cmd.exe" : bin;
      const finalArgs = useCmd ? buildWinCmdArgs(bin, args, true) : args;
      const env = envOverride ? { ...buildChildEnv(), ...envOverride } : buildChildEnv();
      for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
      execFile(
        file,
        finalArgs,
        { env, windowsHide: true, windowsVerbatimArguments: useCmd, timeout, maxBuffer: 4 * 1024 * 1024 },
        (err, stdout, stderr) => {
          resolve({ ok: !err, stdout: String(stdout || "").trim(), stderr: String(stderr || "").trim(), error: err?.message || null });
        }
      );
    });
  }

  function findExecutable(names) {
    const primaryDirs = [];
    const fallbackDirs = [];
    if (portableRoot) {
      const agyBin = path.join(portableRoot, "Antigravity", "Bin");
      const olBin = path.join(portableRoot, "LocalModels", "Runtime", "Ollama");
      if (fs.existsSync(agyBin)) primaryDirs.push(agyBin);
      if (fs.existsSync(olBin)) primaryDirs.push(olBin);
      fallbackDirs.push(
        path.join(portableRoot, "Codex", "Adapter", "node_modules", "@openai", "codex-win32-x64", "vendor", "x86_64-pc-windows-msvc", "bin"),
        path.join(portableRoot, "Codex", "Adapter", "node_modules", ".bin")
      );
    }
    const pathDirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
    const stdDirs = process.platform === "win32"
      ? [
          process.env.APPDATA ? path.join(process.env.APPDATA, "npm") : "",
          path.join(os.homedir(), "AppData", "Roaming", "npm"),
        ].filter(Boolean)
      : [
          "/opt/homebrew/bin",
          "/usr/local/bin",
          path.join(os.homedir(), ".local", "bin"),
          path.join(os.homedir(), ".npm-global", "bin"),
        ];
    const dirs = [...new Set([...primaryDirs, ...pathDirs, ...stdDirs, ...fallbackDirs])];
    const exts = process.platform === "win32" ? [".exe", ".cmd", ".bat", ""] : [""];
    for (const d of dirs) {
      for (const n of names) {
        for (const ext of exts) {
          const full = path.join(d, n + ext);
          if (fs.existsSync(full)) return full;
        }
      }
    }
    return null;
  }

  function getDiskFreeGB(targetDir = resolvedUserData) {
    try {
      const st = fs.statfsSync(targetDir);
      return Number(((st.bavail * st.bsize) / 1073741824).toFixed(1));
    } catch {
      return null;
    }
  }

  // ---- 1. Active Sessions Radar (Reads AionUI conversations + latest messages, scoped to active user) ----
  function resolveActiveUserId(db) {
    try {
      const hasUsers = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get();
      if (!hasUsers) return null;
      const uCols = new Set(db.prepare("PRAGMA table_info(users)").all().map(c => c.name));
      if (!uCols.has("id")) return null;
      if (uCols.has("last_login")) {
        const row = db.prepare("SELECT id FROM users WHERE last_login IS NOT NULL ORDER BY last_login DESC LIMIT 1").get();
        if (row?.id) return String(row.id);
      }
    } catch {}
    return null;
  }

  function getActiveSessions(limit = 30) {
    if (!fs.existsSync(dbPath)) return [];
    try {
      const { DatabaseSync } = require("node:sqlite");
      const db = new DatabaseSync(dbPath, { open: true, readOnly: true });
      try {
        const cCols = new Set(db.prepare("PRAGMA table_info(conversations)").all().map(c => c.name));
        const mCols = new Set(db.prepare("PRAGMA table_info(messages)").all().map(c => c.name));
        const updCol = cCols.has("updated_at") ? "updated_at" : cCols.has("modifyTime") ? "modifyTime" : "rowid";
        const creCol = cCols.has("created_at") ? "created_at" : cCols.has("createTime") ? "createTime" : updCol;
        const msgTsCol = mCols.has("created_at") ? "created_at" : mCols.has("createdAt") ? "createdAt" : "rowid";
        const conds = [];
        const params = [];
        if (cCols.has("archived_at")) conds.push("archived_at IS NULL");
        const activeUid = cCols.has("user_id") ? resolveActiveUserId(db) : null;
        if (activeUid) {
          conds.push("user_id = ?");
          params.push(activeUid);
        }
        const whereSql = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
        params.push(limit);
        const rows = db
          .prepare(`SELECT id, name, type, model, extra, ${creCol} AS createTs, ${updCol} AS updateTs FROM conversations ${whereSql} ORDER BY ${updCol} DESC LIMIT ?`)
          .all(...params);
        const lastMsgStmt = db.prepare(
          `SELECT position, type, ${msgTsCol} AS msgTs FROM messages WHERE conversation_id = ? ORDER BY ${msgTsCol} DESC LIMIT 1`
        );
        const now = Date.now();
        return rows.map(r => {
          let extra = {};
          try { extra = typeof r.extra === "string" ? JSON.parse(r.extra) : (r.extra || {}); } catch {}
          let lastMsg = null;
          try { lastMsg = lastMsgStmt.get(r.id); } catch {}
          const modMs = Number(r.updateTs) || Number(r.createTs) || 0;
          const ageHours = modMs > 0 ? (now - modMs) / 3600000 : 999;
          const backend = String(extra.backend || r.type || "chat");
          const state =
            ageHours < 0.08 && lastMsg?.position === "right"
              ? "running"
              : ageHours < 72
              ? "active"
              : "stale";
          const nativeSid = extra.acpSessionId || extra.sessionId || extra.acp_session_id || null;
          return {
            id: String(r.id),
            name: String(r.name || r.id),
            backend,
            workspace: String(extra.workspace || ""),
            acpSessionId: nativeSid,
            modifiedAt: modMs > 0 ? new Date(modMs).toISOString() : null,
            ageHours: Number(ageHours.toFixed(1)),
            state,
            canArchive: cCols.has("archived_at"),
            canNativeCompact: /antigravity|agy/i.test(backend) && Boolean(nativeSid),
            supportsSlashCompact: /codex|copilot/i.test(backend),
          };
        });
      } finally {
        db.close();
      }
    } catch {
      return [];
    }
  }

  function archiveSession(convId) {
    const id = String(convId || "").trim();
    if (!id) return { ok: false, error: "Missing conversation ID" };
    if (!fs.existsSync(dbPath)) return { ok: false, error: "AionUI database not found" };
    try {
      const { DatabaseSync } = require("node:sqlite");
      const db = new DatabaseSync(dbPath, { open: true });
      try {
        db.exec("PRAGMA busy_timeout = 3000;");
        const cCols = new Set(db.prepare("PRAGMA table_info(conversations)").all().map(c => c.name));
        if (!cCols.has("archived_at")) return { ok: false, error: "Current AionUI schema does not support archiving" };
        const activeUid = cCols.has("user_id") ? resolveActiveUserId(db) : null;
        const ts = Date.now();
        const res = activeUid
          ? db.prepare("UPDATE conversations SET archived_at = ? WHERE id = ? AND user_id = ? AND archived_at IS NULL").run(ts, id, activeUid)
          : db.prepare("UPDATE conversations SET archived_at = ? WHERE id = ? AND archived_at IS NULL").run(ts, id);
        if (!res.changes) return { ok: false, error: "Conversation not found or already archived" };
        return { ok: true, id, archivedAt: ts };
      } finally {
        db.close();
      }
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  async function compactSession(session) {
    if (!session?.acpSessionId) return { ok: false, error: "No native ACP session ID found for this conversation" };
    const agyBin = findExecutable(["agy", "antigravity"]);
    if (!agyBin) return { ok: false, error: "agy CLI not found in PATH" };
    const r = await execCmdSafe(agyBin, ["conversations", "compact", "--yes", String(session.acpSessionId)], 25000);
    return r.ok
      ? { ok: true, output: r.stdout || "Compacted cleanly (backup preserved)" }
      : { ok: false, error: r.stderr || r.error || "Compact failed" };
  }

  // ---- 2. All-Provider Version & Update Center (Reads all 43 agent_metadata + AionUI + Ollama) ----
  const NPM_PKG_MAP = {
    codex: "@openai/codex",
    claude: "@anthropic-ai/claude-code",
    gemini: "@google/gemini-cli",
    qwen: "@qwen-code/qwen-code",
    opencode: "opencode-ai",
    copilot: "@github/copilot",
  };

  async function fetchJsonQuiet(url, timeout = 4500) {
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), timeout);
      const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "AionUI-Mission-Control/1.1" } });
      clearTimeout(t);
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }

  function extractVer(str) {
    const m = String(str || "").match(/(\d+\.\d+\.\d+(?:-[\w.]+)?)/);
    return m ? m[1] : null;
  }

  function classifyCliSource(binPath) {
    if (!binPath) return "missing";
    const norm = String(binPath).replace(/\\/g, "/").toLowerCase();
    if (/\/microsoft\/winget\/packages\//.test(norm)) return "winget";
    if (/\/microsoft vs code\//.test(norm) || /\/vscode\//.test(norm)) return "vscode";
    if (/\/homebrew\/|\/cellar\//.test(norm)) return "homebrew";
    if (/\/node_modules\//.test(norm) && !/\/(roaming\/npm|\.npm-global|nvm|volta|fnm)\//.test(norm)) {
      return "bundled-adapter";
    }
    return "npm-or-path";
  }

  function findGlobalNpmBin(cmdName) {
    const dirs = process.platform === "win32"
      ? [process.env.APPDATA ? path.join(process.env.APPDATA, "npm") : "", path.join(os.homedir(), "AppData", "Roaming", "npm")].filter(Boolean)
      : ["/opt/homebrew/bin", "/usr/local/bin", path.join(os.homedir(), ".npm-global", "bin")];
    const exts = process.platform === "win32" ? [".cmd", ".exe", ""] : [""];
    for (const d of dirs) {
      for (const ext of exts) {
        const full = path.join(d, cmdName + ext);
        if (fs.existsSync(full)) return full;
      }
    }
    return null;
  }

  async function checkUpdates() {
    const items = [];
    // A. AionUI Desktop App itself
    let appVer = null;
    try {
      const diag = path.join(resolvedUserData, "auto-update-diagnostics.json");
      if (fs.existsSync(diag)) appVer = JSON.parse(fs.readFileSync(diag, "utf8")).currentAppVersion || null;
      if (!appVer && app?.getVersion) appVer = app.getVersion();
    } catch {}
    const aionRel = await fetchJsonQuiet("https://api.github.com/repos/iOfficeAI/AionUi/releases/latest");
    const aionLatest = extractVer(aionRel?.tag_name);
    items.push({
      id: "aionui-app",
      name: "AionUI",
      kind: "app",
      current: appVer || "unknown",
      latest: aionLatest,
      hasUpdate: Boolean(appVer && aionLatest && appVer !== aionLatest),
      url: aionRel?.html_url || "https://github.com/iOfficeAI/AionUi/releases",
      updateHint: "Download latest release; then run Plugin Loader APPLY once (1s)",
    });

    // B. Local Ollama
    const ol = await getOllamaStatus();
    const ollamaBin = findExecutable(["ollama"]);
    let olLocalVer = ol.version || null;
    if (!olLocalVer && ollamaBin) {
      const ov = await execCmdSafe(ollamaBin, ["--version"], 3000);
      olLocalVer = extractVer(ov.stdout || ov.stderr);
    }
    const olRel = await fetchJsonQuiet("https://api.github.com/repos/ollama/ollama/releases/latest");
    const olLatest = extractVer(olRel?.tag_name);
    const isPortableOllama = Boolean(
      portableRoot &&
      ollamaBin &&
      path.resolve(ollamaBin).toLowerCase().startsWith(path.resolve(portableRoot).toLowerCase() + path.sep)
    );
    const hasPkgMgr = !isPortableOllama && (process.platform === "win32"
      ? Boolean(findExecutable(["winget"]))
      : process.platform === "darwin"
      ? Boolean(findExecutable(["brew"]))
      : false);
    items.push({
      id: "ollama",
      name: "Ollama",
      kind: "runtime",
      current: olLocalVer ? (ol.online ? olLocalVer : `${olLocalVer} (stopped)`) : ollamaBin ? "installed (stopped)" : "not found",
      latest: olLatest,
      hasUpdate: Boolean(olLocalVer && olLatest && olLocalVer !== olLatest),
      canAutoUpdate: hasPkgMgr,
      url: olRel?.html_url || "https://github.com/ollama/ollama/releases",
      updateHint: isPortableOllama
        ? "Portable Ollama detected — download latest release to update in place"
        : process.platform === "win32"
        ? "winget upgrade Ollama.Ollama"
        : "Download latest Ollama installer",
    });

    // C. Dynamically inspect ALL connectable CLI agents registered in AionUI's agent_metadata
    let agents = [];
    if (fs.existsSync(dbPath)) {
      try {
        const { DatabaseSync } = require("node:sqlite");
        const db = new DatabaseSync(dbPath, { open: true, readOnly: true });
        try {
          agents = db
            .prepare("SELECT backend, name, command, last_check_status, available_commands FROM agent_metadata ORDER BY sort_order")
            .all();
        } finally {
          db.close();
        }
      } catch {}
    }

    const activeAgents = agents.filter(a => a.backend && (a.last_check_status === "online" || (a.command && a.command !== "npx" && findExecutable([a.command]))));
    await Promise.all(
      activeAgents.map(async ag => {
        const cmdName = ag.command || ag.backend;
        const bin = findExecutable([cmdName, ag.backend]);
        let curVer = null;
        if (bin) {
          const r = await execCmdSafe(bin, ["--version"], 4000);
          curVer = extractVer(r.stdout || r.stderr);
        }
        let latest = null;
        let url = "";
        let updateCmd = "";
        let canAuto = false;
        const npmPkg = NPM_PKG_MAP[ag.backend];
        const cliSource = classifyCliSource(bin);
        if (npmPkg) {
          const reg = await fetchJsonQuiet(`https://registry.npmjs.org/${encodeURIComponent(npmPkg)}/latest`);
          latest = extractVer(reg?.version);
          url = `https://www.npmjs.com/package/${npmPkg}`;
          if (cliSource === "winget") {
            updateCmd = "Managed by WinGet (run: winget upgrade)";
          } else if (cliSource === "vscode") {
            updateCmd = "Managed by VS Code shim (update via VS Code)";
          } else if (cliSource === "homebrew") {
            updateCmd = "Managed by Homebrew (run: brew upgrade)";
          } else if (cliSource === "bundled-adapter") {
            const gBin = findGlobalNpmBin(ag.backend);
            let gNote = "";
            if (gBin && path.resolve(gBin).toLowerCase() !== path.resolve(bin).toLowerCase()) {
              const gr = await execCmdSafe(gBin, ["--version"], 3500);
              const gVer = extractVer(gr.stdout || gr.stderr);
              if (gVer) gNote = ` · Global npm has ${gVer} (shadowed by adapter in PATH)`;
            }
            updateCmd = `Bundled adapter binary${gNote || " (update adapter or prioritize global npm in PATH)"}`;
          } else {
            updateCmd = `npm install -g ${npmPkg}@latest`;
            canAuto = Boolean(findExecutable(["npm"]));
          }
        } else if (ag.backend === "antigravity") {
          updateCmd = "agy update";
          url = "https://github.com/iOfficeAI/AionUi";
          canAuto = Boolean(bin);
        }
        let cmds = [];
        try { cmds = JSON.parse(ag.available_commands || "[]").map(c => c.name || c.command || c); } catch {}
        items.push({
          id: "agent-" + ag.backend,
          name: ag.name || ag.backend,
          backend: ag.backend,
          kind: "agent",
          installSource: cliSource,
          status: ag.last_check_status || "detected",
          current: curVer || (bin ? "installed" : "not in PATH"),
          latest,
          hasUpdate: Boolean(curVer && latest && curVer !== latest),
          canAutoUpdate: canAuto,
          url,
          updateHint: updateCmd || "Check vendor CLI release",
          slashCommandsCount: cmds.length,
        });
      })
    );

    return { ok: true, totalKnownAgents: agents.length, items };
  }

  function runSpawnStream(bin, args, timeout = 180000, envOverride = null, onProgress = null) {
    return new Promise(resolve => {
      const useCmd = process.platform === "win32" && /\.(cmd|bat)$/i.test(bin);
      const file = useCmd ? "cmd.exe" : bin;
      const finalArgs = useCmd ? buildWinCmdArgs(bin, args, true) : args;
      const env = envOverride ? { ...buildChildEnv(), ...envOverride } : buildChildEnv();
      for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
      const child = spawn(file, finalArgs, {
        env,
        windowsHide: true,
        windowsVerbatimArguments: useCmd,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let out = "", errBuf = "", settled = false;
      const stripAnsi = s => String(s || "").replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, "").replace(/\r/g, "\n");
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try { child.kill(); } catch {}
        resolve({ ok: false, stdout: out.trim(), stderr: errBuf.trim(), error: "Update timed out" });
      }, timeout);
      const onData = (isErr, buf) => {
        const clean = stripAnsi(buf.toString("utf8"));
        if (isErr) errBuf = (errBuf + clean).slice(-8000);
        else out = (out + clean).slice(-8000);
        const lines = clean.split("\n").map(l => l.trim()).filter(Boolean);
        const lastLine = lines[lines.length - 1] || "";
        if (typeof onProgress === "function") onProgress(lastLine, (out + "\n" + errBuf).trim().slice(-2000));
      };
      child.stdout?.on("data", b => onData(false, b));
      child.stderr?.on("data", b => onData(true, b));
      child.on("error", e => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: false, stdout: out.trim(), stderr: errBuf.trim(), error: e?.message || "Spawn failed" });
      });
      child.on("close", code => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: code === 0, stdout: out.trim(), stderr: errBuf.trim(), error: code === 0 ? null : `Exited with code ${code}` });
      });
    });
  }

  async function cleanupOldUpdateBinaries(binPath) {
    const out = { removed: [], freedBytes: 0, viaTrash: false };
    if (!binPath) return out;
    try {
      const resolved = path.resolve(String(binPath));
      const dir = path.dirname(resolved);
      const base = path.basename(resolved);
      if (!base || !fs.existsSync(dir)) return out;
      const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`^${escaped}\\.\\d+\\.old$`, process.platform === "win32" ? "i" : "");
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!re.test(ent.name)) continue;
        const full = path.join(dir, ent.name);
        let st;
        try { st = fs.lstatSync(full); } catch { continue; }
        if (!st.isFile() || st.isSymbolicLink()) continue;
        try {
          if (shell && typeof shell.trashItem === "function") {
            await shell.trashItem(full);
            out.viaTrash = true;
          } else {
            fs.rmSync(full, { force: true });
          }
          out.removed.push(ent.name);
          out.freedBytes += st.size || 0;
        } catch {}
      }
    } catch {}
    return out;
  }

  async function runUpdate(sender, itemId) {
    const id = String(itemId || "").trim();
    if (!id) return { ok: false, error: "Missing update target id" };

    const emit = payload => {
      try { if (sender && !sender.isDestroyed()) sender.send("aion-suite:update-progress", { id, ...payload }); } catch {}
    };

    if (id === "aionui-app") {
      const url = "https://github.com/iOfficeAI/AionUi/releases/latest";
      if (shell?.openExternal) await shell.openExternal(url);
      return { ok: true, openedUrl: true, output: "Opened AionUI releases page (desktop app cannot overwrite itself while running)." };
    }

    let bin = null, args = [], envOverride = null, label = id;
    if (id === "ollama") {
      label = "Ollama";
      if (process.platform === "win32") {
        bin = findExecutable(["winget"]);
        if (!bin) return { ok: false, error: "winget not found; use the release page to update Ollama." };
        args = ["upgrade", "--id", "Ollama.Ollama", "--accept-package-agreements", "--accept-source-agreements"];
      } else if (process.platform === "darwin") {
        bin = findExecutable(["brew"]);
        if (!bin) return { ok: false, error: "Homebrew not found; use the release page to update Ollama." };
        args = ["upgrade", "ollama"];
      } else {
        return { ok: false, error: "Automatic Ollama update is not supported on this OS." };
      }
    } else if (id === "agent-antigravity") {
      label = "Antigravity CLI";
      bin = findExecutable(["agy", "antigravity"]);
      if (!bin) return { ok: false, error: "Antigravity CLI not found in PATH." };
      args = ["update"];
      envOverride = { AGY_CLI_DISABLE_AUTO_UPDATE: undefined };
    } else if (id.startsWith("agent-")) {
      const backend = id.slice(6);
      const npmPkg = NPM_PKG_MAP[backend];
      if (!npmPkg) return { ok: false, error: `No automatic updater configured for "${backend}".` };
      bin = findExecutable(["npm"]);
      if (!bin) return { ok: false, error: "npm not found in PATH." };
      label = npmPkg;
      args = ["install", "-g", `${npmPkg}@latest`];
    } else {
      return { ok: false, error: `Unsupported update target: ${id}` };
    }

    let pct = 12;
    emit({ stage: "running", pct, line: `${path.basename(bin)} ${args.join(" ")}` });
    const heartbeat = setInterval(() => {
      if (pct < 82) {
        pct = Math.min(82, pct + 3);
        emit({ stage: "running", pct });
      }
    }, 900);

    const r = await runSpawnStream(bin, args, 180000, envOverride, (line, log) => {
      const pctMatch = line.match(/\b(\d{1,3})%/);
      if (pctMatch) {
        const parsed = Number(pctMatch[1]);
        if (parsed >= 0 && parsed <= 100) pct = Math.max(pct, Math.min(88, parsed));
      } else if (line) {
        pct = Math.min(86, pct + 4);
      }
      emit({ stage: "running", pct, line, log });
    });
    clearInterval(heartbeat);

    if (r.ok) {
      let cleaned = { removed: [], freedBytes: 0, viaTrash: false };
      if (id === "agent-antigravity" && bin) {
        emit({ stage: "verifying", pct: 91, line: "Cleaning old backup binaries..." });
        cleaned = await cleanupOldUpdateBinaries(bin);
      }
      const cleanNote = cleaned.removed.length
        ? `\n[Auto-Cleanup] Removed ${cleaned.removed.length} old backup binary (${(cleaned.freedBytes / 1048576).toFixed(1)} MB${cleaned.viaTrash ? " -> Recycle Bin" : ""}): ${cleaned.removed.join(", ")}`
        : "";
      const finalOut = ((r.stdout || r.stderr || `${label} updated.`) + cleanNote).slice(-1800);
      emit({ stage: "verifying", pct: 95, line: cleanNote ? cleanNote.trim() : "Verifying installed version...", log: finalOut });
      return { ok: true, output: finalOut, cleanedOldFiles: cleaned };
    }
    emit({ stage: "error", pct: 100, line: r.error || "Update failed", log: (r.stderr || r.stdout || r.error || "").slice(-1200) });
    return { ok: false, error: (r.stderr || r.stdout || r.error || "Update failed").slice(-1200) };
  }

  // ---- 3. Ollama, AionUI Providers & Streaming Workbench ----
  async function getOllamaStatus() {
    const out = { online: false, version: null, models: [], running: [] };
    try {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 2500);
      const vr = await fetch(ollamaHost + "/api/version", { signal: ac.signal });
      clearTimeout(t);
      if (!vr.ok) return out;
      out.online = true;
      out.version = (await vr.json()).version || null;
      const [tr, pr] = await Promise.all([
        fetch(ollamaHost + "/api/tags").then(r => (r.ok ? r.json() : { models: [] })).catch(() => ({ models: [] })),
        fetch(ollamaHost + "/api/ps").then(r => (r.ok ? r.json() : { models: [] })).catch(() => ({ models: [] })),
      ]);
      out.models = (tr.models || []).map(m => ({
        name: m.name,
        sizeGB: Number(((m.size || 0) / 1e9).toFixed(2)),
        params: m.details?.parameter_size || "",
        quant: m.details?.quantization_level || "",
      }));
      out.running = (pr.models || []).map(m => ({
        name: m.name,
        sizeGB: Number(((m.size || 0) / 1e9).toFixed(2)),
        vramGB: Number(((m.size_vram || 0) / 1e9).toFixed(2)),
      }));
    } catch {}
    return out;
  }

  async function ollamaAction(action, model) {
    if (action === "start") {
      try {
        const cfg = readCfg();
        if (cfg.ollamaStartScript && fs.existsSync(cfg.ollamaStartScript)) {
          const ext = path.extname(cfg.ollamaStartScript).toLowerCase();
          if (ext === ".ps1" && process.platform === "win32") {
            await execCmdSafe("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", cfg.ollamaStartScript], 10000);
          } else {
            spawn(cfg.ollamaStartScript, [], { detached: true, stdio: "ignore", windowsHide: true }).unref();
          }
        } else {
          spawn("ollama", ["serve"], { detached: true, stdio: "ignore", windowsHide: true }).unref();
        }
        for (let i = 0; i < 6; i++) {
          await new Promise(r => setTimeout(r, 400));
          const st = await getOllamaStatus();
          if (st.online) return { ok: true, status: st };
        }
        return { ok: true, status: await getOllamaStatus() };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    }
    if (!model) return { ok: false, error: "Missing model name" };
    if (action === "load" || action === "unload") {
      try {
        const r = await fetch(ollamaHost + "/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, prompt: "", stream: false, keep_alive: action === "load" ? "10m" : 0 }),
        });
        if (!r.ok) return { ok: false, error: "Ollama HTTP " + r.status };
        return { ok: true, status: await getOllamaStatus() };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    }
    return { ok: false, error: "Unsupported Ollama action" };
  }

  async function getAionProviders({ includeKey = false } = {}) {
    let rawList = [];
    if (typeof httpRequest === "function") {
      try {
        const res = await httpRequest("GET", "/api/providers");
        rawList = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      } catch {}
    }
    if (!rawList.length && fs.existsSync(dbPath)) {
      try {
        const { DatabaseSync } = require("node:sqlite");
        const db = new DatabaseSync(dbPath, { open: true, readOnly: true });
        try {
          rawList = db.prepare("SELECT id, platform, name, base_url, models, enabled, model_enabled, is_full_url, length(api_key_encrypted) as key_len FROM providers").all().map(r => ({
            id: r.id,
            platform: r.platform || "custom",
            name: r.name || r.platform || "API",
            base_url: r.base_url || "",
            models: (() => { try { return JSON.parse(r.models || "[]"); } catch { return []; } })(),
            enabled: r.enabled !== 0,
            model_enabled: (() => { try { return r.model_enabled ? JSON.parse(r.model_enabled) : null; } catch { return null; } })(),
            is_full_url: Boolean(r.is_full_url),
            _hasKey: Number(r.key_len || 0) > 0,
          }));
        } finally {
          db.close();
        }
      } catch {}
    }
    const out = [];
    for (const p of rawList) {
      if (p.enabled === false) continue;
      const modelsRaw = Array.isArray(p.models) ? p.models : Array.isArray(p.model) ? p.model : [];
      const me = p.model_enabled && typeof p.model_enabled === "object" ? p.model_enabled : null;
      const models = modelsRaw.filter(m => (!me || me[m] !== false) && !/image|embed|rerank|dall-e|imagen/i.test(String(m)));
      if (!models.length) continue;
      const rawKey = typeof p.api_key === "string" ? p.api_key : typeof p.apiKey === "string" ? p.apiKey : "";
      const item = {
        id: String(p.id || ""),
        name: String(p.name || p.platform || "API"),
        platform: String(p.platform || "custom"),
        baseUrl: String(p.base_url || p.baseUrl || ""),
        isFullUrl: Boolean(p.is_full_url || p.isFullUrl),
        models,
        hasKey: Boolean(rawKey || p._hasKey),
      };
      if (includeKey) item.apiKey = rawKey;
      out.push(item);
    }
    return out;
  }

  const activeControllers = new Map();

  async function streamOpenAICompat(url, apiKey, model, sys, input, ac, t0, send) {
    const headers = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const r = await fetch(url, {
      method: "POST",
      signal: ac.signal,
      headers,
      body: JSON.stringify({ model, stream: true, temperature: 0.2, messages: [{ role: "system", content: sys }, { role: "user", content: input }] }),
    });
    if (!r.ok) throw new Error(`API HTTP ${r.status}: ${(await r.text()).slice(0, 140)}`);
    let full = "", buf = "";
    const reader = r.body.getReader(), dec = new TextDecoder("utf-8");
    while (true) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: !done });
      let idx;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const delta = JSON.parse(raw).choices?.[0]?.delta?.content || "";
          if (delta) { full += delta; send({ type: "token", text: full, elapsedMs: Date.now() - t0 }); }
        } catch {}
      }
      if (done) break;
    }
    return full;
  }

  async function streamGeminiNative(baseUrl, apiKey, model, sys, input, ac, t0, send) {
    const cleanBase = (baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
    const ver = /\/v1(beta)?$/i.test(cleanBase) ? "" : "/v1beta";
    const url = `${cleanBase}${ver}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
    const r = await fetch(url, {
      method: "POST",
      signal: ac.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: input }] }], generationConfig: { temperature: 0.2 } }),
    });
    if (!r.ok) throw new Error(`Gemini HTTP ${r.status}: ${(await r.text()).slice(0, 140)}`);
    let full = "", buf = "";
    const reader = r.body.getReader(), dec = new TextDecoder("utf-8");
    while (true) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: !done });
      let idx;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith("data:")) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === "[DONE]") continue;
        try {
          const delta = (JSON.parse(raw).candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
          if (delta) { full += delta; send({ type: "token", text: full, elapsedMs: Date.now() - t0 }); }
        } catch {}
      }
      if (done) break;
    }
    return full;
  }

  async function runLlmStream(sender, payload) {
    const reqId = String(payload?.reqId || Date.now());
    const mode = payload?.mode || "refine_prompt";
    const lang = i18n.normalizeSuiteLang(payload?.lang || "en-US");
    const input = String(payload?.input || "").trim();
    const engine = payload?.engine || "ollama";
    const providerId = String(payload?.providerId || "");
    const cfg = readCfg();
    const model = payload?.model || cfg.defaultOllamaModel || "";
    if (!input) return { ok: false, error: "Empty input" };

    const prompts = i18n.getToolPromptsForLang(lang);
    const sys = prompts[mode] || prompts.refine_prompt;
    const ac = new AbortController();
    activeControllers.set(reqId, ac);
    const t0 = Date.now();
    const send = obj => { try { if (sender && !sender.isDestroyed()) sender.send("aion-suite:llm-chunk", { reqId, ...obj }); } catch {} };

    try {
      let full = "";
      if (engine === "aion") {
        const prov = (await getAionProviders({ includeKey: true })).find(p => p.id === providerId);
        if (!prov) throw new Error("Provider not found; click Refresh");
        const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(prov.baseUrl || "");
        if (!isLocal && (!prov.apiKey || /^\*+$/.test(prov.apiKey))) throw new Error(`No usable key for ${prov.name}`);
        send({ type: "stage", text: `${prov.name} (${model})...` });
        if (prov.platform === "gemini" && !/\/openai/i.test(prov.baseUrl || "")) {
          full = await streamGeminiNative(prov.baseUrl, prov.apiKey, model, sys, input, ac, t0, send);
        } else {
          const base = (prov.baseUrl || "").replace(/\/+$/, "");
          const url = prov.isFullUrl || /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
          full = await streamOpenAICompat(url, prov.apiKey, model, sys, input, ac, t0, send);
        }
      } else if (engine === "free-api") {
        const fa = cfg.freeApi || {};
        if (!fa.apiKey || !fa.baseUrl) throw new Error("Custom API key not configured");
        send({ type: "stage", text: `${fa.model}...` });
        full = await streamOpenAICompat(fa.baseUrl.replace(/\/+$/, "") + "/chat/completions", fa.apiKey, fa.model, sys, input, ac, t0, send);
      } else {
        if (!model) throw new Error("No local Ollama model selected");
        send({ type: "stage", text: `Ollama (${model})...` });
        const r = await fetch(ollamaHost + "/api/chat", {
          method: "POST",
          signal: ac.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model, stream: true, keep_alive: "5m", messages: [{ role: "system", content: sys }, { role: "user", content: input }], options: { temperature: 0.2, num_predict: 768 } }),
        });
        if (!r.ok) throw new Error(`Ollama HTTP ${r.status}`);
        let buf = "";
        const reader = r.body.getReader(), dec = new TextDecoder("utf-8");
        while (true) {
          const { value, done } = await reader.read();
          if (value) buf += dec.decode(value, { stream: !done });
          let idx;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx).trim();
            buf = buf.slice(idx + 1);
            if (!line) continue;
            try {
              const j = JSON.parse(line);
              if (j.error) throw new Error(j.error);
              const delta = j.message?.content || "";
              if (delta) { full += delta; send({ type: "token", text: full, elapsedMs: Date.now() - t0 }); }
            } catch (e) { if (e.message && !e.message.includes("JSON")) throw e; }
          }
          if (done) break;
        }
      }
      send({ type: "done", text: full, model, elapsedMs: Date.now() - t0 });
      return { ok: true, text: full, model, elapsedMs: Date.now() - t0 };
    } catch (e) {
      const msg = ac.signal.aborted ? "Aborted" : (e.message || String(e));
      send({ type: "error", error: msg, elapsedMs: Date.now() - t0 });
      return { ok: false, error: msg };
    } finally {
      activeControllers.delete(reqId);
    }
  }

  // ---- 4. Dynamic System-Language Translation with Disk Cache & Real Failure-Only Rate-Limit Detection ----
  const TRANS_CACHE_VERSION = "v2::";
  const transCachePath = path.join(suiteDataDir, "trans-cache.json");
  const transCache = new Map();
  let transCacheDirty = false;
  let transSaveTimer = null;
  try {
    if (fs.existsSync(transCachePath)) {
      const saved = JSON.parse(fs.readFileSync(transCachePath, "utf8"));
      if (saved && typeof saved === "object") {
        for (const [k, v] of Object.entries(saved)) {
          if (typeof v === "string") transCache.set(k, v);
        }
      }
    }
  } catch {}
  function scheduleSaveTransCache() {
    transCacheDirty = true;
    if (transSaveTimer) return;
    transSaveTimer = setTimeout(() => {
      transSaveTimer = null;
      if (!transCacheDirty) return;
      transCacheDirty = false;
      try {
        ensureDir(suiteDataDir);
        const obj = {};
        const entries = Array.from(transCache.entries()).slice(-800);
        for (const [k, v] of entries) obj[k] = v;
        fs.writeFileSync(transCachePath, JSON.stringify(obj), "utf8");
      } catch {}
    }, 1200);
    if (typeof transSaveTimer.unref === "function") transSaveTimer.unref();
  }
  let lastTransRateLimited = false;

  function looksAlreadyInTargetLang(text, code) {
    const len = text.length;
    if (!len) return true;
    const ratio = re => ((text.match(re) || []).length) / len;
    if (code === "zh-TW" || code === "zh-CN") return ratio(/[\u4e00-\u9fff]/g) > 0.35;
    if (code === "ja") return ratio(/[\u3040-\u30ff]/g) > 0.12;
    if (code === "ko") return ratio(/[\uac00-\ud7af]/g) > 0.25;
    if (code === "ru" || code === "uk") return ratio(/[\u0400-\u04ff]/g) > 0.35;
    if (code === "fa") return ratio(/[\u0600-\u06ff]/g) > 0.35;
    if (code === "en") return ratio(/[A-Za-z]/g) > 0.55 && ratio(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff]/g) < 0.05;
    return false;
  }

  async function translateChunk(chunk, targetCode) {
    let sawRateLimit = false;
    // 1. Primary: Google Translate gtx endpoint (high reliability, clean full-paragraph support)
    try {
      const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetCode)}&dt=t&q=${encodeURIComponent(chunk)}`;
      const ac = new AbortController();
      const tm = setTimeout(() => ac.abort(), 5500);
      const r = await fetch(u, { signal: ac.signal, headers: { "User-Agent": "Mozilla/5.0" } });
      clearTimeout(tm);
      if (r.ok) {
        const arr = await r.json();
        const tr = Array.isArray(arr?.[0]) ? arr[0].map(s => s?.[0] || "").join("") : "";
        if (tr.trim()) return tr.trim();
      } else if (r.status === 429 || r.status === 403) {
        sawRateLimit = true;
      }
    } catch {}
    // 2. Fallback: MyMemory (only called if Google fails)
    const src = /[\u4e00-\u9fff]/.test(chunk) ? "zh-CN" : /[\u3040-\u30ff]/.test(chunk) ? "ja" : /[\uac00-\ud7af]/.test(chunk) ? "ko" : /[\u0400-\u04ff]/.test(chunk) ? "ru" : targetCode === "en" ? "auto" : "en";
    if (src !== "auto" && src !== targetCode) {
      try {
        const u = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(src + "|" + targetCode)}`;
        const ac = new AbortController();
        const tm = setTimeout(() => ac.abort(), 5500);
        const r = await fetch(u, { signal: ac.signal, headers: { "User-Agent": "AionUI-Mission-Control/1.2" } });
        clearTimeout(tm);
        if (r.ok) {
          const d = await r.json();
          if (d?.quotaFinished || /MYMEMORY WARNING/i.test(String(d?.responseData?.translatedText || ""))) {
            sawRateLimit = true;
          } else if (d?.responseStatus === 200 && d?.responseData?.translatedText) {
            return String(d.responseData.translatedText).trim();
          }
        } else if (r.status === 429) {
          sawRateLimit = true;
        }
      } catch {}
    }
    if (sawRateLimit) lastTransRateLimited = true;
    return chunk;
  }

  async function translateText(text, targetLang = "en-US") {
    const clean = String(text || "").trim();
    if (!clean) return "";
    const code = i18n.getTranslateCode(targetLang);
    if (looksAlreadyInTargetLang(clean, code)) return clean;
    const key = `${TRANS_CACHE_VERSION}${code}::${clean}`;
    if (transCache.has(key)) return transCache.get(key);
    const chunks = [];
    let remaining = Array.from(clean);
    while (remaining.length) {
      let end = Math.min(480, remaining.length);
      if (end < remaining.length && /[A-Za-z0-9_-]/.test(remaining[end - 1]) && /[A-Za-z0-9_-]/.test(remaining[end])) {
        const boundary = remaining.slice(0, end).join("").search(/\s+\S*$/);
        if (boundary > 0) end = boundary + 1;
      }
      chunks.push(remaining.splice(0, end).join(""));
    }
    const out = [];
    for (const c of chunks) {
      const translated = await translateChunk(c, code);
      // Never cache a partial translation when a chunk failed.
      if (translated.trim() === c.trim()) return clean;
      out.push(translated);
    }
    const tr = out.join("\n").trim() || clean;
    if (tr !== clean) {
      if (transCache.size > 900) transCache.clear();
      transCache.set(key, tr);
      scheduleSaveTransCache();
    }
    return tr;
  }

  // ---- 5. Multi-Agent & Global Skill Hub + Safe SKILL.md Importer ----
  const OFFICIAL_SKILL_REPOS = [
    { repo: "anthropics/skills", label: "Anthropic", branch: "main" },
    { repo: "openai/skills", label: "OpenAI", branch: "main" },
    { repo: "github/awesome-copilot", label: "GitHub Official", branch: "main" },
    { repo: "microsoft/skills", label: "Microsoft", branch: "main" },
    { repo: "vercel-labs/agent-skills", label: "Vercel", branch: "main" },
    { repo: "obra/superpowers", label: "Superpowers", branch: "main" },
    { repo: "huggingface/skills", label: "HuggingFace", branch: "main" },
    { repo: "cloudflare/skills", label: "Cloudflare", branch: "main" },
    { repo: "expo/skills", label: "Expo", branch: "main" },
    { repo: "remotion-dev/skills", label: "Remotion", branch: "main" },
  ];
  const COMMUNITY_PACK_REPOS = [
    { repo: "ComposioHQ/awesome-claude-skills", label: "Composio Pack", branch: "master" },
    { repo: "alirezarezvani/claude-skills", label: "Community Pack", branch: "main" },
  ];
  const SKILL_CATALOG_TTL_MS = 24 * 60 * 60 * 1000;
  const bundledSkillCatalogPath = path.join(__dirname, "skill-catalog.json");
  const cachedSkillCatalogPath = path.join(suiteDataDir, "skill-catalog-cache.json");
  const CDN_SKILL_CATALOG_URL = "https://raw.githubusercontent.com/bongoduck/aionui-mission-control/main/plugin/skill-catalog.json";
  let parsedCatalogCache = null;

  function hydrateCatalogPayload(raw) {
    if (!raw || !Array.isArray(raw.repos) || !Array.isArray(raw.entries)) return { official: [], community: [] };
    const official = [];
    const community = [];
    for (const row of raw.entries) {
      if (!Array.isArray(row) || row.length < 3) continue;
      const src = raw.repos[row[0]];
      if (!src) continue;
      const skillPath = String(row[1] || "");
      const folder = String(row[2] || "");
      const funcCat = String(row[3] || "") || classifySkillFunction(folder, skillPath);
      const isOff = src.group === "official";
      const pretty = prettifySkillName(folder);
      const parts = skillPath.split("/");
      const tier = parts.includes(".curated") ? "curated" : parts.includes(".experimental") ? "experimental" : parts.includes(".system") ? "system" : "official";
      const item = {
        id: `${isOff ? "off" : "pack"}-${src.repo}-${skillPath}`,
        name: pretty,
        skillName: folder,
        slug: `${src.repo}/${skillPath.replace(/\/SKILL\.md$/i, "")}`,
        source: src.label,
        category: "skill",
        funcCat,
        version: tier,
        stars: null,
        updatedAt: String(raw.generatedAt || "").slice(0, 10),
        description: `${src.label} Agent Skill (${folder}) — ready-to-import SKILL.md compatible with AionUI, Antigravity, Codex, Claude Code & Global ~/.agents.`,
        isCatalogTemplate: true,
        url: `https://github.com/${src.repo}/blob/${src.branch}/${skillPath}`,
        repoFullName: src.repo,
        branch: src.branch,
        skillPath,
        verified: isOff,
      };
      if (isOff) official.push(item);
      else community.push(item);
    }
    return { official, community, generatedAt: raw.generatedAt || "" };
  }

  function loadLocalCatalogSync() {
    let best = null;
    for (const p of [cachedSkillCatalogPath, bundledSkillCatalogPath]) {
      try {
        if (!fs.existsSync(p)) continue;
        const j = JSON.parse(fs.readFileSync(p, "utf8"));
        if (!Array.isArray(j?.entries) || !j.entries.length) continue;
        if (!best || String(j.generatedAt || "") > String(best.generatedAt || "")) best = j;
      } catch {}
    }
    return best ? hydrateCatalogPayload(best) : { official: [], community: [], generatedAt: "" };
  }

  async function loadZeroQuotaCatalog(forceCdn = false) {
    if (!forceCdn && parsedCatalogCache && parsedCatalogCache.official.length) {
      return parsedCatalogCache;
    }
    // 1. Check 24h disk cache freshness; refresh from raw.githubusercontent.com CDN (0 api.github.com quota!) in background if stale
    let diskFresh = false;
    try {
      if (fs.existsSync(cachedSkillCatalogPath)) {
        const st = fs.statSync(cachedSkillCatalogPath);
        if (Date.now() - st.mtimeMs < SKILL_CATALOG_TTL_MS) diskFresh = true;
      }
    } catch {}

    const local = loadLocalCatalogSync();
    if (local.official.length || local.community.length) {
      parsedCatalogCache = local;
    }

    if (forceCdn || !diskFresh) {
      const refreshPromise = (async () => {
        try {
          const ac = new AbortController();
          const tm = setTimeout(() => ac.abort(), 5000);
          const r = await fetch(CDN_SKILL_CATALOG_URL, { signal: ac.signal, headers: { "User-Agent": "AionUI-Mission-Control/1.2" } });
          clearTimeout(tm);
          if (r.ok) {
            const text = await r.text();
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed?.entries) && parsed.entries.length) {
              ensureDir(suiteDataDir);
              fs.writeFileSync(cachedSkillCatalogPath, text, "utf8");
              parsedCatalogCache = hydrateCatalogPayload(parsed);
            }
          }
        } catch {}
      })();
      // If we already have bundled local catalog, return immediately (0ms!) and let CDN refresh silently update cache for next load
      if (!parsedCatalogCache || forceCdn) await refreshPromise;
    }
    return parsedCatalogCache || { official: [], community: [], generatedAt: "" };
  }

  async function fetchOfficialSkillCatalog(force = false) {
    const cat = await loadZeroQuotaCatalog(force);
    return { items: cat.official || [], rateLimited: false };
  }

  async function fetchCommunitySkillPacks(force = false) {
    const cat = await loadZeroQuotaCatalog(force);
    return { items: cat.community || [], rateLimited: false };
  }

  function getSkillScopes({ homeDirOverride = null } = {}) {
    const home = homeDirOverride || os.homedir();
    const agyPortableProfile = portableRoot ? path.join(portableRoot, "Antigravity", "Data", "Profile") : "";
    const agyHome = agyPortableProfile && fs.existsSync(agyPortableProfile) ? agyPortableProfile : home;
    const codexPortableHome = portableRoot ? path.join(portableRoot, "Codex", "Home") : "";
    const codexHome = process.env.CODEX_HOME || (codexPortableHome && fs.existsSync(codexPortableHome) ? codexPortableHome : path.join(home, ".codex"));

    const baseDefs = [
      { id: "aionui-user", label: "AionUI", group: "aionui", dir: userSkillsDir, parent: path.dirname(userSkillsDir), readonly: false, defaultTarget: true },
      { id: "global-agents", label: "Global (~/.agents)", group: "global", dir: path.join(home, ".agents", "skills"), parent: home, readonly: false, defaultTarget: false },
      { id: "antigravity-user", label: "Antigravity", group: "agent", dir: path.join(agyHome, ".gemini", "antigravity-cli", "skills"), parent: path.join(agyHome, ".gemini", "antigravity-cli"), readonly: false, defaultTarget: false },
      { id: "codex-user", label: "Codex", group: "agent", dir: path.join(codexHome, "skills"), parent: codexHome, readonly: false, defaultTarget: false },
      { id: "claude-user", label: "Claude Code", group: "agent", dir: path.join(home, ".claude", "skills"), parent: path.join(home, ".claude"), readonly: false, defaultTarget: false },
      { id: "gemini-user", label: "Gemini CLI", group: "agent", dir: path.join(home, ".gemini", "skills"), parent: path.join(home, ".gemini"), readonly: false, defaultTarget: false },
      { id: "cursor-user", label: "Cursor", group: "agent", dir: path.join(home, ".cursor", "skills"), parent: path.join(home, ".cursor"), readonly: false, defaultTarget: false },
      { id: "opencode-user", label: "OpenCode", group: "agent", dir: path.join(home, ".config", "opencode", "skills"), parent: path.join(home, ".config", "opencode"), readonly: false, defaultTarget: false },
      { id: "aionui-builtin", label: "AionUI Built-in", group: "aionui", dir: builtinSkillsDir, parent: path.dirname(builtinSkillsDir), readonly: true, defaultTarget: false },
      { id: "antigravity-builtin", label: "Antigravity Built-in", group: "agent", dir: path.join(agyHome, ".gemini", "antigravity-cli", "builtin", "skills"), parent: path.join(agyHome, ".gemini", "antigravity-cli"), readonly: true, defaultTarget: false },
    ];

    const cfg = readCfg();
    const customList = Array.isArray(cfg.customSkillDirs) ? cfg.customSkillDirs : [];
    customList.forEach((entry, idx) => {
      const rawPath = typeof entry === "string" ? entry : entry?.path;
      const cleanPath = String(rawPath || "").trim();
      if (!cleanPath) return;
      const resolved = path.resolve(cleanPath);
      const label = (typeof entry === "object" && entry?.label) ? String(entry.label).trim() : path.basename(resolved) || `Custom ${idx + 1}`;
      baseDefs.push({
        id: `custom-${idx}`,
        label: `Custom: ${label}`,
        group: "custom",
        dir: resolved,
        parent: path.dirname(resolved),
        readonly: false,
        defaultTarget: false,
        isCustom: true,
      });
    });

    return baseDefs.map(def => {
      const exists = Boolean(def.dir && fs.existsSync(def.dir));
      const detected = exists || def.id === "aionui-user" || def.id === "global-agents" || Boolean(def.isCustom) || Boolean(def.parent && fs.existsSync(def.parent));
      return { id: def.id, label: def.label, group: def.group, dir: def.dir, exists, detected, readonly: def.readonly, defaultTarget: def.defaultTarget, isCustom: Boolean(def.isCustom) };
    });
  }

  // CLI-managed .system skills are sources for sync only, never update targets.
  // Resolve aliases too, so custom scopes cannot bypass the managed-directory rule.
  function isSystemSkillDir(dir) {
    let resolved = path.resolve(dir);
    const tail = [];
    while (!fs.existsSync(resolved) && path.dirname(resolved) !== resolved) {
      tail.unshift(path.basename(resolved));
      resolved = path.dirname(resolved);
    }
    try { resolved = path.join(fs.realpathSync(resolved), ...tail); } catch {}
    return resolved.split(/[\\/]+/).some(part => part.toLowerCase() === ".system");
  }

  function parseSkillFrontmatter(mdPath, fallbackName) {
    let name = fallbackName;
    let desc = "";
    try {
      const head = fs.readFileSync(mdPath, "utf8");
      const fm = head.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      const block = fm ? fm[1] : head.slice(0, 800);
      const nm = block.match(/^name:\s*(.+)$/im);
      if (nm) name = nm[1].trim().replace(/^["']|["']$/g, "");
      const dm = block.match(/^description:\s*(.+)$/im);
      if (dm) {
        let val = dm[1].trim();
        if (val === ">" || val === "|" || val === ">-" || val === "|-") {
          const lines = block.slice(dm.index + dm[0].length).split(/\r?\n/);
          const collected = [];
          for (const ln of lines) {
            if (!ln.trim()) { if (collected.length) break; continue; }
            if (/^\s+/.test(ln)) collected.push(ln.trim());
            else break;
          }
          val = collected.join(" ");
        }
        desc = val.replace(/^["']|["']$/g, "").trim();
      }
      if (!desc) {
        const bodyLine = head.replace(/^---[\s\S]*?---\r?\n?/, "").split(/\r?\n/).find(l => l.trim() && !l.trim().startsWith("#"));
        if (bodyLine) desc = bodyLine.trim();
      }
    } catch {}
    return { name: name || fallbackName, description: desc };
  }

  async function getInstalledExtensions({ homeDirOverride = null } = {}) {
    const items = [];
    const scopes = getSkillScopes({ homeDirOverride });
    try {
      if (fs.existsSync(bundledHubIndex)) {
        const idx = JSON.parse(fs.readFileSync(bundledHubIndex, "utf8"));
        for (const ext of Object.values(idx.extensions || {})) {
          items.push({ id: "hub-" + ext.name, name: ext.displayName || ext.name, slug: ext.name, source: "AionHub", scopeId: "aionhub", readonly: true, category: "agent", version: ext.version || "1.0.0", description: ext.description || "", path: path.dirname(bundledHubIndex) });
        }
      }
    } catch {}

    const scanSkillDir = (dir, scope, depth = 0) => {
      if (depth > 2 || !fs.existsSync(dir)) return;
      let entries = [];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const ent of entries) {
        if (ent.name.startsWith("_")) continue;
        if (ent.isDirectory()) {
          if (ent.name === ".git" || ent.name === "node_modules") continue;
          const sub = path.join(dir, ent.name);
          const md = path.join(sub, "SKILL.md");
          if (fs.existsSync(md)) {
            const meta = parseSkillFrontmatter(md, ent.name);
            items.push({
              id: `${scope.id}::${ent.name}`,
              name: meta.name,
              slug: ent.name,
              source: scope.label,
              scopeId: scope.id,
              scopeGroup: scope.group,
              readonly: scope.readonly || isSystemSkillDir(sub),
              category: "skill",
              version: scope.readonly || isSystemSkillDir(sub) ? "built-in" : "local",
              description: meta.description,
              path: sub,
              skillFile: md,
            });
          } else if (depth < 1 && (ent.name.startsWith(".") || scope.isCustom)) {
            scanSkillDir(sub, scope, depth + 1);
          }
        } else if (depth === 0 && scope.isCustom && /\.md$/i.test(ent.name) && !/^readme\.md$/i.test(ent.name)) {
          const fullFile = path.join(dir, ent.name);
          const slug = ent.name.replace(/\.md$/i, "");
          const meta = parseSkillFrontmatter(fullFile, slug);
          items.push({
            id: `${scope.id}::file::${slug}`,
            name: meta.name,
            slug,
            source: scope.label,
            scopeId: scope.id,
            scopeGroup: scope.group,
            readonly: true,
            category: "skill",
            version: "doc",
            description: meta.description,
            path: dir,
            skillFile: fullFile,
          });
        }
      }
    };

    for (const sc of scopes) {
      if (sc.exists) scanSkillDir(sc.dir, sc, 0);
    }

    const counts = {};
    for (const it of items) counts[it.scopeId] = (counts[it.scopeId] || 0) + 1;
    const enrichedScopes = scopes.map(sc => ({ ...sc, count: counts[sc.id] || 0 }));
    return { items, scopes: enrichedScopes };
  }

  function prettifySkillName(slug) {
    return String(slug || "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, c => c.toUpperCase())
      .trim();
  }

  function classifySkillFunction(name, slug, desc) {
    const hay = `${name || ""} ${slug || ""} ${desc || ""}`.toLowerCase();
    if (/(canvas|design|figma|brand|art|ui|ux|css|theme|slide|ppt|pptx|pdf|docx|xlsx|excel|word|image|visual|gif|video|remotion|view-transition)/.test(hay)) return "design";
    if (/(cloudflare|vercel|aws|azure|gcp|docker|k8s|kubernetes|deploy|infra|ci|cd|terraform|nginx|security|auth|oauth|sentry|monitor)/.test(hay)) return "cloud";
    if (/(playwright|puppeteer|browser|selenium|mcp|automation|workflow|scrape|crawl|cli-creator|skill-creator|cron|schedule|bot|slack|discord|notion|linear|jira|github)/.test(hay)) return "automation";
    if (/(doc|guide|readme|write|writing|spec|plan|goal|research|academy|review|summar|translat|note|blog|paper|knowledge|prompt)/.test(hay)) return "docs";
    return "dev";
  }

  function parseGitHubSkillTarget(rawInput) {
    const raw = String(rawInput || "").trim();
    if (!raw) return null;
    if (/^[\w.-]+\/[\w.-]+$/.test(raw)) {
      return { repoFullName: raw, branch: null, subpath: "" };
    }
    try {
      const u = new URL(raw.startsWith("http") ? raw : "https://" + raw);
      if (!/^(www\.)?github\.com$/i.test(u.hostname)) return null;
      const segs = u.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
      if (segs.length < 2) return null;
      const repoFullName = `${segs[0]}/${segs[1].replace(/\.git$/i, "")}`;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) return null;
      if ((segs[2] === "tree" || segs[2] === "blob") && segs[3]) {
        return { repoFullName, branch: segs[3], subpath: segs.slice(4).join("/") };
      }
      return { repoFullName, branch: null, subpath: "" };
    } catch {
      return null;
    }
  }

  async function inspectGitHubSkills(rawInput) {
    const parsed = parseGitHubSkillTarget(rawInput);
    if (!parsed) return { ok: false, error: "Enter a valid GitHub URL or owner/repo slug" };
    const { repoFullName, subpath } = parsed;
    const normSub = subpath.replace(/^\/+|\/+$/g, "").replace(/\/SKILL\.md$/i, "");

    // Zero-quota fast path: if repo is already in our bundled/CDN catalog, return instantly without touching api.github.com!
    const cat = await loadZeroQuotaCatalog(false);
    const localPool = [...(cat.official || []), ...(cat.community || [])].filter(
      it => String(it.repoFullName || "").toLowerCase() === repoFullName.toLowerCase()
    );
    if (localPool.length) {
      const matched = localPool.filter(it => !normSub || it.skillPath === subpath || it.skillPath.startsWith(normSub + "/") || it.skillPath === normSub + "/SKILL.md");
      if (matched.length) {
        return { ok: true, repoFullName, branch: matched[0].branch || "main", items: matched.slice(0, 80) };
      }
    }

    const ghHeaders = getGitHubHeaders();
    let branch = parsed.branch;
    if (!branch) {
      try {
        const mr = await fetch(`https://api.github.com/repos/${repoFullName}`, { signal: AbortSignal.timeout(5500), headers: ghHeaders });
        if (mr.status === 403 || mr.status === 429) {
          return { ok: false, error: "GitHub API rate limit reached (60/hr unauthenticated). Set GITHUB_TOKEN env var for 5,000/hr or try later." };
        }
        const meta = mr.ok ? await mr.json() : null;
        branch = meta?.default_branch || "main";
      } catch {
        branch = "main";
      }
    }
    let tree = null;
    try {
      const tr = await fetch(`https://api.github.com/repos/${repoFullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { signal: AbortSignal.timeout(7000), headers: ghHeaders });
      if (tr.status === 403 || tr.status === 429) {
        return { ok: false, error: "GitHub API rate limit reached (60/hr unauthenticated). Set GITHUB_TOKEN env var for 5,000/hr or try later." };
      }
      if (tr.ok) tree = await tr.json();
    } catch {}
    const nodes = Array.isArray(tree?.tree) ? tree.tree : [];
    const matches = [];
    for (const n of nodes) {
      if (n.type !== "blob" || !/(^|\/)(SKILL|CLAUDE)\.md$/i.test(n.path || "")) continue;
      if (normSub && n.path !== subpath && !n.path.startsWith(normSub + "/") && n.path !== normSub + "/SKILL.md") continue;
      const parts = n.path.split("/");
      const folder = parts.length >= 2 ? parts[parts.length - 2] : repoFullName.split("/")[1];
      matches.push({
        id: `inspect-${repoFullName}-${n.path}`,
        name: prettifySkillName(folder),
        skillName: folder,
        slug: `${repoFullName}/${n.path}`,
        source: "GitHub URL",
        category: "skill",
        funcCat: classifySkillFunction(folder, n.path, repoFullName),
        repoFullName,
        branch,
        skillPath: n.path,
        url: `https://github.com/${repoFullName}/blob/${branch}/${n.path}`,
        description: `Discovered ${n.path} in ${repoFullName} (${branch})`,
        verified: false,
      });
    }
    if (!matches.length) {
      return { ok: false, error: `No SKILL.md or CLAUDE.md found in ${repoFullName}${normSub ? "/" + normSub : ""}` };
    }
    return { ok: true, repoFullName, branch, items: matches.slice(0, 80) };
  }

  async function searchOnlineExtensions({ query = "", category = "all", source = "all" } = {}) {
    const results = [];
    let githubRateLimited = false;
    const qLower = String(query || "").trim().toLowerCase();
    if (source === "all" || source === "official-skills") {
      const catRes = await fetchOfficialSkillCatalog(false);
      for (const item of catRes.items || []) {
        if (qLower && !`${item.name} ${item.skillName} ${item.slug} ${item.source} ${item.description}`.toLowerCase().includes(qLower)) continue;
        results.push(item);
      }
    }
    if (source === "all" || source === "community-packs") {
      const packRes = await fetchCommunitySkillPacks(false);
      for (const item of packRes.items || []) {
        if (qLower && !`${item.name} ${item.skillName} ${item.slug} ${item.source} ${item.description}`.toLowerCase().includes(qLower)) continue;
        results.push(item);
      }
    }
    if (source === "all" || source === "aionhub") {
      let hubData = await fetchJsonQuiet("https://raw.githubusercontent.com/iOfficeAI/AionHub/main/dist/index.json");
      if (!hubData && fs.existsSync(bundledHubIndex)) { try { hubData = JSON.parse(fs.readFileSync(bundledHubIndex, "utf8")); } catch {} }
      for (const ext of Object.values(hubData?.extensions || {})) {
        const hubs = ext.hubs || Object.keys(ext.contributes || {});
        const cat = hubs.includes("acpAdapters") ? "agent" : hubs.includes("mcpServers") ? "mcp" : hubs.includes("themes") ? "theme" : "skill";
        if (category !== "all" && category !== cat) continue;
        if (qLower && !`${ext.name} ${ext.displayName} ${ext.description}`.toLowerCase().includes(qLower)) continue;
        results.push({ id: ext.name, name: ext.displayName || ext.name, slug: ext.name, source: "AionHub", category: cat, funcCat: classifySkillFunction(ext.displayName || ext.name, ext.name, ext.description), version: ext.version || "1.0.0", stars: null, updatedAt: String(hubData.generatedAt || "").slice(0, 10), description: ext.description || "", url: "https://github.com/iOfficeAI/AionHub", verified: Boolean(ext.dist?.integrity) });
      }
    }
    // Only consume api.github.com search quota when user explicitly picks GitHub source OR enters a custom search query
    if (source === "github" || (source === "all" && qLower)) {
      const baseQ = qLower
        ? `${query.trim()} (topic:agent-skills OR topic:claude-skills OR topic:aionui-plugin OR "SKILL.md")`
        : `topic:agent-skills OR topic:claude-skills OR topic:aionui-plugin`;
      try {
        const ac = new AbortController();
        const tm = setTimeout(() => ac.abort(), 6000);
        const r = await fetch(`https://api.github.com/search/repositories?q=${encodeURIComponent(baseQ)}&sort=stars&order=desc&per_page=25`, {
          signal: ac.signal,
          headers: getGitHubHeaders(),
        });
        clearTimeout(tm);
        if (r.status === 403 || r.status === 429) {
          githubRateLimited = true;
        } else if (r.ok) {
          const data = await r.json();
          for (const repo of data?.items || []) {
            if (OFFICIAL_SKILL_REPOS.concat(COMMUNITY_PACK_REPOS).some(o => o.repo.toLowerCase() === String(repo.full_name || "").toLowerCase())) continue;
            results.push({ id: "gh-" + repo.id, name: repo.name, slug: repo.full_name, source: "GitHub", category: /mcp/i.test(repo.full_name + " " + (repo.description || "")) ? "mcp" : /aionui-plugin/i.test(repo.full_name) ? "agent" : "skill", funcCat: classifySkillFunction(repo.name, repo.full_name, repo.description), version: "", stars: repo.stargazers_count || 0, updatedAt: (repo.updated_at || "").slice(0, 10), description: repo.description || "", url: repo.html_url, repoFullName: repo.full_name, branch: repo.default_branch || "main", verified: false });
          }
        }
      } catch {}
    }
    results.githubRateLimited = githubRateLimited;
    return results;
  }

  function sanitizeSkillSlug(raw) {
    return String(raw || "skill")
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^\.+|\.+$/g, "")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "skill";
  }

  async function importSkillMdFromGitHub(payload, { homeDirOverride = null } = {}) {
    const req = typeof payload === "string" ? { repoFullName: payload } : (payload || {});
    const repoFullName = String(req.repoFullName || "").trim();
    if (!repoFullName || !/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) return { ok: false, error: "Invalid repo slug" };

    const rawSkillPath = String(req.skillPath || "").trim().replace(/^\/+/, "");
    if (rawSkillPath && (rawSkillPath.includes("..") || !/^[\w./-]+$/i.test(rawSkillPath) || !/\.(md)$/i.test(rawSkillPath))) {
      return { ok: false, error: "Invalid skill markdown path" };
    }

    const scopes = getSkillScopes({ homeDirOverride });
    const reqIds = Array.isArray(req.targetScopes) && req.targetScopes.length ? req.targetScopes : ["aionui-user"];
    const targetObjs = reqIds
      .map(id => scopes.find(s => s.id === id && !s.readonly))
      .filter(Boolean);
    if (!targetObjs.length) return { ok: false, error: "No writable target scope selected" };

    const branches = req.branch ? [req.branch, "main", "master"] : ["main", "master"];
    const uniqBranches = [...new Set(branches)];
    const candidateFiles = rawSkillPath ? [rawSkillPath] : ["SKILL.md", "CLAUDE.md"];

    let fetchedMd = null;
    let fetchedFile = null;
    for (const br of uniqBranches) {
      for (const file of candidateFiles) {
        try {
          const r = await fetch(`https://raw.githubusercontent.com/${repoFullName}/${encodeURIComponent(br)}/${file}`, {
            signal: AbortSignal.timeout(10000),
            headers: { "User-Agent": "AionUI-Mission-Control/1.2" },
          });
          if (r.ok) {
            const text = await r.text();
            if (text.length > 512 * 1024 || text.includes("\0")) return { ok: false, error: "Rejected non-text or oversized file" };
            fetchedMd = text;
            fetchedFile = file;
            break;
          }
        } catch {}
      }
      if (fetchedMd !== null) break;
    }

    if (fetchedMd === null) {
      return { ok: false, error: "No SKILL.md or CLAUDE.md found (pure markdown import only). Tip: use GitHub URL scan for nested skills." };
    }

    const derivedName = req.skillName || (rawSkillPath.includes("/") ? rawSkillPath.split("/").slice(-2, -1)[0] : repoFullName.split("/")[1]);
    const safeName = sanitizeSkillSlug(derivedName);
    const sha256 = crypto.createHash("sha256").update(fetchedMd.replace(/\r\n/g, "\n"), "utf8").digest("hex");
    const fetchedBranch = uniqBranches.find(b => b) || "main";
    const metaPayload = JSON.stringify({
      repoFullName,
      branch: req.branch || fetchedBranch,
      skillPath: fetchedFile,
      sha256,
      updatedAt: new Date().toISOString(),
    }, null, 2) + "\n";
    const installed = [];
    for (const sc of targetObjs) {
      const dstDir = path.join(sc.dir, safeName);
      ensureDir(dstDir);
      const dstFile = path.join(dstDir, "SKILL.md");
      fs.writeFileSync(dstFile, fetchedMd, "utf8");
      try { fs.writeFileSync(path.join(dstDir, ".skill-meta.json"), metaPayload, "utf8"); } catch {}
      installed.push({ scopeId: sc.id, label: sc.label, path: dstFile });
    }
    return { ok: true, file: fetchedFile, skillName: safeName, path: installed[0].path, installed };
  }

  function syncSkillToScopes(sourceSkillFile, targetScopeIds, { homeDirOverride = null } = {}) {
    const scopes = getSkillScopes({ homeDirOverride });
    const srcPath = path.resolve(String(sourceSkillFile || ""));
    if (!fs.existsSync(srcPath)) return { ok: false, error: "Source skill file not found" };
    const insideKnown = scopes.some(sc => {
      const base = path.resolve(sc.dir).toLowerCase();
      const target = srcPath.toLowerCase();
      return target.startsWith(base + path.sep);
    });
    if (!insideKnown || !/\.md$/i.test(srcPath)) return { ok: false, error: "Source must be a markdown skill inside a managed skill scope" };

    const content = fs.readFileSync(srcPath, "utf8");
    if (content.length > 512 * 1024 || content.includes("\0")) return { ok: false, error: "Rejected non-text or oversized skill" };
    const folderName = /^skill\.md$/i.test(path.basename(srcPath)) ? path.basename(path.dirname(srcPath)) : path.basename(srcPath, path.extname(srcPath));
    const safeName = sanitizeSkillSlug(folderName);
    const srcMetaPath = path.join(path.dirname(srcPath), ".skill-meta.json");
    const srcMeta = fs.existsSync(srcMetaPath) ? fs.readFileSync(srcMetaPath, "utf8") : null;

    const targets = (Array.isArray(targetScopeIds) ? targetScopeIds : [])
      .map(id => scopes.find(s => s.id === id && !s.readonly))
      .filter(Boolean);
    if (!targets.length) return { ok: false, error: "Select at least one writable target scope" };

    const synced = [];
    for (const sc of targets) {
      const dstDir = path.join(sc.dir, safeName);
      ensureDir(dstDir);
      const dstFile = path.join(dstDir, "SKILL.md");
      if (path.resolve(dstFile).toLowerCase() === srcPath.toLowerCase()) continue;
      fs.writeFileSync(dstFile, content, "utf8");
      if (srcMeta) { try { fs.writeFileSync(path.join(dstDir, ".skill-meta.json"), srcMeta, "utf8"); } catch {} }
      synced.push({ scopeId: sc.id, label: sc.label, path: dstFile });
    }
    return { ok: true, skillName: safeName, synced };
  }

  function sha256TextNorm(text) {
    return crypto.createHash("sha256").update(String(text || "").replace(/\r\n/g, "\n"), "utf8").digest("hex");
  }

  async function resolveSkillUpstream(item, catalogPool) {
    if (item?.path) {
      const metaPath = path.join(item.path, ".skill-meta.json");
      if (fs.existsSync(metaPath)) {
        try {
          const m = JSON.parse(fs.readFileSync(metaPath, "utf8"));
          if (m?.repoFullName && m?.skillPath) {
            return { repoFullName: m.repoFullName, branch: m.branch || "main", skillPath: m.skillPath };
          }
        } catch {}
      }
    }
    const slugLow = String(item?.slug || "").toLowerCase();
    if (!slugLow) return null;
    const hit = (catalogPool || []).find(c => String(c.skillName || "").toLowerCase() === slugLow);
    return hit ? { repoFullName: hit.repoFullName, branch: hit.branch || "main", skillPath: hit.skillPath } : null;
  }

  async function checkInstalledSkillUpdates({ homeDirOverride = null, fetchImpl = null } = {}) {
    const doFetch = fetchImpl || fetch;
    const { items } = await getInstalledExtensions({ homeDirOverride });
    const cat = await loadZeroQuotaCatalog(false);
    const catalogPool = [...(cat.official || []), ...(cat.community || [])];
    const writableItems = items.filter(it => !it.readonly && it.skillFile && it.scopeId && it.scopeId !== "aionhub");
    const results = {};
    let updatableCount = 0;
    let checkedCount = 0;

    const queue = [...writableItems];
    const worker = async () => {
      while (queue.length) {
        const it = queue.shift();
        if (!it) break;
        const upstream = await resolveSkillUpstream(it, catalogPool);
        if (!upstream) {
          results[it.id] = { status: "local-only" };
          continue;
        }
        checkedCount++;
        try {
          const localText = fs.readFileSync(it.skillFile, "utf8");
          const localHash = sha256TextNorm(localText);
          const url = `https://raw.githubusercontent.com/${upstream.repoFullName}/${encodeURIComponent(upstream.branch)}/${upstream.skillPath}`;
          const r = await doFetch(url, { signal: AbortSignal.timeout(7000), headers: { "User-Agent": "AionUI-Mission-Control/1.2" } });
          if (!r.ok) {
            results[it.id] = { status: "error", error: `HTTP ${r.status}`, ...upstream };
            continue;
          }
          const remoteText = await r.text();
          if (remoteText.length > 512 * 1024 || remoteText.includes("\0")) {
            results[it.id] = { status: "error", error: "Invalid upstream file", ...upstream };
            continue;
          }
          const remoteHash = sha256TextNorm(remoteText);
          if (remoteHash !== localHash) {
            updatableCount++;
            results[it.id] = { status: "update-available", ...upstream, localHash, remoteHash };
          } else {
            results[it.id] = { status: "up-to-date", ...upstream };
          }
        } catch (e) {
          results[it.id] = { status: "error", error: e.message || "Network error", ...upstream };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, Math.max(1, queue.length)) }, () => worker()));
    return { ok: true, results, updatableCount, checkedCount, totalWritable: writableItems.length };
  }

  async function updateInstalledSkill(payload, { homeDirOverride = null, fetchImpl = null } = {}) {
    const doFetch = fetchImpl || fetch;
    const req = payload || {};
    const scopes = getSkillScopes({ homeDirOverride });
    const sc = scopes.find(s => s.id === req.scopeId);
    if (!sc || sc.readonly) return { ok: false, error: "Built-in or unknown skill scope cannot be updated" };
    const base = path.resolve(sc.dir);
    const targetDir = path.resolve(String(req.skillDirPath || ""));
    if (!targetDir.toLowerCase().startsWith(base.toLowerCase() + path.sep) || targetDir.toLowerCase() === base.toLowerCase()) {
      return { ok: false, error: "Refused path outside target skill scope" };
    }
    if (isSystemSkillDir(targetDir)) return { ok: false, error: "CLI-managed .system skills cannot be updated" };
    const repoFullName = String(req.repoFullName || "").trim();
    const branch = String(req.branch || "main").trim();
    const skillPath = String(req.skillPath || "").trim().replace(/^\/+/, "");
    if (!/^[\w.-]+\/[\w.-]+$/.test(repoFullName) || !skillPath || skillPath.includes("..") || !/\.md$/i.test(skillPath)) {
      return { ok: false, error: "Invalid upstream skill coordinates" };
    }
    try {
      const url = `https://raw.githubusercontent.com/${repoFullName}/${encodeURIComponent(branch)}/${skillPath}`;
      const r = await doFetch(url, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "AionUI-Mission-Control/1.2" } });
      if (!r.ok) return { ok: false, error: `Upstream HTTP ${r.status}` };
      const text = await r.text();
      if (text.length > 512 * 1024 || text.includes("\0")) return { ok: false, error: "Rejected non-text or oversized file" };
      ensureDir(targetDir);
      const dstFile = path.join(targetDir, "SKILL.md");
      fs.writeFileSync(dstFile, text, "utf8");
      const meta = { repoFullName, branch, skillPath, sha256: sha256TextNorm(text), updatedAt: new Date().toISOString() };
      try { fs.writeFileSync(path.join(targetDir, ".skill-meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf8"); } catch {}
      return { ok: true, path: dstFile, sha256: meta.sha256 };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  async function refreshSkillCatalog() {
    const cat = await loadZeroQuotaCatalog(true);
    return {
      ok: true,
      official: (cat.official || []).length,
      community: (cat.community || []).length,
      total: (cat.official || []).length + (cat.community || []).length,
      generatedAt: cat.generatedAt || "",
    };
  }

  async function removeInstalledSkill(skillDirPath, scopeId, { homeDirOverride = null } = {}) {
    const scopes = getSkillScopes({ homeDirOverride });
    const sc = scopes.find(s => s.id === scopeId);
    if (!sc || sc.readonly) return { ok: false, error: "Built-in or unknown skill scope cannot be deleted" };
    const base = path.resolve(sc.dir);
    const target = path.resolve(String(skillDirPath || ""));
    if (!target.toLowerCase().startsWith(base.toLowerCase() + path.sep) || target.toLowerCase() === base.toLowerCase()) {
      return { ok: false, error: "Refused path outside target skill scope" };
    }
    if (isSystemSkillDir(target)) return { ok: false, error: "CLI-managed .system skills cannot be deleted" };
    if (!fs.existsSync(target)) return { ok: false, error: "Skill folder no longer exists" };
    try {
      if (shell && typeof shell.trashItem === "function") {
        await shell.trashItem(target);
        return { ok: true, viaTrash: true, path: target };
      }
      fs.rmSync(target, { recursive: true, force: true });
      return { ok: true, viaTrash: false, path: target };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  }

  async function fetchReadme(repoFullName, translate = true, targetLang = "en-US", opts = {}) {
    if (!repoFullName || !/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) return { ok: false, error: "Invalid repo slug" };
    const skillPath = String(opts?.skillPath || "").trim().replace(/^\/+/, "");
    const branches = opts?.branch ? [opts.branch, "main", "master"] : ["main", "master"];
    const files = skillPath && !skillPath.includes("..") ? [skillPath] : ["README.md", "SKILL.md"];
    for (const branch of [...new Set(branches)]) {
      for (const file of files) {
        try {
          const r = await fetch(`https://raw.githubusercontent.com/${repoFullName}/${encodeURIComponent(branch)}/${file}`, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "AionUI-Mission-Control/1.2" } });
          if (r.ok) {
            const raw = (await r.text()).slice(0, 3500);
            lastTransRateLimited = false;
            const translated = translate ? await translateText(raw.slice(0, 1400), targetLang) : raw;
            return { ok: true, file, raw, translated, rateLimited: lastTransRateLimited };
          }
        } catch {}
      }
    }
    return { ok: false, error: "Preview document not found" };
  }

  // ---- 6. Portable Tasks & Projects Store ----
  function getTasksFilePath() {
    const cfg = readCfg();
    if (cfg.customTasksPath && fs.existsSync(cfg.customTasksPath)) return cfg.customTasksPath;
    if (process.env.AIONUI_TASKS_FILE && fs.existsSync(process.env.AIONUI_TASKS_FILE)) return process.env.AIONUI_TASKS_FILE;
    return defaultTasksPath;
  }

  function readTasksData() {
    const p = getTasksFilePath();
    if (!fs.existsSync(p)) return { version: 1, updated_at: new Date().toISOString(), tasks: [], projects: [] };
    try {
      const d = JSON.parse(fs.readFileSync(p, "utf8"));
      return { version: Number(d.version) || 1, updated_at: d.updated_at || new Date().toISOString(), tasks: Array.isArray(d.tasks) ? d.tasks : [], projects: Array.isArray(d.projects) ? d.projects : [] };
    } catch {
      return { version: 1, updated_at: new Date().toISOString(), tasks: [], projects: [] };
    }
  }

  function writeTasksData(mutateFn) {
    const p = getTasksFilePath();
    const data = readTasksData();
    mutateFn(data);
    data.version = (Number(data.version) || 1) + 1;
    data.updated_at = new Date().toISOString();
    ensureDir(path.dirname(p));
    const tmp = p + ".suite.tmp";
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
    fs.renameSync(tmp, p);
    return data;
  }

  function inspectProjectFolder(rawPath, { excludeProjectId = null } = {}) {
    const clean = String(rawPath || "").trim();
    if (!clean) {
      return { ok: true, hasPath: false, exists: false, resolvedPath: "", safeToTrash: false, unsafeReason: "No folder path linked" };
    }
    const resolved = path.resolve(clean);
    if (!fs.existsSync(resolved)) {
      return { ok: true, hasPath: true, exists: false, resolvedPath: resolved, sizeBytes: 0, fileCount: 0, dirCount: 0, lastModified: null, hasGit: false, topEntries: [], safeToTrash: false, unsafeReason: "Folder not found on disk" };
    }
    let lstat;
    try { lstat = fs.lstatSync(resolved); } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
    if (!lstat.isDirectory()) {
      return { ok: true, hasPath: true, exists: true, resolvedPath: resolved, sizeBytes: lstat.size || 0, fileCount: 1, dirCount: 0, lastModified: new Date(lstat.mtimeMs).toISOString(), hasGit: false, topEntries: [{ name: path.basename(resolved), isDir: false, sizeBytes: lstat.size || 0 }], safeToTrash: false, unsafeReason: "Path points to a single file rather than a project directory" };
    }

    const norm = p => path.resolve(p).replace(/[\\/]+$/, "").toLowerCase();
    const targetNorm = norm(resolved);
    const homeNorm = norm(os.homedir());

    let safeToTrash = true;
    let unsafeReason = "";

    if (lstat.isSymbolicLink()) {
      safeToTrash = false;
      unsafeReason = "Symbolic link / NTFS junction — manage manually in Explorer";
    }
    const parsed = path.parse(resolved);
    const relFromRoot = resolved.slice(parsed.root.length).split(/[\\/]+/).filter(Boolean);
    if (safeToTrash && relFromRoot.length < 2) {
      safeToTrash = false;
      unsafeReason = "Protected drive root or top-level system directory";
    }
    const protectedSet = new Set([
      homeNorm,
      norm(path.join(os.homedir(), "Desktop")),
      norm(path.join(os.homedir(), "Documents")),
      norm(path.join(os.homedir(), "Downloads")),
      norm(path.join(os.homedir(), "Pictures")),
      norm(path.join(os.homedir(), "Videos")),
      norm(path.join(os.homedir(), "Music")),
      norm(path.join(os.homedir(), "AppData")),
      norm(resolvedUserData),
      norm(resolvedAppPath),
      portableRoot ? norm(portableRoot) : "",
    ].filter(Boolean));

    const protectedAncestors = [homeNorm, norm(resolvedUserData), norm(resolvedAppPath), portableRoot ? norm(portableRoot) : ""].filter(Boolean);
    if (safeToTrash && (protectedSet.has(targetNorm) || protectedAncestors.some(a => a.startsWith(targetNorm + path.sep)))) {
      safeToTrash = false;
      unsafeReason = "Protected system, user profile, or AionUI runtime directory";
    }

    // Refuse trashing a parent container that holds other pinned projects
    if (safeToTrash) {
      const td = readTasksData();
      const childProj = (td.projects || []).find(p => {
        if (!p?.path || p.id === excludeProjectId) return false;
        const pNorm = norm(p.path);
        return pNorm !== targetNorm && pNorm.startsWith(targetNorm + path.sep);
      });
      if (childProj) {
        safeToTrash = false;
        unsafeReason = `Parent container of another pinned project ("${childProj.name}")`;
      }
    }

    // Bounded read-only walk (max depth 6, max 15000 entries, max 250ms)
    let sizeBytes = 0, fileCount = 0, dirCount = 0, latestMs = lstat.mtimeMs || 0;
    let sizeCapped = false, visited = 0;
    const deadline = Date.now() + 250;
    let hasGit = false;
    const topEntries = [];

    try {
      const topList = fs.readdirSync(resolved, { withFileTypes: true });
      for (const ent of topList) {
        if (ent.name === ".git") hasGit = true;
        if (topEntries.length < 10 && ent.name !== ".git") {
          let sz = 0;
          try { if (!ent.isDirectory()) sz = fs.statSync(path.join(resolved, ent.name)).size || 0; } catch {}
          topEntries.push({ name: ent.name, isDir: ent.isDirectory(), sizeBytes: sz });
        }
      }
      topEntries.sort((a, b) => Number(b.isDir) - Number(a.isDir) || b.sizeBytes - a.sizeBytes);
    } catch {}

    function walk(dir, depth) {
      if (depth > 6 || visited >= 15000 || Date.now() > deadline) { sizeCapped = true; return; }
      let ents;
      try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const ent of ents) {
        visited++;
        if (visited >= 15000 || Date.now() > deadline) { sizeCapped = true; return; }
        const full = path.join(dir, ent.name);
        try {
          const st = fs.lstatSync(full);
          if (st.mtimeMs > latestMs) latestMs = st.mtimeMs;
          if (st.isSymbolicLink()) continue;
          if (st.isDirectory()) {
            dirCount++;
            walk(full, depth + 1);
          } else {
            fileCount++;
            sizeBytes += st.size || 0;
          }
        } catch {}
      }
    }
    walk(resolved, 0);

    return {
      ok: true,
      hasPath: true,
      exists: true,
      resolvedPath: resolved,
      sizeBytes,
      sizeCapped,
      fileCount,
      dirCount,
      lastModified: latestMs > 0 ? new Date(latestMs).toISOString() : null,
      hasGit,
      topEntries: topEntries.slice(0, 8),
      safeToTrash,
      unsafeReason,
    };
  }

  async function deleteProjectEntry(id, opts = {}) {
    const trashFolder = Boolean(opts && opts.trashFolder);
    const td = readTasksData();
    const target = (td.projects || []).find(p => p.id === id);
    if (!target) return { ok: false, error: "Not found" };

    let trashed = false;
    let trashedPath = "";
    let sizeBytes = 0;

    if (trashFolder && target.path) {
      const info = inspectProjectFolder(target.path, { excludeProjectId: id });
      if (!info.ok) return { ok: false, error: info.error || "Inspection failed" };
      if (info.exists) {
        if (!info.safeToTrash) {
          return { ok: false, error: `Refused to trash folder: ${info.unsafeReason}` };
        }
        if (!shell || typeof shell.trashItem !== "function") {
          return { ok: false, error: "OS Recycle Bin API unavailable; delete manually in Explorer" };
        }
        try {
          await shell.trashItem(info.resolvedPath);
          trashed = true;
          trashedPath = info.resolvedPath;
          sizeBytes = info.sizeBytes || 0;
        } catch (e) {
          return { ok: false, error: `Move to Recycle Bin failed: ${e.message || e}` };
        }
      }
    }

    let removed = false;
    const data = writeTasksData(d => {
      const n = d.projects.length;
      d.projects = d.projects.filter(p => p.id !== id);
      removed = d.projects.length < n;
    });
    return removed ? { ok: true, trashed, trashedPath, sizeBytes, data } : { ok: false, error: "Not found" };
  }

  if (ipcMain) {
    const handle = (ch, fn) => {
      try { ipcMain.removeHandler(ch); } catch {}
      ipcMain.handle(ch, async (event, ...args) => (isTrustedSender(event) ? fn(event, ...args) : { ok: false, error: "UNTRUSTED_ORIGIN" }));
    };

    handle("aion-suite:system-info", async () => ({
      ok: true,
      config: sanitizeCfgForRenderer(readCfg()),
      ollama: await getOllamaStatus(),
      aionProviders: await getAionProviders({ includeKey: false }),
      diskFreeGB: getDiskFreeGB(resolvedUserData),
      paths: { cfgPath, tasksPath: getTasksFilePath() },
    }));
    handle("aion-suite:sessions", () => ({ ok: true, items: getActiveSessions(30) }));
    handle("aion-suite:archive-session", (_e, convId) => archiveSession(convId));
    handle("aion-suite:compact-session", (_e, session) => compactSession(session));
    handle("aion-suite:check-updates", () => checkUpdates());
    handle("aion-suite:run-update", (e, itemId) => runUpdate(e.sender, itemId));
    handle("aion-suite:config-save", (_e, patch) => ({ ok: true, config: sanitizeCfgForRenderer(writeCfg(patch || {})) }));
    handle("aion-suite:ollama-action", (_e, action, model) => ollamaAction(action, model));
    handle("aion-suite:llm-run", (e, payload) => runLlmStream(e.sender, payload));
    handle("aion-suite:llm-abort", (_e, reqId) => {
      const ac = activeControllers.get(String(reqId));
      if (ac) { ac.abort(); activeControllers.delete(String(reqId)); }
      return { ok: true };
    });
    handle("aion-suite:hub-read", () => ({ ok: true, data: readTasksData() }));
    handle("aion-suite:hub-add-task", (_e, t) => {
      const title = String(t?.title || "").trim();
      if (!title) return { ok: false, error: "Empty title" };
      const id = "t-" + Date.now().toString(36);
      const data = writeTasksData(d => {
        d.tasks.unshift({ id, title, raw_input: String(t.raw_input || title), refined_spec: String(t.refined_spec || ""), status: t.status || "queued", priority: t.priority || "P1", project: String(t.project || ""), updated_at: new Date().toISOString() });
      });
      return { ok: true, id, data };
    });
    handle("aion-suite:hub-update-task", (_e, id, patch) => {
      patch = patch || {};
      let found = false;
      const data = writeTasksData(d => {
        for (const task of d.tasks || []) if (task.id === id) { found = true; if (patch.status) task.status = patch.status; task.updated_at = new Date().toISOString(); }
      });
      return found ? { ok: true, data } : { ok: false, error: "Not found" };
    });
    handle("aion-suite:hub-delete-task", (_e, id) => {
      let removed = false;
      const data = writeTasksData(d => { const n = d.tasks.length; d.tasks = d.tasks.filter(t => t.id !== id); removed = d.tasks.length < n; });
      return removed ? { ok: true, data } : { ok: false, error: "Not found" };
    });
    handle("aion-suite:hub-add-project", (_e, p) => {
      const name = String(p?.name || "").trim();
      if (!name) return { ok: false, error: "Empty project name" };
      const id = "p-" + Date.now().toString(36);
      const data = writeTasksData(d => {
        d.projects.unshift({ id, name, path: String(p.path || "").trim(), summary: String(p.summary || "").trim(), status: "active", updated_at: new Date().toISOString() });
      });
      return { ok: true, id, data };
    });
    handle("aion-suite:hub-update-project", (_e, id, patch) => {
      patch = patch || {};
      let found = false;
      const data = writeTasksData(d => { for (const p of d.projects || []) if (p.id === id) { found = true; if (patch.status) p.status = patch.status; p.updated_at = new Date().toISOString(); } });
      return found ? { ok: true, data } : { ok: false, error: "Not found" };
    });
    handle("aion-suite:inspect-project-folder", (_e, pPath, projId) => inspectProjectFolder(pPath, { excludeProjectId: projId || null }));
    handle("aion-suite:hub-delete-project", (_e, id, opts) => deleteProjectEntry(id, opts || {}));
    handle("aion-suite:ext-installed", async () => {
      const res = await getInstalledExtensions();
      return { ok: true, items: res.items, scopes: res.scopes };
    });
    handle("aion-suite:skill-scopes", () => ({ ok: true, scopes: getSkillScopes() }));
    handle("aion-suite:ext-online", async (_e, opts) => {
      const items = await searchOnlineExtensions(opts || {});
      return { ok: true, items: Array.from(items), githubRateLimited: Boolean(items.githubRateLimited) };
    });
    handle("aion-suite:inspect-github-skills", (_e, rawUrl) => inspectGitHubSkills(rawUrl));
    handle("aion-suite:import-skill", (_e, payload) => importSkillMdFromGitHub(payload));
    handle("aion-suite:sync-skill", (_e, srcFile, targetScopes) => syncSkillToScopes(srcFile, targetScopes));
    handle("aion-suite:remove-skill", (_e, dirPath, scopeId) => removeInstalledSkill(dirPath, scopeId));
    handle("aion-suite:check-skill-updates", () => checkInstalledSkillUpdates());
    handle("aion-suite:update-skill", (_e, payload) => updateInstalledSkill(payload));
    handle("aion-suite:refresh-skill-catalog", () => refreshSkillCatalog());
    handle("aion-suite:translate", async (_e, texts, targetLang) => {
      lastTransRateLimited = false;
      const list = Array.isArray(texts) ? texts : [texts];
      const lang = targetLang || "en-US";
      const code = i18n.getTranslateCode(lang);
      const out = list.map(t => String(t || ""));
      // Batch uncached items into a single request (avoids triggering 429 burst limits!)
      const pendingIdx = [];
      for (let i = 0; i < out.length; i++) {
        const clean = out[i].trim();
        if (!clean || looksAlreadyInTargetLang(clean, code)) continue;
        const key = `${TRANS_CACHE_VERSION}${code}::${clean}`;
        if (transCache.has(key)) { out[i] = transCache.get(key); continue; }
        pendingIdx.push(i);
      }
      if (pendingIdx.length > 0) {
        const SEP = "\n@@AIONSEP@@\n";
        let batch = [];
        let batchLen = 0;
        const flushBatch = async () => {
          if (!batch.length) return;
          const joined = batch.map(idx => out[idx].trim()).join(SEP);
          const tr = await translateChunk(joined, code);
          const parts = tr.split(/\s*@@\s*AIONSEP\s*@@\s*/i);
          if (parts.length === batch.length) {
            batch.forEach((idx, k) => {
              const val = (parts[k] || "").trim() || out[idx];
              const orig = out[idx].trim();
              out[idx] = val;
              if (val !== orig) {
                if (transCache.size > 900) transCache.clear();
                transCache.set(`${TRANS_CACHE_VERSION}${code}::${orig}`, val);
                scheduleSaveTransCache();
              }
            });
          } else {
            // Fallback sequential (gentle, never concurrent burst)
            for (const idx of batch) {
              out[idx] = await translateText(out[idx], lang);
              if (lastTransRateLimited) break;
            }
          }
          batch = [];
          batchLen = 0;
        };
        for (const idx of pendingIdx) {
          if (out[idx].trim().length > 460) {
            await flushBatch();
            if (lastTransRateLimited) break;
            out[idx] = await translateText(out[idx], lang);
            continue;
          }
          const itemLen = out[idx].trim().length + SEP.length;
          if (batch.length && batchLen + itemLen > 1400) await flushBatch();
          if (lastTransRateLimited) break;
          batch.push(idx);
          batchLen += itemLen;
        }
        if (!lastTransRateLimited) await flushBatch();
      }
      return { ok: true, translations: out, rateLimited: lastTransRateLimited };
    });
    handle("aion-suite:readme", (_e, repo, tr, lang, opts) => fetchReadme(repo, tr !== false, lang || "en-US", opts || {}));
    handle("aion-suite:open-path", async (_e, targetPath) => {
      const p = path.resolve(String(targetPath || ""));
      if (!fs.existsSync(p)) return { ok: false, error: "Path not found" };
      if (shell?.openPath) await shell.openPath(p);
      return { ok: true };
    });
    handle("aion-suite:open-external", async (_e, url) => {
      const u = String(url || "");
      if (!/^https:\/\/[a-z0-9.-]+/i.test(u)) return { ok: false, error: "Only https URLs allowed" };
      if (shell?.openExternal) await shell.openExternal(u);
      return { ok: true };
    });
  }

  return { readCfg, writeCfg, getOllamaStatus, getAionProviders, getActiveSessions, archiveSession, checkUpdates, runUpdate, cleanupOldUpdateBinaries, classifyCliSource, classifySkillFunction, execCmdSafe, runSpawnStream, buildWinCmdArgs, translateText, getSkillScopes, getInstalledExtensions, fetchOfficialSkillCatalog, parseGitHubSkillTarget, inspectGitHubSkills, searchOnlineExtensions, importSkillMdFromGitHub, syncSkillToScopes, removeInstalledSkill, checkInstalledSkillUpdates, updateInstalledSkill, refreshSkillCatalog, inspectProjectFolder, deleteProjectEntry, readTasksData, writeTasksData };
}

module.exports = function init(ctx) {
  return aionMissionControlMain(ctx);
};
module.exports.aionSuiteMain = aionMissionControlMain;
