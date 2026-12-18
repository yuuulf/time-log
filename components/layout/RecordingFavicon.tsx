"use client";

import { useSyncExternalStore } from "react";
import { darkFaviconMedia, favicons } from "./favicons";

type Theme = "light" | "dark";

/** OS・ブラウザのカラースキーム変更を購読する */
function subscribeTheme(onStoreChange: () => void) {
  const media = window.matchMedia?.(darkFaviconMedia);
  if (!media) return () => {};
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

/** 現在のカラースキームを返す。matchMedia が使えないときは null */
function getThemeSnapshot(): Theme | null {
  const media = window.matchMedia?.(darkFaviconMedia);
  if (!media) return null;
  return media.matches ? "dark" : "light";
}

/** SSR とハイドレーション初回ではテーマを決めず、2 本出しに分岐させる */
function getServerThemeSnapshot(): Theme | null {
  return null;
}

/**
 * 記録中かどうかに合わせて `<head>` のファビコンを切り替える。
 * クライアントでは現在のテーマに対応する 1 本だけを `key={href}` で描き、
 * 状態やテーマの変化時に `<link>` 要素ごと差し替えて Chrome のキャッシュ停滞を防ぐ
 */
export function RecordingFavicon({ recording }: { recording: boolean }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const set = recording ? favicons.recording : favicons.normal;

  if (theme === null) {
    return (
      <>
        <link key={set.light} rel="icon" href={set.light} type="image/png" />
        <link
          key={set.dark}
          rel="icon"
          href={set.dark}
          type="image/png"
          media={darkFaviconMedia}
        />
      </>
    );
  }

  const href = set[theme];
  return <link key={href} rel="icon" href={href} type="image/png" />;
}
