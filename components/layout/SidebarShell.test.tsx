import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/lib/messages";
import { RunningTaskLinkView } from "./RunningTaskLink";
import { SidebarShell } from "./SidebarShell";

const t = messages.nav;

const renderShell = () =>
  render(
    <SidebarShell>
      <a href="#history">過去の記録</a>
    </SidebarShell>,
  );

const menuButton = () => screen.getByRole("button", { name: t.menu });

const openSidebar = () => {
  renderShell();
  fireEvent.click(menuButton());
};

const expectClosed = () => {
  expect(menuButton().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(menuButton());
  expect(document.querySelector("[data-sidebar-backdrop]")).toBeNull();
};

test("最初は閉じていて、メニューボタンがサイドバーを指す", () => {
  renderShell();

  expect(menuButton().getAttribute("aria-expanded")).toBe("false");
  expect(menuButton().getAttribute("aria-controls")).toBe(
    document.querySelector("aside")?.id,
  );
  expect(document.querySelector("[data-sidebar-backdrop]")).toBeNull();
});

test("メニューボタンで開き、閉じるボタンにフォーカスが移る", () => {
  openSidebar();

  expect(menuButton().getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: t.close }),
  );
});

test("閉じるボタンで閉じ、メニューボタンにフォーカスが戻る", () => {
  openSidebar();
  fireEvent.click(screen.getByRole("button", { name: t.close }));

  expectClosed();
});

test("サイドバーの外側（背景）を選ぶと閉じる", () => {
  openSidebar();
  fireEvent.click(document.querySelector("[data-sidebar-backdrop]")!);

  expectClosed();
});

test("Escape キーで閉じる", () => {
  openSidebar();
  fireEvent.keyDown(document, { key: "Escape" });

  expectClosed();
});

test("サイドバーの中のリンクを選ぶと閉じる", () => {
  openSidebar();
  fireEvent.click(screen.getByRole("link", { name: "過去の記録" }));

  expect(menuButton().getAttribute("aria-expanded")).toBe("false");
});

test("記録中のタスクの枠の中の文字を選んでも閉じる", () => {
  render(
    <SidebarShell>
      <RunningTaskLinkView pathname="/history">
        <p>資料作成</p>
      </RunningTaskLinkView>
    </SidebarShell>,
  );
  fireEvent.click(menuButton());
  fireEvent.click(screen.getByText("資料作成"));

  expect(menuButton().getAttribute("aria-expanded")).toBe("false");
});

test("アプリ名はトップページへのリンク", () => {
  renderShell();

  expect(
    screen.getByRole("link", { name: messages.app.name }).getAttribute("href"),
  ).toBe("/");
});

test("画面上部のアプリ名はロゴ付きで、名前は「TimeLog」のままトップページを指す", () => {
  renderShell();

  const link = screen.getByRole("link", { name: messages.app.name });
  expect(link.getAttribute("href")).toBe("/");
  expect(link.querySelectorAll('img[alt=""]')).toHaveLength(2);
});

describe("開いているあいだのフォーカス", () => {
  const closeButton = () => screen.getByRole("button", { name: t.close });
  const lastLink = () => screen.getByRole("link", { name: "過去の記録" });

  test("開いているあいだはダイアログとして示し、閉じると外す", () => {
    openSidebar();

    const dialog = screen.getByRole("dialog", { name: t.menu });
    expect(dialog.getAttribute("aria-modal")).toBe("true");

    fireEvent.click(closeButton());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("aside")!.hasAttribute("aria-modal")).toBe(
      false,
    );
  });

  test("最後の要素で Tab を押すと閉じるボタンに移る", () => {
    openSidebar();
    lastLink().focus();

    fireEvent.keyDown(lastLink(), { key: "Tab" });

    expect(document.activeElement).toBe(closeButton());
  });

  test("閉じるボタンで Shift+Tab を押すと最後の要素に移る", () => {
    openSidebar();

    fireEvent.keyDown(closeButton(), { key: "Tab", shiftKey: true });

    expect(document.activeElement).toBe(lastLink());
  });

  test("途中の要素での Tab はブラウザに任せる", () => {
    openSidebar();
    const event = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });

    closeButton().dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(closeButton());
  });

  test("閉じているときは Tab を受けない", () => {
    renderShell();
    lastLink().focus();

    fireEvent.keyDown(lastLink(), { key: "Tab" });

    expect(document.activeElement).toBe(lastLink());
  });

  describe("画面の幅", () => {
    let listeners: ((e: { matches: boolean }) => void)[] = [];
    beforeEach(() => {
      listeners = [];
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
          matches: false,
          addEventListener: (
            _: string,
            listener: (e: { matches: boolean }) => void,
          ) => listeners.push(listener),
          removeEventListener: () => {},
        })),
      );
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("開いたまま 768px 以上に広がったら閉じる", () => {
      openSidebar();

      act(() => listeners.forEach((listener) => listener({ matches: true })));

      expect(menuButton().getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
