import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { projectColorName } from "@/lib/projects/colors";
import { BackLink, ProjectFields } from "./ProjectFields";

const t = messages.projects;
const clients = [
  { id: 1, name: "自社" },
  { id: 2, name: "A 社" },
];
const values = {
  name: "社内ツール",
  color: "violet",
  clientId: "1",
  description: "説明",
};
const input = (label: string) =>
  screen.getByLabelText<HTMLInputElement | HTMLTextAreaElement>(label);
const clientButton = (name: string) =>
  screen.getByRole("button", { name: t.clientButton(name) });

function renderFields(props: Partial<ComponentProps<typeof ProjectFields>>) {
  return render(
    <ProjectFields
      idPrefix="p"
      values={values}
      errors={{}}
      onChange={vi.fn()}
      onColorChange={vi.fn()}
      clients={clients}
      onClientChange={vi.fn()}
      {...props}
    />,
  );
}

test("名前・色・クライアント・説明の欄に値を入れて並べ、クライアント名を文字で入力する欄はない", () => {
  renderFields({});

  expect(input(t.name).value).toBe("社内ツール");
  expect(clientButton("自社").textContent).toBe("自社");
  // ラベル「クライアント」はプルダウンのボタンを指す
  expect(
    screen.getByText(t.client, { selector: "label" }).getAttribute("for"),
  ).toBe(clientButton("自社").id);
  expect(input(t.description).value).toBe("説明");
  expect(input(t.description).getAttribute("rows")).toBe("8");
  expect(
    screen.getByRole<HTMLInputElement>("radio", {
      name: projectColorName("violet"),
    }).checked,
  ).toBe(true);
  expect(screen.getAllByRole("textbox")).toHaveLength(2);
  // name を付けないとき（詳細画面）は、フォームで送らない
  expect(input(t.name).getAttribute("name")).toBeNull();
  expect(document.querySelector('input[name="clientId"]')).toBeNull();
});

test("クライアントがなければ「クライアントなし」と出す", () => {
  renderFields({ values: { ...values, clientId: "" } });

  expect(clientButton(t.noClient).textContent).toBe(t.noClient);
});

test("named なら欄に name を付け、選んだクライアントの id を hidden で送る", () => {
  renderFields({ named: true });

  expect(input(t.name).getAttribute("name")).toBe("name");
  expect(input(t.description).getAttribute("name")).toBe("description");
  expect(screen.getAllByRole("radio")[0].getAttribute("name")).toBe("color");
  const hidden = document.querySelector<HTMLInputElement>(
    'input[type="hidden"][name="clientId"]',
  );
  expect(hidden?.value).toBe("1");
});

test("入力・色・クライアントの選択を知らせ、欄ごとのエラーを表示する", () => {
  const onChange = vi.fn();
  const onColorChange = vi.fn();
  const onClientChange = vi.fn();
  renderFields({
    errors: { name: t.errors.nameTaken },
    onChange,
    onColorChange,
    onClientChange,
  });

  fireEvent.change(input(t.description), { target: { value: "新しい説明" } });
  fireEvent.click(
    screen.getByRole("radio", { name: projectColorName("teal") }),
  );
  fireEvent.click(clientButton("自社"));
  fireEvent.click(screen.getByRole("option", { name: "A 社" }));

  expect(onChange).toHaveBeenCalledWith("description", "新しい説明");
  expect(onColorChange).toHaveBeenCalledWith("teal");
  expect(onClientChange).toHaveBeenCalledWith("2");
  expect(input(t.name).getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("alert").textContent).toBe(t.errors.nameTaken);
});

test("「クライアントなし」を選ぶと空の文字を知らせる", () => {
  const onClientChange = vi.fn();
  renderFields({ onClientChange });

  fireEvent.click(clientButton("自社"));
  fireEvent.click(screen.getByRole("option", { name: t.noClient }));

  expect(onClientChange).toHaveBeenCalledWith("");
});

test("クライアントのエラーはプルダウンに印を付けて表示する", () => {
  renderFields({ errors: { clientId: t.errors.clientUnavailable } });

  const button = clientButton("自社");
  expect(button.getAttribute("aria-invalid")).toBe("true");
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe(t.errors.clientUnavailable);
  expect(button.getAttribute("aria-describedby")).toBe(alert.id);
});

test("保存済みのクライアントが選択肢にない（アーカイブ済み）ときは、その名前を出す", () => {
  renderFields({
    values: { ...values, clientId: "9" },
    savedClient: { id: 9, name: "C 社" },
  });

  fireEvent.click(clientButton("C 社"));
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    t.noClient,
    "自社",
    "A 社",
  ]);
});

test("入力欄は、フォーカスしたとき枠をテーマ色にし、エラーの欄はエラーの印を残す", () => {
  renderFields({ errors: { name: t.errors.nameTaken } });

  for (const label of [t.name, t.description]) {
    expect(input(label).className).toContain("focus:border-primary");
  }
  expect(clientButton("自社").className).toContain(
    "focus-visible:border-primary",
  );
  expect(input(t.name).getAttribute("aria-invalid")).toBe("true");
  expect(input(t.name).className).toContain(
    "aria-[invalid=true]:border-danger",
  );
});

test("一覧へ戻るリンク", () => {
  render(<BackLink />);

  expect(
    screen
      .getByRole("link", { name: t.detail.backToList })
      .getAttribute("href"),
  ).toBe("/projects");
});
