"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * 別のタブ（ウィンドウ）から戻ってこのタブが見えるようになったら、表示を読み直す。何も描かない。
 * レイアウト（サイドバーの記録中のタスク・ファビコン）はページの移動では描き直されないため、
 * 別のタブでの記録の操作をここで反映する。Client Component の状態（入力中の値）は保たれる
 */
export function RefreshOnVisible() {
  const router = useRouter();
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [router]);
  return null;
}
