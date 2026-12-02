# Tasks

## 1. 日付の入力

- [x] 1.1 `lib/time.ts` に日付の下限を足し、`parseDateValue`・`parseMonthValue` で下限より前を null にする。`resolveRange` で下限より前の日付を `dateTooEarly` で案内する。`lib/messages.ts` に文言を足す（design「日付の下限は `lib/time.ts` に置く」）
  - `time.test.ts`・`history.test.ts` でテストすること:
    - 下限の日・月は読めること
    - 下限より前（1999 年 12 月 31 日、`0999-01`）は読めないこと
    - URL の月・週が下限より前なら今月・今週になること
    - 期間の日付が下限より前なら `dateTooEarly`、空は `dateRequired` のままであること
  - コミット: 指定できる日付の下限を 2000年1月1日にする
- [x] 1.2 `MonthCalendar` で、月を切り替えたら移る先の日も新しい月に移す。下限より前の日を選べなくし、下限の月で「前の月」を押せなくする。テストを隣の `MonthCalendar.test.tsx` に置く（design「月を切り替えたら移る先の日も移す」）
  - `MonthCalendar.test.tsx` でテストすること:
    - 「前の月」のあと Tab でその月の同じ日に移ること（月末の丸め、選べない日の扱いを含む）
    - 切り替えでフォーカスがボタンに残ること
    - 下限の月の「前の月」が押せないこと
    - 矢印キーの移動と選択（今までの振る舞い）
  - コミット: 月のカレンダーで月を切り替えてもキーボードで日に移れるようにする
- [x] 1.3 `CalendarField` で、カレンダーを開いたときに右にはみ出す分だけ左にずらす。テストを隣の `CalendarField.test.tsx` に置く（design「カレンダーの位置」）
  - `CalendarField.test.tsx` でテストすること:
    - はみ出すときにずらすこと、はみ出さないときはずらさないこと
    - 直接入力・Enter・Escape・下限より前の入力を前の値に戻すこと
  - コミット: 日付のカレンダーを画面の右端からはみ出させない
- [x] 1.4 `usePopover` のテストを隣の `usePopover.test.tsx` に置く（振る舞いは変えない。design「テスト」）
  - コミット: usePopover のテストを追加

## 2. 期間の切り替えとタイムライン

- [x] 2.1 `HistoryView` の期間の表示に `thisMonth` を持たせ、「月ごとの表示」の行き先に今月を付ける（design「「月ごとの表示」に今月を付ける」）
  - `history.test.ts`・`PeriodControls.test.tsx` でテストすること: 期間・期間の誤りの表示の「月ごとの表示」の行き先が `?month=（今月）` と絞り込みのクエリであること
  - コミット: 「月ごとの表示」で覚えている表示に関係なく今月の一覧を表示する
- [x] 2.2 `useLiveNow` を作り、`TimelineBoard` の今の時刻の線と「今より後」の場所に使う（design「今の時刻: hook `useLiveNow`」）
  - `useLiveNow.test.tsx` でテストすること:
    - 1 分ごとに進むこと
    - 日付が変わったら `router.refresh()` を呼ぶこと
    - props が新しくなったら合わせること
  - `TimelineBoard.test.tsx` でテストすること: 時間が進むと線と「今より後」の場所が動くこと
  - コミット: タイムラインの今の時刻を開いたままでも進める
- [x] 2.3 今の時刻を進める間隔を 10 分にする（確認で、1 分ごとでは動きが見えず、10〜15 分ごとで足りるとわかったため。design「今の時刻: hook `useLiveNow`」）
  - `useLiveNow.test.tsx`・`TimelineBoard.test.tsx` でテストすること: 10 分ごとに進み、10 分たつ前には進まないこと
  - コミット: 今の時刻を進める間隔を 10 分にする

## 3. 確認

- [x] 3.1 `npm run format` / `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` がすべて成功することを確かめる。フォーマットで差分が出たら、機能変更とは別のコミットにする
- [x] 3.2 普段使いの DB のコピーで `npm run build` したアプリを、普段使いのアプリと重ならないポートで開き、spec のシナリオを確認する
  - カレンダーを覚えているときの「月ごとの表示」
  - 月のカレンダーの月の切り替えと Tab
  - 今の時刻の線
  - 下限より前の月・期間
  - 狭い画面の終了日のカレンダー
- [x] 3.3 README.md の更新が要るかを確かめる
- [ ] 3.4 一時的な worktree で change をアーカイブし、`openspec validate --all --strict` が通ることを確認する。そのあと PR を作成し、CI のチェックがすべて成功することを確認する
