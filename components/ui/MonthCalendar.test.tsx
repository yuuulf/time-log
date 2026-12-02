import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { MonthCalendar } from "./MonthCalendar";

const jst = (value: string) => new Date(`${value}T00:00:00+09:00`);
const labels = {
  prevMonth: "前の月",
  nextMonth: "次の月",
  weekdays: ["月", "火", "水", "木", "金", "土", "日"],
};

function setup({
  focus = jst("2026-10-14"),
  max,
  mode = "day",
}: { focus?: Date; max?: Date; mode?: "day" | "week" } = {}) {
  const onSelect = vi.fn();
  render(
    <MonthCalendar
      mode={mode}
      selected={focus}
      initialFocus={focus}
      max={max}
      onSelect={onSelect}
      labels={labels}
    />,
  );
  return { onSelect };
}

const grid = () => screen.getByRole("grid");
const prev = () => screen.getByRole("button", { name: "前の月" });
const next = () => screen.getByRole("button", { name: "次の月" });
const day = (name: string) => screen.getByRole("button", { name });
/** Tab で移る先の日（tabIndex=0 の日） */
const tabStop = () =>
  grid().querySelectorAll<HTMLButtonElement>('button[tabindex="0"]');

describe("表示とキーボード", () => {
  test("開いたら最初の日にフォーカスし、見出しにその月を出す", () => {
    setup();

    expect(grid().getAttribute("aria-label")).toBe("2026年10月");
    expect(document.activeElement).toBe(day("2026年10月14日（水）"));
  });

  test("矢印キーで日を移り（上下は 1 週）、月の外に出たら月を切り替える", () => {
    setup({ focus: jst("2026-10-01") });

    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(day("2026年10月8日（木）"));

    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(grid().getAttribute("aria-label")).toBe("2026年9月");
    expect(document.activeElement).toBe(day("2026年9月30日（水）"));
  });

  test("日を押すと、その日で onSelect を呼ぶ", () => {
    const { onSelect } = setup();

    fireEvent.click(day("2026年10月20日（火）"));

    expect(onSelect).toHaveBeenCalledWith(jst("2026-10-20"));
  });

  test("max より後の日は選べず、max の月より先には進めない", () => {
    setup({ max: jst("2026-10-20") });

    expect(day("2026年10月21日（水）")).toHaveProperty("disabled", true);
    expect(next()).toHaveProperty("disabled", true);
  });
});

describe("月の切り替え", () => {
  test("「前の月」のあとも、フォーカスはボタンに残り、Tab で移る先は新しい月の同じ日", () => {
    setup();
    prev().focus();

    fireEvent.click(prev());

    expect(grid().getAttribute("aria-label")).toBe("2026年9月");
    expect(document.activeElement).toBe(prev());
    expect([...tabStop()].map((b) => b.getAttribute("aria-label"))).toEqual([
      "2026年9月14日（月）",
    ]);
  });

  test("新しい月にない日なら、月末に移す", () => {
    setup({ focus: jst("2026-10-31") });

    fireEvent.click(prev());

    expect([...tabStop()].map((b) => b.getAttribute("aria-label"))).toEqual([
      "2026年9月30日（水）",
    ]);
  });

  test("新しい月の同じ日が選べなければ、選べるいちばん後の日に移す", () => {
    setup({ focus: jst("2026-09-30"), max: jst("2026-10-20") });

    fireEvent.click(next());

    expect([...tabStop()].map((b) => b.getAttribute("aria-label"))).toEqual([
      "2026年10月20日（火）",
    ]);
  });

  test("下限の月（2000年1月）では「前の月」を押せず、下限より前の日は選べない", () => {
    setup({ focus: jst("2000-01-05") });

    expect(prev()).toHaveProperty("disabled", true);
    expect(day("1999年12月31日（金）")).toHaveProperty("disabled", true);

    // 矢印キーでも下限より前には移らない
    fireEvent.click(day("2000年1月5日（水）"));
    day("2000年1月1日（土）").focus();
    fireEvent.keyDown(day("2000年1月1日（土）"), { key: "ArrowLeft" });
    expect(grid().getAttribute("aria-label")).toBe("2000年1月");
  });
});
