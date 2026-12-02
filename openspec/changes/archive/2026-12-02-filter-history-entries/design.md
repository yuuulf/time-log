# Design

## Context

### 今の作り

- 「過去の記録」（`app/history/page.tsx`）:
  - `EntryHistory` が URL のクエリを `resolveHistoryPageQuery` で読み、月（`month`）・期間（`from`・`to`）・週（`week`）を決める。
  - 記録は `listEntriesBetween(db, from, to)` で読む。
  - `HistoryContent` は、一覧のときは `PeriodControls` と `EntryList`、週のときは `WeekControls` と `WeekCalendar` を並べる。
- `PeriodControls` は集計ページ（`/summary`）と共用。
  - 「前の月」「次の月」「今月」「月ごとの表示」のリンクは、`basePath` に `month` だけを付けて作る。
  - 期間の指定は `next/form` の GET フォームで、`from`・`to` だけを送る。
- CSV（`app/history/export/route.ts`）:
  - `resolveHistoryQuery` で月・期間を読み、`listEntriesBetween` の記録を出す。
  - ファイル名は `messages.history.csv.filename(heading)`。
  - リンクは `HistoryContent` の `csvHref` で作る。
- 記録のプロジェクト（`EntryProject`）にはクライアント（`client: { id, name } | null`）が付いている。`listEntriesBetween` は `projects` と `clients` を left join している。
- プロジェクトのプルダウン（`components/projects/ProjectPicker.tsx`）:
  - クライアントごとのまとめ方は `groupProjectsByClient`。
  - 開閉は `usePopover`、矢印キーの移動は `nextIndex`。
- 選択肢の元:
  - `listProjects(db, { archived: false })`: アーカイブしていないプロジェクトを、クライアント付きで返す。アーカイブしたクライアントも付く。
  - `listClientOptions(db)`: アーカイブしていないクライアント。

## Goals / Non-Goals

**Goals:**

- 絞り込みを URL のクエリ 1 か所で表し、一覧と CSV が同じ解釈で同じ記録を出す。
- 絞り込みの条件は DB の問い合わせで効かせる。読み込んだあとに画面で間引かない。
- 集計ページと共用の `PeriodControls` は、集計ページの振る舞いを変えずに絞り込みを引き継げるようにする。

**Non-Goals:**

- 週のカレンダー・集計ページの絞り込み。
- 複数の条件の組み合わせ。

## Decisions

### URL のクエリ: `project` か `client` の 1 つ

| 絞り込み | クエリ |
| --- | --- |
| すべて | なし |
| プロジェクトなし | `project=none` |
| クライアントなし | `client=none` |
| クライアント | `client=<id>` |
| プロジェクト | `project=<id>` |

- `project` と `client` の両方があれば `project` を使う。今の UI では両方が付くことはない。
- 値が `none` でも正の整数でもないとき、またはアーカイブしたもの・存在しないものを指すときは「すべて」にする。
  - 選択肢にない値は選ばれている表示にできないため、表示と記録を食い違わせない。
  - 月の指定が正しくないときに今月にするのと同じ考え方。
- 代案: `filter=project:12` のように 1 つのキーにまとめる。URL が読みにくくなるため採らない。

### 絞り込みの解釈: 純粋な関数にまとめる

新しいモジュール `lib/time-entries/filter.ts` に次を置く。

**型 `EntryFilter`**

```ts
| { kind: "all" }
| { kind: "noProject" }
| { kind: "noClient" }
| { kind: "client"; client: { id: number; name: string } }
| { kind: "project"; project: EntryProject }
```

**関数**

- `filterOptions(projects, clients)`
  - アーカイブしていないプロジェクト・クライアントから選択肢を作る。
  - プロジェクトのまとめ方は `groupProjectsByClient` を使う。
  - 「（クライアント名）（すべて）」は、まとまりのクライアントがアーカイブしていないもの（`clients` にあるもの）にだけ付ける。
- `resolveEntryFilter(params, options)`
  - クエリと選択肢から `EntryFilter` を決める。
  - 選択肢にない値は `{ kind: "all" }` にする。
- `entryFilterQuery(filter)`
  - URL のクエリ（`{ project: "12" }` など。「すべて」なら空）を返す。
  - 画面の移動・CSV のリンク・プルダウンの行き先で共通に使う。
- `entryFilterLabel(filter)`
  - ボタン・選択肢に出す名前（「すべて」「A 社（すべて）」「サイト改修」など）を返す。
- `entryFilterFileName(filter)`
  - CSV のファイル名に付ける名前を返す。「すべて」なら `undefined`。
  - ボタンの名前とは、クライアントの「（すべて）」を付けない点と、プロジェクトにクライアント名を前に付ける点が違うため、関数を分ける（実装中に分けた）。

**置き場所**

- DB に触れないので、ページ・CSV のルート・クライアント部品のどれからも使える。
- `groupProjectsByClient` は今は `components/projects/ProjectPicker.tsx`（`"use client"`）にある。`lib/projects/group.ts` に移し、`ProjectPicker` からも import する。サーバー側（`filterOptions`）から使うため。

### 問い合わせ: `listEntriesBetween` に条件を足す

`listEntriesBetween(db, from, to, filter = { kind: "all" })` の `where` に、絞り込みに応じて次の条件を `and` で足す。

| 絞り込み | 足す条件 |
| --- | --- |
| すべて | なし |
| プロジェクトなし | `time_entries.project_id IS NULL` |
| クライアントなし | `time_entries.project_id IS NOT NULL AND projects.client_id IS NULL` |
| クライアント | `projects.client_id = ?`（アーカイブしたプロジェクトも当たる） |
| プロジェクト | `time_entries.project_id = ?` |

- `projects` は今も left join しているので、join を足す必要はない。
- 代案: 読んでから JavaScript で間引く。期間は最大 366 日で量は多くないが、CSV のルートでも同じ処理が要る。DB で絞るほうが一か所で済むため採らない。

### プルダウン: `EntryFilterPicker` を新しく作る

- `components/time-entries/EntryFilterPicker.tsx`（クライアント部品）。
- 見た目と操作は `ProjectPicker` に合わせる:
  - WAI-ARIA の listbox
  - `role="group"` と見出し
  - 見出しを飛ばす矢印キー
  - Escape・外側で閉じる
- `usePopover`・`nextIndex`・`ProjectIcon` を使い回す。
- ボタン:
  - 今の条件の名前を出す。プロジェクトならその色のアイコンも付ける。
  - `aria-label` は「絞り込み：（名前）」。
- 選んだら、`router.push` で次の URL に移る: `/history?` に表示中の月・期間のクエリ（`month`、または `from`・`to`）と `entryFilterQuery` を付けたもの。
  - 表示中の月・期間のクエリは、サーバー部品から文字列の値として渡す。関数は渡せないため。
- 代案: `ProjectPicker` を汎用の listbox に作り変えて両方で使う。
  - 選択肢の種類（「すべて」「（すべて）」など）が違い、`ProjectPicker` の既存のテストと呼ぶ側への影響が大きい。
  - 今回は部品を分ける。重なる部分は `usePopover` などの既存の部品で減らす。

### 置き場所と引き継ぎ: `PeriodControls` に追加のクエリと子要素を渡す

- `PeriodControls` に省略できる 2 つの props を足す。
  - `extraQuery?: Record<string, string>`
    - 「前の月」「次の月」「今月」「月ごとの表示」のリンクの URL に付ける。
    - 期間のフォームには hidden の input で入れる。
  - `children?: ReactNode`
    - 月の切り替え・期間の入力欄と同じ行（折り返しあり）の最後に置く。
- 集計ページはどちらも渡さないので、振る舞いは変わらない。
- `HistoryContent` は、一覧のとき `extraQuery={entryFilterQuery(filter)}` と `<EntryFilterPicker>` を渡す。
  - 期間の入力に誤りがあるとき（`rangeError`）も渡し、日付を直すあいだも絞り込みを保つ。
- カレンダーへの切り替えの行き先（`historySwitchHrefs`）は今のまま。週のクエリだけなので、絞り込みは自然に外れる。

### 一覧の表示

- 絞り込んでいて記録がないときは、`messages.history.filteredEmpty`（「条件に合う記録はありません。」）を出す。
- 日ごとの合計時間は、`EntryList` が受け取った記録で計算する今の作りのまま。絞り込んだ記録の合計になる。

### CSV

- `csvHref` に `entryFilterQuery(filter)` を足す（週は今のまま）。
- ルートは次のように読む:
  1. `listProjects(db, { archived: false })` と `listClientOptions(db)` から選択肢を作る。
  2. 同じ `resolveEntryFilter` で絞り込みを決め、`listEntriesBetween` に渡す。
- ファイル名は `messages.history.csv.filename(heading, entryFilterFileName(filter))` にする。
  - 名前があれば `記録 ${heading} ${名前}.csv`、なければ今と同じ。
  - プロジェクトの名前は、クライアントがあれば `${client.name} ${project.name}` にする。同じ名前のプロジェクトを見分けるため。
- ファイル名に使えない文字（`/` など）は今と同じく置き換えない。`filename*` で渡し、ブラウザの扱いに任せる。今の期間の見出しと同じ扱い。

## Risks / Trade-offs

- **[一覧とプルダウンのまとめ方が二重になる]**
  - `ProjectPicker` と `EntryFilterPicker` で listbox の描き方が重なる。
  - 対策: まとめ方（`groupProjectsByClient`）と開閉・キー操作（`usePopover`・`nextIndex`）は共有し、描き方だけを分ける。
- **[アーカイブしたクライアントの「（すべて）」を出さない]**
  - クライアントだけをアーカイブしたとき、そのクライアントの記録をまとめて絞り込めなくなる。
  - ユーザーの決定（アーカイブしたものは出さない）に従う。プロジェクトごとには絞り込める。
- **[プロジェクトがすべてアーカイブ済みのクライアント]**
  - まとまり自体が出ないので、「（すべて）」も出ない。
  - `ProjectPicker` の「選べるプロジェクトのないクライアントの見出しは出さない」と同じ。
- **[URL を共有・ブックマークしたあとにアーカイブする]**
  - 絞り込みが「すべて」に変わり、気づかずにすべての記録を見る可能性がある。
  - プルダウンのボタンに「すべて」と出るので、見れば分かる。
