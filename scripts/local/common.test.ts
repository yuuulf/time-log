// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { copyDatabase } from "./common.mjs";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "timelog-common-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("記録のコピー", () => {
  /** WAL モードの記録を作り、閉じずに返す（書き込み途中の分が WAL に残る） */
  const openDatabase = () => {
    const path = join(dir, "dev.db");
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.pragma("wal_autocheckpoint = 0");
    db.exec(
      "create table time_entries (id integer primary key, task_name text)",
    );
    db.prepare("insert into time_entries (task_name) values (?)").run(
      "資料作成",
    );
    return { path, db };
  };
  const taskNames = (path: string) => {
    const db = new Database(path, { readonly: true });
    try {
      return db
        .prepare("select task_name from time_entries")
        .all()
        .map((row) => (row as { task_name: string }).task_name);
    } finally {
      db.close();
    }
  };

  test("書き込み途中の分を含めて写し、一時ファイルを残さない", async () => {
    const { path, db } = openDatabase();
    const to = join(dir, "app", "timelog.db");
    mkdirSync(join(dir, "app"));

    await copyDatabase(path, to);

    // 記録を開くと -wal・-shm ができるので、先にフォルダの中身を見る
    expect(readdirSync(join(dir, "app"))).toEqual(["timelog.db"]);
    expect(taskNames(to)).toEqual(["資料作成"]);
    db.close();
  });

  test("前に途中で止まった一時ファイルがあっても写せる", async () => {
    const { path, db } = openDatabase();
    const to = join(dir, "timelog.db");
    writeFileSync(`${to}.tmp`, "書きかけ");

    await copyDatabase(path, to);

    expect(taskNames(to)).toEqual(["資料作成"]);
    expect(existsSync(`${to}.tmp`)).toBe(false);
    db.close();
  });

  test("写すのに失敗したら、写す先も一時ファイルも残さない", async () => {
    const bad = join(dir, "bad.db");
    writeFileSync(bad, "SQLite の記録ではないファイル".repeat(10));
    const to = join(dir, "timelog.db");

    await expect(copyDatabase(bad, to)).rejects.toThrow();

    expect(existsSync(to)).toBe(false);
    expect(existsSync(`${to}.tmp`)).toBe(false);
  });

  test("写し終えたあとに失敗しても、一時ファイルを残さない", async () => {
    const { path, db } = openDatabase();
    // 写す先をフォルダにして、写し終えたあとの名前の変更で失敗させる
    const to = join(dir, "timelog.db");
    mkdirSync(join(to, "x"), { recursive: true });

    await expect(copyDatabase(path, to)).rejects.toThrow();

    expect(existsSync(`${to}.tmp`)).toBe(false);
    db.close();
  });
});
