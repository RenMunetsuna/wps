---
name: wps
description: |
  個人WPS（Work Plan Sheet）を生成・更新する。
  GitHub Issues + Backlog + 手動タスクを統合し、Google Sheetsに出力。
  Use when: "WPS", "タスク確認", "今日のタスク", "朝会準備", "wps更新".
invocation: user
---

# WPS - 個人タスク統合スキル

毎朝 `/wps` で実行。3プロジェクトのタスクを統合し、個人WPS Google Sheetに出力する。

## 設定

設定ファイル: `~/.claude/skills/wps/wps-config.json`

## 実行フロー

### Step 1: 設定読み込み

設定ファイルを読み込む。Backlog APIキーは環境変数 `BACKLOG_API_KEY` を優先し、なければ設定ファイルの値を使用。

```bash
# 環境変数チェック
echo "${BACKLOG_API_KEY:-not_set}"
```

### Step 2: データ収集（並列実行 MUST）

以下を **すべて並列** で実行する：

#### 2a. GitHub Issues

各リポジトリごとに `gh issue list` で取得：

```bash
# assigned フィルタ
gh issue list --repo {repo} --assignee {username} --state open --limit 50 \
  --json number,title,state,assignees,labels,milestone,updatedAt,url,createdAt

# all フィルタ
gh issue list --repo {repo} --state open --limit 50 \
  --json number,title,state,assignees,labels,milestone,updatedAt,url,createdAt
```

#### 2b. Backlog Issues

```bash
curl -s "https://{space}.backlog.com/api/v2/issues?apiKey={apiKey}&projectId[]={projectId}&statusId[]={statusIds}&count=100&sort=updated&order=desc"
```

#### 2c. 手動タスクシート読み取り

Google Sheets MCP で「手動タスク」シートを読み取る（存在する場合のみ）。
このシートのデータは **絶対に上書きしない**。

### Step 3: データ統合

Qiita記事テンプレート（ガントテスト のコピー）の Schedule シートに書き込む。
テンプレートにはGASスクリプト・Holiday シート・Day/Week chart が含まれている。

#### Schedule シート列構成（テンプレート準拠）

| 列 | 内容 | 備考 |
|----|------|------|
| A | ROW | 行番号（数値） |
| B | ID | 階層ID: 1, 1-1, 1-1-1 |
| C-F | id-detection | ID解析用（C=親, D=子, E=サブ, F=サブサブ）※自動算出 |
| G | 親タスク名 | プロジェクト名 or 親タスク |
| H | 子タスク名 | 個別タスク |
| I | サブタスク名 | サブタスク（あれば） |
| J | サブサブタスク名 | （通常使わない） |
| K | （非表示） | 個人WPSのため未使用・非表示 |
| L | ステータス | OPEN / 処理中 / 未着手 等 |
| M | 進捗率 | 数値（0-100）or パーセント |
| N | 開始日 | YYYY-MM-DD |
| O | 期限日 | YYYY-MM-DD |
| P | メモ | 優先度・ラベル・URL等 |
| Q+ | ガント | GASが自動描画 |

#### 行構成

- Row 1: プロジェクトヘッダー（G1=プロジェクト名, N1=全体開始日, O1=全体期限）
- Row 2: カテゴリヘッダー（ID, id-detection, マイルストーン, 担当, ステータス, 進捗率, 予定, メモ）+ 曜日行
- Row 3: サブヘッダー（タスク名説明, 開始日, 期限日）+ 日付番号（休日は"休"）
- Row 4+: タスクデータ

#### 階層構成とタスク名配置

タスク名は階層レベルに応じて異なる列に書く：
- Level 0（親）→ G列: `1` BNE Dashboard / CDP
- Level 1（子）→ H列: `1-1` ロイヤルユーザーのチャート追加
- Level 2（サブ）→ I列: `1-1-1` フロントエンド実装

id-detection (C-F) はIDから自動算出する:
- ID "1" → C=1, D=0, E=0, F=0
- ID "1-2" → C=1, D=2, E=0, F=0
- ID "1-2-3" → C=1, D=2, E=3, F=0

プロジェクト単位でグルーピング：
- `1` BNE Dashboard / CDP
  - `1-1` タスク名, `1-2` タスク名...
- `2` Datacore
  - `2-1` タスク名...
- `3` 口頭タスク
  - `3-1` （手動入力用空行）

#### ガントチャート

- テンプレートのGASスクリプトが自動描画（Day chart / Week chart シートも連動）
- Holiday シートに日本の祝日（2025-2026）が登録済み
- ユーザーはスプシ側のカスタムメニューからガント更新を実行

**ソートルール（プロジェクト内）：**
1. 優先度: critical > major > 高 > 中 > 低 > propsal > なし
2. 期限: 近い順（期限なしは末尾）
3. 更新日: 新しい順

### Step 4: Claude 分析セクション生成

タスクデータを分析して以下を生成する：

#### 今日のフォーカス TOP3

期限・優先度・マイルストーンを考慮して、今日取り組むべきタスクを3つ選出。
選出理由も1行で記載する。

#### 朝会レポート

「昨日やったこと」は前回WPS更新時のステータスと比較して推定する（初回は空欄）。
「今日やること」はフォーカス TOP3 から生成。
「困っていること/ブロッカー」はissueコメントやステータス停滞から検出。

#### ステータスサマリ

各プロジェクトのタスク数を集計：
- プロジェクト別: 全X件（完了Y件 / 進行中Z件 / 未着手W件）

### Step 5: Google Sheets 出力

Google Sheets MCP を使用して出力する。

#### テンプレート（ガントテスト のコピー）

SpreadsheetID: `1wp0UKWhgQCVo4MvHO_WKOiNr4I6BAI7CuD-VpgvSA68`

既存シート構成（テンプレートから継承、変更しない）：
- **Schedule**: メインのガントチャート（ここにタスクデータを書く）
- **Day chart**: 日単位ガント表示（GAS連動）
- **Week chart**: 週単位ガント表示（GAS連動）
- **Holiday**: 日本の祝日一覧（GAS参照）
- **使い方**: テンプレートの使い方説明

#### 毎回の更新

1. **Schedule シート**: Row 4以降のタスクデータをクリア→再書き込み
   - Row 1-3: ヘッダー行はテンプレートのまま維持（ただしG1のプロジェクト名とN1/O1の日付範囲は更新）
   - Row 4+: タスクデータ書き込み
     - A列: 行番号（4, 5, 6...）
     - B列: ID（1, 1-1, 1-1-1...）
     - C-F列: id-detection（IDをパースして記入）
     - G/H/I列: 階層に応じたタスク名
     - K列: （スキップ・非表示）
     - L列: ステータス
     - M列: 進捗率（初期値0）
     - N列: 開始日
     - O列: 期限日
     - P列: メモ（優先度、ラベル、URL）
   - ガントバー: ユーザーがスプシのカスタムメニューから実行

2. **分析は結果報告に統合**（別シート不要）

### Step 6: 結果報告

ユーザーに以下を報告：
- WPS更新完了 + Google Sheetsリンク
- 今日のフォーカス TOP3（そのまま表示）
- ブロッカーがあれば警告表示

## 注意事項

- Backlog APIキーは **絶対にログやチャットに表示しない**
- 手動タスクシートは **読み取り専用**（ユーザーが直接編集する場所）
- GitHub/Backlog のデータ取得に失敗しても、取得できたデータだけで更新を続行する
- 優先度のマッピング: GitHub labels (critical > major > propsal) / Backlog priority (高 > 中 > 低)
