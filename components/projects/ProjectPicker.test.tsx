import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ProjectPicker } from "./ProjectPicker";

const t = messages.timeEntries;
const projects = [
  { id: 1, name: "社内ツール", color: "teal", client: null },
  { id: 2, name: "A 社サイト改修", color: "blue", client: null },
];

function setup(value: (typeof projects)[number] | null = projects[0]) {
  const onChange = vi.fn();
  render(
    <div>
      <ProjectPicker value={value} projects={projects} onChange={onChange} />
      <button type="button">外のボタン</button>
    </div>,
  );
  const trigger = screen.getByRole("button", {
    name: t.projectButton(value?.name ?? t.noProject),
  });
  return { trigger, onChange };
}

test("ボタンに今のプロジェクトの色のアイコンと名前を出す", () => {
  const { trigger } = setup();
  expect(trigger.textContent).toBe("社内ツール");
  expect(trigger.getAttribute("aria-label")).toBe("プロジェクト：社内ツール");
  expect(trigger.getAttribute("title")).toBe("社内ツール");
  expect(trigger.getAttribute("aria-haspopup")).toBe("listbox");
  expect(trigger.querySelector(".text-project-teal")).not.toBeNull();
});

test("プロジェクトがなければ「プロジェクトなし」と出し、アイコンは出さない", () => {
  const { trigger } = setup(null);
  expect(trigger.textContent).toBe(t.noProject);
  expect(trigger.querySelector('[class*="text-project-"]')).toBeNull();
});

test("開くと選択肢が登録順に色のアイコン付きで並び、今の項目が選ばれてフォーカスされる", () => {
  const { trigger } = setup();
  fireEvent.click(trigger);

  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  const options = screen.getAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    t.noProject,
    "社内ツール",
    "A 社サイト改修",
  ]);
  expect(options[0].querySelector('[class*="text-project-"]')).toBeNull();
  expect(options[1].querySelector(".text-project-teal")).not.toBeNull();
  expect(options[2].querySelector(".text-project-blue")).not.toBeNull();
  expect(options.map((o) => o.getAttribute("aria-selected"))).toEqual([
    "false",
    "true",
    "false",
  ]);
  expect(document.activeElement).toBe(options[1]);
});

test("矢印キーで移り、Enter で選ぶと onChange が呼ばれて閉じる", () => {
  const { trigger, onChange } = setup();
  fireEvent.click(trigger);
  const options = screen.getAllByRole("option");

  fireEvent.keyDown(options[1], { key: "ArrowDown" });
  expect(document.activeElement).toBe(options[2]);
  fireEvent.keyDown(options[2], { key: "Enter" });

  expect(onChange).toHaveBeenCalledWith(2);
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

test("「プロジェクトなし」を選ぶと null を渡す", () => {
  const { trigger, onChange } = setup();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: t.noProject }));
  expect(onChange).toHaveBeenCalledWith(null);
});

test("今と同じ項目を選んでも onChange は呼ばない", () => {
  const { trigger, onChange } = setup();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "社内ツール" }));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.queryByRole("listbox")).toBeNull();
});

test("ボタンで下矢印キーを押しても開く", () => {
  const { trigger } = setup();
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(screen.getByRole("listbox")).toBeDefined();
});

test("Escape と外側を押したときは選ばずに閉じる", () => {
  const { trigger, onChange } = setup();
  fireEvent.click(trigger);
  fireEvent.keyDown(screen.getAllByRole("option")[0], { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(document.activeElement).toBe(trigger);

  fireEvent.click(trigger);
  fireEvent.pointerDown(screen.getByRole("button", { name: "外のボタン" }));
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

test("一覧用はふだん枠線を出さず、フォーム用は常に枠線を出す", () => {
  const { rerender } = render(
    <ProjectPicker value={null} projects={projects} onChange={vi.fn()} />,
  );
  const button = () =>
    screen.getByRole("button", { name: t.projectButton(t.noProject) });
  expect(button().className).toContain("border-transparent");

  rerender(
    <ProjectPicker
      value={null}
      projects={projects}
      onChange={vi.fn()}
      variant="field"
    />,
  );
  expect(button().className).toContain("border-border");
  expect(button().className).not.toContain("border-transparent");
});

test("一覧用・フォーム用とも、キーボードでフォーカスしたとき枠をテーマ色にする", () => {
  const { rerender } = render(
    <ProjectPicker value={null} projects={projects} onChange={vi.fn()} />,
  );
  const button = () =>
    screen.getByRole("button", { name: t.projectButton(t.noProject) });
  expect(button().className).toContain("focus-visible:border-primary");
  expect(button().className).not.toContain("focus-visible:border-border");

  rerender(
    <ProjectPicker
      value={null}
      projects={projects}
      onChange={vi.fn()}
      variant="field"
    />,
  );
  expect(button().className).toContain("focus-visible:border-primary");
});

test("今の値が選択肢にない（アーカイブした）ときは、ボタンに今の値を出し、どの選択肢も選ばれている表示にしない", () => {
  const archived = { id: 9, name: "旧案件", color: "brown", client: null };
  const onChange = vi.fn();
  render(
    <ProjectPicker value={archived} projects={projects} onChange={onChange} />,
  );

  const trigger = screen.getByRole("button", {
    name: t.projectButton("旧案件"),
  });
  expect(trigger.textContent).toBe("旧案件");
  expect(trigger.querySelector(".text-project-brown")).not.toBeNull();

  fireEvent.click(trigger);
  const options = screen.getAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    t.noProject,
    "社内ツール",
    "A 社サイト改修",
  ]);
  expect(options.some((o) => o.getAttribute("aria-selected") === "true")).toBe(
    false,
  );
  expect(document.activeElement).toBe(options[0]);

  // 「プロジェクトなし」を選ぶと外せる
  fireEvent.click(options[0]);
  expect(onChange).toHaveBeenCalledWith(null);
});

describe("クライアントごとのまとまり", () => {
  const a = { id: 1, name: "A 社" };
  const b = { id: 2, name: "B 社" };
  // 登録順。クライアントの登録順（id）とプロジェクトの登録順は違ってもよい
  const grouped = [
    { id: 10, name: "サイト改修", color: "blue", client: b },
    { id: 11, name: "サイト改修", color: "teal", client: a },
    { id: 12, name: "社内ツール", color: "green", client: null },
    { id: 13, name: "アプリ", color: "red", client: a },
  ];

  function open(value: (typeof grouped)[number] | null = null) {
    const onChange = vi.fn();
    render(
      <ProjectPicker value={value} projects={grouped} onChange={onChange} />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: t.projectButton(value?.name ?? t.noProject),
      }),
    );
    return { onChange, listbox: screen.getByRole("listbox") };
  }

  test("「プロジェクトなし」、クライアントなし、クライアントの登録順の見出しとプロジェクトの順に並ぶ", () => {
    const { listbox } = open();

    // 見出しも含めた表示の順
    const shown = [
      ...listbox.querySelectorAll('[role="option"], [role="presentation"]'),
    ].map((el) => el.textContent);
    expect(shown).toEqual([
      t.noProject,
      "社内ツール",
      "A 社",
      "サイト改修",
      "アプリ",
      "B 社",
      "サイト改修",
    ]);
  });

  test("見出しは選択肢ではなく、まとまり（group）の名前になる", () => {
    open();

    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      t.noProject,
      "社内ツール",
      "サイト改修",
      "アプリ",
      "サイト改修",
    ]);
    const groupA = screen.getByRole("group", { name: "A 社" });
    expect(
      within(groupA)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["サイト改修", "アプリ"]);
    expect(
      within(screen.getByRole("group", { name: "B 社" }))
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["サイト改修"]);
    // クライアントなしのプロジェクトはまとまりに入らない
    expect(
      within(groupA).queryByRole("option", { name: "社内ツール" }),
    ).toBeNull();
  });

  test("見出しを押しても選ばず、閉じない", () => {
    const { onChange } = open();

    fireEvent.click(screen.getByText("A 社"));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeDefined();
  });

  test("矢印キーは見出しを飛ばして移り、同じ名前でも選んだクライアントのプロジェクトを渡す", () => {
    const { onChange } = open();
    const options = screen.getAllByRole("option");

    fireEvent.keyDown(options[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(options[1]);
    fireEvent.keyDown(options[1], { key: "ArrowDown" });
    // 見出し「A 社」を飛ばして「A 社」の「サイト改修」へ
    expect(document.activeElement).toBe(options[2]);
    fireEvent.keyDown(options[2], { key: "ArrowDown" });
    fireEvent.keyDown(options[3], { key: "ArrowDown" });
    expect(document.activeElement).toBe(options[4]);
    fireEvent.keyDown(options[4], { key: "Enter" });

    // 「B 社」の「サイト改修」
    expect(onChange).toHaveBeenCalledWith(10);
  });

  test("今のプロジェクトは、まとまりの中で選ばれている表示になり、フォーカスされる", () => {
    open(grouped[1]);

    const groupA = screen.getByRole("group", { name: "A 社" });
    const selected = within(groupA).getByRole("option", {
      name: "サイト改修",
    });
    expect(selected.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(selected);
    expect(
      screen
        .getAllByRole("option")
        .filter((o) => o.getAttribute("aria-selected") === "true"),
    ).toHaveLength(1);
  });

  test("選択肢にないクライアント（選べるプロジェクトがない）の見出しは出さない", () => {
    open();

    expect(screen.queryByText("C 社")).toBeNull();
    expect(screen.getAllByRole("group")).toHaveLength(2);
  });

  test("クライアントが紐づいたプロジェクトがなければ、まとまりは作らない", () => {
    render(
      <ProjectPicker value={null} projects={projects} onChange={vi.fn()} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: t.projectButton(t.noProject) }),
    );

    expect(screen.queryByRole("group")).toBeNull();
  });
});
