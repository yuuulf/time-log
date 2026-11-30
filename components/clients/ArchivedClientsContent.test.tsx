import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { ArchivedClientsContent } from "./ArchivedClientsContent";

vi.mock("@/lib/clients/actions", () => ({
  archiveClientAction: vi.fn(),
  unarchiveClientAction: vi.fn(),
  deleteClientAction: vi.fn(),
}));

const t = messages.clients;

test("アーカイブしたクライアントを渡した順に、クライアント名だけで並べる", () => {
  render(
    <ArchivedClientsContent
      clients={[
        { id: 1, name: "A 社" },
        { id: 2, name: "C 社" },
      ]}
    />,
  );

  const list = screen.getByRole("list", { name: t.archived.title });
  const items = within(list).getAllByRole("listitem");
  expect(items.map((li) => li.textContent)).toEqual(["A 社", "C 社"]);
  expect(
    within(items[0]).getByRole("link", { name: "A 社" }).getAttribute("href"),
  ).toBe("/clients/1");
});

test("行のメニューは「アーカイブ解除」「削除」", () => {
  render(<ArchivedClientsContent clients={[{ id: 1, name: "A 社" }]} />);

  fireEvent.click(screen.getByRole("button", { name: t.actions.more }));
  expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
    t.actions.unarchive,
    t.actions.delete,
  ]);
});

test("アーカイブしたクライアントがなければ、その旨を表示する", () => {
  render(<ArchivedClientsContent clients={[]} />);

  expect(screen.getByText(t.archived.empty)).toBeDefined();
  expect(screen.queryByRole("list")).toBeNull();
});
