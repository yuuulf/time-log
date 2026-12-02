# Design

## Context

- 「過去の記録」ページは、Next.js から受け取る `searchParams`（同じ名前が複数あれば配列）を `resolveHistoryQuery`・`resolveEntryFilter` に渡す。どちらも中の `first()` で、配列なら最初の値を使う。
- CSV のルート（`app/history/export/route.ts`）は、`Object.fromEntries(request.nextUrl.searchParams)` で同じ関数に渡している。`Object.fromEntries` は同じ名前のクエリを後の値で上書きするので、最後の値が使われる。
- CSV の各値は `lib/time-entries/csv.ts` の `escapeField` で、RFC 4180 に従ってダブルクォートで囲む。
- ファイル名は `filename*=UTF-8''${encodeURIComponent(filename)}` で渡している。`encodeURIComponent` は `!` `'` `(` `)` `*` をエンコードしない。RFC 5987 の `attr-char` に入るのは `!` だけで、`'` `(` `)` `*` は `%` で書く必要がある。

## Goals / Non-Goals

**Goals:**

- ページと CSV が、同じ関数・同じ値でクエリを解釈する。

**Non-Goals:**

- `resolveHistoryQuery`・`resolveEntryFilter` の引数の型を変えること。

## Decisions

### クエリ: ルートで同じ名前のクエリを配列にして渡す

- ルートで `searchParams` を、ページと同じ形（同じ名前が複数あれば配列、1 つなら文字列）の `HistorySearchParams` に直して渡す。最初の値を選ぶのは、今までどおり `first()` に任せる。
- 直す関数 `toHistorySearchParams(searchParams: URLSearchParams): HistorySearchParams` は `lib/time-entries/history.ts` に置き、`history.test.ts` でテストする。ルートのファイルからは `GET` 以外を export しない（Next.js のルートの決まり）ため、ルートには置かない。
- 代案: `searchParams.get()`（最初の値）で文字列だけの Record を作る。結果は同じだが、「最初の値を選ぶ」決まりがページ（`first()`）とルートの 2 か所に分かれるため採らない。

### 数式になる値: 文字列の列だけ、先頭に `'` を付ける

- `csv.ts` に、`=` `+` `-` `@`・タブ・CR で始まる値の先頭に `'` を付ける関数を置き、`toRow` でタスク名・プロジェクト・クライアントの 3 列にだけ使う。そのあと今までどおり `escapeField` を通す。
- OWASP の「CSV Injection」の対策（先頭に `'` を付ける）に合わせる。
- 代案 1: 値を必ずダブルクォートで囲む。表計算ソフトは囲んだ値も数式として扱うため、対策にならない。
- 代案 2: 先頭の記号を消す・別の文字に置き換える。タスク名が変わってしまい、元の値に戻せないため採らない。
- 代案 3: すべての列に使う。日付・時刻・作業時間はアプリが作る値で、先頭が記号になることはない。作業時間が `-` で始まることもない（終了時刻は開始時刻より後）。列ごとに分けて、数字の列は数字のまま表計算ソフトに読ませる。

### ファイル名: `encodeURIComponent` のあとに `'` `(` `)` `*` を `%` で書く

- ルートのファイルの中に `encodeRfc5987(value)` を置く（export しない）。`encodeURIComponent` の結果の `'` `(` `)` `*` を、`%27` `%28` `%29` `%2A` に置き換える。
- テストは `route.test.ts` で、`Content-Disposition` のヘッダーを見て行う。
- 代案: 新しい依存パッケージ（`content-disposition` など）を入れる。置き換えは 1 行で済み、依存を増やすほどではないため採らない。

### テスト

- `history.test.ts`: `toHistorySearchParams` で、1 つの値は文字列、複数の値は順を保った配列になること。
- `csv.test.ts`: 6 つの記号で始まる値に `'` が付くこと、途中の記号には付かないこと、`'` を付けた値がカンマを含むとダブルクォートで囲むこと、日付・時刻・作業時間の列は変わらないこと。
- `route.test.ts`:
  - `?month=2026-11&month=2026-10` で 11 月の記録とファイル名になること。
  - `project` が 2 つのとき、最初のプロジェクトで絞り込み、ファイル名もそのプロジェクトになること。
  - 括弧などを含むプロジェクト名で、`filename*` に `%28` `%29` `%27` `%2A` が入ること。

## Risks / Trade-offs

- **[`'` が見える]**
  - 表計算ソフトによっては、CSV を開いたときに先頭の `'` がそのまま見える。CSV を別のツールに取り込むときも、`'` 付きの値になる。
  - `-` で始まるタスク名（「-確認」など）にも付く。数式として扱われ表示が崩れるのを防ぐほうを優先する。README に書いて知らせる。
