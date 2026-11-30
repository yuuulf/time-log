import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ClientPicker, type ClientOption } from "./ClientPicker";

const t = messages.projects;
const clients = [
  { id: 1, name: "A 社" },
  { id: 2, name: "B 社" },
];

function setup(value: ClientOption | null = clients[0]) {
  const onChange = vi.fn();
  render(
    <div>
      <ClientPicker value={value} clients={clients} onChange={onChange} />
      <button type="button">外のボタン</button>
    </div>,
  );
  const trigger = screen.getByRole("button", {
    name: t.clientButton(value?.name ?? t.noClient),
  });
  return { trigger, onChange };
}

test("ボタンに今のクライアントの名前を出し、入力欄と同じ枠線を付ける", () => {
  const { trigger } = setup();
  expect(trigger.textContent).toBe("A 社");
  expect(trigger.getAttribute("aria-label")).toBe("クライアント：A 社");
  expect(trigger.getAttribute("title")).toBe("A 社");
  expect(trigger.getAttribute("aria-haspopup")).toBe("listbox");
  expect(trigger.className).toContain("border-border");
});

test("クライアントがなければ「クライアントなし」と出す", () => {
  const { trigger } = setup(null);
  expect(trigger.textContent).toBe(t.noClient);
});

test("開くと「クライアントなし」を先頭に選択肢が渡した順に並び、今の項目が選ばれてフォーカスされる", () => {
  const { trigger } = setup();
  fireEvent.click(trigger);

  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("listbox", { name: t.client })).toBeDefined();
  const options = screen.getAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    t.noClient,
    "A 社",
    "B 社",
  ]);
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

test("「クライアントなし」を選ぶと null を渡す", () => {
  const { trigger, onChange } = setup();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: t.noClient }));
  expect(onChange).toHaveBeenCalledWith(null);
});

test("今と同じ項目を選んでも onChange は呼ばない", () => {
  const { trigger, onChange } = setup();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "A 社" }));
  expect(onChange).not.toHaveBeenCalled();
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

test("選択肢にない（アーカイブした）クライアントは、ボタンに名前を出すが選択肢には出さない", () => {
  const { trigger } = setup({ id: 9, name: "C 社" });
  expect(trigger.textContent).toBe("C 社");

  fireEvent.click(trigger);
  const options = screen.getAllByRole("option");
  expect(options.map((o) => o.textContent)).toEqual([
    t.noClient,
    "A 社",
    "B 社",
  ]);
  expect(options.some((o) => o.getAttribute("aria-selected") === "true")).toBe(
    false,
  );
  // どれも選ばれていないので、先頭にフォーカスする
  expect(document.activeElement).toBe(options[0]);
});

test("id を渡すとボタンに付け、エラーの属性も渡す", () => {
  render(
    <ClientPicker
      id="client-field"
      value={null}
      clients={clients}
      onChange={vi.fn()}
      aria-invalid
      aria-describedby="client-error"
    />,
  );
  const trigger = screen.getByRole("button", {
    name: t.clientButton(t.noClient),
  });
  expect(trigger.id).toBe("client-field");
  expect(trigger.getAttribute("aria-invalid")).toBe("true");
  expect(trigger.getAttribute("aria-describedby")).toBe("client-error");
});
