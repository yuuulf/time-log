# Design

## Context

- **「月ごとの表示」のリンク**
  - `PeriodControls` の「月ごとの表示」のリンクは、`basePath` に `extraQuery`（絞り込み）だけを付け、`month` を付けない。
  - 「過去の記録」は、`month`・`week`・`from`/`to` のどれもないとき、覚えている表示（Cookie）がカレンダーなら今週を表示する（`resolveHistoryPageQuery`）。
- **月のカレンダー（`MonthCalendar`）**
  - キーボードで移る先の日（`focusDate`）と、表示する月（`month`）を別々の state で持つ。
  - 「前の月」「次の月」は `month` だけを変える。表示する月に `focusDate` がないと、`tabIndex=0` の日がなくなる。
- **今の時刻**
  - `TimelineBoard` の `now` は、サーバーで描いた時刻の props で、更新されない。
  - 追加できるかの判定（`rangeFromClick`）は `new Date()` を使うが、「今より後」の場所（`timeline-future`）はクリックを受け止めてしまう。
- **日付の読み取り**
  - `lib/time.ts` の `parseDateValue`・`parseMonthValue` は形式だけを確かめる。
  - 年が 1000 より前だと、`Intl.DateTimeFormat` が年をゼロ埋めしない。そのため `parseDateTimeLocalValue` の往復の確かめで失敗し、`monthRange` が null を返す。
- **カレンダーの位置**：`CalendarField` のカレンダーは `absolute left-0 w-72` で、入力欄の左端に合わせて置く。

## Goals / Non-Goals

**Goals:**

- 日付の下限を 1 か所（`lib/time.ts`）で決め、URL・直接入力・カレンダーのすべてで同じ下限にする。

**Non-Goals:**

- 今の時刻を秒・分単位で進めること（線の位置は 1 分 = 0.8px で、1 分ごとでは動きが見えない。10 分 = 8px ごとで足りる）。

## Decisions

### 「月ごとの表示」に今月を付ける

- `HistoryView` の `range`・`rangeError` にも `thisMonth` を持たせる（`month` と同じく `resolveHistoryQuery` で作る）。
- `PeriodControls` の「月ごとの表示」は `href({ month: view.thisMonth })` にする。「今月」のボタンと同じ行き先。
- 集計ページにも同じく `month` が付くが、表示は変わらない（今月）。

### 月を切り替えたら移る先の日も移す

- 「前の月」「次の月」は、`focusDate` も新しい月の同じ日にする。
  - その月にない日なら月末にする。
  - 選べない日なら、選べるいちばん後の日にする。
- フォーカスは移さない（今の effect は `focusDate` が変わるとその日にフォーカスするため、月の切り替えのときは effect でフォーカスしないよう、どの操作で変えたかを区別する）。
  - ボタンを押したあともボタンにフォーカスが残り、Tab でその日に移れる。

### 日付の下限は `lib/time.ts` に置く

- `MIN_DATE_VALUE = "2000-01-01"` と `MIN_MONTH = { year: 2000, month: 1 }` を置く。
- `parseDateValue`・`parseMonthValue` は、それより前なら null を返す。直接入力（`parseDateInput`）も `parseDateValue` を通るので、同じ下限になる。
- `resolveRange` は、形式は正しいのに下限より前の日付を、新しい文言 `errors.dateTooEarly`（「2000年1月1日以降の日付を入力してください。」）で案内する。空や形式の誤りは今までどおり `dateRequired`。
- `MonthCalendar` は `min`（既定で下限の日）より前の日を選べなくし、下限の月では「前の月」を押せなくする。
- 下限の値は、記録を付け始める前の年として十分古い 2000年 にする。

### 今の時刻: hook `useLiveNow`

- `components/time-entries/useLiveNow.ts` に置く。props の `now` から始め、10 分ごとに `new Date()` に進める。間隔は開いた時点から数え、時計の 10 分の区切りには揃えない。
- 日本時間の日付（`toDateKey`）が props の `now` と変わったら、`router.refresh()` で読み直す。
- props の `now` が新しくなったら（読み直し・操作のあと）、その値に合わせる。
- `TimelineBoard` は、線・「今より後」の場所に hook の値を使う。開いたときのスクロールの位置は今までどおり props の値で決める。
- 代案: `setInterval` で `router.refresh()` を毎分呼ぶ。サーバーで記録を毎分読み直すことになり、入力中の画面も描き直されるため採らない。

### カレンダーの位置: 開いたときに測ってずらす

- `CalendarField` は、カレンダーを開いたときに `useLayoutEffect` で位置を測る。画面の右端（`document.documentElement.clientWidth` から 8px 内側）からはみ出す分だけ、`left` を負の値にしてずらす。
  - 左端は画面の 8px 内側より左に出さない。
- 代案: 終了日だけ右寄せにする。狭い画面で終了日の欄が次の行の左端に折り返すと、今度は左にはみ出すため採らない。

### テスト

- `MonthCalendar.test.tsx`: 月の切り替え・下限・選べない日・キーボード。
- `CalendarField.test.tsx`: 直接入力・Enter・Escape・下限・位置のずらし（`getBoundingClientRect` と `clientWidth` を差し替える）。
- `usePopover.test.ts`: 外側の押下・フォーカスの移動・Escape で閉じること、`nextIndex`。
- 今まで `WeekPicker`・`DatePicker` のテストで間接的に確かめていたことは、そちらにも残す。

## Risks / Trade-offs

- **[`useRouter` を使う部品のテスト]**
  - `TimelineBoard` を描くテストで、`next/navigation` のモックが要る。
  - 対象のテストに、既存のテストと同じ形のモックを足す。
- **[10 分の間のずれ]**
  - 線は最大で 10 分遅れ、日付が変わったときの読み直しも最大で 10 分遅れる。追加の判定は今までどおりクリックした時点の時刻を使うので、追加できる範囲は正しい。
