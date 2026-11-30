// @vitest-environment node
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, test } from "vitest";
import { createDb, type Db } from "@/lib/db/client";
import { projects } from "@/lib/db/schema";
import {
  createClient,
  deleteClient,
  findClientByName,
  getClient,
  listClientOptions,
  listClients,
  listProjectsOfClient,
  setClientArchived,
  updateClient,
} from "./repository";

const at = (time: string) => new Date(`2026-11-30T${time}+09:00`);

let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
});

/** クライアントを紐づけたプロジェクトを入れる */
function addProject(name: string, clientId: number | null, archived = false) {
  return db
    .insert(projects)
    .values({
      name,
      color: "teal",
      clientId,
      createdAt: at("09:00:00"),
      updatedAt: at("09:00:00"),
      archivedAt: archived ? at("09:30:00") : null,
    })
    .returning()
    .get();
}

describe("クライアントの登録と一覧", () => {
  test("登録したクライアントを登録した順に返す", () => {
    createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    createClient(db, { name: "B 社", note: "" }, at("10:00:00"));

    expect(listClients(db, { archived: false }).map((c) => c.name)).toEqual([
      "A 社",
      "B 社",
    ]);
  });

  test("登録すると、入力した値と登録時刻を持ち、アーカイブしていない", () => {
    const client = createClient(
      db,
      { name: "A 社", note: "担当: 山田さん" },
      at("09:00:00"),
    );

    expect(client).toMatchObject({
      name: "A 社",
      note: "担当: 山田さん",
      createdAt: at("09:00:00"),
      updatedAt: at("09:00:00"),
      archivedAt: null,
    });
    expect(getClient(db, client.id)).toEqual(client);
    expect(findClientByName(db, "A 社")).toEqual(client);
    expect(findClientByName(db, "B 社")).toBeUndefined();
  });

  test("同じ名前は DB でも登録できない", () => {
    createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    expect(() =>
      createClient(db, { name: "A 社", note: "" }, at("10:00:00")),
    ).toThrow(/UNIQUE/);
  });
});

describe("クライアントの編集", () => {
  test("値と更新時刻を変える", () => {
    const client = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    const updated = updateClient(
      db,
      client.id,
      { name: "A 株式会社", note: "備考" },
      at("10:00:00"),
    );

    expect(updated).toMatchObject({
      name: "A 株式会社",
      note: "備考",
      createdAt: at("09:00:00"),
      updatedAt: at("10:00:00"),
    });
  });

  test("存在しなければ undefined", () => {
    expect(
      updateClient(db, 999, { name: "A 社", note: "" }, at("10:00:00")),
    ).toBeUndefined();
  });
});

describe("クライアントのアーカイブ", () => {
  test("アーカイブしたクライアントは一覧から外れ、アーカイブ済みの一覧に出る。解除すると登録した順の位置に戻る", () => {
    const a = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    createClient(db, { name: "B 社", note: "" }, at("09:10:00"));

    expect(setClientArchived(db, a.id, at("10:00:00"), at("10:00:00"))).toBe(
      true,
    );
    expect(listClients(db, { archived: false }).map((c) => c.name)).toEqual([
      "B 社",
    ]);
    expect(listClients(db, { archived: true }).map((c) => c.name)).toEqual([
      "A 社",
    ]);
    expect(getClient(db, a.id)?.archivedAt).toEqual(at("10:00:00"));

    expect(setClientArchived(db, a.id, null, at("11:00:00"))).toBe(true);
    expect(listClients(db, { archived: false }).map((c) => c.name)).toEqual([
      "A 社",
      "B 社",
    ]);
  });

  test("存在しなければ false", () => {
    expect(setClientArchived(db, 999, at("10:00:00"), at("10:00:00"))).toBe(
      false,
    );
  });
});

describe("クライアントの削除", () => {
  test("プロジェクトが紐づいていなければ削除する", () => {
    const client = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    expect(deleteClient(db, client.id)).toBe("deleted");
    expect(getClient(db, client.id)).toBeUndefined();
  });

  test("プロジェクトが紐づいていれば削除しない（アーカイブしたプロジェクトでも）", () => {
    const client = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    addProject("A 社サイト改修", client.id, true);

    expect(deleteClient(db, client.id)).toBe("in-use");
    expect(getClient(db, client.id)).toBeDefined();
  });

  test("存在しなければ not-found", () => {
    expect(deleteClient(db, 999)).toBe("not-found");
  });

  test("紐づいたプロジェクトを外せば削除できる", () => {
    const client = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    const project = addProject("A 社サイト改修", client.id);
    db.update(projects)
      .set({ clientId: null })
      .where(eq(projects.id, project.id))
      .run();

    expect(deleteClient(db, client.id)).toBe("deleted");
  });
});

describe("クライアントに紐づいたプロジェクト", () => {
  test("アーカイブしたものも含めて登録した順に返し、ほかのクライアントのものは返さない", () => {
    const a = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    const b = createClient(db, { name: "B 社", note: "" }, at("09:00:00"));
    addProject("A 社サイト改修", a.id);
    addProject("B 社アプリ", b.id);
    addProject("A 社アプリ", a.id, true);
    addProject("社内ツール", null);

    expect(listProjectsOfClient(db, a.id).map((p) => p.name)).toEqual([
      "A 社サイト改修",
      "A 社アプリ",
    ]);
  });

  test("紐づいたプロジェクトがなければ空", () => {
    const a = createClient(db, { name: "A 社", note: "" }, at("09:00:00"));
    expect(listProjectsOfClient(db, a.id)).toEqual([]);
  });
});

describe("プロジェクトのクライアントの選択肢", () => {
  test("アーカイブしていないクライアントの id と名前を登録した順に返す", () => {
    const a = createClient(db, { name: "A 社", note: "備考" }, at("09:00:00"));
    const b = createClient(db, { name: "B 社", note: "" }, at("09:10:00"));
    const c = createClient(db, { name: "C 社", note: "" }, at("09:20:00"));
    setClientArchived(db, c.id, at("10:00:00"), at("10:00:00"));

    expect(listClientOptions(db)).toEqual([
      { id: a.id, name: "A 社" },
      { id: b.id, name: "B 社" },
    ]);
  });
});
