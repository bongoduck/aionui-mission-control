<div align="center">

# AionUI Mission Control

**[AionUi](https://github.com/iOfficeAI/AionUi)를 위한 네이티브 풀캔버스 미션 컨트롤 허브**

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
  <strong>한국어</strong> ·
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

[`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) 기반 핫로드 플러그인 — 무의존성, **13개 언어 + RTL 지원**, AionUI 네이티브 UI 정렬.

> [!TIP]
> **로더 별도 설치 불필요**: 첫 `APPLY.cmd` 실행 시 `aionui-plugin-loader`를 자동 설정하며 이후 업데이트는 `app.asar` 재패킹 없이 열배포됩니다.

---

## 핵심 기능

| 영역 | 기능 |
|---|---|
| **로컬 Ollama 관리** | Ollama(`:11434`) 모델 및 GPU VRAM 점유 확인, 원클릭 프리로드/언로드 및 서비스 시작. |
| **스트리밍 워크벤치** | 프롬프트 다듬기·작업 변환·로그 요약·번역을 토큰 단위 스트리밍 출력. AionUI API 또는 로컬 Ollama를 재사용하며 탭 전환 시 초안을 보존합니다. |
| **활성 대화 및 작업 보드** | 최근 대화 상태, 워크스페이스 열기, 원클릭 이동 및 포터블 JSON 작업/프로젝트 추적기(`customTasksPath` / `AIONUI_TASKS_FILE`). |
| **원클릭 버전·업데이트 센터** | AionUI, Ollama 및 `agent_metadata` CLI 에이전트 최신 버전을 확인하고 실시간 진행 바와 함께 자동 업데이트(`npm`, `agy update`, `winget`/`brew`). |
| **플러그인 및 안전 삭제 UI** | 플러그인 토글, `boolean`/`select`/`number` 설정 인라인 편집(안전 삭제 `trash`/`quarantine` 모드·보관 일수 포함) 및 격리 기록 복원/삭제. |
| **멀티 에이전트 Skill 허브** | `iOfficeAI/AionHub`, **73+ 공식 스킬**(`anthropics/skills`, `openai/skills`, `vercel-labs/agent-skills`), GitHub URL 스캔을 지원하며 순수 `SKILL.md`를 **AionUI**, **전역(`~/.agents/skills`)**, **Antigravity**, **Codex**, **Claude Code**, **Gemini CLI**, **Cursor** 및 사용자 폴더로 일괄 설치·동기화. |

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
> **보안 및 개인정보 보호**: API 키는 Electron 메인 프로세스에만 머무르며 모든 IPC는 `senderFrame`을 검증합니다. 확장 허브는 순수 마크다운 `SKILL.md`만 가져옵니다.

---

## 3단계 빠른 설치

### 방법 A · AI 에이전트에게 맡겨 자동 설치 (가장 빠름)
이 저장소 GitHub URL을 **AionUI**, **Antigravity**, **Codex CLI** 또는 **Claude Code**에 붙여넣고 아래처럼 요청하세요:
> https://github.com/bongoduck/aionui-mission-control 를 이 PC에 설치해 줘. 로컬에 clone하고 Node.js >= 20 확인 후 설치 스크립트를 점검한 다음 `node src/deploy.mjs apply` 를 실행하고(사용자 지정 경로면 `--asar` 전달) status 결과를 알려 줘.

### 방법 B · 수동 3단계 설치

#### 1단계 · 사전 요구 사항
- **[AionUi](https://github.com/iOfficeAI/AionUi)** 데스크톱 앱이 설치되어 있어야 합니다.
- **Node.js `>= 20`** 이 PATH에 설정되어 있어야 합니다(`node -v` 확인). `npm install` 불필요.

#### 2단계 · 저장소 내려받기
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*(또는 **Releases** / **Code → Download ZIP**에서 압축을 내려받아 풀 수 있습니다.)*

#### 3단계 · 설치 및 AionUI 재시작
- **Windows (원클릭)**: `scripts/APPLY.cmd` 더블 클릭으로 설치/업데이트, `scripts/UNINSTALL.cmd`로 이 플러그인만 제거합니다.
- **크로스 플랫폼 CLI (Windows / macOS / Linux)**: 
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## 지원 플랫폼

| 플랫폼 | 상태 | 비고 |
|---|---|---|
| **Windows 11 (x64)** | 검증 완료 | 표준 및 포터블 AionUI 2.2.2 검증 완료(쓰기 권한 검사 포함) |
| **macOS** | 실험적 지원 | `app.asar` 패치 후 ad-hoc `codesign` 자동 수행 |
| **Linux** | 실험적 지원 | `/opt/AionUi` 자동 감지 및 `--asar` 경로 지정 지원 |

---

## FAQ 및 문제 해결

<details>
<summary><strong>작업 저장 경로 지정 (`customTasksPath` / `AIONUI_TASKS_FILE`)</strong></summary>

기본 경로는 `<userData>/aionui-suite/tasks.json`이며 `suite-config.json`의 `customTasksPath` 또는 `AIONUI_TASKS_FILE` 환경 변수로 변경할 수 있습니다.

</details>

<details>
<summary><strong>사용자 지정 `app.asar` / `userData` 경로</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>AionUI 업데이트 후 사라진 경우</strong></summary>

`scripts/APPLY.cmd`를 한 번만 다시 실행하면 설정, 작업, 설치된 플러그인이 모두 유지된 채 복원됩니다.

</details>

---

## 동일 생태계 저장소

| 저장소 | 역할 | 주요 기능 |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | 코어 런타임 | `sandbox: true` 호환 핫 로더 + 파일 트리 UX, 안전 삭제 가드, `/` 슬래시 명령 |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | 할당량 모니터 | 실시간 멀티 프로바이더 AI 할당량 사이드바, 자동 높이, 오늘 리셋 강조, 드래그 정렬, 13개 언어 |
| **`aionui-mission-control`** *(현재 저장소)* | 미션 컨트롤 | 네이티브 통합 허브: 로컬 Ollama GPU 관리, 스트리밍 워크벤치, 대화/작업, 원클릭 업데이트, 플러그인 및 안전 삭제 관리, 13개 언어 + RTL |

---

## 라이선스

[Apache License 2.0 (Apache-2.0)](../LICENSE) 라이선스를 따릅니다.
