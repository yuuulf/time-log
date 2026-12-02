import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useLiveNow } from "./useLiveNow";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const jst = (value: string) => new Date(`${value}+09:00`);
const MINUTE = 60 * 1000;
const INTERVAL = 10 * MINUTE;

function Clock({ now }: { now: Date }) {
  return <p>{useLiveNow(now).toISOString()}</p>;
}

const shown = () => new Date(screen.getByText(/Z$/).textContent!);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  router.refresh.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

test("サーバーで描いた時刻から始め、10 分ごとに今の時刻に進む", () => {
  vi.setSystemTime(jst("2026-11-18T15:00:30"));
  render(<Clock now={jst("2026-11-18T15:00:00")} />);
  expect(shown()).toEqual(jst("2026-11-18T15:00:00"));

  // 10 分たつ前には進まない
  act(() => vi.advanceTimersByTime(INTERVAL - MINUTE));
  expect(shown()).toEqual(jst("2026-11-18T15:00:00"));

  act(() => vi.advanceTimersByTime(MINUTE));

  expect(shown()).toEqual(jst("2026-11-18T15:10:30"));
  expect(router.refresh).not.toHaveBeenCalled();
});

test("日本時間の日付が変わったら読み直す", () => {
  vi.setSystemTime(jst("2026-11-18T23:55:30"));
  render(<Clock now={jst("2026-11-18T23:55:30")} />);

  act(() => vi.advanceTimersByTime(INTERVAL));

  expect(shown()).toEqual(jst("2026-11-19T00:05:30"));
  expect(router.refresh).toHaveBeenCalledOnce();
});

test("サーバーで描いた時刻が新しくなったら、その値に合わせ、読み直しをやめる", () => {
  vi.setSystemTime(jst("2026-11-18T23:55:30"));
  const { rerender } = render(<Clock now={jst("2026-11-18T23:55:30")} />);
  act(() => vi.advanceTimersByTime(INTERVAL));

  rerender(<Clock now={jst("2026-11-19T00:05:40")} />);
  expect(shown()).toEqual(jst("2026-11-19T00:05:40"));

  act(() => vi.advanceTimersByTime(INTERVAL));
  expect(router.refresh).toHaveBeenCalledOnce();
});
