// @vitest-environment node
import { expect, test } from "vitest";
import { createDb } from "./client";
import { clients, projects } from "./schema";
import { isForeignKeyViolation, isUniqueViolation } from "./errors";

const now = new Date("2026-11-30T09:00:00+09:00");

/** 投げられたエラーを返す */
function thrown(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("エラーが投げられませんでした");
}

test("一意インデックスの違反を見分ける", () => {
  const db = createDb(":memory:");
  const insert = () =>
    db
      .insert(clients)
      .values({ name: "A 社", createdAt: now, updatedAt: now })
      .run();
  insert();

  const error = thrown(insert);
  expect(isUniqueViolation(error)).toBe(true);
  expect(isForeignKeyViolation(error)).toBe(false);
  db.$client.close();
});

test("外部キーの違反を見分ける", () => {
  const db = createDb(":memory:");
  const error = thrown(() =>
    db
      .insert(projects)
      .values({
        name: "A 社サイト改修",
        color: "teal",
        clientId: 999,
        createdAt: now,
        updatedAt: now,
      })
      .run(),
  );

  expect(isForeignKeyViolation(error)).toBe(true);
  expect(isUniqueViolation(error)).toBe(false);
  db.$client.close();
});

test("SQLite のエラーでなければ false", () => {
  expect(isUniqueViolation(new Error("x"))).toBe(false);
  expect(isForeignKeyViolation("x")).toBe(false);
});
