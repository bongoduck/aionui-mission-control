"use strict";
// AionUI Mission Control - Main Process Plugin

const i18n = require("./i18n.cjs");

function aionMissionControlMain({ app, appPath, ipcMain, shell, httpRequest, userDataDir, isTrustedSender: hostTrustedSender } = {}) {
  const fs = require("node:fs");
  const path = require("node:path");
  const os = require("node:os");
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
    freeApi: {
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-2.5-flash",
      apiKey: "",
    },
  };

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

  // ---- 1. Active Sessions Radar (Reads AionUI conversations + latest messages) ----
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
        const whereArchive = cCols.has("archived_at") ? "WHERE archived_at IS NULL" : "";
        const rows = db
          .prepare(`SELECT id, name, type, model, extra, ${creCol} AS createTs, ${updCol} AS updateTs FROM conversations ${whereArchive} ORDER BY ${updCol} DESC LIMIT ?`)
          .all(limit);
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

  // ---- 4. Dynamic System-Language Translation with Explicit Rate-Limit Detection ----
  const transCache = new Map();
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
    const src = /[\u4e00-\u9fff]/.test(chunk) ? "zh-CN" : /[\u3040-\u30ff]/.test(chunk) ? "ja" : /[\uac00-\ud7af]/.test(chunk) ? "ko" : /[\u0400-\u04ff]/.test(chunk) ? "ru" : targetCode === "en" ? "auto" : "en";
    if (src !== "auto" && src !== targetCode) {
      try {
        const u = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(src + "|" + targetCode)}`;
        const ac = new AbortController();
        const tm = setTimeout(() => ac.abort(), 5500);
        const r = await fetch(u, { signal: ac.signal, headers: { "User-Agent": "AionUI-Mission-Control/1.1" } });
        clearTimeout(tm);
        if (r.ok) {
          const d = await r.json();
          if (d?.quotaFinished || /MYMEMORY WARNING/i.test(String(d?.responseData?.translatedText || ""))) {
            lastTransRateLimited = true;
          } else if (d?.responseStatus === 200 && d?.responseData?.translatedText) {
            return String(d.responseData.translatedText).trim();
          }
        } else if (r.status === 429) {
          lastTransRateLimited = true;
        }
      } catch {}
    }
    try {
      const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetCode)}&dt=t&q=${encodeURIComponent(chunk)}`;
      const ac = new AbortController();
      const tm = setTimeout(() => ac.abort(), 5000);
      const r = await fetch(u, { signal: ac.signal, headers: { "User-Agent": "Mozilla/5.0" } });
      clearTimeout(tm);
      if (r.ok) {
        const arr = await r.json();
        const tr = Array.isArray(arr?.[0]) ? arr[0].map(s => s?.[0] || "").join("") : "";
        if (tr.trim()) return tr.trim();
      } else if (r.status === 429) {
        lastTransRateLimited = true;
      }
    } catch {}
    return chunk;
  }

  async function translateText(text, targetLang = "en-US") {
    const clean = String(text || "").trim();
    if (!clean) return "";
    const code = i18n.getTranslateCode(targetLang);
    if (looksAlreadyInTargetLang(clean, code)) return clean;
    const key = `${code}::${clean}`;
    if (transCache.has(key)) return transCache.get(key);
    const chunks = [];
    for (let i = 0; i < Math.min(clean.length, 1400); i += 440) chunks.push(clean.slice(i, i + 440));
    const out = [];
    for (const c of chunks) out.push(await translateChunk(c, code));
    const tr = out.join("\n").trim() || clean;
    if (transCache.size > 600) transCache.clear();
    transCache.set(key, tr);
    return tr;
  }

  // ---- 5. Extension Hub + Safe SKILL.md Importer ----
  async function getInstalledExtensions() {
    const items = [];
    try {
      if (fs.existsSync(bundledHubIndex)) {
        const idx = JSON.parse(fs.readFileSync(bundledHubIndex, "utf8"));
        for (const ext of Object.values(idx.extensions || {})) {
          items.push({ id: "hub-" + ext.name, name: ext.displayName || ext.name, slug: ext.name, source: "AionHub", category: "agent", version: ext.version || "1.0.0", description: ext.description || "", path: path.dirname(bundledHubIndex) });
        }
      }
    } catch {}
    const scanSkills = (dir, label) => {
      try {
        if (!fs.existsSync(dir)) return;
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          if (!ent.isDirectory() || ent.name.startsWith(".") || ent.name.startsWith("_")) continue;
          const md = path.join(dir, ent.name, "SKILL.md");
          if (!fs.existsSync(md)) continue;
          let desc = "";
          try { const m = fs.readFileSync(md, "utf8").slice(0, 800).match(/description:\s*(.+)/i); if (m) desc = m[1].trim().replace(/^["']|["']$/g, ""); } catch {}
          items.push({ id: `${label}-${ent.name}`, name: ent.name, slug: ent.name, source: label, category: "skill", version: "local", description: desc, path: path.join(dir, ent.name) });
        }
      } catch {}
    };
    scanSkills(builtinSkillsDir, "Built-in");
    scanSkills(userSkillsDir, "User");
    return items;
  }

  async function searchOnlineExtensions({ query = "", category = "all", source = "all" } = {}) {
    const results = [];
    const qLower = String(query || "").trim().toLowerCase();
    if (source === "all" || source === "aionhub") {
      let hubData = await fetchJsonQuiet("https://raw.githubusercontent.com/iOfficeAI/AionHub/main/dist/index.json");
      if (!hubData && fs.existsSync(bundledHubIndex)) { try { hubData = JSON.parse(fs.readFileSync(bundledHubIndex, "utf8")); } catch {} }
      for (const ext of Object.values(hubData?.extensions || {})) {
        const hubs = ext.hubs || Object.keys(ext.contributes || {});
        const cat = hubs.includes("acpAdapters") ? "agent" : hubs.includes("mcpServers") ? "mcp" : hubs.includes("themes") ? "theme" : "skill";
        if (category !== "all" && category !== cat) continue;
        if (qLower && !`${ext.name} ${ext.displayName} ${ext.description}`.toLowerCase().includes(qLower)) continue;
        results.push({ id: ext.name, name: ext.displayName || ext.name, slug: ext.name, source: "AionHub", category: cat, version: ext.version || "1.0.0", stars: null, updatedAt: String(hubData.generatedAt || "").slice(0, 10), description: ext.description || "", url: "https://github.com/iOfficeAI/AionHub", verified: Boolean(ext.dist?.integrity) });
      }
    }
    if (source === "all" || source === "github") {
      const catQ = category === "agent" ? "aionui OR acp-adapter" : category === "mcp" ? "mcp-server" : category === "skill" ? "aionui skill OR agent-skills" : category === "theme" ? "aionui theme" : "aionui OR aion-extension OR mcp-server";
      const finalQ = qLower ? `${query.trim()} ${category === "all" ? "(aionui OR mcp OR skill)" : catQ}` : catQ;
      const data = await fetchJsonQuiet(`https://api.github.com/search/repositories?q=${encodeURIComponent(finalQ)}&sort=stars&order=desc&per_page=10`, 5500);
      for (const repo of data?.items || []) {
        results.push({ id: "gh-" + repo.id, name: repo.name, slug: repo.full_name, source: "GitHub", category: /mcp/i.test(repo.full_name + " " + (repo.description || "")) ? "mcp" : /theme/i.test(repo.name) ? "theme" : /skill/i.test(repo.name) ? "skill" : "agent", version: "", stars: repo.stargazers_count || 0, updatedAt: (repo.updated_at || "").slice(0, 10), description: repo.description || "", url: repo.html_url, repoFullName: repo.full_name, verified: false });
      }
    }
    return results;
  }

  async function importSkillMdFromGitHub(repoFullName) {
    if (!repoFullName || !/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) return { ok: false, error: "Invalid repo slug" };
    const safeName = repoFullName.split("/")[1].replace(/[^a-zA-Z0-9._-]/g, "-");
    for (const branch of ["main", "master"]) {
      for (const file of ["SKILL.md", "CLAUDE.md"]) {
        try {
          const r = await fetch(`https://raw.githubusercontent.com/${repoFullName}/${branch}/${file}`, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "AionUI-Mission-Control/1.1" } });
          if (r.ok) {
            const md = await r.text();
            const dstDir = path.join(userSkillsDir, safeName);
            ensureDir(dstDir);
            fs.writeFileSync(path.join(dstDir, "SKILL.md"), md, "utf8");
            return { ok: true, file, path: path.join(dstDir, "SKILL.md") };
          }
        } catch {}
      }
    }
    return { ok: false, error: "No SKILL.md or CLAUDE.md found in repository root (pure markdown import only)" };
  }

  async function fetchReadme(repoFullName, translate = true, targetLang = "en-US") {
    if (!repoFullName || !/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) return { ok: false, error: "Invalid repo slug" };
    for (const branch of ["main", "master"]) {
      try {
        const r = await fetch(`https://raw.githubusercontent.com/${repoFullName}/${branch}/README.md`, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "AionUI-Mission-Control/1.1" } });
        if (r.ok) {
          const raw = (await r.text()).slice(0, 3500);
          lastTransRateLimited = false;
          const translated = translate ? await translateText(raw.slice(0, 1400), targetLang) : raw;
          return { ok: true, raw, translated, rateLimited: lastTransRateLimited };
        }
      } catch {}
    }
    return { ok: false, error: "README.md not found" };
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

  if (ipcMain) {
    const handle = (ch, fn) => {
      try { ipcMain.removeHandler(ch); } catch {}
      ipcMain.handle(ch, async (event, ...args) => (isTrustedSender(event) ? fn(event, ...args) : { ok: false, error: "UNTRUSTED_ORIGIN" }));
    };

    handle("aion-suite:system-info", async () => ({
      ok: true,
      config: readCfg(),
      ollama: await getOllamaStatus(),
      aionProviders: await getAionProviders({ includeKey: false }),
      diskFreeGB: getDiskFreeGB(resolvedUserData),
      paths: { cfgPath, tasksPath: getTasksFilePath() },
    }));
    handle("aion-suite:sessions", () => ({ ok: true, items: getActiveSessions(30) }));
    handle("aion-suite:compact-session", (_e, session) => compactSession(session));
    handle("aion-suite:check-updates", () => checkUpdates());
    handle("aion-suite:run-update", (e, itemId) => runUpdate(e.sender, itemId));
    handle("aion-suite:config-save", (_e, patch) => ({ ok: true, config: writeCfg(patch || {}) }));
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
    handle("aion-suite:hub-delete-project", (_e, id) => {
      let removed = false;
      const data = writeTasksData(d => { const n = d.projects.length; d.projects = d.projects.filter(p => p.id !== id); removed = d.projects.length < n; });
      return removed ? { ok: true, data } : { ok: false, error: "Not found" };
    });
    handle("aion-suite:ext-installed", async () => ({ ok: true, items: await getInstalledExtensions() }));
    handle("aion-suite:ext-online", async (_e, opts) => ({ ok: true, items: await searchOnlineExtensions(opts || {}) }));
    handle("aion-suite:import-skill", (_e, repo) => importSkillMdFromGitHub(repo));
    handle("aion-suite:translate", async (_e, texts, targetLang) => {
      lastTransRateLimited = false;
      const list = Array.isArray(texts) ? texts : [texts];
      const out = await Promise.all(list.map(t => translateText(t, targetLang || "en-US")));
      return { ok: true, translations: out, rateLimited: lastTransRateLimited };
    });
    handle("aion-suite:readme", (_e, repo, tr, lang) => fetchReadme(repo, tr !== false, lang || "en-US"));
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

  return { readCfg, writeCfg, getOllamaStatus, getAionProviders, getActiveSessions, checkUpdates, runUpdate, cleanupOldUpdateBinaries, classifyCliSource, execCmdSafe, runSpawnStream, buildWinCmdArgs, translateText, getInstalledExtensions, searchOnlineExtensions, readTasksData, writeTasksData };
}

module.exports = function init(ctx) {
  return aionMissionControlMain(ctx);
};
module.exports.aionSuiteMain = aionMissionControlMain;
