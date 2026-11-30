import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import NewClientPage from "./page";

vi.mock("@/components/clients/ClientForm", () => ({
  ClientForm: () => <div data-testid="client-form" />,
}));

test("作成のフォームを置く", () => {
  render(<NewClientPage />);

  expect(screen.getByRole("main")).toBeDefined();
  expect(screen.getByTestId("client-form")).toBeDefined();
});
