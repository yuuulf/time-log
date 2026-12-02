import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { messages } from "@/lib/messages";
import { resolveHistoryQuery } from "@/lib/time-entries/history";
import { PeriodControls } from "./PeriodControls";

const t = messages.history;
// 日本時間 2026-11-18 12:00
const now = new Date("2026-11-18T12:00:00+09:00");

const renderControls = (params: Record<string, string>) =>
  render(
    <PeriodControls
      view={resolveHistoryQuery(params, now)}
      basePath="/summary"
    />,
  );

test("月の切り替えのリンクとフォームの送り先は、渡したパスになる", () => {
  renderControls({ month: "2026-10" });

  expect(
    screen.getByRole("link", { name: t.prevMonth }).getAttribute("href"),
  ).toBe("/summary?month=2026-09");
  expect(
    screen.getByRole("link", { name: t.nextMonth }).getAttribute("href"),
  ).toBe("/summary?month=2026-11");
  expect(
    screen
      .getByRole("button", { name: t.show })
      .closest("form")
      ?.getAttribute("action"),
  ).toBe("/summary");
});

test("今月は次の月を選べない", () => {
  renderControls({});

  expect(screen.queryByRole("link", { name: t.nextMonth })).toBeNull();
  expect(
    screen
      .getByRole<HTMLButtonElement>("button", { name: t.nextMonth })
      .hasAttribute("disabled"),
  ).toBe(true);
});

test("期間の指定中は「月ごとの表示」で渡したパスに戻る", () => {
  renderControls({ from: "2026-10-01", to: "2026-10-15" });

  expect(
    screen.getByRole("link", { name: t.monthView }).getAttribute("href"),
  ).toBe("/summary?month=2026-11");
  expect(screen.queryByRole("link", { name: t.prevMonth })).toBeNull();
  expect(
    screen.getByRole<HTMLInputElement>("textbox", { name: t.from }).value,
  ).toBe("2026年10月1日");
  expect(
    (document.querySelector('input[name="from"]') as HTMLInputElement).value,
  ).toBe("2026-10-01");
});

test("入力の誤りは理由を表示し、入力欄を誤りとして示す", () => {
  renderControls({ from: "2026-10-15", to: "2026-10-01" });

  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe(t.errors.endBeforeStart);
  const from = screen.getByRole("textbox", { name: t.from });
  expect(from.getAttribute("aria-invalid")).toBe("true");
  expect(from.getAttribute("aria-describedby")).toBe(alert.id);
});

test("開始日・終了日は週の指定と同じ月のカレンダーで選び、フォーカスしたとき枠をテーマ色にする", () => {
  renderControls({});

  for (const label of [t.from, t.to]) {
    const field = screen.getByRole<HTMLInputElement>("textbox", {
      name: label,
    });
    expect(field.className).toContain("focus:border-primary");
    expect(field.placeholder).toBe(label);
    expect(
      screen.getByRole("button", { name: t.calendarButton(label) }),
    ).toBeDefined();
  }
  expect(document.querySelector('input[type="date"]')).toBeNull();
});

/** 月の切り替えのボタン・リンクの名前を並び順で返す */
const navNames = () =>
  [
    ...screen
      .getByRole("navigation", { name: t.monthNav })
      .querySelectorAll("a, button"),
  ].map((el) => el.getAttribute("aria-label") ?? el.textContent);

test("前後の月の右に「今月」を置き、今月を明示した行き先にする", () => {
  renderControls({ month: "2026-08" });

  expect(navNames()).toEqual([t.prevMonth, t.nextMonth, t.thisMonth]);
  expect(
    screen.getByRole("link", { name: t.thisMonth }).getAttribute("href"),
  ).toBe("/summary?month=2026-11");
});

test("今月を表示しているときは「今月」を押せない", () => {
  renderControls({});

  expect(screen.queryByRole("link", { name: t.thisMonth })).toBeNull();
  expect(
    screen.getByRole("button", { name: t.thisMonth }).hasAttribute("disabled"),
  ).toBe(true);
  expect(navNames()).toEqual([t.prevMonth, t.nextMonth, t.thisMonth]);
});

test("期間の指定中は「今月」を出さない", () => {
  renderControls({ from: "2026-10-01", to: "2026-10-15" });

  expect(screen.queryByText(t.thisMonth)).toBeNull();
});

describe("引き継ぐクエリ", () => {
  const renderWith = (params: Record<string, string>) =>
    render(
      <PeriodControls
        view={resolveHistoryQuery(params, now)}
        basePath="/history"
        extraQuery={{ project: "11" }}
      />,
    );
  const href = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href");

  test("月の切り替えと「今月」のリンクに付ける", () => {
    renderWith({ month: "2026-09" });

    expect(href(t.prevMonth)).toBe("/history?month=2026-08&project=11");
    expect(href(t.nextMonth)).toBe("/history?month=2026-10&project=11");
    expect(href(t.thisMonth)).toBe("/history?month=2026-11&project=11");
  });

  test("「月ごとの表示」のリンクに付ける（今月を明示する）", () => {
    renderWith({ from: "2026-10-01", to: "2026-10-15" });

    expect(href(t.monthView)).toBe("/history?month=2026-11&project=11");
  });

  test("期間の誤りのときも「月ごとの表示」は今月と引き継ぐクエリに移る", () => {
    renderWith({ from: "2026-10-15", to: "2026-10-01" });

    expect(href(t.monthView)).toBe("/history?month=2026-11&project=11");
  });

  test("期間のフォームに hidden の欄で入れ、期間と一緒に送る", () => {
    renderWith({ from: "2026-10-01", to: "2026-10-15" });

    const form = screen.getByRole("button", { name: t.show }).closest("form")!;
    const hidden = form.querySelector<HTMLInputElement>(
      'input[type="hidden"][name="project"]',
    );
    expect(hidden?.value).toBe("11");
    expect(new URLSearchParams(new FormData(form) as never).toString()).toBe(
      "project=11&from=2026-10-01&to=2026-10-15",
    );
  });
});

test("引き継ぐクエリを渡さなければ、リンクとフォームには月・期間だけを付ける（集計ページ）", () => {
  renderControls({ month: "2026-09" });

  expect(
    screen.getByRole("link", { name: t.prevMonth }).getAttribute("href"),
  ).toBe("/summary?month=2026-08");
  expect(
    screen.getByRole("link", { name: t.thisMonth }).getAttribute("href"),
  ).toBe("/summary?month=2026-11");
  const form = screen.getByRole("button", { name: t.show }).closest("form")!;
  expect([...new FormData(form).keys()]).toEqual(["from", "to"]);
});

test("子要素を同じ行の最後に置く", () => {
  render(
    <PeriodControls view={resolveHistoryQuery({}, now)} basePath="/history">
      <button type="button">絞り込み</button>
    </PeriodControls>,
  );

  const button = screen.getByRole("button", { name: "絞り込み" });
  expect(button.parentElement?.lastElementChild).toBe(button);
  expect(button.parentElement?.contains(screen.getByRole("navigation"))).toBe(
    true,
  );
});
