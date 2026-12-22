# Tasks

## 1. ブランチ作成とサーバーアクションの追加

- [x] 1.1 `main` から新しいブランチ（例: `add-entry-duplicate`）を切る（`git branch --show-current` で作業ブランチにいることを確認する）
- [x] 1.2 `lib/time-entries/actions.ts` に `duplicateEntryAction` を追加し、`lib/time-entries/actions.test.ts` に終了済み記録の複製・プロジェクトとアーカイブ済みプロジェクトの引き継ぎ・タスク名が空の記録・記録中の記録への非干渉・記録中 id や不正 id の拒否のテストを追加して `npm test` が通ることを確認する（コミット: 記録を複製するサーバーアクションを追加）

## 2. 一覧の「その他の操作」メニューへの「複製」追加

- [x] 2.1 `lib/messages.ts` に `timeEntries.actions.duplicate`（「複製」）を追加し、`components/time-entries/EntryItem.tsx` の終了した記録の「その他の操作」メニューに「複製」項目を追加する。あわせて `components/time-entries/EntryItem.test.tsx` に複製のテストを追加し、`EntryList.test.tsx`・`TodayEntries.test.tsx`・`HistoryContent.test.tsx` のモックに `duplicateEntryAction` を足して `npm test` と `npm run lint` が通ることを確認する（コミット: 記録一覧のメニューに複製を追加）

## 3. ドキュメント・フォーマット・全体検証

- [x] 3.1 `README.md` の「使い方」（98 行目付近の「その他の操作」の説明）に「複製」の記述を追加し、内容が実装・spec と整合していることを確認する（コミット: README に記録の複製の説明を追加）
- [x] 3.2 `npm run format` を実行し、フォーマット差分があれば機能変更とは別のコミットに分ける（フォーマットのみの変更であることを `git diff` で確認する）
- [x] 3.3 `npm run format:check`・`npm run lint`・`npm run typecheck`・`npm test`・`mise exec -- npm run build` を実行し、すべて成功することを確認する
