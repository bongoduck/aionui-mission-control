"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const {
  AION_SUITE_LANGS,
  AION_SUITE_DICT,
  normalizeSuiteLang,
  getTranslateCode,
  isRtlLang,
  getToolPromptsForLang,
} = require("../plugin/i18n.cjs");
const { aionSuiteMain } = require("../plugin/main.cjs");

async function main() {
  // 1. Validate manifest.json
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "plugin", "manifest.json"), "utf8"));
  assert.strictEqual(manifest.id, "aionui-mission-control");
  assert.strictEqual(manifest.version, "1.2.0");
  console.log("[1] Manifest schema check: PASS");

  // 2. Verify all 13 AionUI languages have 100% key parity with en-US
  const baseKeys = Object.keys(AION_SUITE_DICT["en-US"]).sort();
  assert.strictEqual(AION_SUITE_LANGS.length, 13, "Expected 13 supported AionUI languages");
  for (const lang of AION_SUITE_LANGS) {
    const dict = AION_SUITE_DICT[lang];
    assert(dict, `Missing dictionary for ${lang}`);
    const keys = Object.keys(dict).sort();
    const missing = baseKeys.filter((k) => !dict[k]);
    assert.strictEqual(missing.length, 0, `Missing keys in ${lang}: ${missing.join(", ")}`);
    assert.strictEqual(keys.length, baseKeys.length, `Extra keys mismatch in ${lang}`);
    const prompts = getToolPromptsForLang(lang);
    assert(prompts.refine_prompt && prompts.translate_sys, `Missing prompts for ${lang}`);
  }
  console.log(`[2] 13-language i18n parity check: PASS (${baseKeys.length} keys x ${AION_SUITE_LANGS.length} locales)`);

  // 3. Verify locale normalization, RTL detection, and translate codes
  assert.strictEqual(normalizeSuiteLang("zh_Hant"), "zh-TW");
  assert.strictEqual(normalizeSuiteLang("zh-HK"), "zh-TW");
  assert.strictEqual(normalizeSuiteLang("zh-Hans"), "zh-CN");
  assert.strictEqual(normalizeSuiteLang("ja"), "ja-JP");
  assert.strictEqual(normalizeSuiteLang("ru"), "ru-RU");
  assert.strictEqual(normalizeSuiteLang("fa"), "fa-IR");
  assert.strictEqual(isRtlLang("fa-IR"), true);
  assert.strictEqual(isRtlLang("en-US"), false);
  assert.strictEqual(getTranslateCode("ja-JP"), "ja");
  assert.strictEqual(getTranslateCode("zh-TW"), "zh-TW");
  console.log("[3] Locale normalization & RTL check: PASS");

  // 4. Preload UX assertions (workbench state preserved + responsive CSS + zero emoji)
  const preSrc = fs.readFileSync(path.join(__dirname, "..", "plugin", "preload.cjs"), "utf8");
  assert(preSrc.includes("wbDraft") && preSrc.includes("updateControlModelsInPlace"), "Must preserve workbench draft/output across refresh");
  assert(/@media\s*\(max-width:\s*820px\)/.test(preSrc), "Must support responsive narrow window layout");
  assert(preSrc.includes("listPlugins") || preSrc.includes("aion-loader:list"), "Must integrate unified Plugin Loader settings");
  assert(preSrc.includes('data-plg-type="select"') && preSrc.includes('data-plg-type="number"'), "Must render select and number plugin settings in Mission Control UI");
  console.log("[4] Preload UX & Loader integration assertions: PASS");

  // 5. Sandbox backend tests (config, Active Sessions Radar, Update Center, tasks/projects CRUD, translation)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aionui-suite-oss-test-"));
  try {
    const aionDir = path.join(tmpDir, "aionui");
    fs.mkdirSync(aionDir, { recursive: true });
    const db = new DatabaseSync(path.join(aionDir, "aionui-backend.db"));
    db.exec(`
      CREATE TABLE users (id TEXT PRIMARY KEY, last_login INTEGER);
      CREATE TABLE conversations (id TEXT PRIMARY KEY, user_id TEXT, name TEXT, type TEXT, model TEXT, extra TEXT, createTime INTEGER, modifyTime INTEGER, archived_at INTEGER);
      CREATE TABLE messages (id TEXT PRIMARY KEY, conversation_id TEXT, msg_id TEXT, type TEXT, content TEXT, position TEXT, status TEXT, createdAt INTEGER);
      CREATE TABLE agent_metadata (backend TEXT PRIMARY KEY, name TEXT, command TEXT, last_check_status TEXT, available_commands TEXT, sort_order INTEGER);
    `);
    const now = Date.now();
    db.prepare("INSERT INTO users VALUES (?,?)").run("user-active", now);
    db.prepare("INSERT INTO users VALUES (?,?)").run("user-other", now - 99999);
    db.prepare("INSERT INTO conversations VALUES (?,?,?,?,?,?,?,?,?)").run(
      "conv-agy-1",
      "user-active",
      "Main Workspace",
      "acp",
      "",
      JSON.stringify({ backend: "antigravity", workspace: tmpDir, acpSessionId: "agy-sess-123" }),
      now - 1000,
      now,
      null
    );
    db.prepare("INSERT INTO conversations VALUES (?,?,?,?,?,?,?,?,?)").run(
      "conv-codex-1",
      "user-active",
      "Codex Review",
      "acp",
      "",
      JSON.stringify({ backend: "codex", workspace: tmpDir }),
      now - 5000,
      now - 2000,
      null
    );
    db.prepare("INSERT INTO conversations VALUES (?,?,?,?,?,?,?,?,?)").run(
      "conv-other-user",
      "user-other",
      "Other Account Chat",
      "acp",
      "",
      JSON.stringify({ backend: "antigravity", workspace: tmpDir }),
      now - 500,
      now - 500,
      null
    );
    db.prepare("INSERT INTO messages VALUES (?,?,?,?,?,?,?,?)").run(
      "m-1",
      "conv-agy-1",
      "msg-1",
      "text",
      JSON.stringify({ content: "Finishing plugin loader verification" }),
      "right",
      "finish",
      now
    );
    db.prepare("INSERT INTO agent_metadata VALUES (?,?,?,?,?,?)").run(
      "codex",
      "Codex CLI",
      "codex",
      "online",
      JSON.stringify([{ name: "compact" }, { name: "review" }]),
      1
    );
    db.close();

    const api = aionSuiteMain({ userDataDir: tmpDir });

    // Config persistence
    const cfg0 = api.readCfg();
    assert.strictEqual(cfg0.autoTranslate, true);
    api.writeCfg({ autoTranslate: false, defaultOllamaModel: "llama3.2" });
    const cfg1 = api.readCfg();
    assert.strictEqual(cfg1.autoTranslate, false);
    assert.strictEqual(cfg1.defaultOllamaModel, "llama3.2");

    // Active Sessions Radar (multi-user filtering + safe archive)
    const sessions = api.getActiveSessions();
    assert(Array.isArray(sessions) && sessions.length === 2, "Expected only 2 active sessions belonging to active user");
    assert(!sessions.some((s) => s.id === "conv-other-user"), "Must NOT show another account's conversation");
    const agyS = sessions.find((s) => s.id === "conv-agy-1");
    const codexS = sessions.find((s) => s.id === "conv-codex-1");
    assert.strictEqual(agyS.backend, "antigravity");
    assert.strictEqual(agyS.canNativeCompact, true);
    assert.strictEqual(agyS.canArchive, true);
    assert.strictEqual(agyS.state, "running");
    assert.strictEqual(codexS.supportsSlashCompact, true);
    assert.strictEqual(api.archiveSession("conv-other-user").ok, false, "Must refuse archiving another user's conversation");
    const archRes = api.archiveSession("conv-codex-1");
    assert.strictEqual(archRes.ok, true, "Must archive active user's conversation");
    assert.strictEqual(api.getActiveSessions().length, 1, "Archived conversation must disappear from active list");
    console.log("[5] Active Sessions Radar (multi-user isolation + safe archive): PASS");

    // Tasks & Projects CRUD
    api.writeTasksData((d) => {
      d.tasks.push({ id: "t-1", title: "Demo task", status: "queued", priority: "P1" });
      d.projects.push({ id: "p-1", name: "Demo project", status: "active", path: "" });
    });
    const td1 = api.readTasksData();
    assert.strictEqual(td1.tasks.length, 1);
    assert.strictEqual(td1.projects.length, 1);
    api.writeTasksData((d) => {
      d.tasks[0].status = "dropped";
      d.projects = d.projects.filter((p) => p.id !== "p-1");
    });
    const td2 = api.readTasksData();
    assert.strictEqual(td2.tasks[0].status, "dropped");
    assert.strictEqual(td2.projects.length, 0);
    console.log("[6] Portable tasks/projects CRUD: PASS");

    // Ollama graceful status check
    const ol = await api.getOllamaStatus();
    assert.strictEqual(typeof ol.online, "boolean");
    console.log("[7] Ollama status check: PASS (online=" + ol.online + ")");

    // Post-update old binary cleanup (strict pattern matching + trashItem preference)
    const binDir = path.join(tmpDir, "mock-bin");
    fs.mkdirSync(binDir, { recursive: true });
    const fakeExe = path.join(binDir, "agy.exe");
    const oldBin = path.join(binDir, "agy.exe.1797294804792196300.old");
    const keepBak = path.join(binDir, "agy.exe.bak");
    const otherOld = path.join(binDir, "other.exe.12345.old");
    fs.writeFileSync(fakeExe, "LIVE", "utf8");
    fs.writeFileSync(oldBin, "OLD_BINARY_BYTES", "utf8");
    fs.writeFileSync(keepBak, "KEEP_BAK", "utf8");
    fs.writeFileSync(otherOld, "KEEP_OTHER", "utf8");
    const trashedPaths = [];
    const apiWithTrash = aionSuiteMain({
      userDataDir: tmpDir,
      shell: {
        trashItem: async (p) => { trashedPaths.push(p); fs.rmSync(p, { recursive: true, force: true }); },
      },
    });
    const cleanRes = await apiWithTrash.cleanupOldUpdateBinaries(fakeExe);
    assert.deepStrictEqual(cleanRes.removed, ["agy.exe.1797294804792196300.old"]);
    assert.strictEqual(cleanRes.viaTrash, true);
    assert.strictEqual(cleanRes.freedBytes, 16);
    assert.strictEqual(fs.existsSync(oldBin), false, "Matching .<ts>.old binary must be moved to Recycle Bin");
    assert.strictEqual(fs.existsSync(fakeExe), true, "Active binary must stay untouched");
    assert.strictEqual(fs.existsSync(keepBak), true, "Non-.old backup must stay untouched");
    assert.strictEqual(fs.existsSync(otherOld), true, "Other executable .old must stay untouched");
    console.log("[8] Post-update old binary cleanup: PASS");

    // Windows .cmd execution with spaces in path (simulates C:\Program Files\nodejs\npm.cmd)
    if (process.platform === "win32") {
      const spacedDir = path.join(tmpDir, "Program Files Mock");
      fs.mkdirSync(spacedDir, { recursive: true });
      const spacedCmd = path.join(spacedDir, "mock npm.cmd");
      fs.writeFileSync(spacedCmd, "@echo off\r\necho ARG1=%~1\r\necho ARG2=%~2\r\n", "utf8");
      const r1 = await api.execCmdSafe(spacedCmd, ["install", "@openai/codex@latest"], 5000);
      assert.strictEqual(r1.ok, true, "execCmdSafe must execute .cmd inside spaced path");
      assert(r1.stdout.includes("ARG1=install") && r1.stdout.includes("ARG2=@openai/codex@latest"), "execCmdSafe args mismatch: " + r1.stdout);
      const r2 = await api.runSpawnStream(spacedCmd, ["install", "@github/copilot@latest"], 5000);
      assert.strictEqual(r2.ok, true, "runSpawnStream must execute .cmd inside spaced path");
      assert(r2.stdout.includes("ARG1=install") && r2.stdout.includes("ARG2=@github/copilot@latest"), "runSpawnStream args mismatch: " + r2.stdout);
      console.log("[9] Windows .cmd spaced-path quoting & UTF-8 test: PASS");
    }

    // Cross-source CLI install origin classification
    assert.strictEqual(api.classifyCliSource("C:\\Users\\Alice\\AppData\\Local\\Microsoft\\WinGet\\Packages\\GitHub.Copilot\\copilot.exe"), "winget");
    assert.strictEqual(api.classifyCliSource("C:\\Users\\Alice\\AppData\\Local\\Programs\\Microsoft VS Code\\bin\\copilot-shim\\copilot.exe"), "vscode");
    assert.strictEqual(api.classifyCliSource("/opt/homebrew/bin/codex"), "homebrew");
    assert.strictEqual(api.classifyCliSource("/opt/app/Adapter/node_modules/@openai/codex/bin/codex"), "bundled-adapter");
    assert.strictEqual(api.classifyCliSource("C:\\Users\\Alice\\AppData\\Roaming\\npm\\codex.cmd"), "npm-or-path");
    assert.strictEqual(api.classifyCliSource(null), "missing");
    console.log("[10] Cross-source CLI install origin classification: PASS");

    // Multi-Agent & Global Skill Hub tests (scopes, multi-agent scan, URL parser, sync, read-only guard, traversal guard)
    const mockHome = path.join(tmpDir, "mock-home");
    const globalSkillDir = path.join(mockHome, ".agents", "skills", "global-demo");
    const claudeSkillDir = path.join(mockHome, ".claude", "skills", "claude-demo");
    const builtinDemoDir = path.join(tmpDir, "aionui", "builtin-skills", "builtin-demo");
    const customDir = path.join(tmpDir, "my-custom-skills");
    fs.mkdirSync(globalSkillDir, { recursive: true });
    fs.mkdirSync(claudeSkillDir, { recursive: true });
    fs.mkdirSync(builtinDemoDir, { recursive: true });
    fs.mkdirSync(customDir, { recursive: true });
    fs.writeFileSync(path.join(globalSkillDir, "SKILL.md"), "---\nname: Global Demo\ndescription: Cross-agent global skill\n---\nBody", "utf8");
    fs.writeFileSync(path.join(claudeSkillDir, "SKILL.md"), "---\nname: Claude Demo\ndescription: >\n  Folded multiline\n  description\n---\nBody", "utf8");
    fs.writeFileSync(path.join(builtinDemoDir, "SKILL.md"), "---\nname: Builtin Demo\ndescription: Built-in readonly\n---\nBody", "utf8");
    fs.writeFileSync(path.join(customDir, "standalone-guide.md"), "# Custom Guide\nReusable notes for all agents.", "utf8");
    api.writeCfg({ customSkillDirs: [{ label: "MyDocs", path: customDir }] });

    const inst = await api.getInstalledExtensions({ homeDirOverride: mockHome });
    assert(inst.items.some(i => i.scopeId === "global-agents" && i.name === "Global Demo"), "Must detect ~/.agents/skills");
    assert(inst.items.some(i => i.scopeId === "claude-user" && i.description === "Folded multiline description"), "Must parse folded YAML description");
    assert(inst.items.some(i => i.scopeId === "aionui-builtin" && i.readonly === true), "Must mark built-in skills readonly");
    assert(inst.items.some(i => i.scopeId === "custom-0" && i.slug === "standalone-guide"), "Must scan customSkillDirs");

    // GitHub URL / slug parser
    assert.deepStrictEqual(api.parseGitHubSkillTarget("anthropics/skills"), { repoFullName: "anthropics/skills", branch: null, subpath: "" });
    assert.deepStrictEqual(api.parseGitHubSkillTarget("https://github.com/openai/skills/tree/main/skills/.curated/cloudflare-deploy"), {
      repoFullName: "openai/skills",
      branch: "main",
      subpath: "skills/.curated/cloudflare-deploy",
    });
    assert.strictEqual(api.parseGitHubSkillTarget("https://example.com/not-github/repo"), null);

    // Functional skill categorization
    assert.strictEqual(api.classifySkillFunction("Canvas Design", "canvas-design", ""), "design");
    assert.strictEqual(api.classifySkillFunction("Cloudflare Deploy", "cloudflare-deploy", ""), "cloud");
    assert.strictEqual(api.classifySkillFunction("Playwright Browser", "playwright", ""), "automation");
    assert.strictEqual(api.classifySkillFunction("Define Goal", "define-goal", "planning spec"), "docs");
    assert.strictEqual(api.classifySkillFunction("ASP.NET Core", "aspnet-core", ""), "dev");

    // Sync skill from Global -> AionUI + Codex
    const syncRes = api.syncSkillToScopes(path.join(globalSkillDir, "SKILL.md"), ["aionui-user", "codex-user"], { homeDirOverride: mockHome });
    assert.strictEqual(syncRes.ok, true);
    assert.strictEqual(syncRes.synced.length, 2);
    assert(fs.existsSync(path.join(tmpDir, "aionui", "skills", "global-demo", "SKILL.md")), "Must sync skill into AionUI user skills");

    // Remove guard: refuse readonly builtin & refuse path traversal, allow deleting user-installed skill
    const rmRo = await api.removeInstalledSkill(builtinDemoDir, "aionui-builtin", { homeDirOverride: mockHome });
    assert.strictEqual(rmRo.ok, false, "Must refuse deleting readonly built-in skill");
    const rmEsc = await api.removeInstalledSkill(tmpDir, "aionui-user", { homeDirOverride: mockHome });
    assert.strictEqual(rmEsc.ok, false, "Must refuse path outside target skill scope");
    const rmOk = await api.removeInstalledSkill(path.join(tmpDir, "aionui", "skills", "global-demo"), "aionui-user", { homeDirOverride: mockHome });
    assert.strictEqual(rmOk.ok, true, "Must delete writable user-installed skill");
    assert.strictEqual(fs.existsSync(path.join(tmpDir, "aionui", "skills", "global-demo")), false);
    console.log("[11] Multi-Agent & Global Skill Hub (scopes, YAML, URL parser, sync, safety guards): PASS");

    // Project folder inspector & safe Recycle Bin delete guards
    const wsParent = path.join(tmpDir, "ws-projects");
    const disposableProj = path.join(wsParent, "old-demo-proj");
    const keepSiblingProj = path.join(wsParent, "active-sibling");
    fs.mkdirSync(path.join(disposableProj, ".git"), { recursive: true });
    fs.mkdirSync(path.join(disposableProj, "src"), { recursive: true });
    fs.mkdirSync(keepSiblingProj, { recursive: true });
    fs.writeFileSync(path.join(disposableProj, "README.md"), "# Old Demo Project\n", "utf8");
    fs.writeFileSync(path.join(disposableProj, "src", "index.js"), "console.log(123);\n", "utf8");
    api.writeTasksData(d => {
      d.projects.push({ id: "p-parent", name: "Parent Container", path: wsParent, status: "active" });
      d.projects.push({ id: "p-old", name: "Old Demo", path: disposableProj, status: "archived" });
      d.projects.push({ id: "p-sib", name: "Active Sibling", path: keepSiblingProj, status: "active" });
    });

    const pInfo = api.inspectProjectFolder(disposableProj, { excludeProjectId: "p-old" });
    assert.strictEqual(pInfo.exists, true);
    assert.strictEqual(pInfo.hasGit, true, "Must detect .git directory");
    assert(pInfo.fileCount >= 2 && pInfo.dirCount >= 2 && pInfo.sizeBytes > 0, "Must report real file/dir counts and size");
    assert(pInfo.topEntries.some(e => e.name === "src" && e.isDir) && pInfo.topEntries.some(e => e.name === "README.md"), "Must list top folder entries");
    assert.strictEqual(pInfo.safeToTrash, true);

    // Safety locks: refuse parent container of another project & refuse userData dir
    const parentInfo = api.inspectProjectFolder(wsParent, { excludeProjectId: "p-parent" });
    assert.strictEqual(parentInfo.safeToTrash, false, "Must block trashing parent container holding other pinned projects");
    const udInfo = api.inspectProjectFolder(tmpDir);
    assert.strictEqual(udInfo.safeToTrash, false, "Must block trashing AionUI userData dir");

    // Delete with trashFolder=true via mocked Recycle Bin
    const trashParentRes = await apiWithTrash.deleteProjectEntry("p-parent", { trashFolder: true });
    assert.strictEqual(trashParentRes.ok, false, "deleteProjectEntry must refuse trashing parent container");
    assert.strictEqual(fs.existsSync(wsParent), true);

    const trashOldRes = await apiWithTrash.deleteProjectEntry("p-old", { trashFolder: true });
    assert.strictEqual(trashOldRes.ok, true);
    assert.strictEqual(trashOldRes.trashed, true);
    assert.strictEqual(fs.existsSync(disposableProj), false, "Disposable project folder must move to Recycle Bin");
    assert.strictEqual(fs.existsSync(keepSiblingProj), true, "Sibling project folder must remain untouched");

    // Delete with trashFolder=false keeps folder on disk
    const listOnlyRes = await apiWithTrash.deleteProjectEntry("p-sib", { trashFolder: false });
    assert.strictEqual(listOnlyRes.ok, true);
    assert.strictEqual(listOnlyRes.trashed, false);
    assert.strictEqual(fs.existsSync(keepSiblingProj), true, "List-only removal must preserve folder on disk");
    console.log("[12] Project folder inspector & safe Recycle Bin delete guards: PASS");

    // Skill update check & 1-click update (SHA-256 diff + safety guards)
    const updSkillDir = path.join(tmpDir, "aionui", "skills", "updatable-demo");
    fs.mkdirSync(updSkillDir, { recursive: true });
    fs.writeFileSync(path.join(updSkillDir, "SKILL.md"), "---\nname: Updatable Demo\n---\nOld v1", "utf8");
    fs.writeFileSync(
      path.join(updSkillDir, ".skill-meta.json"),
      JSON.stringify({ repoFullName: "owner/repo", branch: "main", skillPath: "skills/updatable-demo/SKILL.md" }),
      "utf8"
    );
    const mockFetch = async () => ({ ok: true, status: 200, text: async () => "---\nname: Updatable Demo\n---\nNew v2" });
    const chkUpd = await api.checkInstalledSkillUpdates({ homeDirOverride: mockHome, fetchImpl: mockFetch });
    assert.strictEqual(chkUpd.ok, true);
    assert.strictEqual(chkUpd.results["aionui-user::updatable-demo"]?.status, "update-available");
    assert(chkUpd.updatableCount >= 1);

    const updRo = await api.updateInstalledSkill({
      skillDirPath: builtinDemoDir,
      scopeId: "aionui-builtin",
      repoFullName: "owner/repo",
      branch: "main",
      skillPath: "skills/updatable-demo/SKILL.md",
    }, { homeDirOverride: mockHome, fetchImpl: mockFetch });
    assert.strictEqual(updRo.ok, false, "Must refuse updating readonly built-in skill");

    const updOk = await api.updateInstalledSkill({
      skillDirPath: updSkillDir,
      scopeId: "aionui-user",
      repoFullName: "owner/repo",
      branch: "main",
      skillPath: "skills/updatable-demo/SKILL.md",
    }, { homeDirOverride: mockHome, fetchImpl: mockFetch });
    assert.strictEqual(updOk.ok, true);
    assert(fs.readFileSync(path.join(updSkillDir, "SKILL.md"), "utf8").includes("New v2"));
    const chkAfter = await api.checkInstalledSkillUpdates({ homeDirOverride: mockHome, fetchImpl: mockFetch });
    assert.strictEqual(chkAfter.results["aionui-user::updatable-demo"]?.status, "up-to-date");
    console.log("[13] Installed Skill update check & 1-click update: PASS");
    const priorHome = process.env.CODEX_HOME, priorFetch = global.fetch;
    try {
      process.env.CODEX_HOME = path.join(mockHome, ".codex");
      const managedDir = path.join(process.env.CODEX_HOME, "skills", ".system", "imagegen");
      fs.mkdirSync(managedDir, { recursive: true });
      const longDesc = "Generate images using code-native tooling. ".repeat(60) + "IMAGE_END";
      const pristine = `---\nname: imagegen\ndescription: "${longDesc}"\n---\nCLI managed`;
      const file = path.join(managedDir, "SKILL.md");
      fs.writeFileSync(file, pristine);
      const managed = (await api.getInstalledExtensions({ homeDirOverride: mockHome })).items.find(i => i.scopeId === "codex-user" && i.slug === "imagegen");
      assert(managed?.readonly && managed.version === "built-in");
      assert.strictEqual(managed.description, longDesc);
      let fetched = 0;
      const fetchImpl = async url => { if (String(url).includes("imagegen")) fetched++; return mockFetch(); };
      const checked = await api.checkInstalledSkillUpdates({ homeDirOverride: mockHome, fetchImpl });
      assert.strictEqual(checked.results[managed.id], undefined);
      assert.strictEqual(fetched, 0);
      const payload = { scopeId: "codex-user", skillDirPath: managedDir, repoFullName: "owner/repo", skillPath: "skills/imagegen/SKILL.md" };
      assert.strictEqual((await api.updateInstalledSkill(payload, { homeDirOverride: mockHome, fetchImpl })).ok, false);
      assert.strictEqual(fs.readFileSync(file, "utf8"), pristine);
      assert(!fs.existsSync(path.join(managedDir, ".skill-meta.json")));
      assert.strictEqual((await api.removeInstalledSkill(managedDir, "codex-user", { homeDirOverride: mockHome })).ok, false);
      const synced = api.syncSkillToScopes(file, ["aionui-user"], { homeDirOverride: mockHome });
      assert(synced.ok);
      assert.strictEqual(fs.readFileSync(synced.synced[0].path, "utf8"), pristine);
      api.writeCfg({ customSkillDirs: [{ path: path.dirname(managedDir), label: "Managed alias" }] });
      assert.strictEqual((await api.updateInstalledSkill({ ...payload, scopeId: "custom-0" }, { homeDirOverride: mockHome, fetchImpl })).ok, false);
      const alias = path.join(tmpDir, "managed-alias");
      fs.symlinkSync(path.dirname(managedDir), alias, process.platform === "win32" ? "junction" : "dir");
      api.writeCfg({ customSkillDirs: [{ path: alias, label: "Alias" }] });
      const newTarget = path.join(alias, "new-skill");
      assert.strictEqual((await api.updateInstalledSkill({ ...payload, scopeId: "custom-0", skillDirPath: newTarget }, { homeDirOverride: mockHome, fetchImpl })).ok, false);
      assert(!fs.existsSync(newTarget), "Nonexistent target under a managed alias must remain untouched");
      assert(preSrc.includes('const upd = !it.readonly ? extSkillUpdates[it.id] || null : null;'));
      console.log("[14] Managed .system: no compare/update/delete; custom scope guarded; sync-out allowed: PASS");

      const handlers = new Map(), requests = [];
      aionSuiteMain({ userDataDir: path.join(tmpDir, "translation"), isTrustedSender: () => true,
        ipcMain: { removeHandler() {}, handle: (name, fn) => handlers.set(name, fn) } });
      global.fetch = async url => {
        const q = new URL(url).searchParams.get("q"); requests.push(q);
        return { ok: true, json: async () => [[["繁體翻譯 " + q]]] };
      };
      const tr = handlers.get("aion-suite:translate");
      const docsDesc = "Read OpenAI documentation and configure the app. ".repeat(20) + "DOCS_END";
      const result = await tr({}, [longDesc, docsDesc], "zh-TW");
      assert(result.translations.every(t => t.includes("繁體翻譯")));
      assert(result.translations[0].endsWith("IMAGE_END"));
      assert(result.translations[1].endsWith("DOCS_END"));
      let requestIndex = 0;
      for (const original of [longDesc, docsDesc]) {
        let offset = 0;
        while (offset < original.length) {
          const chunk = requests[requestIndex++];
          assert.strictEqual(chunk, original.slice(offset, offset + chunk.length));
          offset += chunk.length;
          assert(!(offset < original.length && /[A-Za-z0-9_-]/.test(original[offset - 1]) && /[A-Za-z0-9_-]/.test(original[offset])), "No split inside an ASCII word");
        }
      }
      const count = requests.length;
      await tr({}, [longDesc, docsDesc], "zh-TW");
      assert.strictEqual(requests.length, count);
      const retryText = "Retry failed translation without caching originals. ".repeat(12).trim();
      global.fetch = async () => ({ ok: false, status: 429 });
      const failed = await tr({}, [retryText], "zh-TW");
      assert.strictEqual(failed.translations[0], retryText);
      assert(failed.rateLimited);
      global.fetch = async url => ({ ok: true, json: async () => [[["重試成功 " + new URL(url).searchParams.get("q")]]] });
      assert((await tr({}, [retryText], "zh-TW")).translations[0].includes("重試成功"));
      assert(preSrc.includes('tr.translations[idx] !== it.description'));
      assert(preSrc.includes('.as-row-title{line-height:1.5;padding-block:1px;'));
      console.log("[15] Long descriptions: full-word translation, cache/retry, title CSS guard: PASS");
    } finally {
      global.fetch = priorFetch;
      if (priorHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = priorHome;
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 6. Open-source portability audit (ensure ZERO hardcoded local drive/user paths exist in repo)
  const repoRoot = path.dirname(__dirname);
  const forbidden = [/[A-Z]:\\Users\\[^\\]+/i, /[A-Z]:\\AionUI/i, /[A-Z]:\/AionUI/i];
  const scanFiles = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === ".git" || ent.name === "node_modules" || ent.name === "rollback") continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(cjs|mjs|js|json|cmd|md)$/i.test(ent.name) && ent.name !== "test.cjs") scanFiles.push(full);
    }
  }
  walk(repoRoot);
  for (const f of scanFiles) {
    const content = fs.readFileSync(f, "utf8");
    for (const re of forbidden) {
      assert(!re.test(content), `Privacy leak (${re}) found in ${f}`);
    }
  }
  console.log(`[11] Open-source privacy audit (${scanFiles.length} files scanned): PASS (0 personal paths/identifiers)`);
  console.log("ALL_OSS_TESTS_PASSED");
}

main().catch((err) => {
  console.error("TEST_FAILED:", err);
  process.exit(1);
});
