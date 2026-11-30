import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import * as page from "./page";
import NewProjectPage from "./page";

// ProjectFormView は DB を読む async の Server Component で、Vitest では描画できないため差し替える
vi.mock("@/components/projects/ProjectFormView", () => ({
  ProjectFormView: () => <div data-testid="project-form" />,
}));

test("作成のフォームを置く", () => {
  render(<NewProjectPage />);

  expect(screen.getByRole("main")).toBeDefined();
  expect(screen.getByTestId("project-form")).toBeDefined();
});

test("タブのタイトルはページで設定せず、レイアウトの「TimeLog」だけにする", () => {
  expect("metadata" in page).toBe(false);
});
