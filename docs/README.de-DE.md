# AionUI Mission Control — Ollama-Manager, Extension-Hub & Prompt-Werkbank

[English](../README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | **Deutsch** | [Español](README.es-ES.md)

Natives Kontrollzentrum für AionUI mit lokalem Ollama-GPU-Manager, Streaming-Prompt-Werkzeug (nutzt vorhandene AionUI-APIs), mehrsprachigem Extension-Hub mit automatischer Übersetzung in die Systemsprache und Aufgabenboard (13 Sprachen).

![AionUI Mission Control Preview](assets/preview.svg)

- Lokale Ollama-Modelle starten, in GPU laden und VRAM freigeben
- Automatische Nutzung bereits konfigurierter AionUI-APIs (Keys bleiben im Main-Prozess)
- Extension-Hub (AionHub + GitHub) mit automatischer Übersetzung in die Systemsprache
- Aufgaben- & Projektboard (Erledigt, Verworfen, Archiv, sicheres Löschen)
- Alle 13 offiziellen AionUI-Sprachen inkl. RTL und Hell-/Dunkelmodus

## Schnellinstallation (Node.js >= 20, kein npm install)

- Windows (1-Klick): `scripts/APPLY.cmd` doppelklicken (schließt, patcht und startet AionUI automatisch neu). Deinstallation: `scripts/UNINSTALL.cmd`.
- Plattformübergreifende CLI (Windows / macOS / Linux):
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## Weitere kompatible AionUI-Plugins

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader)
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar)

## MIT-Lizenz

[MIT](../LICENSE)
