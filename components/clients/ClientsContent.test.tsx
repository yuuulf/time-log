import { render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ClientsContent } from "./ClientsContent";

vi.mock("@/lib/clients/actions", () => ({
  archiveClientAction: vi.fn(),
  unarchiveClientAction: vi.fn(),
  deleteClientAction: vi.fn(),
}));

const t = messages.clients;

test("「新規作成」のリンクと、渡した順にクライアント名だけの一覧を表示する", () => {
  render(
    <ClientsContent
      clients={[
        { id: 1, name: "A 社" },
        { id: 2, name: "B 社" },
      ]}
    />,
  );

  expect(
    screen.getByRole("link", { name: t.actions.add }).getAttribute("href"),
  ).toBe("/clients/new");
  const list = screen.getByRole("region", { name: t.listHeading });
  const items = within(list).getAllByRole("listitem");
  expect(items.map((li) => li.querySelector("a")?.textContent)).toEqual([
    "A 社",
    "B 社",
  ]);
  // クライアント名のほかに文字を出さない（「その他の操作」はアイコンのボタン）
  expect(items.map((li) => li.textContent)).toEqual(["A 社", "B 社"]);
  expect(
    within(items[0]).getByRole("button", { name: t.actions.more }),
  ).toBeDefined();
  expect(screen.queryByText(t.empty)).toBeNull();
});

test("クライアントがなければ、ないことと「新規作成」から作成できることを伝える", () => {
  render(<ClientsContent clients={[]} />);

  expect(screen.getByText(t.empty)).toBeDefined();
  expect(t.empty).toContain(`「${t.actions.add}」`);
  expect(screen.getByRole("link", { name: t.actions.add })).toBeDefined();
  expect(screen.queryByRole("list")).toBeNull();
});

test("「新規作成」の横に、アーカイブ済みの画面へのアイコンのリンクを置く", () => {
  render(<ClientsContent clients={[]} />);

  const link = screen.getByRole("link", { name: t.actions.archived });
  expect(link.getAttribute("href")).toBe("/clients/archived");
  expect(link.getAttribute("title")).toBe(t.actions.archived);
  expect(link.querySelector("svg.lucide-archive")).not.toBeNull();
});
