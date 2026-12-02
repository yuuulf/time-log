import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { RefreshOnVisible } from "./RefreshOnVisible";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

let visibility: DocumentVisibilityState = "visible";

beforeEach(() => {
  router.refresh.mockReset();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** タブが隠れたり見えたりしたことにする */
function changeVisibility(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
}

test("別のタブから戻って見えるようになったら、表示を読み直す", () => {
  render(<RefreshOnVisible />);

  changeVisibility("hidden");
  expect(router.refresh).not.toHaveBeenCalled();

  changeVisibility("visible");
  expect(router.refresh).toHaveBeenCalledOnce();
});

test("描いただけでは読み直さず、外れたあとは読み直さない", () => {
  const { unmount } = render(<RefreshOnVisible />);
  expect(router.refresh).not.toHaveBeenCalled();

  unmount();
  changeVisibility("hidden");
  changeVisibility("visible");

  expect(router.refresh).not.toHaveBeenCalled();
});
