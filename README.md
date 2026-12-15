# AionUI Mission Control

English | [繁體中文](docs/README.zh-TW.md) | [简体中文](docs/README.zh-CN.md) | [日本語](docs/README.ja-JP.md) | [한국어](docs/README.ko-KR.md) | [Русский](docs/README.ru-RU.md) | [Deutsch](docs/README.de-DE.md) | [Español](docs/README.es-ES.md)

A hot-loadable native **Mission Control** page for [AionUi](https://github.com/iOfficeAI/AionUi) — zero external dependencies, **13 built-in languages + RTL**, powered by [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader).

![AionUI Mission Control Preview](docs/assets/preview.svg)

## Features

- **Local Ollama Manager & Streaming Workbench**:
  - Inspect installed Ollama (`:11434`) models and GPU VRAM residency, preload/unload models on demand, or start Ollama cleanly.
  - Streaming *Refine Prompt*, *To Task*, *Summarize Log*, and *Translate* tools reusing AionUI's configured API providers (OpenAI-compatible, Gemini, Anthropic; API keys remain strictly inside Electron's main process).
  - Preserves draft text and generated output across tab switches and background refreshes.
- **Active Conversations & Lightweight Tasks**:
  - Lists recent AionUI conversations with live status, provider badge, workspace folder shortcut, and 1-click jump back to the exact chat.
  - Built-in lightweight task and project tracker with portable JSON storage (supports optional custom path via `customTasksPath` or `AIONUI_TASKS_FILE`).
- **One-Click Version & Update Center**:
  - Dynamically checks AionUI, Ollama, and all locally detected CLI agents indexed in AionUI's `agent_metadata` against upstream GitHub / npm releases.
  - One-click **Update** button executes verified upgrades (`npm install -g <pkg>@latest`, `agy update`, `winget upgrade Ollama.Ollama`) with inline output log and automatic version re-check.
- **Unified Plugin Settings & Safe Delete Inspector**:
  - Toggle installed hot-loadable plugins and adjust their `manifest.json` preferences directly inside AionUI.
  - Inspect quarantined or cleaned-up session files with Open Folder, Restore, and Trash actions.
- **Multilingual Extension Hub**:
  - Browse `iOfficeAI/AionHub` adapters and search GitHub extensions, MCP servers, and skills with automatic system-language translation and safe markdown-only `SKILL.md` import.

## Platform Support

| Platform | Status | Notes |
|---|---|---|
| Windows 11 (x64) | Verified | Tested with AionUI 2.2.2, Ollama, and local CLI agents |
| macOS | Experimental | Includes ad-hoc `codesign` step |
| Linux | Experimental | Supports standard `/opt/AionUi` and `--asar` path override |

## Quick Start (Node.js >= 20, No `npm install`)

### Windows
- Double-click `scripts/APPLY.cmd` (automatically installs `aionui-plugin-loader` on first run, deploys into `<userData>/aionui-plugins/`, and restarts AionUI).
- Double-click `scripts/UNINSTALL.cmd` to remove cleanly without affecting other plugins.

### Command Line (Windows / macOS / Linux)
```bash
node src/deploy.mjs apply
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

## Companion Repositories

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — Hot-loading plugin runtime + three built-in core UX modules (Workspace Tree UX, Safe Delete Guard, In-Chat Slash Commands).
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) — Real-time multi-provider AI quota sidebar with per-provider auto-sized layout, Today-Reset highlight, drag-and-drop ordering, and 13 languages.

## License

[MIT](LICENSE)
