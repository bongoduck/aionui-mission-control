# AionUI 미션 컨트롤 (Ollama 관리, 다국어 확장 허브, 프롬프트 도구, 작업 보드)

[English](../README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja-JP.md) | **한국어** | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

AionUI용 네이티브 컨트롤 센터 플러그인. 로컬 Ollama GPU 관리, AionUI에 설정된 API를 자동 재사용하는 스트리밍 프롬프트 워크벤치, 시스템 언어 자동 번역 확장 허브(AionHub + GitHub), 작업 보드를 제공합니다(13개 언어 지원).

![AionUI Mission Control Preview](assets/preview.svg)

- 로컬 Ollama 시작, GPU 로드 및 VRAM 해제 제어
- AionUI에 연결된 API 자동 연동 (API 키는 메인 프로세스에만 유지)
- 시스템 언어에 맞춘 확장 설명 및 GitHub README 자동 번역
- 작업/프로젝트 관리 (완료, 중단, 보관, 재오픈, 2단계 확인 삭제)
- AionUI 공식 13개 언어 및 라이트/다크 테마 지원

## 빠른 설치 (Node.js >= 20, npm install 불필요)

- Windows 원클릭 설치: `scripts/APPLY.cmd` 더블클릭 (AionUI 자동 종료/적용/재시작). 제거는 `scripts/UNINSTALL.cmd`.
- 크로스 플랫폼 CLI (Windows / macOS / Linux):
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## 함께 사용 가능한 AionUI 플러그인

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader)
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar)

## MIT 라이선스

[MIT](../LICENSE)
