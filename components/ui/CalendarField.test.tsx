import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { CalendarField } from "./CalendarField";

const jst = (value: string) => new Date(`${value}T00:00:00+09:00`);
const labels = {
  prevMonth: "前の月",
  nextMonth: "次の月",
  weekdays: ["月", "火", "水", "木", "金", "土", "日"],
  calendar: "終了日のカレンダー",
};
const display = (date: Date) => date.toISOString();

function setup(value: Date | null = jst("2026-10-14")) {
  const { container } = render(
    <form>
      <CalendarField
        name="to"
        mode="day"
        value={value}
        label="終了日"
        display={display}
        labels={labels}
      />
    </form>,
  );
  const input = screen.getByRole("textbox", { name: "終了日" });
  const hidden = container.querySelector<HTMLInputElement>('input[name="to"]')!;
  return { input: input as HTMLInputElement, hidden };
}

const openCalendar = () =>
  fireEvent.click(screen.getByRole("button", { name: labels.calendar }));
const dialog = () => screen.getByRole("dialog", { name: labels.calendar });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("直接入力", () => {
  test("入力してフォーカスを外すと、その日を値にする", () => {
    const { input, hidden } = setup();

    fireEvent.focus(input);
    expect(input.value).toBe("2026/10/14");
    fireEvent.change(input, { target: { value: "2026/10/20" } });
    fireEvent.blur(input);

    expect(hidden.value).toBe("2026-10-20");
  });

  test("Escape で入力を取り消す", () => {
    const { input, hidden } = setup();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "2026/10/20" } });

    fireEvent.keyDown(input, { key: "Escape" });

    expect(input.value).toBe("2026/10/14");
    fireEvent.blur(input);
    expect(hidden.value).toBe("2026-10-14");
  });

  test.each(["1999/12/31", "あいう"])(
    "読めない日付・下限より前の日付（%s）は前の値に戻す",
    (text) => {
      const { input, hidden } = setup();
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: text } });

      fireEvent.keyDown(input, { key: "Enter" });

      expect(hidden.value).toBe("2026-10-14");
    },
  );

  test("日を空にしたら未入力にする", () => {
    const { input, hidden } = setup();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "" } });

    fireEvent.blur(input);

    expect(hidden.value).toBe("");
  });
});

describe("カレンダーの位置", () => {
  /** 開いたカレンダーの位置と画面の幅を決める */
  const layout = (left: number, width: number, viewport: number) => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      left,
      right: left + width,
    } as DOMRect);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(
      viewport,
    );
  };

  test("画面の右端からはみ出すときは、はみ出す分だけ左にずらす", () => {
    // 幅 375px の画面で、x=180 から幅 288px のカレンダー（右端 468px）
    layout(180, 288, 375);
    setup();

    openCalendar();

    // 右端を 375 - 8 = 367px に収めるため、101px 左にずらす
    expect(dialog().style.left).toBe("-101px");
  });

  test("左端は画面の端から 8px より左に出さない", () => {
    layout(20, 400, 375);
    setup();

    openCalendar();

    expect(dialog().style.left).toBe("-12px");
  });

  test("はみ出さないときはずらさない", () => {
    layout(16, 288, 1024);
    setup();

    openCalendar();

    expect(dialog().style.left).toBe("");
  });
});
