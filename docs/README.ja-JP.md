# AionUI ミッションコントロール（Ollama 管理・多言語拡張ハブ・プロンプトツール）

[English](../README.md) | [繁體中文](README.zh-TW.md) | [简体中文](README.zh-CN.md) | **日本語** | [한국어](README.ko-KR.md) | [Русский](README.ru-RU.md) | [Deutsch](README.de-DE.md) | [Español](README.es-ES.md)

AionUI 向けのネイティブ統合パネル。ローカル Ollama GPU 管理、AionUI 設定済み API を自動再利用するストリーミング作業台、システム言語へ自動翻訳する拡張ハブ（AionHub + GitHub）、タスク管理ボードを搭載（13 言語対応）。

![AionUI Mission Control Preview](assets/preview.svg)

- ローカル Ollama モデルの起動・GPU ロード・VRAM 解放
- AionUI に登録済みの API を安全に自動連携（キーはメインプロセス限定）
- システム言語に合わせた拡張機能・GitHub README 自動翻訳プレビュー
- タスク・プロジェクト管理（完了・中止・アーカイブ・削除対応）
- 全 13 言語および RTL・ダークモード完全対応

## クイックインストール（Node.js >= 20、npm install 不要）

- Windows ワンクリック導入：`scripts/APPLY.cmd` をダブルクリック（AionUI 自動終了・適用・再起動）。削除は `scripts/UNINSTALL.cmd`。
- クロスプラットフォーム CLI（Windows / macOS / Linux）：
```bash
node src/deploy.mjs apply
node src/deploy.mjs uninstall
```

## 関連 AionUI プラグイン（併用可能）

- [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader)
- [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar)

## MIT ライセンス

[MIT](../LICENSE)
