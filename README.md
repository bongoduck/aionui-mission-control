<div align="center">

# AionUI Mission Control

**Native full-canvas Mission Control hub for [AionUi](https://github.com/iOfficeAI/AionUi)**

<p>
  <a href="https://github.com/bongoduck/aionui-mission-control/tags"><img src="https://img.shields.io/github/v/tag/bongoduck/aionui-mission-control?label=version&style=flat-square&color=2f6f62" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square" alt="License: Apache-2.0"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 20">
  <img src="https://img.shields.io/badge/dependencies-0-2f9e6f?style=flat-square" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/i18n-13%20languages%20%2B%20RTL-3f4a59?style=flat-square" alt="13 Languages + RTL">
</p>

<p>
  <strong>English</strong> ·
  <a href="docs/README.zh-TW.md">繁體中文</a> ·
  <a href="docs/README.zh-CN.md">简体中文</a> ·
  <a href="docs/README.ja-JP.md">日本語</a> ·
  <a href="docs/README.ko-KR.md">한국어</a> ·
  <a href="docs/README.ru-RU.md">Русский</a> ·
  <a href="docs/README.de-DE.md">Deutsch</a> ·
  <a href="docs/README.es-ES.md">Español</a>
</p>

<p>
  <a href="#quick-start">Quick Start</a> ·
  <a href="#features">Features</a> ·
  <a href="#platform-support">Platforms</a> ·
  <a href="#faq--troubleshooting">FAQ</a> ·
  <a href="#companion-ecosystem">Ecosystem</a>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/skill-hub-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/skill-hub-light.png">
  <img src="docs/assets/skill-hub-light.png" alt="AionUI Mission Control — Multi-Agent Skill Hub" width="860">
</picture>

</div>

<br>

Powered by [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — zero external dependencies, **13 built-in languages + RTL support**, and native AionUI visual alignment.

> [!TIP]
> **No Separate Loader Setup Needed**: Running `APPLY.cmd` (or `node src/deploy.mjs apply`) automatically bootstraps `aionui-plugin-loader` on first run. Future upgrades hot-deploy directly into `<userData>/aionui-plugins/` without repacking `app.asar`.

---

## Features

| Area | Capabilities |
|---|---|
| **Local Ollama Manager** | Inspect installed Ollama (`:11434`) models and live GPU VRAM residency, preload/unload models on demand, or start Ollama cleanly. |
| **Streaming Workbench** | Token-by-token *Refine Prompt*, *To Task*, *Summarize Log*, and *Translate* tools reusing AionUI's configured API providers (OpenAI-compatible, Gemini, Anthropic) or local Ollama — drafts and outputs survive tab switches and refreshes. |
| **Active Chats & Tasks** | Lists recent AionUI conversations with live status, provider badge, workspace folder shortcut, 1-click chat jump, plus a portable JSON task & project tracker (`customTasksPath` / `AIONUI_TASKS_FILE`). |
| **1-Click Update Center** | Dynamically checks AionUI, Ollama, and all locally detected CLI agents indexed in AionUI's `agent_metadata` against upstream GitHub / npm releases, with live-progress **Update** actions (`npm`, `agy update`, `winget`/`brew`), automatic Recycle Bin cleanup of leftover `.old` backup binaries, and automatic version re-check. |
| **Plugins & Safe Delete UI** | Toggle installed hot-loadable plugins, edit `boolean`, `select`, and `number` manifest settings inline (including Safe Delete `trash` vs `quarantine` mode & retention days), and inspect/open/restore/delete quarantined records. |
| **Multi-Agent &amp; Global Skill Hub** | Browse `iOfficeAI/AionHub`, **2,200+ curated cross-AI skills** (10 official vendor repos incl. Anthropic, OpenAI, GitHub, Microsoft, Vercel, HuggingFace, Cloudflare, Expo, Remotion, Superpowers + large community skill packs), GitHub Skills, or paste any GitHub URL to scan `SKILL.md`; paginated 10/page with zero scroll lag, functional category filters (`Coding & Dev`, `Design & Office`, `Cloud & Deploy`, `Automation & MCP`, `Writing & Planning`), and 1-click multi-target install/sync across **AionUI**, **Global (`~/.agents/skills`)**, **Antigravity**, **Codex**, **Claude Code**, **Gemini CLI**, **Cursor**, **OpenCode**, and custom folders. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/overview-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/overview-light.png">
    <img src="docs/assets/overview-light.png" alt="AionUI Mission Control — Models &amp; Workbench" width="860">
  </picture>
</p>

<details>
<summary><strong>Compare Light &amp; Dark Themes</strong></summary>

| Light Mode | Dark Mode |
|---|---|
| <img src="docs/assets/skill-hub-light.png" alt="Skill Hub Light" width="420"> | <img src="docs/assets/skill-hub-dark.png" alt="Skill Hub Dark" width="420"> |
| <img src="docs/assets/overview-light.png" alt="Workbench Light" width="420"> | <img src="docs/assets/overview-dark.png" alt="Workbench Dark" width="420"> |

</details>

> [!IMPORTANT]
> **Security & Privacy**: Configured AionUI API keys stay strictly inside Electron's main process and are never sent to the renderer. All IPC handlers enforce `senderFrame` origin checks, and Extension Hub imports only plain-markdown `SKILL.md` files.

CLI-managed `.system` skills are read-only update targets and remain available as sync sources. See the [managed Skill update and description policy](docs/skill-update-policy.md) for translation, testing and installation boundaries.

---

## Quick Start

### Option A · Let Your AI Agent Install It (Fastest)
Paste this repository URL into **AionUI**, **Antigravity**, **Codex CLI**, or **Claude Code** and send:
> *"Install `https://github.com/bongoduck/aionui-mission-control` on this machine: clone it into a local folder, verify Node.js >= 20, inspect `src/deploy.mjs`, run `node src/deploy.mjs apply` (passing `--asar` if AionUI is in a custom path), and report the `status` output."*

### Option B · Manual 3-Step Install

#### Step 1 · Prerequisites
- **[AionUi](https://github.com/iOfficeAI/AionUi)** desktop app installed.
- **Node.js `>= 20`** available in PATH (verify with `node -v`). No `npm install` required.

#### Step 2 · Get the Repository
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*(Or download and extract the ZIP from **Releases** / **Code → Download ZIP**.)*

#### Step 3 · Install & Restart AionUI
- **Windows (1-Click)**: Double-click `scripts/APPLY.cmd` to install/upgrade and restart AionUI; double-click `scripts/UNINSTALL.cmd` to cleanly remove only this plugin.
- **Cross-Platform CLI (Windows / macOS / Linux)**:
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## Platform Support

| Platform | Status | Notes |
|---|---|---|
| **Windows 11 (x64)** | Verified | Tested with AionUI 2.2.2, local Ollama, and CLI agents |
| **macOS** | Experimental | Includes ad-hoc `codesign` when bootstrapping the loader; supports `brew` Ollama updates |
| **Linux** | Experimental | Supports standard `/opt/AionUi` and `--asar` override |

---

## FAQ & Troubleshooting

<details>
<summary><strong>Custom Skill Folders (<code>customSkillDirs</code>) &amp; Multi-Agent Sync</strong></summary>

Open **Extension Hub → Installed → `+ Custom Folder`** to register any local folder containing `SKILL.md` subdirectories or standalone Markdown skill files (saved in `<userData>/aionui-suite/suite-config.json` under `customSkillDirs`). Local skill directories are scanned on demand only when opening the Extension Hub — zero background polling or idle CPU usage.

</details>

<details>
<summary><strong>Custom Tasks Storage Path (<code>customTasksPath</code> / <code>AIONUI_TASKS_FILE</code>)</strong></summary>

By default, lightweight tasks and projects are stored in `<userData>/aionui-suite/tasks.json`. To point Mission Control at a custom synced JSON ledger, set `customTasksPath` in `<userData>/aionui-suite/suite-config.json` or set the `AIONUI_TASKS_FILE` environment variable.

</details>

<details>
<summary><strong>Custom <code>app.asar</code> or Portable <code>userData</code> Paths</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>After Updating AionUI, Mission Control Disappeared</strong></summary>

Updating AionUI replaces `app.asar`. Run `scripts/APPLY.cmd` (or `node src/deploy.mjs apply`) once to reattach the loader — your config, tasks, and installed plugins remain untouched.

</details>

---

## Companion Ecosystem

| Repository | Role | Highlights |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | Core Runtime | Sandbox-safe hot loader + Workspace Tree UX, Safe Delete Guard, In-Chat `/` Commands |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | Quota Monitor | Real-time multi-provider AI quota sidebar, auto-sized layout, Today-Reset highlight, drag reorder, 13 languages |
| **`aionui-mission-control`** *(this repo)* | Mission Control | Native full-canvas hub: local Ollama GPU manager, streaming workbench, active chats & tasks, 1-click CLI updater, plugin & safe-delete manager, 13 languages + RTL |

---

## License

Licensed under the [Apache License 2.0 (Apache-2.0)](LICENSE).
