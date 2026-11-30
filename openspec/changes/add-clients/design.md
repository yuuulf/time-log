# Design

## Context

- プロジェクトは `projects` テーブルの `client_name`（文字、既定は空）でクライアント名を持ち、`ProjectFields` の文字の入力欄で入力している（`lib/projects/validation.ts` で 100 文字以内のチェック）。クライアント名を使っているのは `lib/projects/`・`components/projects/`・`lib/messages.ts` だけで、記録・集計・CSV では使っていない
- プロジェクトの画面は、一覧（`ProjectsContent` + `ProjectItem`）・登録（`ProjectForm` + `ProjectFields`）・詳細でその場の編集（`ProjectDetail`）・アーカイブ済み（`ArchivedProjectsContent`）で構成され、サーバー部品の `*View` が DB を読み、Server Actions（`lib/projects/actions.ts`）で保存して `refresh()` する
- DB は SQLite（better-sqlite3 + Drizzle）。マイグレーションは `npm run db:generate` で `drizzle/` に作り、アプリの接続時に自動で適用する。外部キーは有効（`foreign_keys = ON`）
- プロジェクトの選択には、入力欄と同じ見た目の独自のプルダウン（`ProjectPicker`、WAI-ARIA の listbox、`usePopover` を使う）がある

## Goals / Non-Goals

**Goals:**

- クライアントの画面をプロジェクトの画面と同じ作り（View / Content / Item / Form / Detail、actions / repository / validation）で作り、読む人が対応をたどれるようにする
- 既存の `client_name` のデータを失わずにクライアントへ移す
- クライアントの削除と、プロジェクトに紐づけるクライアントの存在を、アプリのチェックと DB の外部キーの両方で守る

**Non-Goals:**

- プロジェクトとクライアントの画面の部品を 1 つの汎用部品にまとめること（`ProjectItem` や `ProjectDetail` の共通化はしない）
- `ProjectPicker` を作り直すこと

## Decisions

### テーブル: `clients` を追加し、`projects.client_id` で紐づける

- `clients`: `id`・`name`（一意インデックス）・`note`（備考、既定は空）・`created_at`・`updated_at`・`archived_at`（null ならアーカイブしていない）。`projects` と同じ形にする
- `projects.client_id`: `clients.id` への外部キー、null 可（クライアントなし）、`onDelete: "restrict"`。`projects_client_id_idx` を張る（詳細画面の紐づいたプロジェクトの取得と、削除時の件数の確認に使う）
- `projects.client_name` は削除する
- 代案: `client_name` を残して表示用に使い続ける → 名前の変更が反映されず二重管理になるため採らない

### マイグレーション: 2 回に分け、1 回目にデータの移し替えを書き足す

- `0003_add_clients`: `clients` の作成と `projects.client_id` の追加。生成した SQL の後に、データの移し替え（下記）を手で書き足す（`--> statement-breakpoint` で区切る）
- `0004_drop_project_client_name`: プロジェクトのコードを `client_id` に切り替えた後に、`client_name` を削除する
- 2 回に分けるのは、各コミットでテストと型チェックが通る状態を保つため（`client_name` を先に消すと、プロジェクトのコードを切り替えるまでの間が壊れる）。利用者には同じ更新でまとめて適用される

データの移し替えの SQL:

1. `INSERT INTO clients (name, note, created_at, updated_at) SELECT trim(client_name), '', min(created_at), min(created_at) FROM projects WHERE trim(client_name) <> '' GROUP BY trim(client_name) ORDER BY min(id)` — 最初にそのクライアント名を使ったプロジェクトの順に作り、一覧の「登録した順」がプロジェクトの登録順に沿うようにする
2. `UPDATE projects SET client_id = (SELECT id FROM clients WHERE clients.name = trim(projects.client_name)) WHERE trim(client_name) <> ''`

- 生成された SQL が `projects` を作り直す形（`__new_projects` への詰め替え）になった場合も、`client_id` と既存の列がそのまま詰め替えられることを確かめる。SQLite の `DROP COLUMN` は better-sqlite3 に同梱の SQLite（3.35 以降）で使える
- 代案: アプリの起動時に TypeScript でデータを移す → マイグレーションの外で一度だけ動かす管理が要るため採らない

### データの読み出し: プロジェクトはクライアントと結合して読む

- `listProjects` は `clients` を left join し、各プロジェクトに `client: { id, name } | null` を付けて返す（一覧・アーカイブ済みの一覧で使う）。`getProject` も同じ形にし、詳細画面でアーカイブしたクライアントの名前を出せるようにする
- `components/projects/types.ts` の `ProjectData` の `clientName` を `client: { id, name } | null` に置き換える
- 選択肢は `lib/clients/repository.ts` の `listClients(db, { archived: false })` で読み、登録画面・詳細画面の View からプロジェクトのフォームに渡す。登録画面（`app/projects/new/page.tsx`）は今は DB を読まないので、`<Suspense>` の中で選択肢を読むサーバー部品（`ProjectFormView`）を挟む
- クライアントの詳細の紐づいたプロジェクトは `listProjectsOfClient(db, clientId)`（アーカイブを含む、id 順、`{ id, name }`）で読む

### 入力のチェック: `clientId` を受け取り、サーバーで存在を確かめる

- フォームでは選んだクライアントの id を `clientId`（空ならクライアントなし）として送る。`validateProjectInput` は `clientName` の代わりに `clientId` を読み、空なら null、正の整数ならその id、それ以外は誤りにする（既存の `parseProjectId` と同じ規則。共通の id の読み取りに寄せる）
- `createProjectAction` は、`clientId` があれば `getClient` で読み、見つからない・アーカイブ済みなら `errors.clientId` を返す
- `updateProjectAction` は、見つからないとき、またはアーカイブ済みで今の `client_id` と違うときに `errors.clientId` を返す（今紐づいているアーカイブしたクライアントのままほかの項目を保存できるようにするため）
- 確かめてから保存するまでに削除された場合は外部キーの違反（`SQLITE_CONSTRAINT_FOREIGNKEY`）になるので、`save()` で受けて同じ `errors.clientId` を返す

### クライアントの機能は `lib/clients/` にプロジェクトと同じ分け方で置く

- `validation.ts`（`validateClientInput`: 名前は必須・100 文字以内、備考は 1000 文字以内、前後の空白を除く）、`repository.ts`（`listClients`・`getClient`・`findClientByName`・`createClient`・`updateClient`・`setClientArchived`・`deleteClient`）、`actions.ts`（作成・編集・削除・アーカイブ・解除）
- `deleteClient` はトランザクションで紐づいたプロジェクトの件数を数え、1 件以上なら `"in-use"` を返す（DB の restrict でも守る）
- 名前の重複は作成・編集の前に確かめ、一意インデックスの違反でも同じ文言を返す（`lib/projects/actions.ts` の `isUniqueViolation` と同じ扱い）

### 画面: `app/clients/` と `components/clients/` をプロジェクトに合わせて作る

- `app/clients/page.tsx`・`new/page.tsx`・`[id]/page.tsx`・`archived/page.tsx`
- `components/clients/`: `ClientsView` / `ClientsContent` / `ClientItem`（名前のリンクと「その他の操作」）/ `ClientFields`（クライアント名・備考、`BackLink`）/ `ClientForm` / `ClientDetailView` / `ClientDetail`（その場の編集と紐づいたプロジェクトの一覧）/ `ArchivedClientsView` / `ArchivedClientsContent` / `types.ts`
- その場の編集（blur・Enter・Escape で保存・取り消し）は `ProjectDetail` と同じ振る舞いにする。共通のフックへの切り出しはしない（プロジェクトの色の即時保存などの違いがあり、この変更でプロジェクト側を作り直す範囲を広げないため）
- 紐づいたプロジェクトは `<ul>` に名前のリンク（`/projects/[id]`）だけを並べる。入力欄は置かない
- サイドバー（`SidebarNav` の `pages`）に `{ href: "/clients", label: messages.clients.title }` を「プロジェクト」の後に加える。`/clients/...` では既存の前方一致の判定で「クライアント」が選ばれた表示になる

### 登録画面の入力のリセット

- `cacheComponents: true` では、ページを移っても前のページは React の `<Activity>` で隠して残され、state も残る（`node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`）。そのため、作成して一覧に戻ったあと「新規作成」を開くと、前回の入力が残ってしまう
- クライアント・プロジェクトの登録画面では、作成できたときに、一覧へ移る前に入力の state を初期値に戻す（ドキュメントの「Resetting form state on submit」の形）。入力エラーのときは今までどおり値を残す
- 作成せずに一覧へ戻った書きかけの入力は、`<Activity>` の既定どおり残す（spec に定めがなく、書きかけを失わないほうがよいため）
- 代案: `useRouter().bfcacheId` を key にして画面ごと作り直す → ドキュメントで移行用とされており、作成の成功時だけ戻せば足りるため採らない

### プロジェクトのクライアントの選択: `ClientPicker` を作る

- `components/clients/ClientPicker.tsx` を、`ProjectPicker` と同じ listbox の作り（`usePopover`・`nextIndex`、入力欄と同じ見た目の `field` の見た目、`fieldFocusVisibleClassName`）で、アイコンなしで作る。選択肢は「クライアントなし」とアーカイブしていないクライアント。今の値が選択肢にない（アーカイブしたクライアント）ときは、ボタンにその名前を出し、どの選択肢も選ばれている表示にしない
- 登録画面のフォームでは、選んだ値を `<input type="hidden" name="clientId">` で送る
- 代案: ネイティブの `<select>` → 選択肢にないアーカイブ済みのクライアントを「表示するが選べない」形にしにくく、`ProjectPicker` と見た目もそろわないため採らない
- 代案: `ProjectPicker` と共通の汎用 listbox を `components/ui/` に切り出す → `ProjectPicker` の作り直しになり範囲が広がるため、この変更ではしない

### 文言

- `messages.clients` を追加する（タイトル「クライアント」、見出し「クライアントの一覧」「クライアントの作成」「アーカイブ済みのクライアント」、項目「クライアント名」「備考」、「紐づいているプロジェクト」、空・読み込み中・見つからない・アーカイブ済み・削除の確認、エラー）
- `messages.projects` の `clientName`・`clientNamePlaceholder`・`errors.clientNameTooLong` を削除し、`client`（「クライアント」）・`noClient`（「クライアントなし」）・`clientButton`（読み上げ用の名前）・`errors.clientUnavailable`（「選んだクライアントが見つかりません。ページを読み込み直してください。」）を加える

### テスト

- `lib/clients/*.test.ts`: 入力チェック、リポジトリ（一覧の順・アーカイブ・削除の禁止・紐づいたプロジェクト）、actions（重複・見つからない・削除できない）
- `lib/projects/*.test.ts`: `clientId` の読み取り、クライアント付きの一覧・詳細、アーカイブ・削除済みのクライアントを選んだときの誤り、今のアーカイブ済みクライアントのままの保存
- マイグレーション: `lib/db/migrations.test.ts` で、インメモリの DB に `0000`〜`0002` の SQL を流してクライアント名付きのプロジェクトを入れ、`0003` を流してクライアントの作成と紐づけを確かめる（`0004` の追加後は、`0004` の後もプロジェクトと紐づけが残ることも確かめる）
- 部品: `components/clients/*.test.tsx`、`ClientPicker.test.tsx`、`ProjectFields`・`ProjectForm`・`ProjectDetail`・`ProjectItem` の既存のテストの書き換え、`SidebarNav.test.tsx`

## Risks / Trade-offs

- [普段使いの DB でマイグレーションが失敗し、プロジェクトのクライアント名が失われる] → マイグレーションはトランザクションで適用される（失敗すれば元のまま）。移し替えをテストで確かめ、README の手順どおり `npm run local:backup` を取ってから `local:update` する旨を tasks の確認に入れる
- [`ProjectDetail` と `ClientDetail`、`ProjectPicker` と `ClientPicker` に似たコードが並ぶ] → この変更では振る舞いをそろえることを優先し、共通化は別の change で扱う
- [ロールバック] → `client_name` を消すため、前の版に戻すときはバックアップからの復元になる。`local:update` の前のバックアップで戻せる

## Migration Plan

1. `npm run local:backup` で普段使いの記録のバックアップを取る
2. マージ後に `npm run local:update` で更新する。アプリの初回の接続時に `0003_add_clients`・`0004_drop_project_client_name` が適用され、既存のクライアント名がクライアントに移る
3. 問題があれば、前の版に戻してバックアップから DB を戻す
