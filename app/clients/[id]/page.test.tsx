import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import ClientDetailPage from "./page";

// ClientDetailView は DB を読む async の Server Component で、Vitest では描画できないため差し替える
vi.mock("@/components/clients/ClientDetailView", () => ({
  ClientDetailView: () => <div data-testid="client-detail-view" />,
}));

test("詳細の中身を置く", () => {
  render(
    <ClientDetailPage
      params={Promise.resolve({ id: "1" })}
      searchParams={Promise.resolve({})}
    />,
  );

  expect(screen.getByRole("main")).toBeDefined();
  expect(screen.getByTestId("client-detail-view")).toBeDefined();
});
