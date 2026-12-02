"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toDateKey } from "@/lib/time";

/** 今の時刻を進める間隔（ms） */
export const LIVE_NOW_INTERVAL_MS = 10 * 60 * 1000;

/**
 * 開いたままでも進む今の時刻。サーバーで描いた時刻（serverNow）から始め、10 分ごとに今の時刻に合わせる（間隔は開いた時点から数える）。
 * 日本時間の日付が serverNow と変わったら、表示を読み直す（router.refresh。最大で 10 分遅れる）。
 * serverNow が新しくなったら（読み直し・操作のあと）、その値に合わせる
 */
export function useLiveNow(serverNow: Date): Date {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const [prevServerNow, setPrevServerNow] = useState(serverNow);
  if (serverNow.getTime() !== prevServerNow.getTime()) {
    setPrevServerNow(serverNow);
    setNow(serverNow);
  }

  const serverDay = toDateKey(serverNow);
  useEffect(() => {
    const timer = setInterval(() => {
      const current = new Date();
      setNow(current);
      if (toDateKey(current) !== serverDay) router.refresh();
    }, LIVE_NOW_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [serverDay, router]);

  return now;
}
