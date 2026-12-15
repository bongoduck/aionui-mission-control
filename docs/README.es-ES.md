<div align="center">

# AionUI Mission Control

**Centro de control nativo de lienzo completo para [AionUi](https://github.com/iOfficeAI/AionUi)**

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
  <a href="README.ru-RU.md">Русский</a> ·
  <a href="README.de-DE.md">Deutsch</a> ·
  <strong>Español</strong>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/skill-hub-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="assets/skill-hub-light.png">
  <img src="assets/skill-hub-light.png" alt="AionUI Mission Control" width="860">
</picture>

</div>

<br>

Impulsado por [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) — cero dependencias, **13 idiomas + RTL** y estética nativa de AionUI.

> [!TIP]
> **Sin instalación separada del cargador**: `APPLY.cmd` instala automáticamente `aionui-plugin-loader` la primera vez.

---

## Funciones principales

| Sección | Capacidades |
|---|---|
| **Gestor local de Ollama** | Consulta modelos (`:11434`) y VRAM de GPU en vivo, precarga/descarga modelos o inicia el servicio. |
| **Banco de trabajo streaming** | Refinar prompt, convertir a tarea, resumir registros y traducir en streaming usando APIs de AionUI u Ollama local sin perder borradores. |
| **Chats activos y tareas** | Listado de conversaciones recientes con salto en 1 clic, acceso directo a carpetas y gestor portable JSON (`customTasksPath` / `AIONUI_TASKS_FILE`). |
| **Centro de actualizaciones** | Comprueba AionUI, Ollama y agentes CLI indexados en `agent_metadata` con botón **Actualizar** y barra de progreso en vivo (`npm`, `agy update`, `winget`/`brew`). |
| **Plugins y Safe Delete UI** | Activa plugins, edita ajustes `boolean`/`select`/`number` (incluyendo modo `trash`/`quarantine` y días de retención) y restaura o elimina cuarentenas. |
| **Hub de Skills Multi-Agente** | `iOfficeAI/AionHub`, **73+ skills oficiales** (`anthropics/skills`, `openai/skills`, `vercel-labs/agent-skills`) y escaneo de URLs de GitHub; instala y sincroniza `SKILL.md` puro entre **AionUI**, **Global (`~/.agents/skills`)**, **Antigravity**, **Codex**, **Claude Code**, **Gemini CLI**, **Cursor** y carpetas locales. |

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
> **Seguridad y privacidad**: las claves API permanecen estrictamente en el proceso principal de Electron, todos los IPC validan `senderFrame` y el Hub solo importa `SKILL.md` en Markdown.

---

## Inicio rápido en 3 pasos

### Opción A · Deja que tu agente de IA lo instale (más rápido)
Pega la URL de este repositorio en **AionUI**, **Antigravity**, **Codex CLI** o **Claude Code** y envía:
> Instala https://github.com/bongoduck/aionui-mission-control en este equipo: clónalo localmente, verifica Node.js >= 20, revisa el script, ejecuta `node src/deploy.mjs apply` (añadiendo `--asar` si AionUI está en una ruta personalizada) y muestra el resultado de status.

### Opción B · Instalación manual en 3 pasos

#### Paso 1 · Requisitos previos
- Aplicación de escritorio **[AionUi](https://github.com/iOfficeAI/AionUi)** instalada.
- **Node.js `>= 20`** disponible en PATH (verificar con `node -v`). No requiere `npm install`.

#### Paso 2 · Obtener el repositorio
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*(O descarga y descomprime el ZIP desde **Releases** / **Code → Download ZIP**.)*

#### Paso 3 · Instalar y reiniciar AionUI
- **Windows (1 clic)**: Doble clic en `scripts/APPLY.cmd` para instalar/actualizar y `scripts/UNINSTALL.cmd` para quitar solo este plugin.
- **CLI multiplataforma (Windows / macOS / Linux)**: 
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## Plataformas compatibles

| Plataforma | Estado | Notas |
|---|---|---|
| **Windows 11 (x64)** | Verificado | Probado en AionUI 2.2.2 (estándar y portable, incluye control de permisos) |
| **macOS** | Experimental | Incluye firma ad-hoc `codesign` tras parchear `app.asar` |
| **Linux** | Experimental | Detecta `/opt/AionUi` y admite `--asar` personalizado |

---

## Preguntas frecuentes y solución de problemas

<details>
<summary><strong>Ruta personalizada de tareas (`customTasksPath` / `AIONUI_TASKS_FILE`)</strong></summary>

Por defecto usa `<userData>/aionui-suite/tasks.json`. Configura `customTasksPath` en `suite-config.json` o la variable `AIONUI_TASKS_FILE`.

</details>

<details>
<summary><strong>Rutas personalizadas `app.asar` / `userData`</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>Mission Control desapareció tras actualizar AionUI</strong></summary>

Vuelve a ejecutar `scripts/APPLY.cmd` una vez; tus ajustes, tareas y plugins se mantendrán intactos.

</details>

---

## Ecosistema complementario

| Repositorio | Rol | Destacado |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | Runtime base | Hot-loader compatible con `sandbox: true` + árbol de archivos, Safe Delete Guard y comandos `/` |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | Monitor de cuotas | Barra lateral multi-proveedor en tiempo real, altura automática, resaltado de reinicio hoy, reordenación por arrastre, 13 idiomas |
| **`aionui-mission-control`** *(este repo)* | Centro de control | Hub nativo completo: Ollama GPU, banco de trabajo streaming, chats y tareas, actualizador CLI en 1 clic, gestor de plugins y Safe Delete, 13 idiomas + RTL |

---

## Licencia

Licenciado bajo [Apache License 2.0 (Apache-2.0)](../LICENSE).
