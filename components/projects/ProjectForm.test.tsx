import { Activity } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { PROJECT_COLORS, projectColorName } from "@/lib/projects/colors";
import { ProjectForm } from "./ProjectForm";

vi.mock("@/lib/projects/actions", () => ({
  createProjectAction: vi.fn(),
}));

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { createProjectAction } = await import("@/lib/projects/actions");
const t = messages.projects;
const clients = [
  { id: 1, name: "A 社" },
  { id: 2, name: "B 社" },
];

beforeEach(() => {
  vi.mocked(createProjectAction).mockReset().mockResolvedValue({ ok: true });
  router.push.mockReset();
});

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const radio = (color: (typeof PROJECT_COLORS)[number]) =>
  screen.getByRole<HTMLInputElement>("radio", {
    name: projectColorName(color),
  });

describe("登録", () => {
  test("一覧へ戻るリンク・見出し・項目・「作成」を並べ、「作成」は右端に置く", () => {
    render(<ProjectForm clients={clients} />);

    expect(
      screen
        .getByRole("link", { name: t.detail.backToList })
        .getAttribute("href"),
    ).toBe("/projects");
    expect(
      screen.getByRole("heading", { level: 1, name: t.formHeading }),
    ).toBeDefined();
    expect(input(t.name).value).toBe("");
    expect(input(t.description).getAttribute("rows")).toBe("8");
    const submit = screen.getByRole("button", { name: t.actions.createSubmit });
    expect(submit.getAttribute("type")).toBe("submit");
    expect(submit.parentElement?.className).toContain("justify-end");
    // 作成ボタンは項目（説明の欄）より後ろにある
    expect(
      input(t.description).compareDocumentPosition(submit) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("クライアントは最初「クライアントなし」で、選択肢は「クライアントなし」と渡したクライアント", () => {
    render(<ProjectForm clients={clients} />);

    fireEvent.click(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    );
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      t.noClient,
      "A 社",
      "B 社",
    ]);
  });

  test("クライアントを選ばずに作成すると、空のクライアントを送る", async () => {
    render(<ProjectForm clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "社内ツール" } });

    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );

    await vi.waitFor(() => expect(createProjectAction).toHaveBeenCalledOnce());
    const [, formData] = vi.mocked(createProjectAction).mock.calls[0];
    expect(formData.get("clientId")).toBe("");
  });

  test("選んだクライアントが見つからなければ理由を表示し、選んだ値を残す", async () => {
    vi.mocked(createProjectAction).mockResolvedValue({
      errors: { clientId: t.errors.clientUnavailable },
    });
    render(<ProjectForm clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "A 社サイト改修" } });
    fireEvent.click(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    );
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));

    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );

    expect(await screen.findByText(t.errors.clientUnavailable)).toBeDefined();
    expect(
      screen
        .getByRole("button", { name: t.clientButton("A 社") })
        .getAttribute("aria-invalid"),
    ).toBe("true");
    expect(router.push).not.toHaveBeenCalled();
  });

  test("選んだクライアントが選択肢から消えたら「クライアントなし」と表示し、空のクライアントを送る", async () => {
    const { rerender } = render(<ProjectForm clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "A 社サイト改修" } });
    fireEvent.click(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    );
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));

    // 「A 社」がアーカイブされて、選択肢が新しくなった
    rerender(<ProjectForm clients={clients.filter((c) => c.id !== 1)} />);
    expect(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    ).toBeDefined();
    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );

    await vi.waitFor(() => expect(createProjectAction).toHaveBeenCalledOnce());
    const [, formData] = vi.mocked(createProjectAction).mock.calls[0];
    expect(formData.get("clientId")).toBe("");
  });

  test("色の選択肢は 10 個で、最初は先頭の色を選んでいる", () => {
    render(<ProjectForm clients={clients} />);

    const group = screen.getByRole("group", { name: t.color });
    expect(group.querySelectorAll("input[type=radio]")).toHaveLength(10);
    expect(radio(PROJECT_COLORS[0]).checked).toBe(true);
    expect(
      screen.getByTitle(projectColorName("sky")).querySelector("input"),
    ).toBeDefined();
  });

  test("入力を送り、作成できたら一覧に戻る", async () => {
    render(<ProjectForm clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "A 社サイト改修" } });
    fireEvent.click(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    );
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));
    fireEvent.change(input(t.description), { target: { value: "説明" } });
    fireEvent.click(radio("blue"));

    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );

    await vi.waitFor(() => expect(createProjectAction).toHaveBeenCalledOnce());
    const [, formData] = vi.mocked(createProjectAction).mock.calls[0];
    expect(Object.fromEntries(formData)).toEqual({
      name: "A 社サイト改修",
      clientId: "1",
      description: "説明",
      color: "blue",
    });
    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/projects"),
    );
  });

  test("作成できたら、次に開いたときに前回の入力が残らないよう欄を初期値に戻す", async () => {
    render(<ProjectForm clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "A 社サイト改修" } });
    fireEvent.change(input(t.description), { target: { value: "説明" } });
    fireEvent.click(radio("blue"));
    fireEvent.click(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    );
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));

    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/projects"),
    );
    expect(input(t.name).value).toBe("");
    expect(input(t.description).value).toBe("");
    expect(radio(PROJECT_COLORS[0]).checked).toBe(true);
    expect(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    ).toBeDefined();
  });

  test("入力したまま画面を離れて開き直すと、入力と誤りを消す", async () => {
    vi.mocked(createProjectAction).mockResolvedValue({
      errors: { name: t.errors.nameRequired },
    });
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ProjectForm clients={clients} />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    fireEvent.change(input(t.description), { target: { value: "説明" } });
    fireEvent.click(radio("blue"));
    fireEvent.click(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    );
    fireEvent.click(screen.getByRole("option", { name: "A 社" }));
    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );
    expect(await screen.findByText(t.errors.nameRequired)).toBeDefined();

    // 一覧に戻ると Activity が登録画面を隠し、「新規作成」で表示し直す
    rerender(page("hidden"));
    rerender(page("visible"));

    expect(input(t.name).value).toBe("");
    expect(input(t.description).value).toBe("");
    expect(radio(PROJECT_COLORS[0]).checked).toBe(true);
    expect(
      screen.getByRole("button", { name: t.clientButton(t.noClient) }),
    ).toBeDefined();
    expect(screen.queryByText(t.errors.nameRequired)).toBeNull();
  });

  test("入力エラーなら理由を表示し、入力した値を残す", async () => {
    vi.mocked(createProjectAction).mockResolvedValue({
      errors: { name: t.errors.nameTaken },
    });
    render(<ProjectForm clients={clients} />);
    fireEvent.change(input(t.name), { target: { value: "社内ツール" } });
    fireEvent.click(radio("green"));

    fireEvent.click(
      screen.getByRole("button", { name: t.actions.createSubmit }),
    );

    expect(await screen.findByText(t.errors.nameTaken)).toBeDefined();
    expect(input(t.name).value).toBe("社内ツール");
    expect(input(t.name).getAttribute("aria-invalid")).toBe("true");
    expect(radio("green").checked).toBe(true);
    // エラーのときは一覧に戻らない
    expect(router.push).not.toHaveBeenCalled();
  });
});

test("見出しはほかのページと同じ 20px の太字", () => {
  render(<ProjectForm clients={clients} />);

  expect(screen.getByRole("heading", { level: 1 }).className).toContain(
    "text-xl",
  );
});

test("見出しの下はほかのページと同じ 16px（戻るリンクと見出しのまとまりに mb-4）", () => {
  render(<ProjectForm clients={clients} />);

  expect(
    screen.getByRole("heading", { level: 1 }).parentElement?.className,
  ).toContain("mb-4");
});
