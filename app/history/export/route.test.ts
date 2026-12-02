// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/clients/repository";
import { createDb, type Db } from "@/lib/db/client";
import { DEFAULT_PROJECT_COLOR } from "@/lib/projects/colors";
import { createProject } from "@/lib/projects/repository";
import { timeEntries } from "@/lib/db/schema";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ db: undefined as Db | undefined }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ getDb: () => mocks.db }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: vi.fn(async () => {}),
}));

const at = (date: string, time: string) => new Date(`${date}T${time}+09:00`);
const now = at("2026-11-24", "12:00:00");

let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
  mocks.db = db;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
});

afterEach(() => {
  vi.useRealTimers();
});

function addEntry(
  taskName: string,
  startedAt: Date,
  endedAt: Date | null,
  projectId: number | null = null,
) {
  db.insert(timeEntries)
    .values({
      taskName,
      startedAt,
      endedAt,
      projectId,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

const get = (query: string) =>
  GET(new NextRequest(`http://localhost/history/export${query}`));

/** BOM と列名の行を外した、記録の行 */
async function rows(response: Response): Promise<string[]> {
  const text = await response.text();
  return text.replace(/^﻿/, "").split("\r\n").slice(1, -1);
}

test("月を指定すると、その月に開始した記録を CSV で返す", async () => {
  const project = createProject(
    db,
    {
      name: "社内ツール",
      color: DEFAULT_PROJECT_COLOR,
      clientId: null,
      description: "",
    },
    now,
  );
  addEntry(
    "資料作成",
    at("2026-11-18", "09:00:00"),
    at("2026-11-18", "10:05:30"),
    project.id,
  );
  addEntry(
    "10月の作業",
    at("2026-10-31", "09:00:00"),
    at("2026-10-31", "10:00:00"),
  );

  const response = await get("?month=2026-11");

  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
  expect(response.headers.get("Content-Disposition")).toBe(
    `attachment; filename="timelog.csv"; filename*=UTF-8''${encodeURIComponent("記録 2026年11月.csv")}`,
  );
  expect(await rows(response)).toEqual([
    "2026-11-18,09:00:00,10:05:30,65,資料作成,社内ツール,",
  ]);
});

test("プロジェクトに紐づいたクライアントを「クライアント」の列に出す", async () => {
  const client = createClient(db, { name: "A 社", note: "" }, now);
  const project = createProject(
    db,
    {
      name: "サイト改修",
      color: DEFAULT_PROJECT_COLOR,
      clientId: client.id,
      description: "",
    },
    now,
  );
  addEntry(
    "デザイン確認",
    at("2026-11-18", "13:00:00"),
    at("2026-11-18", "14:00:00"),
    project.id,
  );

  const response = await get("?month=2026-11");

  expect(await rows(response)).toEqual([
    "2026-11-18,13:00:00,14:00:00,60,デザイン確認,サイト改修,A 社",
  ]);
});

test("月を指定しないと今月の記録を返す", async () => {
  addEntry("今月", at("2026-11-02", "09:00:00"), at("2026-11-02", "09:30:00"));
  addEntry("先月", at("2026-10-02", "09:00:00"), at("2026-10-02", "09:30:00"));

  const response = await get("");

  expect(response.headers.get("Content-Disposition")).toContain(
    encodeURIComponent("記録 2026年11月.csv"),
  );
  expect(await rows(response)).toEqual([
    "2026-11-02,09:00:00,09:30:00,30,今月,,",
  ]);
});

test("期間を指定すると、その期間に開始した記録を古い順に返す", async () => {
  addEntry("前", at("2026-09-30", "23:00:00"), at("2026-09-30", "23:30:00"));
  addEntry("初日", at("2026-10-01", "00:00:00"), at("2026-10-01", "00:30:00"));
  addEntry("最終日", at("2026-10-15", "23:00:00"), null);
  addEntry("後", at("2026-10-16", "00:00:00"), at("2026-10-16", "00:30:00"));

  const response = await get("?from=2026-10-01&to=2026-10-15");

  expect(response.headers.get("Content-Disposition")).toContain(
    encodeURIComponent("記録 2026年10月1日〜2026年10月15日.csv"),
  );
  expect(await rows(response)).toEqual([
    "2026-10-01,00:00:00,00:30:00,30,初日,,",
    "2026-10-15,23:00:00,,,最終日,,",
  ]);
});

test("期間の指定に誤りがあると 400 を返す", async () => {
  const response = await get("?from=2026-10-15&to=2026-10-01");

  expect(response.status).toBe(400);
  expect(response.headers.get("Content-Disposition")).toBeNull();
});

describe("絞り込み", () => {
  /** クライアント A・B、A・B の同じ名前のプロジェクトとクライアントなしのプロジェクトと、それぞれの 11 月の記録を入れる */
  function setup() {
    const a = createClient(db, { name: "A 社", note: "" }, now);
    const b = createClient(db, { name: "B 社", note: "" }, now);
    const project = (name: string, clientId: number | null) =>
      createProject(
        db,
        { name, color: DEFAULT_PROJECT_COLOR, clientId, description: "" },
        now,
      );
    const siteA = project("サイト改修", a.id);
    const siteB = project("サイト改修", b.id);
    const own = project("社内ツール", null);
    /** 11 月 18 日の hour 時から 30 分の記録を入れる */
    const add = (taskName: string, hour: number, projectId: number | null) => {
      const h = String(hour).padStart(2, "0");
      addEntry(
        taskName,
        at("2026-11-18", `${h}:00:00`),
        at("2026-11-18", `${h}:30:00`),
        projectId,
      );
    };
    add("A", 9, siteA.id);
    add("B", 10, siteB.id);
    add("社内", 11, own.id);
    add("なし", 12, null);
    // 10 月の記録は含まない
    addEntry(
      "10月の A",
      at("2026-10-18", "09:00:00"),
      at("2026-10-18", "09:30:00"),
      siteA.id,
    );
    return { a, siteA, own };
  }
  const tasks = async (response: Response) =>
    (await rows(response)).map((row) => row.split(",")[4]);
  const filename = (response: Response) =>
    decodeURIComponent(
      response.headers
        .get("Content-Disposition")!
        .replace(/^.*filename\*=UTF-8''/, ""),
    );

  test("プロジェクトで絞り込むと、そのプロジェクトの記録だけを出し、ファイル名にクライアント名とプロジェクト名を付ける", async () => {
    const { siteA } = setup();

    const response = await get(`?month=2026-11&project=${siteA.id}`);

    expect(await tasks(response)).toEqual(["A"]);
    expect(filename(response)).toBe("記録 2026年11月 A 社 サイト改修.csv");
  });

  test("クライアントのないプロジェクトはプロジェクト名だけを付ける", async () => {
    const { own } = setup();

    const response = await get(`?month=2026-11&project=${own.id}`);

    expect(await tasks(response)).toEqual(["社内"]);
    expect(filename(response)).toBe("記録 2026年11月 社内ツール.csv");
  });

  test("クライアントで絞り込むと、そのクライアントのプロジェクトの記録だけを出し、ファイル名にクライアント名を付ける", async () => {
    const { a } = setup();

    const response = await get(`?from=2026-11-01&to=2026-11-30&client=${a.id}`);

    expect(await tasks(response)).toEqual(["A"]);
    expect(filename(response)).toBe(
      "記録 2026年11月1日〜2026年11月30日 A 社.csv",
    );
  });

  test.each([
    ["project=none", ["なし"], "記録 2026年11月 プロジェクトなし.csv"],
    ["client=none", ["社内"], "記録 2026年11月 クライアントなし.csv"],
  ])("%s で絞り込む", async (query, expected, name) => {
    setup();

    const response = await get(`?month=2026-11&${query}`);

    expect(await tasks(response)).toEqual(expected);
    expect(filename(response)).toBe(name);
  });

  test("同じ名前の絞り込みが 2 つあるときは、ページと同じく最初の値で絞り込む", async () => {
    const { siteA, own } = setup();

    const response = await get(
      `?month=2026-11&project=${own.id}&project=${siteA.id}`,
    );

    expect(await tasks(response)).toEqual(["社内"]);
    expect(filename(response)).toBe("記録 2026年11月 社内ツール.csv");
  });

  test("同じ名前の月が 2 つあるときは、ページと同じく最初の月を出す", async () => {
    setup();

    const response = await get("?month=2026-11&month=2026-10");

    expect(await tasks(response)).toEqual(["A", "B", "社内", "なし"]);
    expect(filename(response)).toBe("記録 2026年11月.csv");
  });

  test("ファイル名の ' ( ) * も % で書く", async () => {
    const project = createProject(
      db,
      {
        name: "保守(A)'s*",
        color: DEFAULT_PROJECT_COLOR,
        clientId: null,
        description: "",
      },
      now,
    );

    const response = await get(`?month=2026-11&project=${project.id}`);

    const encoded = response.headers
      .get("Content-Disposition")!
      .replace(/^.*filename\*=UTF-8''/, "");
    expect(encoded).toContain("%28A%29%27s%2A");
    expect(encoded).not.toMatch(/['()*]/);
    expect(filename(response)).toBe("記録 2026年11月 保守(A)'s*.csv");
  });

  test("絞り込みが正しくない（存在しない）ときは、すべての記録を絞り込みなしのファイル名で出す", async () => {
    setup();

    const response = await get("?month=2026-11&project=99");

    expect(await tasks(response)).toEqual(["A", "B", "社内", "なし"]);
    expect(filename(response)).toBe("記録 2026年11月.csv");
  });
});
