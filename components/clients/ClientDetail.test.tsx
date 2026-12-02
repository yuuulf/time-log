import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ClientDetail, ClientNotFound } from "./ClientDetail";

vi.mock("@/lib/clients/actions", () => ({
  updateClientAction: vi.fn(),
}));

const { updateClientAction } = await import("@/lib/clients/actions");
const t = messages.clients;

beforeEach(() => {
  vi.mocked(updateClientAction).mockReset().mockResolvedValue({ ok: true });
});

const client = { id: 3, name: "A 社", note: "担当: 山田さん" };
const projects = [
  { id: 5, name: "A 社サイト改修" },
  { id: 8, name: "A 社アプリ" },
];
const input = (label: string) =>
  screen.getByLabelText<HTMLInputElement | HTMLTextAreaElement>(label);

/** 最後に送った値 */
function lastSent() {
  const calls = vi.mocked(updateClientAction).mock.calls;
  const [id, , formData] = calls[calls.length - 1];
  return { id, formData };
}

describe("表示", () => {
  test("見出しにクライアント名を出し、クライアント名・備考・一覧へ戻るリンクを表示する", () => {
    render(<ClientDetail client={client} projects={projects} />);

    const heading = screen.getByRole("heading", { level: 1, name: "A 社" });
    expect(heading.className).toContain("text-xl");
    expect(input(t.name).value).toBe("A 社");
    expect(input(t.note).value).toBe("担当: 山田さん");
    expect(input(t.note).getAttribute("rows")).toBe("8");
    expect(
      screen
        .getByRole("link", { name: t.detail.backToList })
        .getAttribute("href"),
    ).toBe("/clients");
  });

  test("紐づいているプロジェクトを渡した順に、プロジェクトの詳細へのリンクで並べ、変更する欄は置かない", () => {
    render(<ClientDetail client={client} projects={projects} />);

    const section = screen.getByRole("region", { name: t.projects });
    const links = within(section).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "A 社サイト改修",
      "A 社アプリ",
    ]);
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/projects/5",
      "/projects/8",
    ]);
    expect(within(section).queryByRole("textbox")).toBeNull();
    expect(within(section).queryByRole("button")).toBeNull();
    expect(within(section).queryByRole("combobox")).toBeNull();
    expect(screen.queryByText(t.noProjects)).toBeNull();
  });

  test("紐づいているプロジェクトがなければ、その旨を表示する", () => {
    render(<ClientDetail client={client} projects={[]} />);

    const section = screen.getByRole("region", { name: t.projects });
    expect(within(section).getByText(t.noProjects)).toBeDefined();
    expect(within(section).queryByRole("list")).toBeNull();
  });

  test("アーカイブしたクライアントなら、見出しの下にその旨を表示し、編集もできる", () => {
    const { rerender } = render(
      <ClientDetail client={client} projects={projects} />,
    );
    expect(screen.queryByText(t.archived.notice)).toBeNull();

    rerender(<ClientDetail client={client} projects={projects} archived />);
    expect(screen.getByText(t.archived.notice)).toBeDefined();
    expect(input(t.name).hasAttribute("disabled")).toBe(false);
  });

  test("見つからないときは、その旨と一覧へ戻るリンクを表示する", () => {
    render(<ClientNotFound />);

    expect(screen.getByText(t.detail.notFound)).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: t.detail.backToList })
        .getAttribute("href"),
    ).toBe("/clients");
  });
});

describe("その場の編集", () => {
  test("クライアント名を変えてフォーカスが外れたら、今の値をすべて送る", async () => {
    render(<ClientDetail client={client} projects={projects} />);

    fireEvent.change(input(t.name), { target: { value: "A 株式会社" } });
    fireEvent.blur(input(t.name));

    await vi.waitFor(() => expect(updateClientAction).toHaveBeenCalledOnce());
    const { id, formData } = lastSent();
    expect(id).toBe(3);
    expect(Object.fromEntries(formData)).toEqual({
      name: "A 株式会社",
      note: "担当: 山田さん",
    });
  });

  test("備考だけを変えてフォーカスが外れたら送る", async () => {
    render(<ClientDetail client={client} projects={projects} />);

    fireEvent.change(input(t.note), { target: { value: "担当: 佐藤さん" } });
    fireEvent.blur(input(t.note));

    await vi.waitFor(() => expect(updateClientAction).toHaveBeenCalledOnce());
    expect(lastSent().formData.get("note")).toBe("担当: 佐藤さん");
  });

  test("値を変えずにフォーカスが外れても送らない", () => {
    render(<ClientDetail client={client} projects={projects} />);

    fireEvent.focus(input(t.note));
    fireEvent.blur(input(t.note));

    expect(updateClientAction).not.toHaveBeenCalled();
  });

  test("クライアント名は Enter で確定して送る", async () => {
    render(<ClientDetail client={client} projects={projects} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "A 株式会社" } });
    fireEvent.keyDown(name, { key: "Enter" });

    await vi.waitFor(() => expect(updateClientAction).toHaveBeenCalledOnce());
  });

  test("変換中の Enter では確定も保存もしない", () => {
    render(<ClientDetail client={client} projects={projects} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "A 株式会社" } });
    fireEvent.keyDown(name, { key: "Enter", isComposing: true });

    expect(updateClientAction).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(name);
  });

  test("備考の Enter では送らない（改行のため）", () => {
    render(<ClientDetail client={client} projects={projects} />);
    const note = input(t.note);
    note.focus();

    fireEvent.change(note, { target: { value: "1 行目" } });
    fireEvent.keyDown(note, { key: "Enter" });

    expect(updateClientAction).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(note);
  });

  test("Escape で保存済みの値に戻し、送らない", () => {
    render(<ClientDetail client={client} projects={projects} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "別の名前" } });
    fireEvent.keyDown(name, { key: "Escape" });

    expect(name.value).toBe("A 社");
    expect(updateClientAction).not.toHaveBeenCalled();
  });

  test.each([
    ["空", "", t.errors.nameRequired],
    ["ほかと同じ名前", "B 社", t.errors.nameTaken],
  ])(
    "クライアント名が%sなら理由を表示し、入力した値を残す",
    async (_, value, message) => {
      vi.mocked(updateClientAction).mockResolvedValue({
        errors: { name: message },
      });
      render(<ClientDetail client={client} projects={projects} />);
      const name = input(t.name);

      fireEvent.change(name, { target: { value } });
      fireEvent.blur(name);

      expect((await screen.findByRole("alert")).textContent).toBe(message);
      expect(name.value).toBe(value);
      expect(name.getAttribute("aria-invalid")).toBe("true");
    },
  );

  test("エラーの欄を保存済みの値に戻したらエラーを消す", async () => {
    vi.mocked(updateClientAction).mockResolvedValue({
      errors: { name: t.errors.nameRequired },
    });
    render(<ClientDetail client={client} projects={projects} />);
    fireEvent.change(input(t.name), { target: { value: "" } });
    fireEvent.blur(input(t.name));
    await screen.findByRole("alert");

    fireEvent.change(input(t.name), { target: { value: "A 社" } });
    fireEvent.blur(input(t.name));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(updateClientAction).toHaveBeenCalledOnce();
  });

  test("見つからないなどの全体のエラーも表示する", async () => {
    vi.mocked(updateClientAction).mockResolvedValue({
      errors: { form: t.errors.notFound },
    });
    render(<ClientDetail client={client} projects={projects} />);

    fireEvent.change(input(t.note), { target: { value: "x" } });
    fireEvent.blur(input(t.note));

    expect((await screen.findByRole("alert")).textContent).toBe(
      t.errors.notFound,
    );
  });

  test("保存の後にクライアントが新しくなったら、編集中でない欄だけを合わせる", () => {
    const { rerender } = render(
      <ClientDetail client={client} projects={projects} />,
    );
    fireEvent.change(input(t.name), { target: { value: "A 株式会社" } });
    fireEvent.change(input(t.note), { target: { value: "書きかけ" } });

    rerender(
      <ClientDetail
        client={{ ...client, name: "A 株式会社" }}
        projects={projects}
      />,
    );

    expect(input(t.name).value).toBe("A 株式会社");
    expect(input(t.note).value).toBe("書きかけ");
    expect(
      screen.getByRole("heading", { level: 1, name: "A 株式会社" }),
    ).toBeDefined();
  });
});

test("見出しの下はほかのページと同じ 16px（戻るリンクと見出しのまとまりに mb-4）", () => {
  render(<ClientDetail client={client} projects={projects} />);

  expect(
    screen.getByRole("heading", { level: 1 }).parentElement?.className,
  ).toContain("mb-4");
});
