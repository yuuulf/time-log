# Design

## Context

- プロジェクト名は `projects_name_idx`（`name` の一意インデックス）でアプリ全体で一意にしている。`lib/projects/actions.ts` は `findProjectByName(db, name)` で重複を確かめ、一意インデックスの違反も同じ文言（`errors.nameTaken`）にしている
- 記録に付けるプロジェクトは `EntryProject`（`id`・`name`・`color`）。`lib/time-entries/repository.ts` が `projects` を left join して読み、記録の一覧・記録中の枠・サイドバー・集計（`lib/summary/summarize.ts`）・CSV（`lib/time-entries/csv.ts`）で使う
- プロジェクトを選ぶプルダウンは `components/projects/ProjectPicker.tsx` の 1 つだけで、`StartStopForm`（記録の開始）・`EntryItem`（記録の一覧）・`TimelineEntryEditor`（今日のタイムライン・週のカレンダーの追加と修正）が使う。選択肢は `TimeTracker`・`EntryHistory` が `listProjects(db, { archived: false })` から作って渡している。`listProjects` は紐づいたクライアント（`client: { id, name } | null`）も返す
- SQLite の一意インデックスでは NULL どうしは重複とみなされない

## Goals / Non-Goals

**Goals:**

- 名前の重複の判定を「同じクライアント（クライアントなしを 1 つとみなす）」にし、アプリのチェックと DB の一意インデックスの両方で守る
- プロジェクトを選ぶ場所を `ProjectPicker` 1 か所の変更でそろえる

**Non-Goals:**

- 記録の表示（一覧・記録中の枠・サイドバー・帯）やプルダウンのボタンにクライアント名を出すこと

## Decisions

### 一意インデックス: クライアント（なしは 0）と名前の組にする

- `projects_name_idx` を消し、`projects_client_name_idx` を「クライアントの id（なしは 0）」と `name` の組の式に張る。`clients.id` は 1 から始まるので 0 と重ならない
- 式は `ifnull(client_id, 0)` ではなく `(CASE WHEN client_id IS NULL THEN 0 ELSE client_id END)` で書く。drizzle-kit がインデックスの式をカンマで区切って壊れた SQL を出すため（実装中に分かった）
- `npm run db:generate` で `0005` のマイグレーションを作る。今のデータは名前の一意性を満たしているので、新しいインデックスも必ず満たす（データの移し替えは要らない）
- 代案: `(client_id, name)` の普通の一意インデックス → クライアントなし（NULL）どうしの重複を DB で防げないため採らない

### 重複の判定: クライアントを渡して探す

- `findProjectByName(db, name)` を `findProjectByName(db, name, clientId)` に変え、`clientId` が null なら `client_id IS NULL`、それ以外は `client_id = clientId` で探す（アーカイブしたプロジェクトも含む）
- `createProjectAction` は入力のクライアントで探す。`updateProjectAction` は保存するクライアントで探し、見つかったものが編集中のプロジェクトでなければ `nameTaken` を返す（クライアントだけを変えた場合も、移る先に同じ名前があれば保存しない）
- 文言は今の「同じ名前のプロジェクトがあります。」のままにする（spec の「同じ名前のプロジェクトがある旨」に合い、クライアントなしの場合にも読める）

### 記録のプロジェクトにクライアントを付ける

- `EntryProject` に `client: { id: number; name: string } | null` を加え、`lib/time-entries/repository.ts` の記録の読み込みで `clients` も left join して付ける
- プルダウンの選択肢（`TimeTracker`・`EntryHistory`）も `listProjects` の `client` をそのまま渡す。これで選択肢・今の値・集計・CSV が同じ型になる
- 代案: プルダウンの選択肢だけに別の型を作る → 集計と CSV にもクライアントが要り、型が分かれて変換が増えるため採らない

### プルダウンのまとまり: `ProjectPicker` の中で並べ直す

- `ProjectPicker` は受け取った `projects`（登録順）を、クライアントなし → クライアントの id の順（＝登録順）にまとめ直して表示する。まとまりの中は受け取った順のまま
- listbox の中に、クライアントなしのプロジェクトは今までどおり option として、クライアントごとのまとまりは `role="group"` と `aria-labelledby` で見出し（`role="presentation"` の文字）を指す形で置く（WAI-ARIA の listbox のグループの形）。見出しは option ではないので、選べず、フォーカスも当たらない
- キーボードの移動・今の項目の判定は、見出しを除いた option の並び（「プロジェクトなし」→ クライアントなし → クライアントごと）の index で行う。`optionRefs` もこの並びで持つ
- 見出しの見た目は小さい文字のくすんだ色（`text-xs text-muted`）にし、選択肢と区別する。色は `@theme` のトークンを使う
- 選べるプロジェクトのないクライアントは、渡される `projects` に含まれないので見出しも出ない（アーカイブしたプロジェクトは呼ぶ側で除いている）
- 代案: 呼ぶ側でまとめた形（グループの配列）を渡す → 呼ぶ場所が 3 つあり、並べ方を 1 か所にまとめるため `ProjectPicker` の中で行う

### 集計の表示

- `summarize` は今までどおりプロジェクトの id でまとめる（同じ名前でもクライアントが違えば別の行になる）。`ProjectTotal.project` に `client` が付いてくる
- `SummaryContent` の `ProjectTable` で、名前の後ろにクライアント名を `text-muted` の小さい文字で並べる（プロジェクトの一覧の行と同じ見せ方）。印刷でも同じ要素が出る

### CSV

- `messages.history.csv.columns` に「クライアント」を加え、`toRow` で `entry.project?.client?.name ?? ""` を最後の列に出す。`CsvEntry.project` の型を `{ name: string; client: { name: string } | null } | null` にする

### テスト

- `lib/projects/repository.test.ts`・`actions.test.ts`: 別のクライアントなら同じ名前で作れる、同じクライアント・クライアントなしどうしでは作れない、クライアントを変えた先に同じ名前があれば保存できない、DB の一意インデックスでもクライアントなしどうしの重複を防ぐ
- `lib/db/migrations.test.ts`: `0005` の後に、別のクライアントでの同じ名前は入り、同じクライアント・クライアントなしどうしの同じ名前は入らない
- `lib/time-entries/repository.test.ts`: 記録のプロジェクトにクライアントが付く
- `components/projects/ProjectPicker.test.tsx`: 並び、見出しが option でないこと、矢印キーで見出しを飛ばすこと、グループの名前（`aria-labelledby`）、今の値が選ばれていること
- `components/summary/SummaryContent.test.tsx`・`lib/summary/summarize.test.ts`: 同じ名前の別クライアントのプロジェクトが別の行になり、クライアント名が出る
- `lib/time-entries/csv.test.ts`・`app/history/export/route.test.ts`: 列名とクライアントの列
- `EntryProject` を作っている既存のテストのデータに `client: null` を加える

## Risks / Trade-offs

- [`EntryProject` に `client` を足すことで、記録を扱うテストのデータを広く直すことになる] → 型のエラーで漏れなく見つかる。機能を変えるコミットとは分けず、型を変えるタスクの中で直す
- [プルダウンのボタンはプロジェクト名だけなので、同じ名前のプロジェクトを選んだあと、どちらを選んだかがボタンでは分からない] → 依頼の範囲（クライアントは選択肢での表示のみ）に合わせて今回は変えない。開くと今の項目がクライアントの見出しの下で選ばれた表示になる
- [ロールバック] → `0005` はインデックスの付け替えだけなので、前の版に戻すときは、別のクライアントで同じ名前のプロジェクトがなければそのまま戻せる。あればバックアップから戻す
