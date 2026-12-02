// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createDb, type Db } from "@/lib/db/client";
import { projects } from "@/lib/db/schema";
import { messages } from "@/lib/messages";
import {
  archiveClientAction,
  createClientAction,
  deleteClientAction,
  unarchiveClientAction,
  updateClientAction,
} from "./actions";
import {
  createClient,
  getClient,
  listClients,
  setClientArchived,
} from "./repository";

const mocks = vi.hoisted(() => ({ db: undefined as Db | undefined }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/db", () => ({ getDb: () => mocks.db }));

const { refresh } = await import("next/cache");
const errors = messages.clients.errors;
const now = new Date("2026-11-30T09:00:00+09:00");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
  mocks.db = db;
  vi.mocked(refresh).mockClear();
});

const addClient = (name: string) => createClient(db, { name, note: "" }, now);

describe("createClientAction", () => {
  test("登録して画面を更新する", async () => {
    const result = await createClientAction(
      {},
      form({ name: " A 社 ", note: "担当: 山田さん" }),
    );

    expect(result).toEqual({ ok: true });
    expect(listClients(db, { archived: false })).toMatchObject([
      { name: "A 社", note: "担当: 山田さん" },
    ]);
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("入力エラーなら登録しない", async () => {
    const result = await createClientAction({}, form({ name: "", note: "" }));

    expect(result).toEqual({ errors: { name: errors.nameRequired } });
    expect(listClients(db, { archived: false })).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("前後の空白だけが違う名前は同じ名前として登録しない", async () => {
    addClient("A 社");

    const result = await createClientAction(
      {},
      form({ name: " A 社 ", note: "" }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
  });

  test.each([
    ["大文字と小文字", "ABC", "abc"],
    ["全角と半角", "Ａ社", "A社"],
  ])("%sが違えば別の名前として登録できる", async (_, existing, name) => {
    addClient(existing);

    const result = await createClientAction({}, form({ name, note: "" }));

    expect(result).toEqual({ ok: true });
    expect(listClients(db, { archived: false }).map((c) => c.name)).toEqual([
      existing,
      name,
    ]);
  });

  test("同じ名前のクライアントがあれば、アーカイブ済みでも登録しない", async () => {
    const a = addClient("A 社");
    setClientArchived(db, a.id, now, now);

    const result = await createClientAction(
      {},
      form({ name: "A 社", note: "" }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
    expect(listClients(db, { archived: false })).toEqual([]);
  });
});

describe("updateClientAction", () => {
  test("編集して画面を更新する", async () => {
    const a = addClient("A 社");

    const result = await updateClientAction(
      a.id,
      {},
      form({ name: "A 株式会社", note: "備考" }),
    );

    expect(result).toEqual({ ok: true });
    expect(getClient(db, a.id)).toMatchObject({
      name: "A 株式会社",
      note: "備考",
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("名前を変えずに保存できる", async () => {
    const a = addClient("A 社");

    const result = await updateClientAction(
      a.id,
      {},
      form({ name: "A 社", note: "備考" }),
    );

    expect(result).toEqual({ ok: true });
  });

  test("ほかのクライアントと同じ名前にはできない", async () => {
    const a = addClient("A 社");
    addClient("B 社");

    const result = await updateClientAction(
      a.id,
      {},
      form({ name: "B 社", note: "" }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
    expect(getClient(db, a.id)?.name).toBe("A 社");
  });

  test("入力エラーなら保存しない", async () => {
    const a = addClient("A 社");

    const result = await updateClientAction(
      a.id,
      {},
      form({ name: "", note: "" }),
    );

    expect(result).toEqual({ errors: { name: errors.nameRequired } });
    expect(refresh).not.toHaveBeenCalled();
  });

  test.each([[999], [0], [1.5]])(
    "見つからない id（%j）なら理由を返す",
    async (id) => {
      const result = await updateClientAction(
        id,
        {},
        form({ name: "A 社", note: "" }),
      );
      expect(result).toEqual({ errors: { form: errors.notFound } });
    },
  );
});

describe("deleteClientAction", () => {
  test("プロジェクトが紐づいていなければ削除して画面を更新する", async () => {
    const a = addClient("A 社");

    expect(await deleteClientAction(a.id)).toEqual({ ok: true });
    expect(getClient(db, a.id)).toBeUndefined();
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("プロジェクトが紐づいていれば削除せず理由を返す", async () => {
    const a = addClient("A 社");
    db.insert(projects)
      .values({
        name: "A 社サイト改修",
        color: "teal",
        clientId: a.id,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    expect(await deleteClientAction(a.id)).toEqual({
      errors: { form: errors.inUse },
    });
    expect(getClient(db, a.id)).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();
  });

  test("見つからなければ理由を返す", async () => {
    expect(await deleteClientAction(999)).toEqual({
      errors: { form: errors.notFound },
    });
  });
});

describe("archiveClientAction / unarchiveClientAction", () => {
  test("アーカイブすると一覧から外れ、解除すると戻る。どちらも画面を更新する", async () => {
    const a = addClient("A 社");

    expect(await archiveClientAction(a.id)).toEqual({ ok: true });
    expect(listClients(db, { archived: false })).toEqual([]);
    expect(listClients(db, { archived: true })).toMatchObject([
      { name: "A 社" },
    ]);

    expect(await unarchiveClientAction(a.id)).toEqual({ ok: true });
    expect(listClients(db, { archived: false })).toMatchObject([
      { name: "A 社" },
    ]);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  test("見つからなければ理由を返す", async () => {
    expect(await archiveClientAction(999)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(await unarchiveClientAction(999)).toEqual({
      errors: { form: errors.notFound },
    });
  });
});
