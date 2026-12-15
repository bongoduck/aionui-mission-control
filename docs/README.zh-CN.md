<div align="center">

# AionUI Mission Control

**专为 [AionUi](https://github.com/iOfficeAI/AionUi) 设计的原生全画布主控中心插件**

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
  <strong>简体中文</strong> ·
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

基于 [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) 热加载架构 — 零外部依赖、**13 种官方语言 + RTL 支持**，完整对齐 AionUI 原生界面。

> [!TIP]
> **无需提前手动安装底座**：首次运行 `APPLY.cmd`（或 `node src/deploy.mjs apply`）会自动引导安装 `aionui-plugin-loader`；后续升级直接热部署至 `<userData>/aionui-plugins/`，免重打包 `app.asar`。

---

## 核心功能总览

| 功能模块 | 核心能力 |
|---|---|
| **本地 Ollama 管理** | 实时查看 Ollama (`:11434`) 已装模型与 GPU 显存占用，按需预加载/卸载模型或启动服务。 |
| **流式整理工作台** | 逐字流式“优化提示词、口语转任务、日志速读、翻译”，复用 AionUI 已配置 API（OpenAI 兼容、Gemini、Anthropic）或本地 Ollama，切换页签不丢失草稿。 |
| **活跃对话与任务看板** | 列出近期对话状态、工作区快捷入口与一键跳回原对话，内置便携式 JSON 任务与项目看板（支持 `customTasksPath` / `AIONUI_TASKS_FILE`）。 |
| **一键版本与更新中心** | 动态检查 AionUI、Ollama 及 `agent_metadata` 索引的所有本地 CLI 代理最新版本，提供带实时进度条的**一键更新**（`npm`、`agy update`、`winget`/`brew`）、更新后自动回收 `.old` 旧程序并自动复检。 |
| **插件设置与安全删除视图** | 在 AionUI 内直接启停插件、调整 `boolean`/`select`/`number` 配置项（含安全删除 `trash`/`quarantine` 模式与保留天数），并查看/打开/恢复/删除隔离记录。 |
| **全机多代理 Skill 整合库** | 整合 `iOfficeAI/AionHub`、**73+ 官方跨 AI Skill**（`anthropics/skills`、`openai/skills`、`vercel-labs/agent-skills`）、GitHub Skills 与任意 GitHub 链接扫描；仅导入纯文本 `SKILL.md`，支持一键安装与同步至 **AionUI**、**全局（`~/.agents/skills`）**、**Antigravity**、**Codex**、**Claude Code**、**Gemini CLI**、**Cursor**、**OpenCode** 及自定义文件夹。 |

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
> **安全与隐私**：AionUI 配置的 API Key 全程留在 Electron 主进程，绝不泄露给渲染器；所有 IPC 均强制校验 `senderFrame` 来源，扩展库仅导入纯文本 `SKILL.md`。

---

## 三步快速安装

### 方式 A · 直接交给 AI 代理安装（最快）
直接把本仓库 GitHub 链接发给 **AionUI**、**Antigravity**、**Codex CLI** 或 **Claude Code**，并发送：
> 请帮我安装 https://github.com/bongoduck/aionui-mission-control：clone 到本地目录、确认 Node.js >= 20、检查安装脚本后执行 `node src/deploy.mjs apply`（如 AionUI 在自定义路径请附带 `--asar`），并汇报 status 结果。

### 方式 B · 手动三步安装

#### 步骤 1 · 前置要求
- 已安装 **[AionUi](https://github.com/iOfficeAI/AionUi)** 桌面应用。
- 系统 PATH 中已安装 **Node.js `>= 20`**（可通过 `node -v` 确认），**无需 `npm install`**。

#### 步骤 2 · 获取项目
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*（或直接从 **Releases** / **Code → Download ZIP** 下载并解压。）*

#### 步骤 3 · 安装并重启 AionUI
- **Windows 一键安装**：双击 `scripts/APPLY.cmd` 一键安装/升级并重启 AionUI；卸载本插件请双击 `scripts/UNINSTALL.cmd`。
- **跨平台命令行（Windows / macOS / Linux）**：
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## 支持平台

| 平台 | 状态 | 说明 |
|---|---|---|
| **Windows 11 (x64)** | 已实机验证 | 支持标准版与便携版 AionUI 2.2.2，内置写入权限检测 |
| **macOS** | 实验性支持 | 修补 `app.asar` 后自动执行 ad-hoc `codesign` |
| **Linux** | 实验性支持 | 自动检测 `/opt/AionUi` 并支持 `--asar` 自定义路径 |

---

## 常见问题与进阶配置

<details>
<summary><strong>自定义任务账本路径（`customTasksPath` / `AIONUI_TASKS_FILE`）</strong></summary>

默认存储于 `<userData>/aionui-suite/tasks.json`。可在 `<userData>/aionui-suite/suite-config.json` 配置 `customTasksPath` 或设置环境变量 `AIONUI_TASKS_FILE` 指向自定义 JSON 文件。

</details>

<details>
<summary><strong>自定义 `app.asar` 或便携版 `userData` 路径</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>AionUI 更新后主控中心消失怎么办？</strong></summary>

更新 AionUI 会覆盖 `app.asar`。重新运行一次 `scripts/APPLY.cmd`（或 `node src/deploy.mjs apply`）即可恢复，所有配置、任务与插件完整保留。

</details>

---

## 同系列开源生态

| 仓库 | 定位 | 亮点 |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | 核心底座 | 兼容 `sandbox: true` 热加载底座 + 文件树增强、安全删除保护、对话内 `/` 斜杠命令 |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | 额度监控 | 实时多供应商 AI 额度侧边栏、单页自适应高度、今日重置高亮、拖拽排序、13 种语言 |
| **`aionui-mission-control`** *(当前仓库)* | 主控中心 | 原生全画布主控页：本地 Ollama GPU 管理、流式工作台、活跃对话与任务、一键更新、插件与安全删除管理、13 种语言 + RTL |

---

## 许可证

本项目基于 [Apache License 2.0 (Apache-2.0)](../LICENSE) 开源许可。
