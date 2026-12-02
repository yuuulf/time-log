# Design

## Context

- `update.mjs` は今、次の順に進める。
  1. バックアップ
  2. `checkoutLatest`（fetch と checkout）
  3. `build`（`npm ci` と `npm run build`）
  4. `registerAgents`（launchd の設定を書き直し、登録し直す。アプリもここで起動し直す）
  5. `waitForApp`
- 2・3 で失敗すると、更新前の版に `reset --hard` してビルドし直し、`launchctl kickstart -k` で起動し直す。この間ずっと、アプリは同じフォルダで動いている。5 で応答しなければ、例外を投げて終わる。
- DB の構造の変更（drizzle の `migrate`）は `lib/db/client.ts` の `createDb` で、最初に `getDb()` が呼ばれたときに当たる。`waitForApp` は `/` を開き、トップページが記録を読むので、ここで当たる。drizzle の better-sqlite3 の migrate は、未適用の分をまとめて 1 つのトランザクションで当てる。失敗すれば DB は変わらず、ページは 500 を返し続ける。
- `registerAgents` は、アプリとバックアップの 2 つを登録し直す。バックアップは `RunAtLoad` なので、登録し直すとその日のバックアップ（`timelog-YYYY-MM-DD.db`）をとり直す。
- `backup.mjs` は `timelog-YYYY-MM-DD.db.tmp` に書いてから名前を変える。とる前に同じ日の `.tmp` を消すが、失敗したときと、前の日の `.tmp` は消さない。
- `copyDatabase`（導入で開発用の記録を写す）は、写す先（`timelog.db`）に直接書く。

## Goals / Non-Goals

**Goals:**

- 更新で失敗しても、アプリが更新前の版と記録で動いている状態に戻る。
- コマンドの順番を、今までどおり偽の `run` を渡すテストで確かめられる。

**Non-Goals:**

- 戻すためのビルドも失敗したときに、さらに自動で直すこと（今までどおり、失敗を伝えて止める）。
- DB の構造の変更をアプリの起動時に当てるよう、アプリ本体（`instrumentation.ts` など）を変えること。

## Decisions

### 更新の順番: 取得 → 止める → 更新前の記録 → 切り替えとビルド → 起動して確かめる

- `common.mjs` の `checkoutLatest` を、`fetchLatest`（`git fetch origin`）と `switchToLatest`（`git checkout -B <branch> origin/<branch>`）に分ける。導入は今までどおり両方を続けて呼ぶ（`checkoutLatest` は残す）。
- 更新は、アプリを動かしたまま `fetchLatest` する。失敗したら例外を投げて終わる。アプリには触らず、ビルドもし直さない。
- `previous`（更新前の commit）は、`fetchLatest` のあと、止める前に読む。
- 止めるときは、アプリの登録だけを外す（`launchctl bootout gui/<uid>/local.timelog.app`）。外し終わるまで待つ処理は、`registerAgents` の中のものを `stopAgent({ run, uid, label, sleep })` として切り出し、両方で使う。
  - `kickstart -k` ではなく `bootout` を使う。`KeepAlive` のアプリは、止めてもすぐに起動し直されるため。
- 代案: アプリを動かしたまま別のフォルダでビルドして切り替える。止まる時間は短いが、フォルダを 2 つ持つことになり、launchd の設定（`WorkingDirectory`）やバックアップのスクリプトの置き場所も変わるため採らない（確認で、止めてからビルドする方式に決めた）。

### 更新前の記録: 毎日のバックアップとは別のファイルにする

- アプリを止めてから、`backup({ database, backupsDir, name: "timelog-before-update.db" })` で写す。`backup` に、ファイル名を指定する `name` を足す（既定は今までどおり日付の名前）。この名前は日付の名前の形ではないので、3 日分を残す処理で消されない。
- アプリを止めてから写すので、写したあとに記録が変わることはない。戻しても、つけた記録は失われない。
- 写すのに失敗したら、`registerAgents` でアプリを起動し直してから例外を投げる。
- 代案: 今までどおり、その日の毎日のバックアップを使う。`registerAgents` で登録し直すとバックアップがその日の分をとり直すので、新しい版で構造を変えたあとの記録で上書きされ、戻せなくなる。そのため採らない。

### 応答しないとき: 止めて、記録と版を戻す

- `registerAgents` のあと `waitForApp` が false なら、次の順に戻す。
  1. `stopAgent` でアプリを止める。
  2. 更新前の記録があれば、`restoreBackup({ from, database })` で戻す。
  3. `reset --hard <previous>`、`build`。
  4. `registerAgents`、`waitForApp`。
- 終了コードは 1 にする。戻したあとも応答しなければ、ログの場所を伝えて例外を投げる。
- `restoreBackup` は `backup.mjs` に置く。`timelog.db-wal`・`timelog.db-shm` を消してから、`timelog.db.tmp` に写して名前を変える。アプリを止めたあとでも WAL が残っていることがあり、残すと新しい版の書き込みが混ざるため。
  - README の「バックアップから戻すとき」の手順と同じ考え方にする。
- 更新前の記録がない（もともと記録がなかった）ときは、戻すものがないので記録はそのままにする。
- ビルドの失敗で戻すとき（新しい版を起動していないとき）は、記録は戻さない。起動は `kickstart -k` ではなく `registerAgents` にする。アプリの登録を外しているため。

### 導入の記録のコピー: 一時ファイルに写してから名前を変える

- `copyDatabase(from, to)` は、`${to}.tmp` を消してから、そこへ `db.backup` で写し、`rename` で `to` にする。失敗したら `${to}.tmp` を消して例外を投げる。
- 途中で止まっても `to` はできないので、次の導入で「記録がまだない」として写し直す。

### バックアップの一時ファイル: 失敗したら消し、前の分も消す

- `backup` は、とる前に `backups/` の `timelog-*.db.tmp` をすべて消す（前の日の分と、更新前の記録の分を含む）。とる途中で失敗したら、その回の `.tmp` を消して例外を投げ直す。

### テスト

- `backup.test.ts`（本物の一時フォルダ）:
  - 失敗したとき（壊れた DB を渡す）に `.tmp` が残らず、前のバックアップが残ること。
  - 前の日の `.tmp` が消えること。
  - `name` を指定すると、その名前で作り、3 日分の数に数えないこと。
  - `restoreBackup` が WAL・SHM を消して記録を置き換えること。
- `common.test.ts`（新しく作る。本物の一時フォルダ）:
  - `copyDatabase` が写せること。
  - 前に残った `.tmp` があっても写せること。
  - 失敗したときに `to` も `.tmp` も残らないこと。
- `update.test.ts`（偽の `run`）:
  - 成功したときの順番。
  - 取得の失敗（アプリを止めず、ビルドしない）。
  - ビルドの失敗（記録は戻さず、版を戻して登録し直す）。
  - 応答しないとき（止めて、記録と版を戻す）。
  - 戻しても応答しないとき。
  - 更新前の記録を写せないとき（起動し直して止める）。

## Risks / Trade-offs

- **[更新の間は開けない]**
  - 依存のインストールとビルドの間（1〜2 分）、アプリを開けない。
  - 更新は自分でコマンドを実行したときだけ動くので、そのあいだ開かなければよい。README に書く。
- **[応答の確認に時間がかかる]**
  - 新しい版が応答しないと判断するまで、`waitForApp` の 60 秒待つ。そのあと戻すビルドで、もう 1〜2 分かかる。
- **[戻したビルドも失敗する]**
  - 更新前の版のビルドも失敗すると、アプリが止まったままになる。今の作りでも同じ。
  - 例外のメッセージでログの場所を伝え、README の手順（`npm run local:install` のやり直し）で直す。
