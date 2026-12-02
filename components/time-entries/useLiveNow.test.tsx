import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useLiveNow } from "./useLiveNow";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const jst = (value: string) => new Date(`${value}+09:00`);
const MINUTE = 60 * 1000;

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

test("サーバーで描いた時刻から始め、1 分ごとに今の時刻に進む", () => {
  vi.setSystemTime(jst("2026-11-18T15:00:30"));
  render(<Clock now={jst("2026-11-18T15:00:00")} />);
  expect(shown()).toEqual(jst("2026-11-18T15:00:00"));

  act(() => vi.advanceTimersByTime(MINUTE));

  expect(shown()).toEqual(jst("2026-11-18T15:01:30"));
  expect(router.refresh).not.toHaveBeenCalled();
});

test("日本時間の日付が変わったら読み直す", () => {
  vi.setSystemTime(jst("2026-11-18T23:59:30"));
  render(<Clock now={jst("2026-11-18T23:59:30")} />);

  act(() => vi.advanceTimersByTime(MINUTE));

  expect(shown()).toEqual(jst("2026-11-19T00:00:30"));
  expect(router.refresh).toHaveBeenCalledOnce();
});

test("サーバーで描いた時刻が新しくなったら、その値に合わせ、読み直しをやめる", () => {
  vi.setSystemTime(jst("2026-11-18T23:59:30"));
  const { rerender } = render(<Clock now={jst("2026-11-18T23:59:30")} />);
  act(() => vi.advanceTimersByTime(MINUTE));

  rerender(<Clock now={jst("2026-11-19T00:00:40")} />);
  expect(shown()).toEqual(jst("2026-11-19T00:00:40"));

  act(() => vi.advanceTimersByTime(MINUTE));
  expect(router.refresh).toHaveBeenCalledOnce();
});
