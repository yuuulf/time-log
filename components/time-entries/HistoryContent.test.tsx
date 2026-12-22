import { render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import {
  filterOptions,
  resolveEntryFilter,
  type EntryFilter,
} from "@/lib/time-entries/filter";
import {
  historySwitchHrefs,
  resolveHistoryPageQuery,
} from "@/lib/time-entries/history";
import type { EntryItemData } from "./EntryItem";
import { HistoryContent } from "./HistoryContent";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/time-entries/actions", () => ({
  createEntryAction: vi.fn(),
  updateEntryAction: vi.fn(),
  deleteEntryAction: vi.fn(),
  duplicateEntryAction: vi.fn(),
  startEntryAction: vi.fn(),
}));

const t = messages.history;
// 日本時間 2026-11-18 12:00
const now = new Date("2026-11-18T12:00:00+09:00");
const entry = {
  id: 1,
  taskName: "資料作成",
  startedAt: new Date("2026-10-15T09:00:00+09:00"),
  endedAt: new Date("2026-10-15T10:00:00+09:00"),
};

/** 期間の入力欄の値（hidden の欄） */
const dateValue = (name: "from" | "to") =>
  (document.querySelector(`input[name="${name}"]`) as HTMLInputElement).value;

const renderView = (
  params: Record<string, string>,
  entries: (typeof entry)[] = [],
) => {
  const view = resolveHistoryPageQuery(params, now, "list");
  return render(
    <HistoryContent
      view={view}
      entries={entries}
      now={now}
      switchHrefs={historySwitchHrefs(view, now)}
    />,
  );
};

describe("月の表示", () => {
  test("見出しに月を表示し、前後の月へのリンクを置く", () => {
    renderView({ month: "2026-10" }, [entry]);

    expect(
      screen.getByRole("heading", { level: 2, name: "2026年10月" }),
    ).toBeDefined();
    expect(
      screen.getByRole("textbox", { name: messages.timeEntries.taskName }),
    ).toHaveProperty("value", "資料作成");
    expect(
      screen.getByRole("link", { name: t.prevMonth }).getAttribute("href"),
    ).toBe("/history?month=2026-09");
    expect(
      screen.getByRole("link", { name: t.nextMonth }).getAttribute("href"),
    ).toBe("/history?month=2026-11");
    expect(screen.queryByRole("link", { name: t.monthView })).toBeNull();
  });

  test("今月は次の月を選べない", () => {
    renderView({});

    expect(screen.queryByRole("link", { name: t.nextMonth })).toBeNull();
    expect(
      screen
        .getByRole<HTMLButtonElement>("button", { name: t.nextMonth })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  test("記録がなければ、この期間の記録がないことを伝える", () => {
    renderView({});

    expect(screen.getByText(t.empty)).toBeDefined();
  });

  test("期間の入力欄は空", () => {
    renderView({});

    expect(dateValue("from")).toBe("");
    expect(dateValue("to")).toBe("");
  });
});

describe("期間の表示", () => {
  test("見出しに期間を表示し、月の切り替えの代わりに「月ごとの表示」を置く", () => {
    renderView({ from: "2026-10-01", to: "2026-10-15" }, [entry]);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "2026年10月1日〜2026年10月15日",
      }),
    ).toBeDefined();
    expect(
      screen.getByRole("textbox", { name: messages.timeEntries.taskName }),
    ).toHaveProperty("value", "資料作成");
    expect(
      screen.getByRole("link", { name: t.monthView }).getAttribute("href"),
    ).toBe("/history?month=2026-11");
    expect(screen.queryByRole("link", { name: t.prevMonth })).toBeNull();
    expect(screen.queryByRole("button", { name: t.nextMonth })).toBeNull();
  });

  test("入力欄に指定した期間が入っている", () => {
    renderView({ from: "2026-10-01", to: "2026-10-15" });

    expect(dateValue("from")).toBe("2026-10-01");
    expect(dateValue("to")).toBe("2026-10-15");
  });

  test("入力エラーなら理由を表示し、一覧は表示せず、入力した値を残す", () => {
    renderView({ from: "2026-10-15", to: "2026-10-01" });

    expect(screen.getByRole("alert").textContent).toBe(t.errors.endBeforeStart);
    expect(screen.queryByRole("heading", { level: 2, name: /〜/ })).toBeNull();
    expect(screen.queryByText(t.empty)).toBeNull();
    expect(dateValue("from")).toBe("2026-10-15");
    expect(
      screen
        .getByRole("textbox", { name: t.from })
        .getAttribute("aria-invalid"),
    ).toBe("true");
    expect(screen.getByRole("link", { name: t.monthView })).toBeDefined();
  });

  test("期間の入力欄は「表示」ボタンで /history に送る", () => {
    renderView({});

    const button = screen.getByRole("button", { name: t.show });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.closest("form")?.getAttribute("action")).toBe("/history");
  });
});

describe("CSV 出力", () => {
  const csvLink = () => screen.getByRole("link", { name: t.csv.export });

  test("月の表示では、見出しの横にその月の CSV のリンクを置く", () => {
    renderView({ month: "2026-10" }, [entry]);

    expect(csvLink().getAttribute("href")).toBe(
      "/history/export?month=2026-10",
    );
    expect(csvLink().hasAttribute("download")).toBe(true);
    // 見出しと同じ行に並ぶ
    expect(
      screen.getByRole("heading", { level: 2, name: "2026年10月" })
        .parentElement,
    ).toContain(csvLink());
  });

  test("今月を表示しているときも月を明示する", () => {
    renderView({});

    expect(csvLink().getAttribute("href")).toBe(
      "/history/export?month=2026-11",
    );
  });

  test("期間の表示では、その期間の CSV のリンクを置く", () => {
    renderView({ from: "2026-10-01", to: "2026-10-15" });

    expect(csvLink().getAttribute("href")).toBe(
      "/history/export?from=2026-10-01&to=2026-10-15",
    );
  });

  test("期間の入力に誤りがあるときは出さない", () => {
    renderView({ from: "2026-10-15", to: "2026-10-01" });

    expect(screen.queryByRole("link", { name: t.csv.export })).toBeNull();
  });
});

describe("週のカレンダー", () => {
  test("週の見出しと週の切り替えを出し、月・期間の切り替えは出さない", () => {
    renderView({ week: "2026-11-09" });

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "2026年11月9日〜2026年11月15日",
      }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: t.prevWeek }).getAttribute("href"),
    ).toBe("/history?week=2026-11-02");
    expect(
      screen.getByRole("link", { name: t.nextWeek }).getAttribute("href"),
    ).toBe("/history?week=2026-11-16");
    expect(screen.queryByRole("link", { name: t.prevMonth })).toBeNull();
    expect(document.querySelector('input[name="from"]')).toBeNull();
    expect(
      screen.getByRole("group", { name: messages.timeEntries.timeline.label }),
    ).toBeDefined();
  });

  test("今週は「次の週」を選べない", () => {
    renderView({ week: "2026-11-16" });

    expect(screen.queryByRole("link", { name: t.nextWeek })).toBeNull();
    expect(
      screen.getByRole("button", { name: t.nextWeek }).hasAttribute("disabled"),
    ).toBe(true);
  });

  test("「カレンダー」が押された状態で、CSV 出力は週の期間を出す", () => {
    renderView({ week: "2026-11-09" });

    expect(
      screen
        .getByRole("button", { name: messages.timeEntries.view.timeline })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen.getByRole("link", { name: t.csv.export }).getAttribute("href"),
    ).toBe("/history/export?from=2026-11-09&to=2026-11-15");
  });

  test("一覧のときは「一覧」が押された状態", () => {
    renderView({ month: "2026-10" });

    expect(
      screen
        .getByRole("button", { name: messages.timeEntries.view.list })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

describe("今月・今週のボタン", () => {
  test("過去の月の一覧から「今月」で今月の一覧へ（月を明示）", () => {
    renderView({ month: "2026-08" });

    expect(
      screen.getByRole("link", { name: t.thisMonth }).getAttribute("href"),
    ).toBe("/history?month=2026-11");
  });

  test("過去の週のカレンダーから「今週」で今週へ", () => {
    renderView({ week: "2026-10-12" });

    expect(
      screen.getByRole("link", { name: t.thisWeek }).getAttribute("href"),
    ).toBe("/history?week=2026-11-16");
  });
});

describe("CSV 出力の位置", () => {
  test.each([[{ month: "2026-10" }], [{ week: "2026-11-09" }]])(
    "%j では見出しの行の最後に置き、右端に寄せる",
    (params) => {
      renderView(params);

      const link = screen.getByRole("link", { name: t.csv.export });
      const row = document.getElementById("entry-list-heading")!.parentElement!;
      expect(link.parentElement).toBe(row);
      expect(row.lastElementChild).toBe(link);
      expect(link.className).toContain("ml-auto");
    },
  );
});

describe("絞り込み", () => {
  const a = { id: 1, name: "A 社" };
  const own = { id: 12, name: "社内ツール", color: "green", client: null };
  const site = { id: 11, name: "サイト改修", color: "teal", client: a };
  const options = filterOptions([site, own], [a]);
  const at = (time: string) => new Date(`2026-10-15T${time}+09:00`);
  /** EntryHistory と同じく、URL のクエリから絞り込みを決めて描く（記録は絞り込んだものを渡す） */
  const renderFiltered = (
    params: Record<string, string>,
    entries: EntryItemData[] = [],
  ) => {
    const view = resolveHistoryPageQuery(params, now, "list");
    const filter: EntryFilter =
      view.mode === "week"
        ? { kind: "all" }
        : resolveEntryFilter(params, options);
    return render(
      <HistoryContent
        view={view}
        entries={entries}
        filter={filter}
        filterOptions={options}
        now={now}
        switchHrefs={historySwitchHrefs(view, now)}
      />,
    );
  };
  const pickerButton = () =>
    screen.getByRole("button", { name: /^絞り込み：/ });

  test("月の表示では、期間の入力欄と同じ行の最後に絞り込みのプルダウンを置き、今の絞り込みを出す", () => {
    renderFiltered({ month: "2026-10", project: "11" });

    expect(pickerButton().textContent).toBe("サイト改修");
    const row = screen
      .getByRole("button", { name: t.show })
      .closest("section")!.parentElement!;
    expect(row.lastElementChild?.contains(pickerButton())).toBe(true);
  });

  test("期間の表示と、期間の入力に誤りがあるときも出す", () => {
    renderFiltered({ from: "2026-10-01", to: "2026-10-15", client: "1" });
    expect(pickerButton().textContent).toBe("A 社（すべて）");
  });

  test("期間の入力に誤りがあるときも出し、絞り込みを保つ", () => {
    renderFiltered({ from: "2026-10-15", to: "2026-10-01", project: "none" });

    expect(screen.getByRole("alert")).toBeDefined();
    expect(pickerButton().textContent).toBe(messages.timeEntries.noProject);
  });

  test("URL の絞り込みが正しくないときは「すべて」と出す", () => {
    renderFiltered({ month: "2026-10", project: "99" });
    expect(pickerButton().textContent).toBe(t.filter.all);
  });

  test("絞り込んだ記録を一覧に出し、日ごとの合計時間はその記録で計算する", () => {
    const ownEntry = (id: number, start: string, end: string) => ({
      id,
      taskName: `資料作成 ${id}`,
      startedAt: at(start),
      endedAt: at(end),
      project: own,
    });
    renderFiltered({ month: "2026-10", project: "12" }, [
      ownEntry(3, "13:00:00", "13:30:00"),
      ownEntry(2, "09:00:00", "10:00:00"),
    ]);

    const day = screen.getByRole("region", { name: /10月15日/ });
    expect(within(day).getByText("1時間30分")).toBeDefined();
    expect(
      within(day).getAllByRole("textbox", {
        name: messages.timeEntries.taskName,
      }),
    ).toHaveLength(2);
  });

  test("絞り込んでいて記録がなければ、条件に合う記録がないことを伝える", () => {
    renderFiltered({ month: "2026-10", client: "none" });

    expect(screen.getByText(t.filteredEmpty)).toBeDefined();
    expect(screen.queryByText(t.empty)).toBeNull();
  });

  test("絞り込んでいなければ、今までどおりこの期間の記録がないことを伝える", () => {
    renderFiltered({ month: "2026-10" });
    expect(screen.getByText(t.empty)).toBeDefined();
  });

  test("月の切り替え・期間のフォームに絞り込みを引き継ぐ", () => {
    renderFiltered({ month: "2026-10", client: "1" });

    expect(
      screen.getByRole("link", { name: t.prevMonth }).getAttribute("href"),
    ).toBe("/history?month=2026-09&client=1");
    expect(
      document.querySelector<HTMLInputElement>(
        'input[type="hidden"][name="client"]',
      )?.value,
    ).toBe("1");
  });

  test("絞り込んでいなければ、月の切り替えには月だけを付ける", () => {
    renderFiltered({ month: "2026-10", project: "99" });

    expect(
      screen.getByRole("link", { name: t.prevMonth }).getAttribute("href"),
    ).toBe("/history?month=2026-09");
  });

  test("カレンダーへの切り替えの行き先には絞り込みを付けない", () => {
    expect(
      historySwitchHrefs(
        resolveHistoryPageQuery(
          { month: "2026-10", project: "11" },
          now,
          "list",
        ),
        now,
      ).timeline,
    ).toBe("/history?week=2026-10-26");
  });

  test.each([
    [
      { month: "2026-10", project: "11" },
      "/history/export?month=2026-10&project=11",
    ],
    [
      { from: "2026-10-01", to: "2026-10-15", client: "none" },
      "/history/export?from=2026-10-01&to=2026-10-15&client=none",
    ],
    [{ month: "2026-10", project: "99" }, "/history/export?month=2026-10"],
  ])("%j の CSV のリンクは %s", (params, href) => {
    renderFiltered(params);

    expect(
      screen.getByRole("link", { name: t.csv.export }).getAttribute("href"),
    ).toBe(href);
  });

  test("週のカレンダーの CSV のリンクは、URL に絞り込みがあっても週の期間だけ", () => {
    renderFiltered({ week: "2026-11-09", project: "11" });

    expect(
      screen.getByRole("link", { name: t.csv.export }).getAttribute("href"),
    ).toBe("/history/export?from=2026-11-09&to=2026-11-15");
  });

  test("週のカレンダーには絞り込みのプルダウンを出さない", () => {
    renderFiltered({ week: "2026-11-09", project: "11" });
    expect(screen.queryByRole("button", { name: /^絞り込み：/ })).toBeNull();
  });
});
