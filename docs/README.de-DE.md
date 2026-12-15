<div align="center">

# AionUI Mission Control

**Nativer Vollbild-Mission-Control-Hub für [AionUi](https://github.com/iOfficeAI/AionUi)**

<p>
  <a href="https://github.com/bongoduck/aionui-mission-control/tags"><img src="https://img.shields.io/github/v/tag/bongoduck/aionui-mission-control?label=version&style=flat-square&color=2f6f62" alt="Version"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square" alt="License: Apache-2.0"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 20">
  <img src="https://img.shields.io/badge/dependencies-0-2f9e6f?style=flat-square" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/i18n-13%20languages%20%2B%20RTL-3f4a59?style=flat-square" alt="13 Languages + RTL">
</p>

<p>
  <a href="../README.md">English</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.ja-JP.md">日本語</a> ·
  <a href="README.ko-KR.md">한국어</a> ·
  <a href="README.ru-RU.md">Русский</a> ·
  <strong>Deutsch</strong> ·
  <a href="README.es-ES.md">Español</a>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/skill-hub-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/skill-hub-light.png">
  <img src="assets/skill-hub-light.png" alt="AionUI Mission Control" width="860">
</picture>

</div>

<br>

Basiert auf [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — null Abhängigkeiten, **13 Sprachen + RTL** und nahtlose AionUI-Optik.

> [!TIP]
> **Keine separate Loader-Installation nötig**: `APPLY.cmd` richtet `aionui-plugin-loader` beim ersten Lauf automatisch ein.

---

## Funktionsumfang

| Bereich | Funktionen |
|---|---|
| **Lokaler Ollama-Manager** | Installierte Modelle (`:11434`) & GPU-VRAM-Belegung prüfen, Modelle bei Bedarf laden/entladen oder Dienst starten. |
| **Streaming-Workbench** | Prompt-Verfeinerung, Aufgaben-Umwandlung, Log-Zusammenfassung und Übersetzung im Live-Stream über AionUI-APIs oder Ollama — Entwürfe bleiben erhalten. |
| **Aktive Chats & Aufgaben** | Aktuelle Chats mit Status, Workspace-Link, 1-Klick-Sprung sowie portabler JSON-Aufgaben-Tracker (`customTasksPath` / `AIONUI_TASKS_FILE`). |
| **1-Klick-Update-Center** | Prüft AionUI, Ollama und alle CLI-Agenten aus `agent_metadata` und aktualisiert per Klick (`npm`, `agy update`, `winget`/`brew`) mit Fortschrittsbalken. |
| **Plugins & Safe Delete UI** | Plugins umschalten, `boolean`/`select`/`number`-Optionen bearbeiten (inkl. `trash`/`quarantine`-Modus & Aufbewahrungsdauer) und Quarantäne verwalten. |
| **Multi-Agent Skill Hub** | `iOfficeAI/AionHub`, **73+ offizielle Skills** (`anthropics/skills`, `openai/skills`, `vercel-labs/agent-skills`) und GitHub-URL-Scan; installiert und synchronisiert reines `SKILL.md` in **AionUI**, **Global (`~/.agents/skills`)**, **Antigravity**, **Codex**, **Claude Code**, **Gemini CLI**, **Cursor** und eigene Ordner. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/overview-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/overview-light.png">
    <img src="assets/overview-light.png" alt="AionUI Mission Control Workbench" width="860">
  </picture>
</p>

<details>
<summary><strong>Light &amp; Dark Themes</strong></summary>

| Light | Dark |
|---|---|
| <img src="assets/skill-hub-light.png" alt="Skill Hub Light" width="420"> | <img src="assets/skill-hub-dark.png" alt="Skill Hub Dark" width="420"> |
| <img src="assets/overview-light.png" alt="Workbench Light" width="420"> | <img src="assets/overview-dark.png" alt="Workbench Dark" width="420"> |

</details>

> [!IMPORTANT]
> **Sicherheit & Datenschutz**: API-Keys verlassen nie den Electron-Main-Prozess; alle IPC-Kanäle prüfen `senderFrame`, und der Extension Hub importiert nur reines `SKILL.md`.

---

## Schnellstart in 3 Schritten

### Option A · Installation durch deinen AI-Agenten (am schnellsten)
Gib diese GitHub-URL einfach an **AionUI**, **Antigravity**, **Codex CLI** oder **Claude Code** weiter und sende:
> Installiere https://github.com/bongoduck/aionui-mission-control auf diesem Rechner: lokal klonen, Node.js >= 20 prüfen, Installationsskript ansehen, `node src/deploy.mjs apply` ausführen (bei benutzerdefiniertem Pfad mit `--asar`) und die status-Ausgabe melden.

### Option B · Manuelle Installation in 3 Schritten

#### Schritt 1 · Voraussetzungen
- Installierte **[AionUi](https://github.com/iOfficeAI/AionUi)** Desktop-App.
- **Node.js `>= 20`** im PATH (`node -v` prüfen). Kein `npm install` nötig.

#### Schritt 2 · Repository laden
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*(Oder ZIP unter **Releases** / **Code → Download ZIP** herunterladen und entpacken.)*

#### Schritt 3 · Installieren & AionUI neu starten
- **Windows (1-Klick)**: Doppelklick auf `scripts/APPLY.cmd` zum Installieren/Aktualisieren; `scripts/UNINSTALL.cmd` entfernt nur dieses Plugin.
- **Plattformübergreifende CLI (Windows / macOS / Linux)**: 
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## Plattform-Unterstützung

| Plattform | Status | Hinweise |
|---|---|---|
| **Windows 11 (x64)** | Verifiziert | Getestet mit AionUI 2.2.2 (Standard & Portable inkl. Schreibrecht-Prüfung) |
| **macOS** | Experimentell | Enthält automatisches ad-hoc `codesign` nach dem `app.asar`-Patch |
| **Linux** | Experimentell | Erkennt `/opt/AionUi` automatisch und unterstützt `--asar` |

---

## FAQ & Fehlerbehebung

<details>
<summary><strong>Eigener Aufgaben-Speicherpfad (`customTasksPath` / `AIONUI_TASKS_FILE`)</strong></summary>

Standard ist `<userData>/aionui-suite/tasks.json`. Setze `customTasksPath` in `suite-config.json` oder die Umgebungsvariable `AIONUI_TASKS_FILE`.

</details>

<details>
<summary><strong>Eigener `app.asar`- oder `userData`-Pfad</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>Mission Control nach AionUI-Update verschwunden</strong></summary>

`scripts/APPLY.cmd` einmal erneut starten — Konfiguration, Aufgaben und Plugins bleiben unberührt.

</details>

---

## Begleit-Ökosystem

| Repository | Rolle | Highlights |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | Kern-Runtime | `sandbox: true`-kompatibler Hot-Loader + Dateibaum-UX, Safe Delete Guard, `/` Slash-Befehle |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | Kontingent-Monitor | Echtzeit-Multi-Provider-KI-Kontingent-Seitenleiste, Auto-Höhe, Heute-Reset-Highlight, Drag-Sortierung, 13 Sprachen |
| **`aionui-mission-control`** *(dieses Repo)* | Mission Control | Nativer Hub: Ollama GPU-Manager, Streaming-Workbench, Chats & Aufgaben, 1-Klick-CLI-Updater, Plugin- & Safe-Delete-Verwaltung, 13 Sprachen + RTL |

---

## Lizenz

Lizenziert unter der [Apache License 2.0 (Apache-2.0)](../LICENSE).
