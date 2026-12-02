// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createClient, setClientArchived } from "@/lib/clients/repository";
import { createDb, type Db } from "@/lib/db/client";
import { timeEntries } from "@/lib/db/schema";
import { messages } from "@/lib/messages";
import {
  archiveProjectAction,
  createProjectAction,
  deleteProjectAction,
  unarchiveProjectAction,
  updateProjectAction,
} from "./actions";
import {
  createProject,
  getProject,
  listProjects,
  setProjectArchived,
} from "./repository";

const mocks = vi.hoisted(() => ({ db: undefined as Db | undefined }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/db", () => ({ getDb: () => mocks.db }));

const { refresh } = await import("next/cache");
const errors = messages.projects.errors;
const now = new Date("2026-11-19T09:00:00+09:00");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const fields = {
  name: "社内ツール",
  color: "teal",
  clientId: "",
  description: "",
};

let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
  mocks.db = db;
  vi.mocked(refresh).mockClear();
});

const addProject = (name: string, clientId: number | null = null) =>
  createProject(db, { ...fields, color: "teal", name, clientId }, now);
const addClient = (name: string, archived = false) => {
  const client = createClient(db, { name, note: "" }, now);
  if (archived) setClientArchived(db, client.id, now, now);
  return client;
};

describe("createProjectAction", () => {
  test("登録して画面を更新する", async () => {
    const client = addClient("A 社");
    const result = await createProjectAction(
      {},
      form({ ...fields, clientId: String(client.id) }),
    );

    expect(result).toEqual({ ok: true });
    expect(listProjects(db, { archived: false })).toMatchObject([
      {
        name: "社内ツール",
        color: "teal",
        clientId: client.id,
        client: { id: client.id, name: "A 社" },
      },
    ]);
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("クライアントなしで登録できる", async () => {
    const result = await createProjectAction({}, form(fields));

    expect(result).toEqual({ ok: true });
    expect(listProjects(db, { archived: false })[0].client).toBeNull();
  });

  test.each([
    ["見つからない（削除された）", () => 999],
    ["アーカイブした", () => addClient("C 社", true).id],
  ])("%sクライアントを選んでいたら登録しない", async (_, clientId) => {
    const result = await createProjectAction(
      {},
      form({ ...fields, clientId: String(clientId()) }),
    );

    expect(result).toEqual({ errors: { clientId: errors.clientUnavailable } });
    expect(listProjects(db, { archived: false })).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("入力エラーなら登録しない", async () => {
    const result = await createProjectAction({}, form({ ...fields, name: "" }));

    expect(result).toEqual({ errors: { name: errors.nameRequired } });
    expect(listProjects(db, { archived: false })).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("同じ名前のプロジェクトがあれば登録しない", async () => {
    addProject("社内ツール");

    const result = await createProjectAction(
      {},
      form({ ...fields, name: " 社内ツール " }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
    expect(listProjects(db, { archived: false })).toHaveLength(1);
  });

  test.each([
    ["大文字と小文字", "ABC", "abc"],
    ["全角と半角", "Ａ社サイト", "A社サイト"],
  ])("%sが違えば別の名前として登録できる", async (_, existing, name) => {
    addProject(existing);

    const result = await createProjectAction({}, form({ ...fields, name }));

    expect(result).toEqual({ ok: true });
    expect(listProjects(db, { archived: false }).map((p) => p.name)).toEqual([
      existing,
      name,
    ]);
  });

  test("同じクライアントに同じ名前のプロジェクトがあれば、アーカイブ済みでも登録しない", async () => {
    const a = addClient("A 社");
    const site = addProject("サイト改修", a.id);
    setProjectArchived(db, site.id, now, now);

    const result = await createProjectAction(
      {},
      form({ ...fields, name: "サイト改修", clientId: String(a.id) }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
    expect(refresh).not.toHaveBeenCalled();
  });

  test("別のクライアント、またはクライアントなしなら同じ名前で登録できる", async () => {
    const a = addClient("A 社");
    const b = addClient("B 社");
    addProject("サイト改修", a.id);

    expect(
      await createProjectAction(
        {},
        form({ ...fields, name: "サイト改修", clientId: String(b.id) }),
      ),
    ).toEqual({ ok: true });
    expect(
      await createProjectAction(
        {},
        form({ ...fields, name: "サイト改修", clientId: "" }),
      ),
    ).toEqual({ ok: true });
    expect(
      listProjects(db, { archived: false }).map((p) => [
        p.name,
        p.client?.name ?? null,
      ]),
    ).toEqual([
      ["サイト改修", "A 社"],
      ["サイト改修", "B 社"],
      ["サイト改修", null],
    ]);
  });
});

describe("updateProjectAction（名前の重複）", () => {
  test("移る先のクライアントに同じ名前があれば、クライアントを変えられない（誤りはクライアントの欄に出す）", async () => {
    const a = addClient("A 社");
    const b = addClient("B 社");
    const siteA = addProject("サイト改修", a.id);
    addProject("サイト改修", b.id);

    const result = await updateProjectAction(
      siteA.id,
      {},
      form({ ...fields, name: "サイト改修", clientId: String(b.id) }),
    );

    expect(result).toEqual({ errors: { clientId: errors.nameTakenInClient } });
    expect(getProject(db, siteA.id)?.clientId).toBe(a.id);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("名前とクライアントを変えて同じ名前があれば、名前の欄に出す", async () => {
    const a = addClient("A 社");
    const b = addClient("B 社");
    const appA = addProject("アプリ", a.id);
    addProject("サイト改修", b.id);

    const result = await updateProjectAction(
      appA.id,
      {},
      form({ ...fields, name: "サイト改修", clientId: String(b.id) }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
  });

  test("別のクライアントにある名前には変えられる", async () => {
    const a = addClient("A 社");
    const b = addClient("B 社");
    addProject("サイト改修", a.id);
    const app = addProject("アプリ", b.id);

    const result = await updateProjectAction(
      app.id,
      {},
      form({ ...fields, name: "サイト改修", clientId: String(b.id) }),
    );

    expect(result).toEqual({ ok: true });
    expect(getProject(db, app.id)?.name).toBe("サイト改修");
  });
});

describe("updateProjectAction", () => {
  test("編集して画面を更新する", async () => {
    const project = addProject("社内ツール");

    const result = await updateProjectAction(
      project.id,
      {},
      form({ ...fields, name: "社内ツール開発", color: "blue" }),
    );

    expect(result).toEqual({ ok: true });
    expect(getProject(db, project.id)).toMatchObject({
      name: "社内ツール開発",
      color: "blue",
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("名前を変えずに保存できる", async () => {
    const project = addProject("社内ツール");

    const result = await updateProjectAction(
      project.id,
      {},
      form({ ...fields, description: "説明" }),
    );

    expect(result).toEqual({ ok: true });
    expect(getProject(db, project.id)?.description).toBe("説明");
  });

  test("ほかのプロジェクトと同じ名前にはできない", async () => {
    addProject("社内ツール");
    const other = addProject("A 社サイト改修");

    const result = await updateProjectAction(
      other.id,
      {},
      form({ ...fields, name: "社内ツール" }),
    );

    expect(result).toEqual({ errors: { name: errors.nameTaken } });
    expect(getProject(db, other.id)?.name).toBe("A 社サイト改修");
    expect(refresh).not.toHaveBeenCalled();
  });

  test("入力エラーなら保存しない", async () => {
    const project = addProject("社内ツール");

    const result = await updateProjectAction(
      project.id,
      {},
      form({ ...fields, color: "gray" }),
    );

    expect(result).toEqual({ errors: { color: errors.colorRequired } });
    expect(getProject(db, project.id)?.color).toBe("teal");
  });

  test("クライアントを変えられる。クライアントなしにもできる", async () => {
    const a = addClient("A 社");
    const b = addClient("B 社");
    const project = addProject("A 社サイト改修", a.id);

    expect(
      await updateProjectAction(
        project.id,
        {},
        form({ ...fields, name: "A 社サイト改修", clientId: String(b.id) }),
      ),
    ).toEqual({ ok: true });
    expect(getProject(db, project.id)?.client).toEqual({
      id: b.id,
      name: "B 社",
    });

    expect(
      await updateProjectAction(
        project.id,
        {},
        form({ ...fields, name: "A 社サイト改修", clientId: "" }),
      ),
    ).toEqual({ ok: true });
    expect(getProject(db, project.id)?.client).toBeNull();
  });

  test("今紐づいているアーカイブしたクライアントのまま、ほかの項目を保存できる", async () => {
    const c = addClient("C 社", true);
    const project = addProject("C 社案件", c.id);

    const result = await updateProjectAction(
      project.id,
      {},
      form({
        ...fields,
        name: "C 社案件",
        clientId: String(c.id),
        description: "説明",
      }),
    );

    expect(result).toEqual({ ok: true });
    expect(getProject(db, project.id)).toMatchObject({
      clientId: c.id,
      description: "説明",
    });
  });

  test.each([
    ["見つからない（削除された）", () => 999],
    ["ほかのアーカイブした", () => addClient("C 社", true).id],
  ])("%sクライアントには変えられない", async (_, clientId) => {
    const a = addClient("A 社");
    const project = addProject("A 社サイト改修", a.id);

    const result = await updateProjectAction(
      project.id,
      {},
      form({
        ...fields,
        name: "A 社サイト改修",
        clientId: String(clientId()),
      }),
    );

    expect(result).toEqual({ errors: { clientId: errors.clientUnavailable } });
    expect(getProject(db, project.id)?.clientId).toBe(a.id);
    expect(refresh).not.toHaveBeenCalled();
  });

  test.each([[999], [0], [1.5]])("見つからない id（%j）", async (id) => {
    const result = await updateProjectAction(id, {}, form(fields));

    expect(result).toEqual({ errors: { form: errors.notFound } });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("deleteProjectAction", () => {
  test("記録が紐づいていなければ削除して画面を更新する", async () => {
    const project = addProject("社内ツール");

    expect(await deleteProjectAction(project.id)).toEqual({ ok: true });
    expect(getProject(db, project.id)).toBeUndefined();
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("記録が紐づいていれば削除せず理由を返す", async () => {
    const project = addProject("社内ツール");
    db.insert(timeEntries)
      .values({
        taskName: "資料作成",
        projectId: project.id,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    expect(await deleteProjectAction(project.id)).toEqual({
      errors: { form: errors.inUse },
    });
    expect(getProject(db, project.id)).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();
  });

  test.each([[999], [-1]])("見つからない id（%j）", async (id) => {
    expect(await deleteProjectAction(id)).toEqual({
      errors: { form: errors.notFound },
    });
  });
});

describe("archiveProjectAction / unarchiveProjectAction", () => {
  test("アーカイブすると一覧から外れ、解除すると戻る。どちらも画面を更新する", async () => {
    const project = addProject("社内ツール");

    expect(await archiveProjectAction(project.id)).toEqual({ ok: true });
    expect(getProject(db, project.id)?.archivedAt).toBeInstanceOf(Date);
    expect(listProjects(db, { archived: false })).toEqual([]);
    expect(refresh).toHaveBeenCalledOnce();

    expect(await unarchiveProjectAction(project.id)).toEqual({ ok: true });
    expect(getProject(db, project.id)?.archivedAt).toBeNull();
    expect(listProjects(db, { archived: false })).toHaveLength(1);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  test.each([[999], [-1], [1.5]])(
    "見つからない・不正な id（%j）は何もせず理由を返す",
    async (id) => {
      expect(await archiveProjectAction(id)).toEqual({
        errors: { form: errors.notFound },
      });
      expect(await unarchiveProjectAction(id)).toEqual({
        errors: { form: errors.notFound },
      });
      expect(refresh).not.toHaveBeenCalled();
    },
  );
});
