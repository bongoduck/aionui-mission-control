<div align="center">

# AionUI Mission Control

**專為 [AionUi](https://github.com/iOfficeAI/AionUi) 設計的原生風格全畫布主控中心外掛**

<p>
  <a href="https://github.com/bongoduck/aionui-mission-control/tags"><img src="https://img.shields.io/github/v/tag/bongoduck/aionui-mission-control?label=version&style=flat-square&color=2f6f62" alt="Version"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square" alt="License: Apache-2.0"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 20">
  <img src="https://img.shields.io/badge/dependencies-0-2f9e6f?style=flat-square" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/i18n-13%20languages%20%2B%20RTL-3f4a59?style=flat-square" alt="13 Languages + RTL">
</p>

<p>
  <a href="../README.md">English</a> ·
  <strong>繁體中文</strong> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.ja-JP.md">日本語</a> ·
  <a href="README.ko-KR.md">한국어</a> ·
  <a href="README.ru-RU.md">Русский</a> ·
  <a href="README.de-DE.md">Deutsch</a> ·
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

基於 [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) 熱載入架構 — 零外部依賴、**13 種官方語系＋RTL 支援**，完整對齊 AionUI 原生視覺語言。

> [!TIP]
> **無需先手動安裝底座**：首次執行 `APPLY.cmd`（或 `node src/deploy.mjs apply`）會自動接上 `aionui-plugin-loader`；後續升級直接熱部署至 `<userData>/aionui-plugins/`，免重包 `app.asar`。

---

## 核心功能總覽

| 模組區域 | 核心能力 |
|---|---|
| **本機 Ollama 管理** | 即時檢視 Ollama (`:11434`) 已裝模型與 GPU 顯存佔用，按需預載入／卸載模型或乾淨啟動服務。 |
| **串流整理工作台** | 逐字串流「整理提示詞、口語轉任務、Log 速讀、翻譯」，共用 AionUI 既有 API（OpenAI 相容、Gemini、Anthropic）或本機 Ollama；切換分頁不遺失草稿與結果。 |
| **活躍對話與任務看板** | 列出近期對話與狀態、工作區捷徑與一鍵跳轉原對話，內建可攜式 JSON 任務與專案看板（支援 `customTasksPath` / `AIONUI_TASKS_FILE`）。 |
| **一鍵版本與更新中心** | 動態比對 AionUI、Ollama 及 AionUI `agent_metadata` 索引的所有本機 CLI 代理最新版本，提供含即時進度條的**一鍵更新**（`npm`、`agy update`、`winget`/`brew`）、更新後自動回收 `.old` 舊執行檔與自動複檢。 |
| **外掛設定與安全刪除檢視** | 直接在 AionUI 內開關外掛、調整 `boolean`／`select`／`number` 設定（含安全刪除 `trash`／`quarantine` 模式與保留天數），並檢視／開啟／還原／刪除隔離紀錄。 |
| **全機多代理 Skill 整合庫** | 整合 `iOfficeAI/AionHub`、**73+ 官方跨 AI Skill**（`anthropics/skills`、`openai/skills`、`vercel-labs/agent-skills`）、GitHub Skills 與任意 GitHub 連結掃描；僅匯入純文字 `SKILL.md`，支援一鍵安裝與同步至 **AionUI**、**全域（`~/.agents/skills`）**、**Antigravity**、**Codex**、**Claude Code**、**Gemini CLI**、**Cursor**、**OpenCode** 及自訂資料夾。 |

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
> **安全與隱私**：所有 AionUI API 金鑰僅於 Electron 主程序讀取，絕不外洩至渲染器；所有 IPC 皆強制驗證 `senderFrame` 來源，外掛庫僅匯入純文字 `SKILL.md`。

---

## 三步驟快速安裝

### 方式 A · 直接交給 AI 代理安裝（最快）
直接把本倉庫 GitHub 網址貼給 **AionUI**、**Antigravity**、**Codex CLI** 或 **Claude Code**，並傳送：
> 請幫我安裝 https://github.com/bongoduck/aionui-mission-control：clone 到本機資料夾、確認 Node.js >= 20、檢查安裝腳本後執行 `node src/deploy.mjs apply`（若 AionUI 在自訂路徑請自動加上 `--asar`），並回報 status 結果。

### 方式 B · 手動三步驟安裝

#### 步驟 1 · 前置需求
- 已安裝 **[AionUi](https://github.com/iOfficeAI/AionUi)** 桌面應用程式。
- 系統 PATH 已安裝 **Node.js `>= 20`**（可用 `node -v` 確認），**免 `npm install`**。

#### 步驟 2 · 取得專案
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*（或直接從 **Releases**／**Code → Download ZIP** 下載並解壓縮。）*

#### 步驟 3 · 安裝並重啟 AionUI
- **Windows 一鍵安裝**：雙擊 `scripts/APPLY.cmd` 一鍵安裝／升級並重啟 AionUI；移除本外掛請雙擊 `scripts/UNINSTALL.cmd`。
- **跨平台指令（Windows / macOS / Linux）**：
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## 支援平台

| 平台 | 狀態 | 說明 |
|---|---|---|
| **Windows 11 (x64)** | 已實機驗證 | 支援標準與可攜版 AionUI 2.2.2，內建寫入權限檢查 |
| **macOS** | 實驗性支援 | 修補 `app.asar` 後自動執行 ad-hoc `codesign` |
| **Linux** | 實驗性支援 | 自動偵測 `/opt/AionUi` 並支援 `--asar` 自訂路徑 |

---

## 常見問題與進階設定

<details>
<summary><strong>自訂任務帳本路徑（`customTasksPath` / `AIONUI_TASKS_FILE`）</strong></summary>

預設任務與專案儲存於 `<userData>/aionui-suite/tasks.json`。若要指向共用的自訂 JSON 帳本，請在 `<userData>/aionui-suite/suite-config.json` 設定 `customTasksPath` 或設定環境變數 `AIONUI_TASKS_FILE`。

</details>

<details>
<summary><strong>自訂 `app.asar` 或可攜版 `userData` 路徑</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>AionUI 更新後主控中心不見了怎麼辦？</strong></summary>

更新 AionUI 會覆寫 `app.asar`。重新執行一次 `scripts/APPLY.cmd`（或 `node src/deploy.mjs apply`）即可重新接回底座，設定、任務與外掛全數保留。

</details>

---

## 同系列開源生態系

| 倉庫 | 定位 | 亮點 |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | 核心底座 | 相容 `sandbox: true` 熱載入底座＋檔案樹體驗、安全刪除保護、對話內 `/` 斜線指令 |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | 額度監控 | 即時多供應商 AI 額度側邊欄、單頁自適應高度、今日刷新高亮、拖曳排序、13 語系 |
| **`aionui-mission-control`** *(本倉庫)* | 主控中心 | 原生全畫布主控頁：本機 Ollama GPU 管理、串流工作台、活躍對話與任務、一鍵更新、外掛設定與安全刪除檢視、13 語系＋RTL |

---

## 授權條款

本專案採用 [Apache License 2.0 (Apache-2.0)](../LICENSE) 授權。
