# WPS - 個人タスク統合ガントチャートシステム

GitHub Issues + Backlog + 手動タスクを統合し、Google Sheets ガントチャートで管理する GAS プロジェクト。

## 技術スタック

| 技術 | 用途 |
|------|------|
| Google Apps Script (V8) | スプレッドシート自動化 |
| clasp | GAS ローカル開発・デプロイ |
| Google Sheets MCP | スプレッドシートデータ操作 |
| Dayjs (GAS Library) | 日付処理 |

## リソース

| リソース | ID / URL |
|---------|----------|
| GAS Project | `1TSUPM0yhjv0J1S-LPb6sGNMRpEk_cVyDLEZXUhYdoVxojjB9kreWKtdF` |
| Spreadsheet | `1wp0UKWhgQCVo4MvHO_WKOiNr4I6BAI7CuD-VpgvSA68` |
| 設定ファイル | `wps-config.json` |

## ファイル構成

```
├── Main.js              # onOpen, onEditCell, onClickPJTPeriod
├── Schedule.js          # ガント描画, applyTaskBulk, 背景色
├── Task.js              # Task クラス（進捗・ステータス・日付計算）
├── AutoId.js            # ID 自動採番（メニュー + onEdit フック）
├── TodayView.js         # 今日のビュー（カレンダー + WPS タスク統合）
├── Holiday.js           # 祝日取得
├── Trigger.js           # GAS トリガー管理
├── DayjsUtil.js         # Dayjs ラッパー
├── SpreadSheetUtil.js   # スプシユーティリティ
├── Utils.js             # 汎用ユーティリティ
├── appsscript.json      # GAS マニフェスト
├── .clasp.json          # clasp 設定
├── wps-config.json      # GitHub/Backlog API 設定
├── SKILL.md             # /wps スキル定義
└── ROADMAP.md           # 改善ロードマップ
```

## 開発ワークフロー

```bash
# GAS の最新コードをローカルに取得
clasp pull

# ローカルの変更を GAS に反映
clasp push

# GAS エディタをブラウザで開く
clasp open
```

**IMPORTANT:** NEVER use claude-in-chrome for GAS editing. MUST use clasp push/pull.

## Schedule シート列構成

| 列 | 内容 | 備考 |
|----|------|------|
| A | ROW | 行番号 |
| B | ID | 階層ID: `1`, `1-1`, `1-1-1` |
| C-F | id-detection | ID 解析用（C=親, D=子, E=サブ, F=0） |
| G | Level 0 | プロジェクト名（milestone） |
| H | Level 1 | 親タスク名 |
| I | Level 2 | サブタスク名 |
| J | Level 3 | （通常未使用） |
| K | （非表示） | 未使用 |
| L | ステータス | 実施中 / 未着手 / 完了 等 |
| M | 進捗率 | 0-100（GAS内部は0-1、表示時に変換） |
| N | 開始日 | YYYY-MM-DD |
| O | 期限日 | YYYY-MM-DD |
| P | メモ | 優先度・ラベル・URL |
| Q+ | ガント | GAS 自動描画 |

## 既知の注意点

| 注意点 | 対処 |
|--------|------|
| `setValue("2-6-1")` で日付変換される | `setNumberFormat('@')` でテキスト形式を先に設定 |
| `setBackgrounds(null)` は白にリセット | 既存背景を維持したい場合は条件分岐必須 |
| 親タスク日付が数式で自動上書きされる | `setFormulaToParentTask` が原因。手動変更は戻される |
| 進捗率の内部値は 0-1 | Task.js で 0-100 に正規化済み |

## 規範

- MUST `clasp push` 前に `clasp pull` で最新を確認
- MUST ID 関連の `setValue` は `setNumberFormat('@')` を併用
- NEVER wps-config.json の API キーをログ・チャットに表示
- NEVER Schedule シートの Row 1-3（ヘッダー）を上書き
