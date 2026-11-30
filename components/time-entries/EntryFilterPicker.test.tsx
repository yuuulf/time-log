import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { filterOptions, type EntryFilter } from "@/lib/time-entries/filter";
import { EntryFilterPicker } from "./EntryFilterPicker";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => push.mockClear());

const t = messages.history.filter;
const a = { id: 1, name: "A 社" };
const b = { id: 2, name: "B 社" };
const own = { id: 12, name: "社内ツール", color: "green", client: null };
const siteA = { id: 11, name: "サイト改修", color: "teal", client: a };
const app = { id: 13, name: "アプリ", color: "red", client: a };
const siteB = { id: 10, name: "サイト改修", color: "blue", client: b };
const options = filterOptions([siteB, siteA, own, app], [a, b]);

function setup(
  filter: EntryFilter = { kind: "all" },
  periodQuery: Record<string, string> = { month: "2026-11" },
  opts = options,
) {
  render(
    <EntryFilterPicker
      filter={filter}
      options={opts}
      periodQuery={periodQuery}
    />,
  );
  return screen.getByRole("button", { name: /^絞り込み：/ });
}

const open = (filter?: EntryFilter, opts = options) => {
  fireEvent.click(setup(filter, undefined, opts));
  return screen.getByRole("listbox", { name: t.label });
};

test("ボタンに今の絞り込みの名前を出す", () => {
  const trigger = setup();
  expect(trigger.textContent).toBe("すべて");
  expect(trigger.getAttribute("aria-label")).toBe("絞り込み：すべて");
  expect(trigger.getAttribute("aria-haspopup")).toBe("listbox");
  expect(trigger.querySelector('[class*="text-project-"]')).toBeNull();
});

test("プロジェクトで絞り込んでいるときは、ボタンにプロジェクトの色のアイコンと名前を出す", () => {
  const trigger = setup({ kind: "project", project: siteA });
  expect(trigger.textContent).toBe("サイト改修");
  expect(trigger.getAttribute("aria-label")).toBe("絞り込み：サイト改修");
  expect(trigger.querySelector(".text-project-teal")).not.toBeNull();
});

test("クライアントで絞り込んでいるときは「（クライアント名）（すべて）」を出す", () => {
  expect(setup({ kind: "client", client: a }).textContent).toBe(
    "A 社（すべて）",
  );
});

test("選択肢を「すべて」「プロジェクトなし」「クライアントなし」、クライアントなし、クライアントごとの見出しと「（すべて）」・プロジェクトの順に並べる", () => {
  const listbox = open();

  const shown = [
    ...listbox.querySelectorAll('[role="option"], [role="presentation"]'),
  ].map((el) => el.textContent);
  expect(shown).toEqual([
    "すべて",
    "プロジェクトなし",
    "クライアントなし",
    "社内ツール",
    "A 社",
    "A 社（すべて）",
    "サイト改修",
    "アプリ",
    "B 社",
    "B 社（すべて）",
    "サイト改修",
  ]);
  const groupA = screen.getByRole("group", { name: "A 社" });
  expect(
    within(groupA)
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["A 社（すべて）", "サイト改修", "アプリ"]);
  // プロジェクトの選択肢には色のアイコンを付ける
  expect(
    within(groupA)
      .getByRole("option", { name: "アプリ" })
      .querySelector(".text-project-red"),
  ).not.toBeNull();
});

test("アーカイブしたクライアントのまとまりには「（すべて）」を出さない", () => {
  open(undefined, filterOptions([siteB, siteA, own, app], [b]));

  expect(
    within(screen.getByRole("group", { name: "A 社" }))
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["サイト改修", "アプリ"]);
  expect(screen.queryByRole("option", { name: "A 社（すべて）" })).toBeNull();
});

test("今の絞り込みが選ばれた表示になり、フォーカスされる", () => {
  open({ kind: "project", project: siteB });

  const selected = within(
    screen.getByRole("group", { name: "B 社" }),
  ).getByRole("option", { name: "サイト改修" });
  expect(selected.getAttribute("aria-selected")).toBe("true");
  expect(document.activeElement).toBe(selected);
  expect(
    screen
      .getAllByRole("option")
      .filter((o) => o.getAttribute("aria-selected") === "true"),
  ).toHaveLength(1);
});

test("見出しを押しても選ばず、閉じない", () => {
  open();
  fireEvent.click(screen.getByText("A 社"));

  expect(push).not.toHaveBeenCalled();
  expect(screen.getByRole("listbox")).toBeDefined();
});

test("矢印キーは見出しを飛ばして移り、Enter で選ぶと表示中の月と絞り込みの URL に移る", () => {
  open();
  const options = screen.getAllByRole("option");

  // 「社内ツール」から下へ。見出し「A 社」を飛ばして「A 社（すべて）」へ
  options[3].focus();
  fireEvent.keyDown(options[3], { key: "ArrowDown" });
  expect(document.activeElement).toBe(options[4]);
  expect(options[4].textContent).toBe("A 社（すべて）");
  fireEvent.keyDown(options[4], { key: "Enter" });

  expect(push).toHaveBeenCalledWith("/history?month=2026-11&client=1");
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("期間の表示では、期間のクエリに絞り込みを付けた URL に移る", () => {
  fireEvent.click(
    setup({ kind: "all" }, { from: "2026-10-01", to: "2026-10-15" }),
  );
  fireEvent.click(screen.getByRole("option", { name: "プロジェクトなし" }));

  expect(push).toHaveBeenCalledWith(
    "/history?from=2026-10-01&to=2026-10-15&project=none",
  );
});

test.each([
  ["クライアントなし", "/history?month=2026-11&client=none"],
  ["社内ツール", "/history?month=2026-11&project=12"],
])("「%s」を選ぶと %s に移る", (name, href) => {
  open();
  fireEvent.click(screen.getByRole("option", { name }));
  expect(push).toHaveBeenCalledWith(href);
});

test("同じ名前でも、選んだクライアントのプロジェクトで絞り込む", () => {
  open();
  fireEvent.click(
    within(screen.getByRole("group", { name: "B 社" })).getByRole("option", {
      name: "サイト改修",
    }),
  );
  expect(push).toHaveBeenCalledWith("/history?month=2026-11&project=10");
});

test("「すべて」を選ぶと絞り込みを外した URL に移る", () => {
  open({ kind: "noProject" });
  fireEvent.click(screen.getByRole("option", { name: "すべて" }));
  expect(push).toHaveBeenCalledWith("/history?month=2026-11");
});

test("今と同じ絞り込みを選んでも移らない", () => {
  open({ kind: "client", client: a });
  fireEvent.click(screen.getByRole("option", { name: "A 社（すべて）" }));
  expect(push).not.toHaveBeenCalled();
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("Escape で選ばずに閉じ、ボタンにフォーカスを戻す", () => {
  open();
  fireEvent.keyDown(screen.getAllByRole("option")[0], { key: "Escape" });

  expect(screen.queryByRole("listbox")).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "絞り込み：すべて" }),
  );
  expect(push).not.toHaveBeenCalled();
});

test("ボタンで下矢印キーを押しても開く", () => {
  fireEvent.keyDown(setup(), { key: "ArrowDown" });
  expect(screen.getByRole("listbox")).toBeDefined();
});
