import { act, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test } from "vitest";
import { darkFaviconMedia, favicons } from "./favicons";
import { RecordingFavicon } from "./RecordingFavicon";

/** `window.matchMedia` を差し替えて `change` イベントを発火できるようにする */
function mockMatchMedia(initialDark: boolean) {
  let matches = initialDark;
  const listeners = new Set<() => void>();
  const mediaQuery = {
    get matches() {
      return matches;
    },
    media: darkFaviconMedia,
    addEventListener: (_type: string, listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: () => void) => {
      listeners.delete(listener);
    },
  };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: () => mediaQuery,
  });
  return {
    setDark(nextDark: boolean) {
      matches = nextDark;
      for (const listener of listeners) listener();
    },
  };
}

function iconLinks() {
  return [
    ...document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]'),
  ];
}

function iconSnapshots() {
  return iconLinks().map((link) => ({
    href: link.getAttribute("href"),
    type: link.getAttribute("type"),
    media: link.getAttribute("media"),
  }));
}

const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  document.head.innerHTML = "";
});

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });
});

test("ライトモードでは通常・記録中それぞれ 1 本だけ出力する", () => {
  mockMatchMedia(false);
  const { rerender } = render(<RecordingFavicon recording={false} />);
  expect(iconSnapshots()).toEqual([
    { href: favicons.normal.light, type: "image/png", media: null },
  ]);

  rerender(<RecordingFavicon recording />);
  expect(iconSnapshots()).toEqual([
    { href: favicons.recording.light, type: "image/png", media: null },
  ]);
});

test("ダークモードでは通常・記録中それぞれ 1 本だけ出力する", () => {
  mockMatchMedia(true);
  const { rerender } = render(<RecordingFavicon recording={false} />);
  expect(iconSnapshots()).toEqual([
    { href: favicons.normal.dark, type: "image/png", media: null },
  ]);

  rerender(<RecordingFavicon recording />);
  expect(iconSnapshots()).toEqual([
    { href: favicons.recording.dark, type: "image/png", media: null },
  ]);
});

test("記録状態を切り替えると <link> の DOM インスタンス自体が差し替わる", () => {
  mockMatchMedia(true);
  const { rerender } = render(<RecordingFavicon recording={false} />);
  const first = iconLinks()[0];

  rerender(<RecordingFavicon recording />);
  const second = iconLinks()[0];
  expect(second).toBeDefined();
  expect(second).not.toBe(first);
  expect(second.getAttribute("href")).toBe(favicons.recording.dark);

  rerender(<RecordingFavicon recording={false} />);
  const third = iconLinks()[0];
  expect(third).toBeDefined();
  expect(third).not.toBe(second);
  expect(third.getAttribute("href")).toBe(favicons.normal.dark);
});

test("matchMedia の change イベントでライトとダークが切り替わり DOM インスタンスも差し替わる", () => {
  const controller = mockMatchMedia(false);
  render(<RecordingFavicon recording />);
  const first = iconLinks()[0];
  expect(first.getAttribute("href")).toBe(favicons.recording.light);

  act(() => {
    controller.setDark(true);
  });
  const second = iconLinks()[0];
  expect(second).toBeDefined();
  expect(second).not.toBe(first);
  expect(second.getAttribute("href")).toBe(favicons.recording.dark);

  act(() => {
    controller.setDark(false);
  });
  const third = iconLinks()[0];
  expect(third).toBeDefined();
  expect(third).not.toBe(second);
  expect(third.getAttribute("href")).toBe(favicons.recording.light);
});

test("matchMedia が未定義のときはライト用とダーク用の 2 本を出力する", () => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: undefined,
  });
  render(<RecordingFavicon recording />);
  expect(iconSnapshots()).toEqual([
    { href: favicons.recording.light, type: "image/png", media: null },
    {
      href: favicons.recording.dark,
      type: "image/png",
      media: darkFaviconMedia,
    },
  ]);
});

test("SSR ではライト用とダーク用の 2 本を出力する", () => {
  const html = renderToStaticMarkup(<RecordingFavicon recording />);
  expect(html).toContain(
    `<link rel="icon" href="${favicons.recording.light}" type="image/png"/>`,
  );
  expect(html).toContain(
    `<link rel="icon" href="${favicons.recording.dark}" type="image/png" media="${darkFaviconMedia}"/>`,
  );
});

test("アンマウントすると <head> からファビコンが消える", () => {
  mockMatchMedia(true);
  const { unmount } = render(<RecordingFavicon recording />);
  expect(iconLinks()).toHaveLength(1);
  unmount();
  expect(iconLinks()).toHaveLength(0);
});
