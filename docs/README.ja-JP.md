<div align="center">

# AionUI Mission Control

**[AionUi](https://github.com/iOfficeAI/AionUi) 向けネイティブ全画面ミッションコントロール**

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
  <strong>日本語</strong> ·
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

[`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) によるホットロード対応 — ゼロ依存、**13 言語＋RTL 対応**、AionUI ネイティブデザイン準拠。

> [!TIP]
> **ローダーの事前導入は不要**：初回 `APPLY.cmd` 実行時に `aionui-plugin-loader` を自動導入し、以後の更新では `app.asar` を再パックしません。

---

## 主な機能

| エリア | 機能内容 |
|---|---|
| **ローカル Ollama 管理** | Ollama (`:11434`) の導入済みモデルと GPU VRAM 使用状況を確認し、ロード／アンロードや起動をワンクリック操作。 |
| **ストリーミング作業台** | プロンプト改善・タスク化・ログ要約・翻訳を逐次ストリーミング出力。AionUI 設定済み API やローカル Ollama を再利用し、タブ切替時も下書きを保持。 |
| **アクティブ会話＆タスク** | 最近の会話一覧、ワークスペース開く、ワンクリック復帰、ポータブル JSON タスク管理（`customTasksPath` / `AIONUI_TASKS_FILE` 対応）。 |
| **ワンクリック更新センター** | AionUI・Ollama・`agent_metadata` 登録 CLI エージェントの最新版を一括確認し、進捗バー付きで更新（`npm` / `agy update` / `winget`・`brew`）＆自動再確認。 |
| **プラグイン＆安全削除管理** | プラグインの有効化や `boolean`/`select`/`number` 設定（安全削除モード・保持日数含む）を UI から変更し、隔離ファイルの確認・復元・削除を実行。 |
| **マルチエージェント Skill ハブ** | `iOfficeAI/AionHub`、**73+ 公式スキル**（`anthropics/skills`・`openai/skills`・`vercel-labs/agent-skills`）、GitHub URL スキャンに対応。純粋な `SKILL.md` を **AionUI**・**グローバル（`~/.agents/skills`）**・**Antigravity**・**Codex**・**Claude Code**・**Gemini CLI**・**Cursor**・カスタムフォルダへ一括導入・同期。 |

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
> **セキュリティ＆プライバシー**：API キーは Electron メインプロセス内に留まりレンダラーへ渡りません。全 IPC で `senderFrame` 検証を実施し、拡張ハブは純粋な `SKILL.md` のみ取り込みます。

---

## 3ステップ クイックスタート

### 方法 A · AI エージェントに任せて自動インストール（最速）
このリポジトリの URL を **AionUI** / **Antigravity** / **Codex CLI** / **Claude Code** に貼り付けて次を送信してください：
> https://github.com/bongoduck/aionui-mission-control をこのマシンにインストールしてください。ローカルに clone し、Node.js >= 20 を確認、スクリプトを確認後に `node src/deploy.mjs apply` を実行し（カスタム配置なら `--asar` を指定）、status 結果を報告してください。

### 方法 B · 手動 3 ステップ導入

#### ステップ 1 · 前提条件
- **[AionUi](https://github.com/iOfficeAI/AionUi)** デスクトップアプリがインストール済みであること。
- **Node.js `>= 20`** が PATH にあること（`node -v` で確認）。`npm install` 不要。

#### ステップ 2 · リポジトリ取得
```bash
git clone https://github.com/bongoduck/aionui-mission-control.git
cd aionui-mission-control
```
*（または **Releases** / **Code → Download ZIP** から ZIP を展開してください。）*

#### ステップ 3 · インストール＆AionUI 再起動
- **Windows（ワンクリック）**：`scripts/APPLY.cmd` をダブルクリックで導入／更新、`scripts/UNINSTALL.cmd` で本プラグインのみ削除できます。
- **クロスプラットフォーム CLI（Windows / macOS / Linux）**：
```bash
node src/deploy.mjs apply
node src/deploy.mjs status
node src/deploy.mjs uninstall
```

---

## 対応プラットフォーム

| プラットフォーム | ステータス | 備考 |
|---|---|---|
| **Windows 11 (x64)** | 検証済み | 標準／ポータブル版 AionUI 2.2.2 で動作確認済み（書き込み権限チェック付） |
| **macOS** | 実験的サポート | `app.asar` 更新後に ad-hoc `codesign` を自動実行 |
| **Linux** | 実験的サポート | `/opt/AionUi` 自動検出および `--asar` 指定に対応 |

---

## FAQ・トラブルシューティング

<details>
<summary><strong>タスク保存先カスタム（`customTasksPath` / `AIONUI_TASKS_FILE`）</strong></summary>

既定は `<userData>/aionui-suite/tasks.json` です。`suite-config.json` の `customTasksPath` または環境変数 `AIONUI_TASKS_FILE` で任意の JSON へ接続できます。

</details>

<details>
<summary><strong>カスタム `app.asar` / `userData` 指定</strong></summary>

```bash
node src/deploy.mjs apply --asar "/path/to/AionUi/resources/app.asar"
node src/deploy.mjs apply --user-data "/path/to/userData" --no-relaunch
```

</details>

<details>
<summary><strong>AionUI 更新後に消えた場合</strong></summary>

`scripts/APPLY.cmd` を 1 回再実行するだけで全設定・タスク・プラグインを保持したまま復帰します。

</details>

---

## コンパニオン・エコシステム

| リポジトリ | 役割 | 主な機能 |
|---|---|---|
| [`aionui-plugin-loader`](https://github.com/bongoduck/aionui-plugin-loader) | コア基盤 | `sandbox: true` 対応ホットローダー＋ツリー UX・安全削除・`/` スラッシュコマンド |
| [`aionui-quota-sidebar`](https://github.com/bongoduck/aionui-quota-sidebar) | クォータ監視 | マルチプロバイダ AI クォータサイドバー、自動高さ調整、当日リセット強調、ドラッグ並び替え、13 言語 |
| **`aionui-mission-control`** *(本リポジトリ)* | ミッションコントロール | ネイティブ統合ハブ：ローカル Ollama GPU 管理、ストリーミング作業台、会話＆タスク、ワンクリック更新、プラグイン＆安全削除管理、13 言語＋RTL |

---

## ライセンス

[Apache License 2.0 (Apache-2.0)](../LICENSE) の下でライセンスされています。
