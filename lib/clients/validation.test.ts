import { describe, expect, test } from "vitest";
import { messages } from "@/lib/messages";
import { validateClientInput } from "./validation";

const errors = messages.clients.errors;

describe("validateClientInput", () => {
  test("正しい入力を受け付け、前後の空白を除く", () => {
    expect(
      validateClientInput({ name: "  A 社 ", note: " 担当: 山田さん " }),
    ).toEqual({ ok: true, value: { name: "A 社", note: "担当: 山田さん" } });
  });

  test("備考は省略できる", () => {
    expect(validateClientInput({ name: "A 社", note: null })).toEqual({
      ok: true,
      value: { name: "A 社", note: "" },
    });
  });

  test.each([[""], ["   "], [null]])(
    "クライアント名が空（%j）ならエラー",
    (name) => {
      expect(validateClientInput({ name, note: "" })).toEqual({
        ok: false,
        errors: { name: errors.nameRequired },
      });
    },
  );

  test("クライアント名は 100 文字まで（コードポイントで数える）", () => {
    expect(validateClientInput({ name: "😀".repeat(100), note: "" }).ok).toBe(
      true,
    );
    expect(validateClientInput({ name: "あ".repeat(101), note: "" })).toEqual({
      ok: false,
      errors: { name: errors.nameTooLong },
    });
  });

  test("備考は 1000 文字まで", () => {
    expect(
      validateClientInput({ name: "A 社", note: "あ".repeat(1000) }).ok,
    ).toBe(true);
    expect(
      validateClientInput({ name: "A 社", note: "あ".repeat(1001) }),
    ).toEqual({ ok: false, errors: { note: errors.noteTooLong } });
  });

  test("複数の誤りをまとめて返す", () => {
    expect(validateClientInput({ name: "", note: "あ".repeat(1001) })).toEqual({
      ok: false,
      errors: { name: errors.nameRequired, note: errors.noteTooLong },
    });
  });
});
