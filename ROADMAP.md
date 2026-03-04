# WPS 改善ロードマップ

## Phase 1: 自動化基盤（優先度: 高）

### 1.1 Issue ステータス自動同期

GAS タイムトリガーで GitHub/Backlog API を定期チェックし、Issue 状態変更をスプシに自動反映。

**ゴール:**
- Issue closed → 進捗 100%、ステータス「完了」
- Issue open + "in progress" label → ステータス「実施中」
- Backlog 処理済み → 進捗 100%、Backlog 処理中 → 「実施中」

**実装方針:**
- 新規ファイル: `IssueSync.js`
- GAS PropertiesService に API キーを保存
- Schedule シートの P 列（メモ）から Issue URL/キーを逆引き
- タイムトリガー: 1時間ごと or 日次

**技術メモ:**
- GitHub API: `gh api repos/{owner}/{repo}/issues/{number}` で state 取得
- Backlog API: `GET /api/v2/issues/{issueIdOrKey}` で status 取得
- GAS の UrlFetchApp で HTTP リクエスト

---

### 1.2 ID 日付変換バグ修正

`autoAssignAllIds()` で `setValue("2-6-1")` が日付に変換される問題。

**修正:**
- `sheet.getRange(row, COL_ID).setNumberFormat('@').setValue(newId);`
- `autoAssignIdOnEdit_` にも同様の修正

---

### 1.3 日付ロック機能

`setFormulaToParentTask` が手動入力した親タスクの日付を数式で上書きする問題。

**案:**
- P 列メモに `[lock-date]` タグがある行は数式設定をスキップ
- または L 列ステータスが手動設定の場合は日付も手動扱い

---

## Phase 2: 可視化強化（優先度: 中）

### 2.1 期限アラート色分け

`applyTaskBulk` で期限に応じた背景色を自動適用。

| 条件 | 背景色 |
|------|--------|
| 期限切れ（過去） | `#f8d7da`（赤） |
| 3 日以内 | `#fff3cd`（黄） |
| 完了 | `#e8e8e8`（灰）← 実装済み |
| Level 0 ヘッダー | `#e3f2fd`（青）← 実装済み |

---

### 2.2 ダッシュボードシート

新規シート「Dashboard」にサマリーを自動生成。

**内容:**
- プロジェクト別: 全 X 件（完了 Y / 進行中 Z / 未着手 W）
- 遅延タスク一覧
- 今週完了予定タスク
- 完了率グラフ（スプシのグラフ機能）

---

## Phase 3: 通知・連携（優先度: 中）

### 3.1 Slack 朝会投稿

Today View の内容を Slack チャンネルに自動投稿。

**実装方針:**
- Slack Incoming Webhook
- GAS 日次トリガー（朝 9:00）
- フォーマット: 今日のフォーカス TOP3 + 遅延アラート

---

### 3.2 朝会レポート自動生成

Today View に「昨日やったこと / 今日やること / ブロッカー」セクション追加。

**実装方針:**
- 前日のステータス変更を検出（スナップショット比較）
- ブロッカー: 遅延 + メモに「ブロック」「待ち」等のキーワード

---

### 3.3 Google Calendar 連携

タスク期限を Google Calendar に自動登録。

**実装方針:**
- `CalendarApp.getDefaultCalendar().createEvent()`
- 新規・変更タスクのみ同期（重複防止）
- appsscript.json に `calendar` scope 追加済み（readonly → read/write に変更必要）

---

## Phase 4: UX 改善（優先度: 低〜中）

### 4.1 サイドバー UI

HTML Service でフォーム入力 → 正しい G/H/I 列に自動配置。

**フォーム項目:**
- プロジェクト選択（ドロップダウン）
- 親タスク選択（既存タスクから）
- タスク名
- 開始日 / 期限日
- ステータス

---

### 4.2 完了タスク折りたたみ

完了タスクの行を GAS でグループ化し、折りたたみ可能に。

---

### 4.3 工数トラッキング

見積もり時間 vs 実績時間を記録する列を追加。

---

## 実装済み機能

| 機能 | ファイル | 日付 |
|------|---------|------|
| ID 自動採番 | AutoId.js | 2026-03-05 |
| PJT 期間作成時に自動採番 | Main.js | 2026-03-05 |
| 完了タスク背景色（灰） | Schedule.js | 2026-03-05 |
| Level 0 ヘッダー背景色（青） | Schedule.js | 2026-03-05 |
| Today View 親タスク除外 | TodayView.js | 2026-03-05 |
| 進捗率 0-1 → 0-100 正規化 | Task.js | 2026-03-05 |
