import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { projectColorName } from "@/lib/projects/colors";
import { ProjectDetail, ProjectNotFound } from "./ProjectDetail";

vi.mock("@/lib/projects/actions", () => ({
  updateProjectAction: vi.fn(),
}));

const { updateProjectAction } = await import("@/lib/projects/actions");
const t = messages.projects;

beforeEach(() => {
  vi.mocked(updateProjectAction).mockReset().mockResolvedValue({ ok: true });
});
const clients = [
  { id: 1, name: "自社" },
  { id: 2, name: "A 社" },
];
const project = {
  id: 3,
  name: "社内ツール",
  color: "violet",
  client: { id: 1, name: "自社" },
  description: "社内向けの管理ツール",
};
const clientButton = (name: string) =>
  screen.getByRole("button", { name: t.clientButton(name) });
const input = (label: string) =>
  screen.getByLabelText<HTMLInputElement | HTMLTextAreaElement>(label);

test("見出しにプロジェクト名を出し、全項目と一覧へ戻るリンクを表示する", () => {
  render(<ProjectDetail project={project} clients={clients} />);

  expect(
    screen.getByRole("heading", { level: 1, name: "社内ツール" }),
  ).toBeDefined();
  expect(input(t.name).value).toBe("社内ツール");
  expect(clientButton("自社").textContent).toBe("自社");
  expect(input(t.description).value).toBe("社内向けの管理ツール");
  // 説明の欄は 8 行分の高さ
  expect(input(t.description).getAttribute("rows")).toBe("8");
  expect(
    screen.getByRole<HTMLInputElement>("radio", {
      name: projectColorName("violet"),
    }).checked,
  ).toBe(true);
  expect(screen.getAllByRole("radio")).toHaveLength(10);
  expect(
    screen
      .getByRole("link", { name: t.detail.backToList })
      .getAttribute("href"),
  ).toBe("/projects");
});

test("クライアントが紐づいていなければ「クライアントなし」を表示する", () => {
  render(
    <ProjectDetail project={{ ...project, client: null }} clients={clients} />,
  );

  expect(clientButton(t.noClient).textContent).toBe(t.noClient);
});

test("アーカイブしたプロジェクトなら、見出しの下にその旨を表示する", () => {
  const { rerender } = render(
    <ProjectDetail project={project} clients={clients} />,
  );
  expect(screen.queryByText(t.archived.notice)).toBeNull();

  rerender(<ProjectDetail project={project} clients={clients} archived />);
  expect(screen.getByText(t.archived.notice)).toBeDefined();
  // アーカイブしていても編集できる
  expect(input(t.name).hasAttribute("disabled")).toBe(false);
});

test("見つからないときは、その旨と一覧へ戻るリンクを表示する", () => {
  render(<ProjectNotFound />);

  expect(screen.getByText(t.detail.notFound)).toBeDefined();
  expect(screen.getByRole("link", { name: t.detail.backToList })).toBeDefined();
});

/** 最後に送った値 */
function lastSent() {
  const calls = vi.mocked(updateProjectAction).mock.calls;
  const [id, , formData] = calls[calls.length - 1];
  return { id, formData };
}
const radio = (color: Parameters<typeof projectColorName>[0]) =>
  screen.getByRole<HTMLInputElement>("radio", {
    name: projectColorName(color),
  });

describe("その場の編集", () => {
  test("名前を変えてフォーカスが外れたら、今の値をすべて送る", async () => {
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.change(input(t.name), { target: { value: "社内ツール開発" } });
    fireEvent.blur(input(t.name));

    await vi.waitFor(() => expect(updateProjectAction).toHaveBeenCalledOnce());
    const { id, formData } = lastSent();
    expect(id).toBe(3);
    expect(Object.fromEntries(formData)).toEqual({
      name: "社内ツール開発",
      color: "violet",
      clientId: "1",
      description: "社内向けの管理ツール",
    });
  });

  test("値を変えずにフォーカスが外れても送らない", () => {
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.focus(input(t.description));
    fireEvent.blur(input(t.description));

    expect(updateProjectAction).not.toHaveBeenCalled();
  });

  test("名前は Enter で確定して送る", async () => {
    render(<ProjectDetail project={project} clients={clients} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "社内ツール開発" } });
    fireEvent.keyDown(name, { key: "Enter" });

    await vi.waitFor(() => expect(updateProjectAction).toHaveBeenCalledOnce());
    expect(lastSent().formData.get("name")).toBe("社内ツール開発");
  });

  test("クライアントは選んだら送る", async () => {
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.click(clientButton("自社"));
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));

    await vi.waitFor(() => expect(updateProjectAction).toHaveBeenCalledOnce());
    expect(lastSent().formData.get("clientId")).toBe("2");
    expect(clientButton("A 社")).toBeDefined();
  });

  test("「クライアントなし」を選ぶと空のクライアントを送る", async () => {
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.click(clientButton("自社"));
    fireEvent.click(screen.getByRole("option", { name: t.noClient }));

    await vi.waitFor(() => expect(updateProjectAction).toHaveBeenCalledOnce());
    expect(lastSent().formData.get("clientId")).toBe("");
  });

  test("アーカイブしたクライアントが紐づいていれば、名前を出すが選択肢には出さず、そのまま説明を保存できる", async () => {
    render(
      <ProjectDetail
        project={{ ...project, client: { id: 9, name: "C 社" } }}
        clients={clients}
      />,
    );

    fireEvent.click(clientButton("C 社"));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      t.noClient,
      "自社",
      "A 社",
    ]);
    fireEvent.keyDown(screen.getAllByRole("option")[0], { key: "Escape" });

    fireEvent.change(input(t.description), { target: { value: "新しい説明" } });
    fireEvent.blur(input(t.description));

    await vi.waitFor(() => expect(updateProjectAction).toHaveBeenCalledOnce());
    expect(lastSent().formData.get("clientId")).toBe("9");
    expect(lastSent().formData.get("description")).toBe("新しい説明");
  });

  test("選んだクライアントが見つからなければ理由を表示する", async () => {
    vi.mocked(updateProjectAction).mockResolvedValue({
      errors: { clientId: t.errors.clientUnavailable },
    });
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.click(clientButton("自社"));
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      t.errors.clientUnavailable,
    );
    expect(clientButton("A 社").getAttribute("aria-invalid")).toBe("true");
  });

  test("変換中の Enter では確定も保存もしない", () => {
    render(<ProjectDetail project={project} clients={clients} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "社内ツール開発" } });
    fireEvent.keyDown(name, { key: "Enter", isComposing: true });

    expect(updateProjectAction).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(name);
  });

  test("変換中の Escape では元に戻さない", () => {
    render(<ProjectDetail project={project} clients={clients} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "社内ツール開発" } });
    fireEvent.keyDown(name, { key: "Escape", keyCode: 229 });

    expect(name.value).toBe("社内ツール開発");
    expect(document.activeElement).toBe(name);
  });

  test("説明の Enter では送らない（改行のため）", () => {
    render(<ProjectDetail project={project} clients={clients} />);
    const description = input(t.description);
    description.focus();

    fireEvent.change(description, { target: { value: "1 行目" } });
    fireEvent.keyDown(description, { key: "Enter" });

    expect(updateProjectAction).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(description);
  });

  test("Escape で保存済みの値に戻し、送らない", () => {
    render(<ProjectDetail project={project} clients={clients} />);
    const name = input(t.name);
    name.focus();

    fireEvent.change(name, { target: { value: "別の名前" } });
    fireEvent.keyDown(name, { key: "Escape" });

    expect(name.value).toBe("社内ツール");
    expect(updateProjectAction).not.toHaveBeenCalled();
  });

  test("色は選んだら送る", async () => {
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.click(radio("teal"));

    await vi.waitFor(() => expect(updateProjectAction).toHaveBeenCalledOnce());
    expect(lastSent().formData.get("color")).toBe("teal");
    expect(radio("teal").checked).toBe(true);
  });

  test("入力エラーなら理由を表示し、入力した値を残す", async () => {
    vi.mocked(updateProjectAction).mockResolvedValue({
      errors: { name: t.errors.nameTaken },
    });
    render(<ProjectDetail project={project} clients={clients} />);
    const name = input(t.name);

    fireEvent.change(name, { target: { value: "A 社サイト改修" } });
    fireEvent.blur(name);

    expect((await screen.findByRole("alert")).textContent).toBe(
      t.errors.nameTaken,
    );
    expect(name.value).toBe("A 社サイト改修");
    expect(name.getAttribute("aria-invalid")).toBe("true");
  });

  test("エラーの欄を保存済みの値に戻したらエラーを消す", async () => {
    vi.mocked(updateProjectAction).mockResolvedValue({
      errors: { name: t.errors.nameRequired },
    });
    render(<ProjectDetail project={project} clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "" } });
    fireEvent.blur(input(t.name));
    await screen.findByRole("alert");

    fireEvent.change(input(t.name), { target: { value: "社内ツール" } });
    fireEvent.blur(input(t.name));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(updateProjectAction).toHaveBeenCalledOnce();
  });

  test("名前の誤りを Escape で戻すと、保存していない色で保存し直し、誤りを消す", async () => {
    vi.mocked(updateProjectAction)
      .mockResolvedValueOnce({ errors: { name: t.errors.nameRequired } })
      .mockResolvedValueOnce({ errors: { name: t.errors.nameRequired } })
      .mockResolvedValueOnce({ ok: true });
    render(<ProjectDetail project={project} clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "" } });
    fireEvent.blur(input(t.name));
    await screen.findByText(t.errors.nameRequired);
    // 名前が空のまま色を選ぶので、色も保存されない
    fireEvent.click(
      screen.getByRole("radio", { name: projectColorName("blue") }),
    );
    await vi.waitFor(() =>
      expect(updateProjectAction).toHaveBeenCalledTimes(2),
    );

    fireEvent.keyDown(input(t.name), { key: "Escape" });
    fireEvent.blur(input(t.name));

    await vi.waitFor(() =>
      expect(updateProjectAction).toHaveBeenCalledTimes(3),
    );
    const formData = vi.mocked(updateProjectAction).mock.calls[2][2];
    expect(formData.get("name")).toBe("社内ツール");
    expect(formData.get("color")).toBe("blue");
    await vi.waitFor(() =>
      expect(screen.queryByText(t.errors.nameRequired)).toBeNull(),
    );
  });

  test("値を変えずに名前のフォーカスを外しても、保存していないクライアントがあれば送り直し、誤りを残す", async () => {
    vi.mocked(updateProjectAction).mockResolvedValue({
      errors: { clientId: t.errors.nameTakenInClient },
    });
    render(<ProjectDetail project={project} clients={clients} />);
    fireEvent.click(clientButton("自社"));
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));
    expect(await screen.findByText(t.errors.nameTakenInClient)).toBeDefined();
    expect(clientButton("A 社").getAttribute("aria-invalid")).toBe("true");

    fireEvent.focus(input(t.name));
    fireEvent.blur(input(t.name));

    await vi.waitFor(() =>
      expect(updateProjectAction).toHaveBeenCalledTimes(2),
    );
    expect(
      vi.mocked(updateProjectAction).mock.calls[1][2].get("clientId"),
    ).toBe("2");
    expect(screen.getByText(t.errors.nameTakenInClient)).toBeDefined();
  });

  test("見つからないなどの全体のエラーも表示する", async () => {
    vi.mocked(updateProjectAction).mockResolvedValue({
      errors: { form: t.errors.notFound },
    });
    render(<ProjectDetail project={project} clients={clients} />);

    fireEvent.click(radio("teal"));

    expect((await screen.findByRole("alert")).textContent).toBe(
      t.errors.notFound,
    );
  });

  test("保存の後にプロジェクトが新しくなったら、編集中でない欄だけを合わせる", () => {
    const { rerender } = render(
      <ProjectDetail project={project} clients={clients} />,
    );
    // 名前を保存したあと、説明を編集している途中
    fireEvent.change(input(t.name), { target: { value: "社内ツール開発" } });
    fireEvent.change(input(t.description), { target: { value: "書きかけ" } });

    rerender(
      <ProjectDetail
        project={{
          ...project,
          name: "社内ツール開発",
          client: { id: 2, name: "A 社" },
        }}
        clients={clients}
      />,
    );

    expect(input(t.name).value).toBe("社内ツール開発");
    expect(input(t.description).value).toBe("書きかけ");
    expect(clientButton("A 社")).toBeDefined();
    expect(
      screen.getByRole("heading", { level: 1, name: "社内ツール開発" }),
    ).toBeDefined();
  });
});

test("見出しはほかのページと同じ 20px の太字", () => {
  render(<ProjectDetail project={project} clients={clients} />);

  expect(
    screen.getByRole("heading", { level: 1, name: "社内ツール" }).className,
  ).toContain("text-xl");
});

test("見出しの下はほかのページと同じ 16px（戻るリンクと見出しのまとまりに mb-4）", () => {
  render(<ProjectDetail project={project} clients={clients} />);

  expect(
    screen.getByRole("heading", { level: 1, name: "社内ツール" }).parentElement
      ?.className,
  ).toContain("mb-4");
});
