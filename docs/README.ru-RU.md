# AionUI Mission Control — центр управления Ollama, расширениями и задачами

[English](../README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | **Русский** | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

Нативная панель управления для AionUI: управление локальными моделями Ollama и VRAM, потоковые инструменты для промптов через уже подключённые API AionUI, каталог расширений (AionHub + GitHub) с автопереводом на язык системы и доска задач (13 языков).

![AionUI Mission Control Preview](assets/preview.svg)

- Управление локальными моделями Ollama и освобождение VRAM
- Автоиспользование уже настроенных API в AionUI (ключи не покидают main-процесс)
- Каталог расширений с динамическим переводом описаний и README на язык системы
- Доска задач и проектов (Готово, Отменено, Архив, Удаление с подтверждением)
- Поддержка всех 13 языков AionUI, RTL и светлой/тёмной темы

## Быстрая установка (Node.js >= 20, без npm install)

- Windows (1 клик): запустите `scripts/APPLY.cmd` (автозакрытие, патч и перезапуск AionUI). Удаление: `scripts/UNINSTALL.cmd`.
- Кроссплатформенный CLI (Windows / macOS / Linux):
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## Другие совместимые плагины AionUI

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader)
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar)

## Лицензия MIT

[MIT](../LICENSE)
