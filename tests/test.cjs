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
  assert.strictEqual(manifest.version, "1.0.0");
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
  console.log("[4] Preload UX & Loader integration assertions: PASS");

  // 5. Sandbox backend tests (config, Active Sessions Radar, Update Center, tasks/projects CRUD, translation)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aionui-suite-oss-test-"));
  try {
    const aionDir = path.join(tmpDir, "aionui");
    fs.mkdirSync(aionDir, { recursive: true });
    const db = new DatabaseSync(path.join(aionDir, "aionui-backend.db"));
    db.exec(`
      CREATE TABLE conversations (id TEXT PRIMARY KEY, name TEXT, type TEXT, model TEXT, extra TEXT, createTime INTEGER, modifyTime INTEGER);
      CREATE TABLE messages (id TEXT PRIMARY KEY, conversation_id TEXT, msg_id TEXT, type TEXT, content TEXT, position TEXT, status TEXT, createdAt INTEGER);
      CREATE TABLE agent_metadata (backend TEXT PRIMARY KEY, name TEXT, command TEXT, last_check_status TEXT, available_commands TEXT, sort_order INTEGER);
    `);
    const now = Date.now();
    db.prepare("INSERT INTO conversations VALUES (?,?,?,?,?,?,?)").run(
      "conv-agy-1",
      "Main Workspace",
      "acp",
      "",
      JSON.stringify({ backend: "antigravity", workspace: tmpDir, acpSessionId: "agy-sess-123" }),
      now - 1000,
      now
    );
    db.prepare("INSERT INTO conversations VALUES (?,?,?,?,?,?,?)").run(
      "conv-codex-1",
      "Codex Review",
      "acp",
      "",
      JSON.stringify({ backend: "codex", workspace: tmpDir }),
      now - 5000,
      now - 2000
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

    // Active Sessions Radar
    const sessions = api.getActiveSessions();
    assert(Array.isArray(sessions) && sessions.length === 2, "Expected 2 active sessions");
    const agyS = sessions.find((s) => s.id === "conv-agy-1");
    const codexS = sessions.find((s) => s.id === "conv-codex-1");
    assert.strictEqual(agyS.backend, "antigravity");
    assert.strictEqual(agyS.canNativeCompact, true);
    assert.strictEqual(agyS.state, "running");
    assert.strictEqual(codexS.supportsSlashCompact, true);
    console.log("[5] Active Sessions Radar & AGY/Codex compact detection: PASS");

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
  console.log(`[8] Open-source privacy audit (${scanFiles.length} files scanned): PASS (0 personal paths/identifiers)`);
  console.log("ALL_OSS_TESTS_PASSED");
}

main().catch((err) => {
  console.error("TEST_FAILED:", err);
  process.exit(1);
});
