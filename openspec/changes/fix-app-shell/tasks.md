# Tasks

## 1. 画面の枠組み

- [x] 1.1 `components/layout/RefreshOnVisible.tsx` を作り、`app/layout.tsx` に置く。タブが見えるようになったら `router.refresh()` を呼ぶ（design「別のタブ: タブが見えるようになったら `router.refresh()`」）
  - 隣の `RefreshOnVisible.test.tsx` でテストすること: 見えるようになったら `router.refresh()` を呼ぶこと、隠れたときは呼ばないこと
  - コミット: 別のタブから戻ったら表示を読み直す
- [x] 1.2 `SidebarShell` で、開いているあいだ `role="dialog"`・`aria-modal`・`aria-label` を付け、Tab・Shift+Tab をサイドバーの中で回す。768px 以上に広がったら閉じる。文言は `lib/messages.ts` のものを使う（design「開いたサイドバー: Tab を中で回し、ダイアログとして示す」）
  - `SidebarShell.test.tsx` でテストすること:
    - 開いたときダイアログになり、閉じると外れること
    - 最後の要素で Tab なら閉じるボタンに、閉じるボタンで Shift+Tab なら最後の要素に移ること
    - 768px 以上になったら閉じること
  - コミット: 狭い画面で開いたサイドバーにフォーカスをとどめる
- [ ] 1.3 `ProjectDetail`・`ProjectForm`・`ClientDetail`・`ClientForm` の「戻るリンクと見出し」のまとまりに `mb-4` を付け、見出しの下を 16px にする（design「見出しの下の余白: 見出しのまとまりに `mb-4` を付ける」）
  - それぞれのテストで確かめること: 見出しのまとまりに `mb-4` が付いていること
  - コミット: プロジェクト・クライアントの詳細と登録の見出しの下の余白をそろえる

## 2. 集計

- [ ] 2.1 `SummaryContent` の 2 つの表に、見出しの id で `aria-labelledby` を付ける（design「集計の表の名前: 見出しの id で `aria-labelledby`」）
  - `SummaryContent.test.tsx` でテストすること: `getByRole("table", { name: "週ごとの集計" })`・`getByRole("table", { name: "プロジェクトごとの集計" })` で見つかること
  - コミット: 集計の表に名前を付ける
- [ ] 2.2 `SummaryPdfButton` で、`beforeprint` でタイトルを「集計 …」に変え、`afterprint` で戻す。ボタンを押したときは `window.print()` だけを呼ぶ（design「PDF のファイル名: 印刷の前後のイベントでタイトルを変える」）
  - `SummaryPdfButton.test.tsx` でテストすること: ボタンを使わない印刷（`beforeprint`・`afterprint` を送る）でタイトルが変わって戻ること、ボタンを押すと `window.print()` を呼ぶこと、外れたあと（アンマウント）はタイトルを変えないこと
  - コミット: ブラウザから印刷しても集計の PDF のファイル名を付ける

## 3. README

- [ ] 3.1 README.md の画面の説明に、別のタブで操作したあとこのタブに戻ると記録中のタスクとファビコンが最新になることを書き足す。PDF の説明に、ブラウザから印刷しても同じファイル名になることを書き足す
  - 確認: README の該当の行を読み、spec「別のタブでの操作の反映」「ブラウザから印刷したときの PDF のファイル名」と食い違わないこと
  - コミット: README に別のタブの反映とブラウザからの印刷を追記

## 4. 確認

- [ ] 4.1 `npm run format` / `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` がすべて成功することを確かめる。フォーマットで差分が出たら、機能変更とは別のコミットにする
- [ ] 4.2 普段使いの DB のコピーで `npm run build` したアプリを、普段使いのアプリと重ならないポートで開き、spec のシナリオを確認する
  - 別のタブで記録を開始・終了してから戻ったときのサイドバーとファビコン
  - 一覧やタイムラインの入力欄を開いたまま別のタブに移って戻ったときに、入力中の値が消えないこと
  - 狭い画面で開いたサイドバーの Tab・Shift+Tab
  - プロジェクト・クライアントの詳細と登録の見出しの下の余白
  - ⌘P で印刷したときの PDF のファイル名
- [ ] 4.3 README.md の更新がほかに要らないかを確かめる
- [ ] 4.4 一時的な worktree で change をアーカイブし、`openspec validate --all --strict` が通ることを確認する。そのあと PR を作成し、CI のチェックがすべて成功することを確認する
