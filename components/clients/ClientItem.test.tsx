import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ClientItem } from "./ClientItem";

vi.mock("@/lib/clients/actions", () => ({
  archiveClientAction: vi.fn(),
  unarchiveClientAction: vi.fn(),
  deleteClientAction: vi.fn(),
}));

const { archiveClientAction, unarchiveClientAction, deleteClientAction } =
  await import("@/lib/clients/actions");
const t = messages.clients;

const client = { id: 3, name: "A 社" };

beforeEach(() => {
  vi.mocked(deleteClientAction).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(archiveClientAction).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(unarchiveClientAction).mockReset().mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** その他の操作のメニューを開いて項目を返す */
const menuItems = () => {
  fireEvent.click(screen.getByRole("button", { name: t.actions.more }));
  return screen.getAllByRole("menuitem");
};

describe("表示", () => {
  test("クライアント名は詳細画面へのリンクになり、「その他の操作」はアイコンのボタン", () => {
    render(<ClientItem client={client} />);

    const link = screen.getByRole("link", { name: "A 社" });
    expect(link.getAttribute("href")).toBe("/clients/3");
    const more = screen.getByRole("button", { name: t.actions.more });
    expect(more.textContent).toBe("");
    expect(more.getAttribute("title")).toBe(t.actions.more);
  });
});

describe("削除", () => {
  const chooseDelete = () => {
    fireEvent.click(
      menuItems().find((i) => i.textContent === t.actions.delete)!,
    );
  };

  test("メニューにごみ箱のアイコンと「削除」がある", () => {
    render(<ClientItem client={client} />);

    const item = menuItems().find((i) => i.textContent === t.actions.delete);
    expect(item?.querySelector("svg.lucide-trash-2")).not.toBeNull();
  });

  test("確認で削除を選ぶと削除する", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<ClientItem client={client} />);

    chooseDelete();

    expect(window.confirm).toHaveBeenCalledWith(t.confirmDelete);
    await vi.waitFor(() => expect(deleteClientAction).toHaveBeenCalledWith(3));
  });

  test("確認で取り消すと削除しない", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<ClientItem client={client} />);

    chooseDelete();

    expect(deleteClientAction).not.toHaveBeenCalled();
  });

  test("プロジェクトが紐づいていて削除できなければ理由を表示する", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(deleteClientAction).mockResolvedValue({
      errors: { form: t.errors.inUse },
    });
    render(<ClientItem client={client} />);

    chooseDelete();

    expect((await screen.findByRole("alert")).textContent).toBe(t.errors.inUse);
  });
});

describe("アーカイブ", () => {
  test("メニューは「アーカイブ」「削除」の順で、アーカイブにはアイコンが付く", () => {
    render(<ClientItem client={client} />);

    const items = menuItems();
    expect(items.map((i) => i.textContent)).toEqual([
      t.actions.archive,
      t.actions.delete,
    ]);
    expect(items[0].querySelector("svg.lucide-archive")).not.toBeNull();
  });

  test("「アーカイブ」を選ぶと確認せずにアーカイブする", async () => {
    const confirm = vi.spyOn(window, "confirm");
    render(<ClientItem client={client} />);

    fireEvent.click(menuItems()[0]);

    await vi.waitFor(() => expect(archiveClientAction).toHaveBeenCalledWith(3));
    expect(confirm).not.toHaveBeenCalled();
  });

  test("アーカイブ済みの行のメニューは「アーカイブ解除」「削除」で、解除を呼ぶ", async () => {
    render(<ClientItem client={client} archived />);

    const items = menuItems();
    expect(items.map((i) => i.textContent)).toEqual([
      t.actions.unarchive,
      t.actions.delete,
    ]);
    fireEvent.click(items[0]);

    await vi.waitFor(() =>
      expect(unarchiveClientAction).toHaveBeenCalledWith(3),
    );
    expect(archiveClientAction).not.toHaveBeenCalled();
  });

  test("アーカイブに失敗したら理由を表示する", async () => {
    vi.mocked(archiveClientAction).mockResolvedValue({
      errors: { form: t.errors.notFound },
    });
    render(<ClientItem client={client} />);

    fireEvent.click(menuItems()[0]);

    expect((await screen.findByRole("alert")).textContent).toBe(
      t.errors.notFound,
    );
  });
});
