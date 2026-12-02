"use client";

import { useLayoutEffect, useState } from "react";

/**
 * 画面を離れたら（cacheComponents の Activity が隠したら）変わる key を返す。
 * 部品の key に渡すと、次に表示したときに作り直され、入力値や誤りの state が最初の状態に戻る。
 * Activity が隠すときは useLayoutEffect の cleanup が走るので、そこで数を進める
 */
export function useResetOnHide(): number {
  const [key, setKey] = useState(0);
  useLayoutEffect(() => () => setKey((current) => current + 1), []);
  return key;
}
