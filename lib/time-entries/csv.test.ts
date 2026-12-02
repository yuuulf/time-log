// @vitest-environment node
import { expect, test } from "vitest";
import { toEntriesCsv, type CsvEntry } from "./csv";

const at = (date: string, time: string) => new Date(`${date}T${time}+09:00`);
const HEADER =
  "日付,開始時刻,終了時刻,作業時間（分）,タスク名,プロジェクト,クライアント";

/** BOM を外して行に分ける（最後の CRLF の後の空文字は除く） */
function lines(csv: string): string[] {
  return csv.slice(1).split("\r\n").slice(0, -1);
}

const entry = (values: Partial<CsvEntry>): CsvEntry => ({
  taskName: "資料作成",
  startedAt: at("2026-11-18", "09:00:00"),
  endedAt: at("2026-11-18", "10:05:30"),
  project: null,
  ...values,
});

test("BOM を付け、1 行目に列名を並べ、各行を CRLF で終える", () => {
  const csv = toEntriesCsv([entry({})]);

  expect(csv.startsWith("﻿")).toBe(true);
  expect(csv.endsWith("\r\n")).toBe(true);
  expect(csv.replaceAll("\r\n", "")).not.toContain("\n");
  expect(lines(csv)[0]).toBe(HEADER);
});

test("記録の行は日付・時刻を日本時間で、作業時間を分に切り捨てた整数で出す", () => {
  const csv = toEntriesCsv([
    entry({ project: { name: "社内ツール", client: null } }),
  ]);

  expect(lines(csv)[1]).toBe(
    "2026-11-18,09:00:00,10:05:30,65,資料作成,社内ツール,",
  );
});

test("プロジェクトに紐づいたクライアントのクライアント名を、プロジェクトの右の列に出す", () => {
  const csv = toEntriesCsv([
    entry({
      taskName: "デザイン確認",
      startedAt: at("2026-11-18", "13:00:00"),
      endedAt: at("2026-11-18", "14:00:00"),
      project: { name: "サイト改修", client: { name: "A 社" } },
    }),
  ]);

  expect(lines(csv)[1]).toBe(
    "2026-11-18,13:00:00,14:00:00,60,デザイン確認,サイト改修,A 社",
  );
});

test("新しい順で受け取った記録を古い順に並べる", () => {
  const csv = toEntriesCsv([
    entry({
      taskName: "新しい",
      startedAt: at("2026-11-18", "09:00:00"),
      endedAt: at("2026-11-18", "09:30:00"),
    }),
    entry({
      taskName: "古い",
      startedAt: at("2026-11-17", "09:00:00"),
      endedAt: at("2026-11-17", "09:30:00"),
    }),
  ]);

  expect(lines(csv).slice(1)).toEqual([
    "2026-11-17,09:00:00,09:30:00,30,古い,,",
    "2026-11-18,09:00:00,09:30:00,30,新しい,,",
  ]);
});

test("記録中の記録は終了時刻と作業時間を空にする", () => {
  const csv = toEntriesCsv([
    entry({
      taskName: "打ち合わせ",
      startedAt: at("2026-11-18", "13:00:00"),
      endedAt: null,
    }),
  ]);

  expect(lines(csv)[1]).toBe("2026-11-18,13:00:00,,,打ち合わせ,,");
});

test("タスク名とプロジェクトがない記録はその列（とクライアントの列）を空にする", () => {
  const csv = toEntriesCsv([entry({ taskName: "" })]);

  expect(lines(csv)[1]).toBe("2026-11-18,09:00:00,10:05:30,65,,,");
});

test("カンマ・ダブルクォート・改行を含む値はダブルクォートで囲む", () => {
  const csv = toEntriesCsv([
    entry({
      taskName: 'A社, "見積"',
      project: { name: "行1\n行2", client: { name: "A, B 社" } },
    }),
  ]);

  expect(csv).toContain(',"A社, ""見積""","行1\n行2","A, B 社"\r\n');
});

test.each(["=", "+", "-", "@", "\t", "\r"])(
  "タスク名・プロジェクト・クライアントが %j で始まるときは先頭に ' を付ける",
  (mark) => {
    const csv = toEntriesCsv([
      entry({
        taskName: `${mark}1+1`,
        project: { name: `${mark}保守`, client: { name: `${mark}社内` } },
      }),
    ]);
    // 復帰（CR）を含む値は、今までどおりダブルクォートで囲む
    const field = (value: string) =>
      mark === "\r" ? `"'${value}"` : `'${value}`;

    expect(csv).toContain(
      `,65,${field(`${mark}1+1`)},${field(`${mark}保守`)},${field(`${mark}社内`)}\r\n`,
    );
  },
);

test("途中に記号がある値には ' を付けない", () => {
  const csv = toEntriesCsv([
    entry({
      taskName: "A=B の確認",
      project: { name: "保守-1", client: { name: "A@社" } },
    }),
  ]);

  expect(lines(csv)[1]).toBe(
    "2026-11-18,09:00:00,10:05:30,65,A=B の確認,保守-1,A@社",
  );
});

test("' を付けた値がカンマを含むときはダブルクォートで囲む", () => {
  const csv = toEntriesCsv([entry({ taskName: "=A,B" })]);

  expect(lines(csv)[1]).toBe(`2026-11-18,09:00:00,10:05:30,65,"'=A,B",,`);
});

test("日付・時刻・作業時間の列には ' を付けない", () => {
  const csv = toEntriesCsv([entry({ taskName: "-確認" })]);

  expect(lines(csv)[1].split(",").slice(0, 5)).toEqual([
    "2026-11-18",
    "09:00:00",
    "10:05:30",
    "65",
    "'-確認",
  ]);
});

test("記録がないときは列名の行だけにする", () => {
  expect(toEntriesCsv([])).toBe(`﻿${HEADER}\r\n`);
});
