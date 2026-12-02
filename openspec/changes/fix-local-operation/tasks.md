# Tasks

## 1. 書きかけのファイルを残さない

- [x] 1.1 `scripts/local/backup.mjs` で、とる前に `backups/` の `timelog-*.db.tmp` をすべて消し、とる途中で失敗したらその回の `.tmp` を消して例外を投げ直す（design「バックアップの一時ファイル: 失敗したら消し、前の分も消す」）
  - `backup.test.ts` でテストすること: 壊れた DB を渡して失敗したときに `.tmp` が残らず前のバックアップが残ること、前の日の `.tmp` が消えること
  - コミット: バックアップの書きかけのファイルを残さない
- [x] 1.2 `scripts/local/common.mjs` の `copyDatabase` を、`${to}.tmp` に写してから名前を変える形にし、失敗したら `.tmp` を消す（design「導入の記録のコピー: 一時ファイルに写してから名前を変える」）
  - 隣に `common.test.ts` を作り、テストすること: 写せること、前に残った `.tmp` があっても写せること、壊れた DB を渡して失敗したときに `to` も `.tmp` も残らないこと
  - コミット: 導入で記録を写し終えてから置く

## 2. 更新

- [x] 2.1 `scripts/local/backup.mjs` の `backup` に `name` を足し、記録を戻す `restoreBackup` を作る（design「更新前の記録: 毎日のバックアップとは別のファイルにする」「応答しないとき: 止めて、記録と版を戻す」）
  - `backup.test.ts` でテストすること: `name` の名前で作り、3 日分の数に数えないこと。`restoreBackup` が `-wal`・`-shm` を消して記録を置き換えること
  - コミット: 更新前の記録を写す・戻す処理を追加
- [x] 2.2 `common.mjs` の `checkoutLatest` を `fetchLatest`・`switchToLatest` に分け、`registerAgents` の待ち方を `stopAgent` に切り出す。`update.mjs` を、取得 → 止める → 更新前の記録 → 切り替えとビルド → 起動して確かめる、の順にし、失敗したときの戻し方を design のとおりにする（design「更新の順番」「応答しないとき」）
  - `update.test.ts` でテストすること:
    - 成功したときのコマンドの順番と、更新前の記録を `timelog-before-update.db` に写すこと
    - 取得に失敗したら、アプリを止めずビルドもせずに失敗すること
    - ビルドに失敗したら、記録は戻さず、版を戻してビルドし直し、登録し直して 1 で終わること
    - 応答しなければ、止めて記録と版を戻し、ビルドし直して登録し直し、1 で終わること
    - 戻しても応答しなければ、ログの場所を伝えて失敗すること
    - 更新前の記録を写せなければ、登録し直してから失敗すること
  - `install.test.ts` が今までどおり通ること（導入の順番は変えない）
  - コミット: 普段使いの更新でアプリを止めてからビルドし、応答しなければ戻す

## 3. README

- [ ] 3.1 README.md の「更新」を、止めてからビルドすること（更新の間は開けないこと）、更新前の記録（`backups/timelog-before-update.db`）、取得に失敗したとき・応答しないときの動きに合わせて書き直す
  - 確認: README の「更新」を読み、spec「普段使いのアプリの更新」と食い違わないこと
  - コミット: README の普段使いの更新の説明を更新

## 4. 確認

- [ ] 4.1 `npm run format` / `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` がすべて成功することを確かめる。フォーマットで差分が出たら、機能変更とは別のコミットにする
- [ ] 4.2 ユーザーの了承を得てから、普段使いの環境で `npm run local:update -- --branch fix-local-operation` を実行し、確かめる
  - 更新の間は http://127.0.0.1:3100 が開けず、終わると開けること
  - 記録がそのまま残っていること
  - `backups/timelog-before-update.db` ができていること
  - 確かめたあと、PR がマージされるまで普段使いはこのブランチの版で動くことを伝える
- [ ] 4.3 README.md の更新がほかに要らないかを確かめる
- [ ] 4.4 一時的な worktree で change をアーカイブし、`openspec validate --all --strict` が通ることを確認する。そのあと PR を作成し、CI のチェックがすべて成功することを確認する
