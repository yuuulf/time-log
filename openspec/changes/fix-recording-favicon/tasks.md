# Tasks

## 1. ブランチ作成とルートメタデータのファビコン削除

- [x] 1.1 `main` から新しいブランチ（例: `fix-recording-favicon`）を切る（`git branch --show-current` で作業ブランチにいることを確認する）
- [x] 1.2 `app/layout.tsx` から `metadata.icons` と不要な import（`darkFaviconMedia`・`favicons`）を削除し、`app/layout.test.tsx` で `metadata.icons` が未定義であることを確かめるテストに更新して `npm test` が通ることを確認する（コミット: レイアウトのメタデータからファビコンを削除）

## 2. RecordingFavicon の書き換えとテスト更新

- [x] 2.1 `components/layout/RecordingFavicon.tsx` を React 19 のホイスティング `<link rel="icon" />` と `useSyncExternalStore` + `matchMedia` による描画に書き換えて `applyFavicons` を削除し、ほかに `applyFavicons` の参照元がないこと、および `components/layout/RecordingFavicon.test.tsx` でライト／ダーク単体出力・`recording` 切り替え時の要素差し替え・`change` イベント追従・`matchMedia` 非対応時の 2 本出力・アンマウント削除が `npm test` で通ることを確認する（コミット: ファビコンの描画を React 管理とテーマ別単一出力に変更）
- [x] 2.2 `components/layout/RunningTaskView.test.tsx` のファビコンのテストを更新し（`<head>` への事前配置を外し描画結果の `<link rel="icon">` を確認）、`npm test` が通ることを確認する（コミット: RunningTaskView のファビコンテストを更新）

## 3. フォーマット・全体検証・手動確認

- [x] 3.1 `npm run format` を実行し、フォーマット差分があれば機能変更とは別のコミットに分ける（フォーマットのみの変更であることを `git diff` で確認する）
- [x] 3.2 `npm run format:check`・`npm run lint`・`npm run typecheck`・`npm test`・`npm run build` を実行し、すべて成功することを確認する
- [ ] 3.3 Chrome（ダークモード・ライトモード）で手動確認する（記録開始直後、終了、`/history` の期間・絞り込み変更、ページ移動、別タブからの復帰、ページ再読み込み、OS テーマ切り替えで意図どおりのファビコンが維持されることを確認する）
- [x] 3.4 `README.md` の更新要否を確認する（既存の記述で足りており更新不要であれば、その確認結果を完了報告に記録する）
