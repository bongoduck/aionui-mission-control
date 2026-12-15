# AionUI 原生主控中心外掛

[English](../README.md) | **繁體中文** | [简体中文](README.zh-CN.md) | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

專為 [AionUi](https://github.com/iOfficeAI/AionUi) 設計的原生風格全畫布主控中心（基於 [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) 熱載入架構），零外部依賴，內建 **13 種官方語言與 RTL 支援**。

![AionUI Mission Control 預覽](assets/preview.svg)

## 核心功能

- **本機 Ollama 管理與串流工作台**：即時檢視本機模型與 GPU 顯存佔用，手動預載入／卸載模型；串流「整理提示詞、口語轉任務、Log 速讀、翻譯」工具可共用 AionUI 既有 API 設定（金鑰全程留在主程序），切換分頁不遺失草稿與結果。
- **活躍對話與輕量任務看板**：列出近期 AionUI 對話、狀態、開啟工作區資料夾與一鍵跳轉回原對話，並內建輕量任務與專案管理（可透過 `customTasksPath` 或 `AIONUI_TASKS_FILE` 指定存放路徑）。
- **一鍵版本檢查與更新中心**：動態掃描 AionUI、Ollama 及資料庫內所有已連線 CLI 代理（43+ 代理索引），提供附即時串流進度條的 **`一鍵更新`** 按鈕（`npm`、`agy`、`winget`）並於完成後自動複檢版本。
- **統一外掛設定與安全刪除檢視**：直接在 AionUI 內開關各熱載入外掛、調整 `manifest.json` 選項，並檢視隔離區紀錄（開啟資料夾／還原／刪除）。
- **多語外掛整合庫**：瀏覽 `iOfficeAI/AionHub` 與 GitHub 擴充／MCP／技能，依介面語系自動翻譯介紹與 README，僅支援純 Markdown 的 `SKILL.md` 安全匯入。

## 快速安裝（需 Node.js >= 20，免 `npm install`）

- Windows 一鍵安裝：雙擊 `scripts/APPLY.cmd`（首次自動接上熱載入底座並重啟 AionUI）；移除請雙擊 `scripts/UNINSTALL.cmd`。
- 跨平台指令（Windows / macOS / Linux）：
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

## 同系列倉庫

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — 熱載入底座＋三大核心體驗模組（檔案樹、安全刪除、對話內斜線指令）
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) — 多供應商 AI 額度側邊欄（單頁自適應高度、今日刷新高亮、拖曳排序、13 語系）

## 授權條款

[MIT](../LICENSE)
