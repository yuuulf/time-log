import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import ArchivedClientsPage from "./page";

// ArchivedClientsView は DB を読む async の Server Component で、Vitest では描画できないため差し替える
vi.mock("@/components/clients/ArchivedClientsView", () => ({
  ArchivedClientsView: () => <div data-testid="archived-clients-view" />,
}));

const t = messages.clients;

test("一覧へ戻るリンクと見出しの下に、アーカイブしたクライアントを置く", () => {
  render(<ArchivedClientsPage />);

  expect(
    screen
      .getByRole("link", { name: t.detail.backToList })
      .getAttribute("href"),
  ).toBe("/clients");
  const heading = screen.getByRole("heading", {
    level: 1,
    name: t.archived.title,
  });
  expect(heading.className).toContain("text-xl");
  expect(screen.getByTestId("archived-clients-view")).toBeDefined();
});
