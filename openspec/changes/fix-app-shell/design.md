# Design

## Context

- サイドバーの記録中のタスクは、`app/layout.tsx` の中の `Sidebar` で、Server Component の `RunningTask` がリクエストごとに読む。記録中のファビコンは、`RunningTaskView` が描く `RecordingFavicon` が `<head>` のリンクを書き換える。
- Next.js の App Router は、ページを移動してもレイアウトを描き直さない。そのため、別のタブでの操作は、`router.refresh()`（記録の操作のあとに呼んでいる）か再読み込みでしか反映されない。
- プロジェクト・クライアントの詳細画面と登録画面（`ProjectDetail`・`ProjectForm`・`ClientDetail`・`ClientForm`）は、外側を `space-y-6` にしている。その中に「戻るリンクと見出し」のまとまり（`space-y-2`）と入力欄を並べるので、見出しの下が 24px になる。ほかのページは、見出しの下を `mt-4`（16px）にしている。
- Tailwind v4 の `space-y-*` は、`:where()`（詳細度 0）で子の `margin-block-end` を付ける。そのため、子に付けた `mb-*` が優先される。
- 集計の表（`SummaryContent` の `WeeklyTable`・`ProjectTable`）は、`<section aria-labelledby>` で区切りに名前を付けているが、`<table>` には名前がない。
- `SummaryPdfButton` は、押したときだけ `document.title` を「集計 …」に変え、`afterprint` で戻している。ボタンは、期間の入力に誤りがないときだけ描かれる。
- `SidebarShell` は、開いたら閉じるボタンに、閉じたらメニューボタンにフォーカスを移し、Escape で閉じる。ただし、Tab でサイドバーの外に出ることは防いでいない。

## Goals / Non-Goals

**Goals:**

- 別のタブでの操作の反映を、レイアウトとページの両方に同じ仕組みで行う（サイドバーだけの専用の問い合わせを作らない）。

**Non-Goals:**

- `Sidebar` を Client Component にして、記録中の状態をクライアントで取りにいくこと。

## Decisions

### 別のタブ: タブが見えるようになったら `router.refresh()`

- `components/layout/RefreshOnVisible.tsx`（Client Component、何も描かない）を作り、`app/layout.tsx` の `<body>` に置く。
- `document` の `visibilitychange` で、`document.visibilityState === "visible"` になったら `router.refresh()` を呼ぶ。
- `router.refresh()` はレイアウトとページの Server Component を読み直す。Client Component の状態（入力中の値）は保たれる。一覧の入力欄は props が変わっても入力中の値を保つ（#36 で直した）。
- 隠れていた時間は問わず、見えるようになるたびに読み直す。読み直しの負担は、ページを開き直すのと同じ程度である。
- 代案 1: `window` の `focus` で読み直す。印刷ダイアログやファイルの保存ダイアログを閉じたときにも呼ばれ、読み直しが多くなるため採らない。
- 代案 2: `BroadcastChannel` で、操作したタブからほかのタブに知らせる。すぐに反映されるが、操作をするすべての Server Action のあとに知らせる処理が要り、変更が広がるため採らない（スコープ外）。
- 代案 3: ページの移動のたびに読み直す（今の spec の文言どおり）。移動のたびに問い合わせが 1 つ増え、戻ってきただけでは反映されないため採らない（確認で、タブに戻ったときに決めた）。

### 見出しの下の余白: 見出しのまとまりに `mb-4` を付ける

- 4 つの部品で、「戻るリンクと見出し」のまとまりの `div` に `mb-4` を付け、`space-y-6` の 24px を 16px にする。入力欄どうしの間（24px）は変えない。
- 代案: 外側の `space-y-6` をやめ、見出しと本文を分けて包み直す。構造の変更が大きく、ほかのテストのセレクタにも響くため採らない。

### 集計の表の名前: 見出しの id で `aria-labelledby`

- `<table aria-labelledby="summary-weekly">`・`<table aria-labelledby="summary-projects">` とし、すでにある `<h3>` の id を使う。見た目は変わらない。
- 代案: `<caption>` を足す。見出しと同じ文言が 2 回読まれるため採らない。

### PDF のファイル名: 印刷の前後のイベントでタイトルを変える

- `SummaryPdfButton` の `useEffect` で、`window` の `beforeprint` でタイトルを「集計 …」に変え、`afterprint` で元に戻す。ボタンを押したときは `window.print()` だけを呼ぶ（タイトルはイベントで変わる）。
- ボタンは期間の入力に誤りがないときだけ描かれるので、誤りがあるときはタイトルを変えない（spec どおり）。
- 代案: ページの `generateMetadata` でタイトルを常に「集計 …」にする。画面のタブのタイトルも変わり、spec の「印刷が終わったらタブのタイトルはアプリ名に戻す」と合わないため採らない。

### 開いたサイドバー: Tab を中で回し、ダイアログとして示す

- `SidebarShell` で、開いているあいだは `<aside>` に `role="dialog"`・`aria-modal="true"`・`aria-label`（「メニュー」）を付ける。読み上げソフトに、後ろの本文と上部のメニューを対象にしないよう示す。
- 開いているあいだは `keydown` の Tab を受ける。`<aside>` の中のフォーカスできる要素（リンク・ボタン）のうち、最後で Tab なら最初に、最初で Shift+Tab なら最後に移す。
- 開いたまま画面が 768px 以上に広がったら（`matchMedia("(min-width: 48rem)")` の変化）、閉じる。広い画面ではサイドバーが常に表示されるので、フォーカスをとどめる理由がないため。
- 代案: 本文の `<main>` に `inert` を付ける。`<main>` は `SidebarShell` の外（`app/layout.tsx`）にあり、DOM を探して付けることになるため採らない。

### テスト

- `RefreshOnVisible.test.tsx`: 見えるようになったら `router.refresh()` を呼ぶこと。隠れたときは呼ばないこと。
- `ProjectDetail`・`ProjectForm`・`ClientDetail`・`ClientForm` のテスト: 見出しのまとまりに `mb-4` が付いていること（余白はクラスで確かめる。ほかのページのテストと同じやり方）。
- `SummaryContent.test.tsx`: 2 つの表が、`getByRole("table", { name })` で見つかること。
- `SummaryPdfButton.test.tsx`: `beforeprint` でタイトルが変わり、`afterprint` で戻ること。ボタンを押すと `window.print()` を呼ぶこと。
- `SidebarShell.test.tsx`:
  - 開いたとき `role="dialog"` になり、閉じると外れること。
  - 最後の要素で Tab なら閉じるボタンに、閉じるボタンで Shift+Tab なら最後の要素に移ること。
  - 768px 以上になったら閉じること。

## Risks / Trade-offs

- **[タブに戻るたびに読み直す]**
  - タブを切り替えるたびに、サーバーで記録を読み直す。普段使いは自分の Mac の SQLite なので、負担は小さい。
- **[並べたウィンドウでは反映されない]**
  - 2 つのウィンドウを並べて両方見えているときは、`visibilitychange` が来ず、反映されない。spec では「タブに戻ったとき（見えるようになったとき）」と書き、範囲をはっきりさせる。
- **[読み直しで開いている入力欄が変わる]**
  - タイムラインの入力欄などを開いたままタブを離れて戻ると、読み直しで props が新しくなる。入力中の値を保つ作りは #36 で入れたが、確認（ブラウザ）で開いたままの入力欄も確かめる。
