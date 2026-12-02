import { CalendarDays, ChevronLeft, ChevronRight, Search } from "lucide-react";
import Form from "next/form";
import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { IconLink } from "@/components/ui/IconLink";
import { TextButton, TextLink } from "@/components/ui/TextButton";
import { DatePicker } from "@/components/ui/DatePicker";
import { messages } from "@/lib/messages";
import type { HistoryView } from "@/lib/time-entries/history";

const t = messages.history;

/**
 * 期間の切り替え。月の切り替え（期間の指定中は「月ごとの表示」）と期間の入力欄を並べる。
 * リンクとフォームの行き先は basePath（「/history」「/summary」など）。
 * extraQuery はリンクとフォームの送り先に付けて引き継ぐクエリ（「過去の記録」の絞り込みなど）。
 * children は同じ行の最後に置く（「過去の記録」の絞り込みのプルダウンなど）
 */
export function PeriodControls({
  view,
  basePath,
  extraQuery = {},
  children,
}: {
  view: HistoryView;
  basePath: string;
  extraQuery?: Record<string, string>;
  children?: ReactNode;
}) {
  /** basePath に query と extraQuery を付けた URL */
  const href = (query: Record<string, string> = {}) => {
    const search = new URLSearchParams({ ...query, ...extraQuery }).toString();
    return search ? `${basePath}?${search}` : basePath;
  };
  return (
    // 下の内容に使える縦の幅を広げるため、月の切り替えと期間の入力欄を 1 行に並べる（幅が足りなければ折り返す）
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
      {view.mode === "month" ? (
        <nav aria-label={t.monthNav} className="flex shrink-0 gap-2">
          <IconLink
            href={href({ month: view.prevMonth })}
            icon={ChevronLeft}
            label={t.prevMonth}
          />
          {view.nextMonth ? (
            <IconLink
              href={href({ month: view.nextMonth })}
              icon={ChevronRight}
              label={t.nextMonth}
            />
          ) : (
            <IconButton icon={ChevronRight} label={t.nextMonth} disabled />
          )}
          {/* 今月を表示しているときは、位置を変えずに押せない状態で出す */}
          {view.month === view.thisMonth ? (
            <TextButton disabled>{t.thisMonth}</TextButton>
          ) : (
            <TextLink href={href({ month: view.thisMonth })}>
              {t.thisMonth}
            </TextLink>
          )}
        </nav>
      ) : (
        // 今月を明示する（月の指定がないと「過去の記録」は覚えている表示がカレンダーなら今週を出すため）
        <IconLink
          href={href({ month: view.thisMonth })}
          icon={CalendarDays}
          label={t.monthView}
          className="shrink-0"
        />
      )}
      <RangeForm
        basePath={basePath}
        extraQuery={extraQuery}
        values={view.mode === "month" ? { from: "", to: "" } : view.values}
        error={view.mode === "rangeError" ? view.error : undefined}
      />
      {children}
    </div>
  );
}

function RangeForm({
  basePath,
  extraQuery,
  values,
  error,
}: {
  basePath: string;
  /** 期間と一緒に送るクエリ */
  extraQuery: Record<string, string>;
  values: { from: string; to: string };
  error?: string;
}) {
  const field = (name: "from" | "to", label: string) => (
    // 週の指定と同じ見た目の月のカレンダーで日付を選ぶ
    <DatePicker
      name={name}
      defaultValue={values[name]}
      label={label}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? "period-range-error" : undefined}
      labels={{ ...t.weekPicker, calendar: t.calendarButton(label) }}
    />
  );

  return (
    <section
      aria-labelledby="period-range-heading"
      className="min-w-0 flex-1 basis-80 space-y-2"
    >
      <h2 id="period-range-heading" className="sr-only">
        {t.rangeHeading}
      </h2>
      {/* 指定した値が変わったら入力欄を作り直し、URL の値を表示する */}
      <Form
        key={`${values.from}/${values.to}`}
        action={basePath}
        className="flex items-center gap-2"
      >
        {Object.entries(extraQuery).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {field("from", t.from)}
        <span aria-hidden="true" className="text-muted">
          {t.rangeSeparator}
        </span>
        {field("to", t.to)}
        <IconButton type="submit" icon={Search} label={t.show} />
      </Form>
      {error && (
        <p id="period-range-error" role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
