// @vitest-environment node
import { afterEach, describe, expect, test } from "vitest";
import {
  addMonths,
  calendarWeeks,
  dayOfMonth,
  compareMonths,
  currentMonth,
  dayRange,
  entryDurationMs,
  formatDateHeading,
  formatDateInput,
  formatDuration,
  formatMonthDay,
  formatMonthDayWithWeekday,
  formatMonthHeading,
  formatRangeHeading,
  formatShortDayHeading,
  formatTime,
  jstWeekdayFromMonday,
  monthRange,
  parseDateInput,
  parseDateTimeLocalValue,
  isBeforeMinDate,
  MIN_MONTH,
  parseDateValue,
  parseMonthValue,
  splitByJstDay,
  toDateKey,
  toDateTimeLocalValue,
  toMonthValue,
  weekStart,
} from "./time";

// 2026-11-18 00:05:30（日本時間）= 2026-11-17 15:05:30（UTC）
const date = new Date("2026-11-17T15:05:30Z");

describe("日本時間での表示", () => {
  test("時刻", () => {
    expect(formatTime(date)).toBe("00:05");
  });

  test("日付の見出し", () => {
    expect(formatDateHeading(date)).toBe("2026年11月18日（水）");
  });

  test("日付のキーは日本時間の日付になる", () => {
    expect(toDateKey(date)).toBe("2026-11-18");
  });
});

describe("曜日と月日", () => {
  test("日本時間の曜日を、月曜日を 0 として返す", () => {
    // 2026-11-16 は月曜日、2026-11-22 は日曜日
    expect(jstWeekdayFromMonday(new Date("2026-11-16T00:00:00+09:00"))).toBe(0);
    expect(jstWeekdayFromMonday(new Date("2026-11-21T23:59:59+09:00"))).toBe(5);
    expect(jstWeekdayFromMonday(new Date("2026-11-22T12:00:00+09:00"))).toBe(6);
  });

  test("UTC では前日でも、日本時間の日付の曜日を返す", () => {
    // UTC の 2026-11-15（日）15:00 は日本時間の 2026-11-16（月）0:00
    expect(jstWeekdayFromMonday(new Date("2026-11-15T15:00:00Z"))).toBe(0);
    expect(jstWeekdayFromMonday(new Date("2026-11-15T14:59:59Z"))).toBe(6);
  });

  test("日付を「11月16日」の形で表示する", () => {
    expect(formatMonthDay(new Date("2026-11-16T00:00:00+09:00"))).toBe(
      "11月16日",
    );
    expect(formatMonthDay(new Date("2026-01-01T15:00:00Z"))).toBe("1月2日");
  });

  test("日付を曜日付きで「11月16日（月）」の形で表示する", () => {
    expect(
      formatMonthDayWithWeekday(new Date("2026-11-16T00:00:00+09:00")),
    ).toBe("11月16日（月）");
    // UTC の 2026-11-22（日）15:00 は日本時間の 2026-11-23（月）0:00
    expect(formatMonthDayWithWeekday(new Date("2026-11-22T15:00:00Z"))).toBe(
      "11月23日（月）",
    );
  });
});

describe("formatDuration", () => {
  test.each([
    [65 * 60_000, "1時間5分"],
    [90 * 60_000, "1時間30分"],
    [5 * 60_000, "5分"],
    [40_000, "0分"],
    [59 * 60_000 + 59_000, "59分"],
    [10 * 60 * 60_000, "10時間0分"],
  ])("%d ミリ秒は「%s」", (milliseconds, expected) => {
    expect(formatDuration(milliseconds)).toBe(expected);
  });
});

describe("entryDurationMs", () => {
  const start = new Date("2026-11-18T09:00:00+09:00");
  const after = (ms: number) => new Date(start.getTime() + ms);

  test("作業時間を分に切り捨てる", () => {
    expect(
      entryDurationMs({
        startedAt: start,
        endedAt: after(10 * 60_000 + 30_000),
      }),
    ).toBe(10 * 60_000);
    expect(entryDurationMs({ startedAt: start, endedAt: after(59_000) })).toBe(
      0,
    );
  });

  test("記録中なら 0", () => {
    expect(entryDurationMs({ startedAt: start, endedAt: null })).toBe(0);
  });

  test("終了が開始より前でも負にならない", () => {
    expect(entryDurationMs({ startedAt: start, endedAt: after(-60_000) })).toBe(
      0,
    );
  });
});

describe("datetime-local の値との変換", () => {
  test("日本時間の値にする", () => {
    expect(toDateTimeLocalValue(date)).toBe("2026-11-18T00:05:30");
  });

  test("日本時間として解釈する", () => {
    expect(parseDateTimeLocalValue("2026-11-18T00:05:30")).toEqual(date);
    expect(parseDateValue("2026-10-01")).toEqual(
      new Date("2026-09-30T15:00:00Z"),
    );
    expect(monthRange({ year: 2026, month: 11 }).from).toEqual(
      new Date("2026-10-31T15:00:00Z"),
    );
    expect(currentMonth(new Date("2026-10-31T15:30:00Z")).month).toBe(11);
  });

  test("秒は省略できる", () => {
    expect(parseDateTimeLocalValue("2026-11-18T00:05")).toEqual(
      new Date("2026-11-17T15:05:00Z"),
    );
  });

  test.each([
    "",
    "2026-11-18",
    "2026/11/18 09:00",
    "2026-02-30T09:00",
    "2026-11-18T24:00",
  ])("不正な値「%s」は null", (value) => {
    expect(parseDateTimeLocalValue(value)).toBeNull();
  });
});

describe("日付の値", () => {
  test("「2026-10-01」は日本時間 0 時になる", () => {
    expect(parseDateValue("2026-10-01")).toEqual(
      new Date("2026-09-30T15:00:00Z"),
    );
  });

  test.each(["", "2026-10-1", "2026/10/01", "2026-02-30", "2026-10-01T00:00"])(
    "不正な値「%s」は null",
    (value) => {
      expect(parseDateValue(value)).toBeNull();
    },
  );

  test("指定できるいちばん前の日（2000年1月1日）は読め、それより前は null", () => {
    expect(parseDateValue("2000-01-01")).toEqual(
      new Date("1999-12-31T15:00:00Z"),
    );
    expect(parseDateValue("1999-12-31")).toBeNull();
    expect(parseDateValue("0999-01-01")).toBeNull();
  });

  test("下限より前かを形式の正しい日付だけで見分ける", () => {
    expect(isBeforeMinDate("1999-12-31")).toBe(true);
    expect(isBeforeMinDate("2000-01-01")).toBe(false);
    expect(isBeforeMinDate("")).toBe(false);
    expect(isBeforeMinDate("1999/12/31")).toBe(false);
  });
});

describe("その日の範囲", () => {
  test("日本時間のその日の 0 時から翌日 0 時までを返す", () => {
    expect(dayRange(new Date("2026-11-20T12:00:00+09:00"))).toEqual({
      from: new Date("2026-11-20T00:00:00+09:00"),
      to: new Date("2026-11-21T00:00:00+09:00"),
    });
  });

  test("UTC では前日でも、日本時間の日付で決める", () => {
    // UTC の 2026-11-19 15:00 は日本時間の 2026-11-20 0:00
    expect(dayRange(new Date("2026-11-19T15:00:00Z")).from).toEqual(
      new Date("2026-11-20T00:00:00+09:00"),
    );
    // UTC の 2026-11-19 14:59:59 は日本時間の 2026-11-19 23:59:59
    expect(dayRange(new Date("2026-11-19T14:59:59Z")).from).toEqual(
      new Date("2026-11-19T00:00:00+09:00"),
    );
  });
});

describe("日ごとの区間に分ける", () => {
  const jst = (value: string) => new Date(`${value}+09:00`);
  const span = (startedAt: string, endedAt: string) => ({
    startedAt: jst(startedAt),
    endedAt: jst(endedAt),
  });

  test("同じ日の区間は分けない", () => {
    expect(
      splitByJstDay(jst("2026-11-18T09:00:00"), jst("2026-11-18T17:00:00")),
    ).toEqual([span("2026-11-18T09:00:00", "2026-11-18T17:00:00")]);
  });

  test("日をまたぐ区間は、前の日を 23:59:59 で終え、次の日を 0:00:00 から始める", () => {
    expect(
      splitByJstDay(jst("2026-11-18T23:30:00"), jst("2026-11-19T00:30:00")),
    ).toEqual([
      span("2026-11-18T23:30:00", "2026-11-18T23:59:59"),
      span("2026-11-19T00:00:00", "2026-11-19T00:30:00"),
    ]);
  });

  test("3 日にまたがると、間の日は 0:00:00〜23:59:59 になる", () => {
    expect(
      splitByJstDay(jst("2026-11-17T22:00:00"), jst("2026-11-19T02:00:00")),
    ).toEqual([
      span("2026-11-17T22:00:00", "2026-11-17T23:59:59"),
      span("2026-11-18T00:00:00", "2026-11-18T23:59:59"),
      span("2026-11-19T00:00:00", "2026-11-19T02:00:00"),
    ]);
  });

  test("終了がちょうど翌日 0:00:00 なら分けない", () => {
    expect(
      splitByJstDay(jst("2026-11-18T23:00:00"), jst("2026-11-19T00:00:00")),
    ).toEqual([span("2026-11-18T23:00:00", "2026-11-19T00:00:00")]);
  });

  test("開始が 23:59:59 より後なら、前の日の区間を作らない", () => {
    expect(
      splitByJstDay(jst("2026-11-18T23:59:59.500"), jst("2026-11-19T00:10:00")),
    ).toEqual([span("2026-11-19T00:00:00", "2026-11-19T00:10:00")]);
  });

  test("月・年の境目でも分ける", () => {
    expect(
      splitByJstDay(jst("2026-10-31T23:00:00"), jst("2026-11-01T01:00:00")),
    ).toEqual([
      span("2026-10-31T23:00:00", "2026-10-31T23:59:59"),
      span("2026-11-01T00:00:00", "2026-11-01T01:00:00"),
    ]);
    expect(
      splitByJstDay(jst("2026-12-31T23:00:00"), jst("2027-01-01T01:00:00")),
    ).toEqual([
      span("2026-12-31T23:00:00", "2026-12-31T23:59:59"),
      span("2027-01-01T00:00:00", "2027-01-01T01:00:00"),
    ]);
  });
});

describe("月", () => {
  test("月の値を解釈して、同じ形に戻せる", () => {
    expect(parseMonthValue("2026-10")).toEqual({ year: 2026, month: 10 });
    expect(toMonthValue({ year: 2026, month: 1 })).toBe("2026-01");
  });

  test.each(["", "2026-13", "2026-00", "2026-1", "2026-10-01"])(
    "不正な月「%s」は null",
    (value) => {
      expect(parseMonthValue(value)).toBeNull();
    },
  );

  test("指定できるいちばん前の月（2000年1月）は読め、それより前は null", () => {
    expect(parseMonthValue("2000-01")).toEqual(MIN_MONTH);
    expect(parseMonthValue("1999-12")).toBeNull();
    expect(parseMonthValue("0999-01")).toBeNull();
  });

  test("今月は日本時間で決まる", () => {
    // 2026-10-31 15:30（UTC）は日本時間で 2026-11-01 00:30
    expect(currentMonth(new Date("2026-10-31T15:30:00Z"))).toEqual({
      year: 2026,
      month: 11,
    });
  });

  test("月をずらすと年をまたぐ", () => {
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({
      year: 2025,
      month: 12,
    });
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({
      year: 2027,
      month: 1,
    });
  });

  test("月を比べる", () => {
    expect(
      compareMonths({ year: 2026, month: 10 }, { year: 2026, month: 11 }),
    ).toBeLessThan(0);
    expect(
      compareMonths({ year: 2026, month: 11 }, { year: 2026, month: 11 }),
    ).toBe(0);
    expect(
      compareMonths({ year: 2027, month: 1 }, { year: 2026, month: 12 }),
    ).toBeGreaterThan(0);
  });

  test("月の範囲は日本時間の 1 日 0 時から翌月 1 日 0 時まで", () => {
    expect(monthRange({ year: 2026, month: 12 })).toEqual({
      from: new Date("2026-11-30T15:00:00Z"),
      to: new Date("2026-12-31T15:00:00Z"),
    });
  });

  test("見出し", () => {
    expect(formatMonthHeading({ year: 2026, month: 10 })).toBe("2026年10月");
    expect(
      formatRangeHeading(
        new Date("2026-09-30T15:00:00Z"),
        new Date("2026-10-15T14:59:59Z"),
      ),
    ).toBe("2026年10月1日〜2026年10月15日");
  });
});

describe("サーバーのタイムゾーンに依存しない", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  test.each(["UTC", "America/New_York", "Asia/Kolkata"])("TZ=%s", (tz) => {
    process.env.TZ = tz;
    expect(formatTime(date)).toBe("00:05");
    expect(toDateKey(date)).toBe("2026-11-18");
    expect(parseDateTimeLocalValue("2026-11-18T00:05:30")).toEqual(date);
    expect(parseDateValue("2026-10-01")).toEqual(
      new Date("2026-09-30T15:00:00Z"),
    );
    expect(monthRange({ year: 2026, month: 11 }).from).toEqual(
      new Date("2026-10-31T15:00:00Z"),
    );
    expect(currentMonth(new Date("2026-10-31T15:30:00Z")).month).toBe(11);
  });
});

describe("週", () => {
  const jst = (value: string) => new Date(`${value}+09:00`);

  test.each([
    ["2026-11-16T00:00:00", "月曜日はその日"],
    ["2026-11-19T15:00:00", "木曜日"],
    ["2026-11-22T23:59:59", "日曜日の終わり"],
  ])("%s（%s）を含む週の月曜日は 11月16日", (value) => {
    expect(weekStart(jst(value))).toEqual(jst("2026-11-16T00:00:00"));
  });

  test("日本時間の月曜日 0:30（UTC では日曜日）も同じ週", () => {
    expect(weekStart(jst("2026-11-23T00:30:00"))).toEqual(
      jst("2026-11-23T00:00:00"),
    );
  });

  test("月をまたぐ週", () => {
    expect(weekStart(jst("2026-11-01T12:00:00"))).toEqual(
      jst("2026-10-26T00:00:00"),
    );
  });

  test("列の見出しは「11/16（月）」の形", () => {
    expect(formatShortDayHeading(jst("2026-11-16T09:00:00"))).toBe(
      "11/16（月）",
    );
    expect(formatShortDayHeading(jst("2026-11-22T23:00:00"))).toBe(
      "11/22（日）",
    );
  });
});

describe("月のカレンダーの週", () => {
  const jst = (value: string) => new Date(`${value}+09:00`);

  test("2026年11月は 10月26日（月）の週から 11月30日（月）の週までの 6 行", () => {
    const weeks = calendarWeeks({ year: 2026, month: 11 });

    expect(weeks).toHaveLength(6);
    expect(weeks[0][0]).toEqual(jst("2026-10-26T00:00:00"));
    expect(weeks[0][6]).toEqual(jst("2026-11-01T00:00:00"));
    expect(weeks[5][0]).toEqual(jst("2026-11-30T00:00:00"));
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  test("1 日が月曜日の月はその週から始まる（2026年6月）", () => {
    const weeks = calendarWeeks({ year: 2026, month: 6 });

    expect(weeks[0][0]).toEqual(jst("2026-06-01T00:00:00"));
    expect(weeks.at(-1)![6]).toEqual(jst("2026-07-05T00:00:00"));
  });

  test("日付の日", () => {
    expect(dayOfMonth(jst("2026-11-16T23:00:00"))).toBe(16);
  });
});

describe("日付の入力", () => {
  const jst = (value: string) => new Date(`${value}+09:00`);
  const oct1 = jst("2026-10-01T00:00:00");

  test.each([
    ["2026/10/1"],
    ["2026/10/01"],
    ["2026-10-01"],
    ["2026.10.1"],
    [" 2026/10/1 "],
    ["２０２６／１０／１"],
    ["2026年10月1日"],
  ])("%j は 2026年10月1日", (text) => {
    expect(parseDateInput(text)).toEqual(oct1);
  });

  test.each([["abc"], [""], ["2026/13/1"], ["2026/2/30"], ["26/10/1"]])(
    "%j は読めない",
    (text) => {
      expect(parseDateInput(text)).toBeNull();
    },
  );

  test("編集するときの文字は「2026/10/01」", () => {
    expect(formatDateInput(oct1)).toBe("2026/10/01");
  });
});
