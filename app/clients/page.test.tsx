import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import ClientsPage from "./page";

// ClientsView は DB を読む async の Server Component で、Vitest では描画できないため差し替える
vi.mock("@/components/clients/ClientsView", () => ({
  ClientsView: () => <div data-testid="clients-view" />,
}));

test("ページ見出しの下にクライアントの一覧を置く", () => {
  render(<ClientsPage />);

  expect(
    screen.getByRole("heading", { level: 1, name: messages.clients.title }),
  ).toBeDefined();
  expect(screen.getByTestId("clients-view")).toBeDefined();
});
