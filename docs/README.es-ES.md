# AionUI Mission Control — Gestor Ollama, Hub de extensiones y herramientas de prompts

[English](../README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja-JP.md) | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | **Español**

Centro de control nativo para AionUI con gestión local de GPU para Ollama, banco de prompts en tiempo real que reutiliza tus APIs de AionUI, Hub de extensiones con traducción automática al idioma del sistema y tablero de tareas (13 idiomas).

![AionUI Mission Control Preview](assets/preview.svg)

- Control local de modelos Ollama y liberación de VRAM
- Reutiliza automáticamente las APIs ya configuradas en AionUI sin exponer claves
- Hub de extensiones (AionHub + GitHub) con traducción automática al idioma del sistema
- Tablero de tareas y proyectos con estados Completar, Descartar, Archivar y Eliminar
- Compatible con los 13 idiomas oficiales de AionUI y temas claro/oscuro

## Instalación rápida (Node.js >= 20, sin npm install)

- Windows (1 clic): haz doble clic en `scripts/APPLY.cmd` (cierra, aplica el parche y reinicia AionUI). Desinstalar: `scripts/UNINSTALL.cmd`.
- CLI multiplataforma (Windows / macOS / Linux):
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## Otros plugins compatibles para AionUI

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader)
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar)

## Licencia MIT

[MIT](../LICENSE)
