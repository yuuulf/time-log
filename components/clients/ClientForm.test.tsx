import { Activity } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ClientForm } from "./ClientForm";

vi.mock("@/lib/clients/actions", () => ({
  createClientAction: vi.fn(),
}));

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const { createClientAction } = await import("@/lib/clients/actions");
const t = messages.clients;

beforeEach(() => {
  vi.mocked(createClientAction).mockReset().mockResolvedValue({ ok: true });
  router.push.mockReset();
});

const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: t.actions.createSubmit }));

describe("登録", () => {
  test("一覧へ戻るリンク・見出し・クライアント名・備考・「作成」を並べ、「作成」は右端に置く", () => {
    render(<ClientForm />);

    expect(
      screen
        .getByRole("link", { name: t.detail.backToList })
        .getAttribute("href"),
    ).toBe("/clients");
    const heading = screen.getByRole("heading", {
      level: 1,
      name: t.formHeading,
    });
    expect(heading.className).toContain("text-xl");
    expect(input(t.name).value).toBe("");
    expect(input(t.note).getAttribute("placeholder")).toBe(t.notePlaceholder);
    const button = screen.getByRole("button", { name: t.actions.createSubmit });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.parentElement?.className).toContain("justify-end");
    expect(
      input(t.note).compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("入力を送り、作成できたら一覧に戻る", async () => {
    render(<ClientForm />);
    fireEvent.change(input(t.name), { target: { value: "A 社" } });
    fireEvent.change(input(t.note), { target: { value: "担当: 山田さん" } });

    submit();

    await vi.waitFor(() => expect(createClientAction).toHaveBeenCalledOnce());
    const [, formData] = vi.mocked(createClientAction).mock.calls[0];
    expect(Object.fromEntries(formData)).toEqual({
      name: "A 社",
      note: "担当: 山田さん",
    });
    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/clients"),
    );
  });

  test("作成できたら、次に開いたときに前回の入力が残らないよう欄を空に戻す", async () => {
    render(<ClientForm />);
    fireEvent.change(input(t.name), { target: { value: "A 社" } });
    fireEvent.change(input(t.note), { target: { value: "担当: 山田さん" } });

    submit();

    await vi.waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/clients"),
    );
    expect(input(t.name).value).toBe("");
    expect(input(t.note).value).toBe("");
  });

  test.each([
    ["空", "", t.errors.nameRequired],
    ["同じ名前", "A 社", t.errors.nameTaken],
    ["長すぎる", "あ".repeat(101), t.errors.nameTooLong],
  ])(
    "クライアント名が%sなら理由を表示し、入力した値を残す",
    async (_, name, message) => {
      vi.mocked(createClientAction).mockResolvedValue({
        errors: { name: message },
      });
      render(<ClientForm />);
      fireEvent.change(input(t.name), { target: { value: name } });
      fireEvent.change(input(t.note), { target: { value: "備考" } });

      submit();

      expect(await screen.findByText(message)).toBeDefined();
      expect(input(t.name).value).toBe(name);
      expect(input(t.note).value).toBe("備考");
      expect(input(t.name).getAttribute("aria-invalid")).toBe("true");
      expect(router.push).not.toHaveBeenCalled();
    },
  );

  test("入力したまま画面を離れて開き直すと、入力と誤りを消す", async () => {
    vi.mocked(createClientAction).mockResolvedValue({
      errors: { name: t.errors.nameRequired },
    });
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ClientForm />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    fireEvent.change(input(t.note), { target: { value: "月末締め" } });
    submit();
    expect(await screen.findByText(t.errors.nameRequired)).toBeDefined();

    // 一覧に戻ると Activity が登録画面を隠し、「新規作成」で表示し直す
    rerender(page("hidden"));
    rerender(page("visible"));

    expect(input(t.name).value).toBe("");
    expect(input(t.note).value).toBe("");
    expect(screen.queryByText(t.errors.nameRequired)).toBeNull();
  });

  test("備考が長すぎれば理由を表示し、入力した値を残す", async () => {
    vi.mocked(createClientAction).mockResolvedValue({
      errors: { note: t.errors.noteTooLong },
    });
    render(<ClientForm />);
    fireEvent.change(input(t.name), { target: { value: "A 社" } });
    fireEvent.change(input(t.note), { target: { value: "あ".repeat(1001) } });

    submit();

    expect(await screen.findByText(t.errors.noteTooLong)).toBeDefined();
    expect(input(t.note).value).toBe("あ".repeat(1001));
    expect(input(t.note).getAttribute("aria-invalid")).toBe("true");
  });
});

test("見出しの下はほかのページと同じ 16px（戻るリンクと見出しのまとまりに mb-4）", () => {
  render(<ClientForm />);

  expect(
    screen.getByRole("heading", { level: 1 }).parentElement?.className,
  ).toContain("mb-4");
});
