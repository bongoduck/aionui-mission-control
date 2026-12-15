# AionUI 原生主控中心插件（Ollama、多語外掛整合庫、提示詞工具、任務看板）

[English](../README.md) | **繁體中文** | [简体中文](README.zh-CN.md) | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

專為 AionUI 設計的原生全畫布主控中心，整合本機 Ollama GPU 模型控管、自動串接 AionUI 既有 API 的串流提示詞整理工具、自動跟隨系統語言翻譯的多語外掛整合庫（官方 AionHub＋GitHub），以及輕量任務與專案看板，支援全 13 種語言與 RTL。

- 本機 Ollama 模型管理（啟動、預載入 GPU、卸載釋放顯存）
- 自動讀取 AionUI 已設定的 API（Gemini／Anthropic／OpenAI 相容），金鑰絕不外洩至前端
- 多語外掛整合庫：依系統／介面語言自動翻譯簡介與 GitHub README，不自動執行未知腳本
- 任務與專案看板：支援完成、不做了、歸檔、重開與二次確認刪除
- 支援 AionUI 全 13 種語言（含 RTL），進入設定頁自動隱藏

## 快速安裝（需 Node.js >= 20，免 npm install）

- Windows 一鍵安裝：雙擊 `scripts/APPLY.cmd`（自動關閉 AionUI、秒速套用並重開）；移除請雙擊 `scripts/UNINSTALL.cmd`。
- 跨平台指令（Windows / macOS / Linux）：
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## 同系列可混裝插件（零衝突）

- [`aionui-quota-sidebar`](../../aionui-quota-sidebar)
- [`aionui-workspace-tree-ux`](../../aionui-workspace-tree-ux)
- [`aionui-safe-delete-hook`](../../aionui-safe-delete-hook)

## MIT 授權

[MIT](../LICENSE)
