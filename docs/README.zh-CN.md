# AionUI 原生主控中心插件

[English](../README.md) | [繁體中文](README.zh-TW.md) | **简体中文** | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

专为 [AionUi](https://github.com/iOfficeAI/AionUi) 设计的原生风格全画布主控中心（基于 [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) 热加载架构），零外部依赖，内置 **13 种官方语言与 RTL 支持**。

![AionUI Mission Control 预览](assets/preview.svg)

## 核心功能

- **本地 Ollama 管理与流式工作台**：查看本地模型与 GPU 显存占用，手动预加载／卸载模型；流式提示词整理、转任务、日志速读与翻译直接复用 AionUI 已有 API（密钥仅留主进程），切换标签页不丢失草稿与输出。
- **活跃对话与轻量任务看板**：列出近期 AionUI 会话、状态、打开工作区文件夹与一键跳转回原对话，内置轻量任务与项目追踪。
- **一键版本检查与更新中心**：动态检测 AionUI、Ollama 及所有已连接的本地 CLI 代理（43+ 代理索引），提供带实时流式进度条的一键更新按钮并在完成后自动复检版本。
- **统一插件设置与安全删除记录**：直接在 AionUI 内启停热加载插件与修改 `manifest.json` 设置，透明管理隔离区文件。
- **多语扩展整合库**：浏览 `iOfficeAI/AionHub` 与 GitHub 扩展／MCP／技能，按界面语言自动翻译简介与 README，仅允许纯 Markdown 的 `SKILL.md` 安全导入。

## 快速安装（Node.js >= 20，无需 `npm install`）

- Windows：双击 `scripts/APPLY.cmd` 安装，双击 `scripts/UNINSTALL.cmd` 卸载。
- 跨平台命令行：
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

## 同系列仓库

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — 热加载插件底座＋三大核心体验模块（文件树、安全删除、对话内斜杠命令）
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) — 实时多供应商 AI 额度侧边栏（按供应商自适应高度、今日重置高亮、拖拽排序、13 种语言）

## 开源协议

[MIT](../LICENSE)
