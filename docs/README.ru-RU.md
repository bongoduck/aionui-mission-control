<div align="center">

# AionUI Mission Control

**Нативный полноэкранный центр управления для [AionUi](https://github.com/iOfficeAI/AionUi)**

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
  <strong>Русский</strong> ·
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

Работает на базе [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — ноль зависимостей, **13 языков + RTL** и полное визуальное соответствие AionUI.

> [!TIP]
> **Отдельная установка загрузчика не нужна**: первый запуск `APPLY.cmd` сам установит `aionui-plugin-loader`, а дальнейшие обновления ставятся горячей заменой.

---

## Функциональность

| Раздел | Возможности |
|---|---|
| **Локальный Ollama** | Просмотр установленных моделей (`:11434`) и занятой GPU VRAM, загрузка/выгрузка моделей и запуск сервиса. |
| **Потоковый верстак** | Потоковое улучшение промптов, перевод в задачи, сводка логов и перевод через API AionUI или локальный Ollama с сохранением черновиков. |
| **Чаты и задачи** | Список активных диалогов, быстрый переход в чат и папку workspace, портативный JSON-трекер задач (`customTasksPath` / `AIONUI_TASKS_FILE`). |
| **Центр обновлений в 1 клик** | Проверка версий AionUI, Ollama и всех CLI-агентов из `agent_metadata` с живым прогресс-баром обновления (`npm`, `agy update`, `winget`/`brew`). |
| **Плагины и Safe Delete** | Включение плагинов, редактирование `boolean`/`select`/`number` настроек (включая режим `trash`/`quarantine` и срок хранения) и управление карантином. |
| **Мультиагентный Skill Hub** | `iOfficeAI/AionHub`, **73+ официальных навыков** (`anthropics/skills`, `openai/skills`, `vercel-labs/agent-skills`) и сканирование любых GitHub URL; установка и синхронизация чистого `SKILL.md` между **AionUI**, **Global (`~/.agents/skills`)**, **Antigravity**, **Codex**, **Claude Code**, **Gemini CLI**, **Cursor** и своими папками. |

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
> **Безопасность и приватность**: API-ключи остаются строго в main-процессе Electron, все IPC проверяют `senderFrame`, а Extension Hub импортирует только чистый Markdown `SKILL.md`.

---

## Быстрый старт за 3 шага

### Вариант A · Установка через AI-агента (быстрее всего)
Просто отправьте ссылку на этот репозиторий в **AionUI**, **Antigravity**, **Codex CLI** или **Claude Code** с запросом:
> Установи https://github.com/bongoduck/aionui-mission-control на этом ПК: клонируй репозиторий локально, проверь Node.js >= 20, просмотри скрипт установки, выполни `node src/deploy.mjs apply` (указав `--asar` при нестандартном пути) и выведи результат status.

### Вариант B · Ручная установка за 3 шага

#### Шаг 1 · Требования
- Установленное настольное приложение **[AionUi](https://github.com/iOfficeAI/AionUi)**.
- **Node.js `>= 20`** в PATH (проверьте через `node -v`). `npm install` не требуется.

#### Шаг 2 · Получить проект
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*(Или скачайте и распакуйте ZIP из **Releases** / **Code → Download ZIP**.)*

#### Шаг 3 · Установить и перезапустить AionUI
- **Windows (в 1 клик)**: Двойной клик по `scripts/APPLY.cmd` для установки/обновления, `scripts/UNINSTALL.cmd` — для удаления только этого плагина.
- **Кроссплатформенный CLI (Windows / macOS / Linux)**: 
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## Поддержка платформ

| Платформа | Статус | Примечания |
|---|---|---|
| **Windows 11 (x64)** | Проверено | Протестировано на AionUI 2.2.2 (обычная и portable-установка, проверка прав записи) |
| **macOS** | Экспериментально | Включает автоматический ad-hoc `codesign` после патча `app.asar` |
| **Linux** | Экспериментально | Автопоиск `/opt/AionUi` и ручное указание `--asar` |

---

## FAQ и решение проблем

<details>
<summary><strong>Свой путь к файлу задач (`customTasksPath` / `AIONUI_TASKS_FILE`)</strong></summary>

По умолчанию используется `<userData>/aionui-suite/tasks.json`. Укажите `customTasksPath` в `suite-config.json` или переменную `AIONUI_TASKS_FILE`.

</details>

<details>
<summary><strong>Пользовательский путь к `app.asar` / `userData`</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>Центр управления пропал после обновления AionUI</strong></summary>

Повторно запустите `scripts/APPLY.cmd` один раз — конфиг, задачи и плагины останутся на месте.

</details>

---

## Экосистема репозиториев

| Репозиторий | Роль | Ключевые возможности |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | Базовый рантайм | Hot-loader с поддержкой `sandbox: true` + UX дерева файлов, Safe Delete Guard, `/` слэш-команды |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | Монитор квот | Панель квот AI в реальном времени, автовысота, подсветка сброса сегодня, drag-and-drop, 13 языков |
| **`aionui-mission-control`** *(этот репозиторий)* | Центр управления | Нативный хаб: Ollama GPU, потоковый верстак, чаты и задачи, обновление CLI в 1 клик, настройки плагинов и Safe Delete, 13 языков + RTL |

---

## Лицензия

Распространяется под лицензией [Apache License 2.0 (Apache-2.0)](../LICENSE).
