# Tasks

## 1. 絞り込みの解釈と問い合わせ

- [x] 1.1 `groupProjectsByClient` を `components/projects/ProjectPicker.tsx` から `lib/projects/group.ts` に移し、`ProjectPicker` からはそこを import する。振る舞いは変えない（design「絞り込みの解釈」）
  - コミット: プロジェクトのクライアントごとのまとめ方を lib に移す
- [x] 1.2 `lib/time-entries/filter.ts` に次を作る（design「URL のクエリ」「絞り込みの解釈」）
  - 型 `EntryFilter`
  - 関数 `filterOptions`・`resolveEntryFilter`・`entryFilterQuery`・`entryFilterLabel`・`entryFilterFileName`
  - `filter.test.ts` でテストすること:
    - 選択肢の並び
    - アーカイブしたクライアントに「（すべて）」を付けないこと
    - 各クエリの解釈
    - `project` が `client` より優先されること
    - 正しくない値・選択肢にない値が「すべて」になること
    - クエリと名前（クライアントのあるプロジェクトはクライアント名付き）
  - コミット: 過去の記録の絞り込みの解釈を追加
- [x] 1.3 `listEntriesBetween` に絞り込みの引数（省略時は「すべて」）を足す（design「問い合わせ」）
  - `repository.test.ts` でテストすること:
    - プロジェクト・プロジェクトなし・クライアント（アーカイブしたプロジェクトを含む）・クライアントなし（プロジェクトなしを含まない）のそれぞれで、合う記録だけを返すこと
  - コミット: 期間の記録の読み込みに絞り込みを追加

## 2. 過去の記録の画面

- [x] 2.1 `components/time-entries/EntryFilterPicker.tsx` を作り、`lib/messages.ts` に文言を足す（design「プルダウン」）
  - 文言: 「すべて」「クライアントなし」「（すべて）」の形、ボタンの名前、`filteredEmpty`
  - `EntryFilterPicker.test.tsx` でテストすること:
    - 選択肢の並び・見出し（group の名前）
    - 見出しが選べないこと
    - 矢印キーで見出しを飛ばすこと
    - ボタンの表示（名前・プロジェクトの色のアイコン・`aria-label`）
    - 今の条件が選ばれた表示になること
    - 選んだら月・期間のクエリと絞り込みのクエリの URL に移ること
    - Escape で閉じること
  - コミット: 過去の記録の絞り込みのプルダウンを追加
- [x] 2.2 `EntryHistory` で絞り込みを解釈し、一覧（月・期間）の記録を絞り込んで読む（design「置き場所と引き継ぎ」「一覧の表示」）
  - `HistoryContent` から `PeriodControls` の子要素としてプルダウンを出す。期間の誤りのときも出す。
  - 絞り込んで記録がないときは `filteredEmpty` を出す。
  - 週のときは絞り込みを使わない。
  - `HistoryContent.test.tsx` でテストすること（`EntryHistory` は DB を読むサーバー部品で Vitest では描けないため、URL の解釈は 1.2 の `filter.test.ts`、記録の絞り込みは 1.3 の `repository.test.ts` で確かめる）:
    - プルダウンの表示
    - 絞り込んだ一覧と日ごとの合計時間
    - 記録がないときの文言
    - URL の正しくない絞り込みが「すべて」になること
    - 週のカレンダーにはプルダウンを出さず、絞り込まないこと
  - コミット: 過去の記録の一覧を絞り込めるようにする
- [x] 2.3 `PeriodControls` に `extraQuery` を足し、移動しても絞り込みを保つ（design「置き場所と引き継ぎ」）
  - リンクに付けるもの: 「前の月」「次の月」「今月」「月ごとの表示」
  - 期間のフォームには hidden の input で入れる。
  - `PeriodControls.test.tsx` でテストすること:
    - 各リンクとフォームに絞り込みが付くこと
    - 渡さなければ今と同じ（集計ページ）であること
  - コミット: 月・期間を移っても絞り込みを保つ

## 3. CSV

- [ ] 3.1 CSV のリンクとルートに絞り込みを効かせ、ファイル名に絞り込みの名前を付ける（design「CSV」）
  - `app/history/export/route.test.ts`・`HistoryContent.test.tsx` でテストすること:
    - 絞り込んだ記録だけが出ること
    - ファイル名（プロジェクト・クライアント・プロジェクトなし・絞り込みなし）
    - CSV のリンクに絞り込みが付くこと
    - 週の CSV のリンクは今のままであること
  - コミット: 絞り込んだ記録を CSV に出す

## 4. ドキュメント

- [ ] 4.1 README の「使い方」の過去の記録の説明に、次を書く
  - 絞り込みのプルダウン（選択肢と、月・期間を移っても保つこと、カレンダーでは外れること）
  - 絞り込んだ CSV とファイル名
  - コミット: README に過去の記録の絞り込みの説明を追加

## 5. 確認

- [ ] 5.1 `npm run format` / `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` がすべて成功することを確かめる。フォーマットで差分が出たら、機能変更とは別のコミットにする
- [ ] 5.2 クライアントとプロジェクトのある DB（普段使いの DB のコピーなど）で、`npm run build` したアプリを普段使いのアプリと重ならないポートで開き、spec のシナリオを確認する
  - 各条件での絞り込みと日ごとの合計時間
  - プルダウンのまとまりとキーボード操作
  - 再読み込み・月の移動・期間の指定・「月ごとの表示」で絞り込みが保たれること
  - カレンダーへの切り替えで外れること
  - 絞り込んだ CSV の中身とファイル名
  - ライト・ダークの見た目と狭い画面での折り返し
- [ ] 5.3 README.md の更新が要るかを確かめる（4.1 のほかに直すところがないか）
- [ ] 5.4 一時的な worktree で change をアーカイブし、`openspec validate --all --strict` が通ることを確認する。そのあと PR を作成し、CI のチェックがすべて成功することを確認する

## Workflow follow-up

- 実装は main から切った新しいブランチ（`filter-history-entries`）で行う
- マージ後に普段使いを更新する前に、`npm run local:backup` でバックアップを取る
- PR のレビューで spec と実装の整合を確かめ、tasks.md がすべて完了してから `archive` ラベルを付ける
