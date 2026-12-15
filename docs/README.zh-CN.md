# AionUI 原生主控中心插件（Ollama、多语插件整合库、提示词工具、任务看板）

[English](../README.md) | [繁體中文](README.zh-TW.md) | **简体中文** | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

专为 AionUI 设计的原生全画布主控中心，集成 Ollama GPU 模型管理、自动复用 AionUI 已有 API 的流式提示词整理工具、按系统语言自动翻译的多语插件整合库（AionHub + GitHub），以及任务与项目看板，支持 13 种语言。

- 本地 Ollama 模型与显存管理（启动、预热、卸载释放）
- 自动复用 AionUI 已配置 API，密钥全程留在主进程不外泄
- 多语插件整合库：自动按系统语言翻译简介与 README，绝不自动执行未知脚本
- 任务与项目看板：支持完成、不做了、归档、重开与二次确认删除
- 完整支持 13 种官方语言与深浅主题

## 快速安装（需 Node.js >= 20，免 npm install）

- Windows 一键安装：双击 `scripts/APPLY.cmd`（自动关闭 AionUI、秒速应用并重启）；卸载请双击 `scripts/UNINSTALL.cmd`。
- 跨平台命令（Windows / macOS / Linux）：
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## 同系列可混装插件（零冲突）

- [`aionui-quota-sidebar`](../../aionui-quota-sidebar)
- [`aionui-workspace-tree-ux`](../../aionui-workspace-tree-ux)
- [`aionui-safe-delete-hook`](../../aionui-safe-delete-hook)

## MIT 协议

[MIT](../LICENSE)
