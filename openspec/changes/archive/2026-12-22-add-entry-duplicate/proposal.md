# Proposal

## Why

同じタスク名・プロジェクト・時間帯に近い記録を続けて登録したいとき、現状は記録一覧から複製する手段がなく、カレンダーからの追加や手動入力をやり直す必要がある。一覧の各行にある「その他の操作」メニュー（縦三点リーダー）に「複製」を追加し、終了した記録を 1 操作で増やして必要に応じてその場で時刻やタスク名を直せるようにする。

## What Changes

- 記録一覧（トップページ「今日の記録」・過去の記録の一覧）で、終了した記録の「その他の操作」メニューに「複製」項目を追加する。
- 「複製」を選ぶと確認ダイアログなしで、元の記録と同じタスク名・プロジェクト（アーカイブ済みでもそのまま）・開始時刻・終了時刻の終了済み記録を 1 件追加する（元の記録と記録中の記録は変更しない）。
- 記録中の記録の「その他の操作」メニューには「複製」を表示せず、「削除」のみとする。
- サーバーアクション `duplicateEntryAction` と文言 `messages.timeEntries.actions.duplicate`（「複製」）を追加する。

### スコープ外（やらないこと）

- カレンダー（タイムライン）の帯の編集パネルの「その他の操作」メニューへの「複製」追加。
- 記録中の記録の複製。
- 複製前に入力欄を開いて編集する UI や、複製時に時刻を自動でずらす・複製行へ自動フォーカスする挙動。

## Capabilities

### New Capabilities

（なし）

### Modified Capabilities

- `time-tracking`: 記録一覧の「その他の操作」メニューから終了した記録を複製する要件（「記録の複製」）を追加する。

## Impact

- `lib/messages.ts`: `timeEntries.actions.duplicate`（「複製」）を追加する。
- `lib/time-entries/actions.ts`・`lib/time-entries/actions.test.ts`: `duplicateEntryAction` とテストを追加する。
- `components/time-entries/EntryItem.tsx`・`components/time-entries/EntryItem.test.tsx`（および `actions` モックを持つ `EntryList.test.tsx`・`TodayEntries.test.tsx`・`HistoryContent.test.tsx`）: メニュー項目の追加とテスト追加・モック追従を行う。
- DB スキーマ・マイグレーション: 変更なし。
- `README.md`: 更新が必要（「使い方」の「その他の操作」メニューの説明（98 行目付近）に「複製」を追記する）。
