// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createDb, type Db } from "@/lib/db/client";
import { messages } from "@/lib/messages";
import {
  createEntryAction,
  deleteEntryAction,
  duplicateEntryAction,
  resumeEntryAction,
  startEntryAction,
  stopEntryAction,
  updateEntryAction,
} from "./actions";
import { createProject, setProjectArchived } from "@/lib/projects/repository";
import { getEntry, getRunningEntry, listEntriesOfDay } from "./repository";

const mocks = vi.hoisted(() => ({ db: undefined as Db | undefined }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/db", () => ({ getDb: () => mocks.db }));

const { refresh } = await import("next/cache");
const errors = messages.timeEntries.errors;
const now = new Date("2026-11-18T12:00:00+09:00");

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
  mocks.db = db;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  vi.mocked(refresh).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("開始", () => {
  test("記録を始めて refresh する", async () => {
    const state = await startEntryAction({}, form({ taskName: " 資料作成 " }));

    expect(state).toEqual({ ok: true });
    expect(getRunningEntry(db)).toMatchObject({
      taskName: "資料作成",
      startedAt: now,
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("入力エラーなら保存せずエラーを返す", async () => {
    const state = await startEntryAction(
      {},
      form({ taskName: "あ".repeat(201) }),
    );

    expect(state).toEqual({ errors: { taskName: errors.taskNameTooLong } });
    expect(listEntriesOfDay(db, now)).toEqual([]);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("終了", () => {
  test("記録中の記録を終了して refresh する", async () => {
    await startEntryAction({}, form({ taskName: "資料作成" }));
    vi.setSystemTime(new Date("2026-11-18T12:30:00+09:00"));

    await stopEntryAction();

    expect(getRunningEntry(db)).toBeUndefined();
    expect(listEntriesOfDay(db, now)[0].endedAt).toEqual(
      new Date("2026-11-18T12:30:00+09:00"),
    );
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

describe("修正", () => {
  async function createFinishedEntry() {
    vi.setSystemTime(new Date("2026-11-18T09:00:00+09:00"));
    await startEntryAction({}, form({ taskName: "資料作成" }));
    vi.setSystemTime(new Date("2026-11-18T10:00:00+09:00"));
    await stopEntryAction();
    vi.setSystemTime(now);
    vi.mocked(refresh).mockClear();
    return listEntriesOfDay(db, now)[0];
  }

  test("保存して refresh する", async () => {
    const entry = await createFinishedEntry();

    const state = await updateEntryAction(
      entry.id,
      {},
      form({
        taskName: "資料レビュー",
        startedAt: "2026-11-18T09:00:00",
        endedAt: "2026-11-18T10:30:00",
      }),
    );

    expect(state).toEqual({ ok: true });
    expect(getEntry(db, entry.id)).toMatchObject({
      taskName: "資料レビュー",
      endedAt: new Date("2026-11-18T10:30:00+09:00"),
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("入力エラーなら保存せずエラーを返す", async () => {
    const entry = await createFinishedEntry();

    const state = await updateEntryAction(
      entry.id,
      {},
      form({
        taskName: "資料作成",
        startedAt: "2026-11-18T09:00:00",
        endedAt: "2026-11-18T08:30:00",
      }),
    );

    expect(state).toEqual({ errors: { endedAt: errors.endBeforeStart } });
    expect(getEntry(db, entry.id)?.endedAt).toEqual(
      new Date("2026-11-18T10:00:00+09:00"),
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  test("存在しない記録・不正な id はエラーを返す", async () => {
    const values = form({ taskName: "x", startedAt: "2026-11-18T09:00:00" });
    const expected = { errors: { form: errors.notFound } };

    expect(await updateEntryAction(999, {}, values)).toEqual(expected);
    expect(await updateEntryAction(1.5, {}, values)).toEqual(expected);
  });

  test("開始時刻だけを変えて終了時刻より後にしたら、開始時刻の欄に誤りを返す", async () => {
    const entry = await createFinishedEntry();

    const state = await updateEntryAction(
      entry.id,
      {},
      form({
        taskName: "資料作成",
        startedAt: "2026-11-18T10:30:00",
        endedAt: "2026-11-18T10:00:00",
      }),
    );

    expect(state).toEqual({ errors: { startedAt: errors.startAfterEnd } });
    expect(getEntry(db, entry.id)?.startedAt).toEqual(
      new Date("2026-11-18T09:00:00+09:00"),
    );
  });
});

describe("削除", () => {
  test("削除して refresh する", async () => {
    await startEntryAction({}, form({ taskName: "資料作成" }));
    const entry = listEntriesOfDay(db, now)[0];
    vi.mocked(refresh).mockClear();

    expect(await deleteEntryAction(entry.id)).toEqual({ ok: true });
    expect(getEntry(db, entry.id)).toBeUndefined();
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("存在しない記録はエラーを返す", async () => {
    expect(await deleteEntryAction(999)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("プロジェクト", () => {
  const notFoundState = {
    errors: { projectId: messages.projects.errors.notFound },
  };
  const addProject = (name: string) =>
    createProject(
      db,
      { name, color: "teal", clientId: null, description: "" },
      now,
    );

  test("プロジェクトを選んで開始する", async () => {
    const project = addProject("社内ツール");

    const state = await startEntryAction(
      {},
      form({ taskName: "資料作成", projectId: String(project.id) }),
    );

    expect(state).toEqual({ ok: true });
    expect(getRunningEntry(db)?.project?.name).toBe("社内ツール");
  });

  test("「プロジェクトなし」（空）で開始する", async () => {
    await startEntryAction({}, form({ taskName: "資料作成", projectId: "" }));

    expect(getRunningEntry(db)?.project).toBeNull();
  });

  test.each([["999"], ["abc"], ["-1"]])(
    "存在しない・不正なプロジェクト（%j）では開始しない",
    async (projectId) => {
      const state = await startEntryAction(
        {},
        form({ taskName: "資料作成", projectId }),
      );

      expect(state).toEqual(notFoundState);
      expect(getRunningEntry(db)).toBeUndefined();
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  test("修正でプロジェクトを変える・外す", async () => {
    const a = addProject("社内ツール");
    const b = addProject("A 社サイト改修");
    await startEntryAction(
      {},
      form({ taskName: "資料作成", projectId: String(a.id) }),
    );
    const entry = getRunningEntry(db)!;
    const fields = { taskName: "資料作成", startedAt: "2026-11-18T12:00" };

    expect(
      await updateEntryAction(
        entry.id,
        {},
        form({ ...fields, projectId: String(b.id) }),
      ),
    ).toEqual({ ok: true });
    expect(getRunningEntry(db)?.project?.name).toBe("A 社サイト改修");

    await updateEntryAction(entry.id, {}, form({ ...fields, projectId: "" }));
    expect(getRunningEntry(db)?.project).toBeNull();
  });

  test("修正で存在しないプロジェクトを選ぶと保存しない", async () => {
    const project = addProject("社内ツール");
    await startEntryAction(
      {},
      form({ taskName: "資料作成", projectId: String(project.id) }),
    );
    const entry = getRunningEntry(db)!;
    vi.mocked(refresh).mockClear();

    const state = await updateEntryAction(
      entry.id,
      {},
      form({
        taskName: "資料レビュー",
        startedAt: "2026-11-18T12:00",
        projectId: "999",
      }),
    );

    expect(state).toEqual(notFoundState);
    expect(getRunningEntry(db)).toMatchObject({
      taskName: "資料作成",
      project: { name: "社内ツール" },
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  describe("アーカイブしたプロジェクト", () => {
    const unavailableState = {
      errors: { projectId: errors.projectUnavailable },
    };
    const archive = (id: number) => setProjectArchived(db, id, now, now);

    test("開始では断る", async () => {
      const project = addProject("社内ツール");
      archive(project.id);

      const state = await startEntryAction(
        {},
        form({ taskName: "資料作成", projectId: String(project.id) }),
      );

      expect(state).toEqual(unavailableState);
      expect(getRunningEntry(db)).toBeUndefined();
    });

    test("追加では断る", async () => {
      const project = addProject("社内ツール");
      archive(project.id);

      const state = await createEntryAction(
        {},
        form({
          taskName: "資料作成",
          projectId: String(project.id),
          startedAt: "2026-11-18T09:00",
          endedAt: "2026-11-18T10:00",
        }),
      );

      expect(state).toEqual(unavailableState);
      expect(listEntriesOfDay(db, now)).toHaveLength(0);
    });

    test("修正で今と違うアーカイブしたプロジェクトに変えるのは断る", async () => {
      const a = addProject("社内ツール");
      const b = addProject("A 社サイト改修");
      await startEntryAction(
        {},
        form({ taskName: "資料作成", projectId: String(a.id) }),
      );
      archive(b.id);
      const entry = getRunningEntry(db)!;

      const state = await updateEntryAction(
        entry.id,
        {},
        form({
          taskName: "資料作成",
          startedAt: "2026-11-18T12:00",
          projectId: String(b.id),
        }),
      );

      expect(state).toEqual(unavailableState);
      expect(getRunningEntry(db)?.project?.name).toBe("社内ツール");
    });

    test("今紐づいているアーカイブしたプロジェクトのままなら直せる", async () => {
      const project = addProject("社内ツール");
      await startEntryAction(
        {},
        form({ taskName: "資料作成", projectId: String(project.id) }),
      );
      archive(project.id);
      const entry = getRunningEntry(db)!;

      const state = await updateEntryAction(
        entry.id,
        {},
        form({
          taskName: "資料レビュー",
          startedAt: "2026-11-18T12:00",
          projectId: String(project.id),
        }),
      );

      expect(state).toEqual({ ok: true });
      expect(getRunningEntry(db)).toMatchObject({
        taskName: "資料レビュー",
        project: { name: "社内ツール" },
      });
    });
  });
});

describe("再開", () => {
  const addProject = (name: string) =>
    createProject(
      db,
      { name, color: "teal", clientId: null, description: "" },
      now,
    );

  test("元の記録のタスク名・プロジェクトで記録を始め、元の記録は変えない", async () => {
    const project = addProject("社内ツール");
    vi.setSystemTime(new Date("2026-11-18T09:00:00+09:00"));
    await startEntryAction(
      {},
      form({ taskName: "資料作成", projectId: String(project.id) }),
    );
    vi.setSystemTime(new Date("2026-11-18T10:00:00+09:00"));
    await stopEntryAction();
    vi.setSystemTime(now);
    const finished = listEntriesOfDay(db, now)[0];
    vi.mocked(refresh).mockClear();

    expect(await resumeEntryAction(finished.id)).toEqual({ ok: true });

    expect(getRunningEntry(db)).toMatchObject({
      taskName: "資料作成",
      startedAt: now,
      project: { name: "社内ツール" },
    });
    expect(getEntry(db, finished.id)?.endedAt).toEqual(
      new Date("2026-11-18T10:00:00+09:00"),
    );
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("アーカイブしたプロジェクトの記録も同じプロジェクトで再開する", async () => {
    const project = addProject("社内ツール");
    await startEntryAction(
      {},
      form({ taskName: "資料作成", projectId: String(project.id) }),
    );
    await stopEntryAction();
    setProjectArchived(db, project.id, now, now);
    const finished = listEntriesOfDay(db, now)[0];

    expect(await resumeEntryAction(finished.id)).toEqual({ ok: true });
    expect(getRunningEntry(db)?.project?.name).toBe("社内ツール");
  });

  test.each([[999], [0], [1.5]])("記録がなければ（%j）始めない", async (id) => {
    expect(await resumeEntryAction(id)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(getRunningEntry(db)).toBeUndefined();
  });
});

describe("追加", () => {
  const fields = {
    taskName: " 打ち合わせ ",
    startedAt: "2026-11-18T10:30:00",
    endedAt: "2026-11-18T11:00:00",
  };

  test("終了済みの記録を保存して refresh する", async () => {
    const state = await createEntryAction({}, form(fields));

    expect(state).toEqual({ ok: true });
    expect(listEntriesOfDay(db, now)).toMatchObject([
      {
        taskName: "打ち合わせ",
        startedAt: new Date("2026-11-18T10:30:00+09:00"),
        endedAt: new Date("2026-11-18T11:00:00+09:00"),
        project: null,
      },
    ]);
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("プロジェクトを紐づけて保存する", async () => {
    const project = createProject(
      db,
      { name: "社内ツール", color: "teal", clientId: null, description: "" },
      now,
    );

    await createEntryAction(
      {},
      form({ ...fields, projectId: String(project.id) }),
    );

    expect(listEntriesOfDay(db, now)[0].project?.name).toBe("社内ツール");
  });

  test("記録中の記録は変えない", async () => {
    await startEntryAction({}, form({ taskName: "資料作成" }));

    await createEntryAction({}, form(fields));

    expect(getRunningEntry(db)).toMatchObject({
      taskName: "資料作成",
      endedAt: null,
    });
  });

  test("入力エラーなら保存せずエラーを返す", async () => {
    const state = await createEntryAction(
      {},
      form({ ...fields, endedAt: "2026-11-18T10:00:00" }),
    );

    expect(state).toEqual({ errors: { endedAt: errors.endBeforeStart } });
    expect(listEntriesOfDay(db, now)).toHaveLength(0);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("削除されたプロジェクトでは保存しない", async () => {
    const state = await createEntryAction(
      {},
      form({ ...fields, projectId: "999" }),
    );

    expect(state).toEqual({
      errors: { projectId: messages.projects.errors.notFound },
    });
    expect(listEntriesOfDay(db, now)).toHaveLength(0);
  });
});

describe("複製", () => {
  async function createFinishedEntry(options?: {
    taskName?: string;
    projectId?: string;
  }) {
    vi.setSystemTime(new Date("2026-11-18T09:00:00+09:00"));
    const data: Record<string, string> = {
      taskName: options?.taskName ?? "資料作成",
    };
    if (options?.projectId) data.projectId = options.projectId;
    await startEntryAction({}, form(data));
    vi.setSystemTime(new Date("2026-11-18T10:00:00+09:00"));
    await stopEntryAction();
    vi.setSystemTime(now);
    vi.mocked(refresh).mockClear();
    return listEntriesOfDay(db, now)[0];
  }

  test("終了した記録と同じ内容で新しい記録を追加し、refresh する", async () => {
    const entry = await createFinishedEntry();

    const state = await duplicateEntryAction(entry.id);

    expect(state).toEqual({ ok: true });
    const entries = listEntriesOfDay(db, now);
    expect(entries).toHaveLength(2);
    expect(entries[0].id).not.toBe(entry.id);
    expect(entries[0]).toMatchObject({
      taskName: "資料作成",
      startedAt: new Date("2026-11-18T09:00:00+09:00"),
      endedAt: new Date("2026-11-18T10:00:00+09:00"),
      project: null,
    });
    expect(entries[1]).toMatchObject({
      id: entry.id,
      taskName: "資料作成",
      startedAt: new Date("2026-11-18T09:00:00+09:00"),
      endedAt: new Date("2026-11-18T10:00:00+09:00"),
    });
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("プロジェクトとアーカイブ済みプロジェクトを引き継いで複製する", async () => {
    const project = createProject(
      db,
      { name: "社内ツール", color: "teal", clientId: null, description: "" },
      now,
    );
    const entry = await createFinishedEntry({
      projectId: String(project.id),
    });

    await duplicateEntryAction(entry.id);
    expect(listEntriesOfDay(db, now)[0].project?.id).toBe(project.id);

    setProjectArchived(db, project.id, now, now);
    vi.mocked(refresh).mockClear();

    const archivedState = await duplicateEntryAction(entry.id);
    expect(archivedState).toEqual({ ok: true });
    const entries = listEntriesOfDay(db, now);
    expect(entries).toHaveLength(3);
    expect(entries[0].project?.id).toBe(project.id);
    expect(entries[0].project?.name).toBe("社内ツール");
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("タスク名が空の終了した記録も複製できる", async () => {
    const entry = await createFinishedEntry({ taskName: "" });

    const state = await duplicateEntryAction(entry.id);

    expect(state).toEqual({ ok: true });
    const entries = listEntriesOfDay(db, now);
    expect(entries).toHaveLength(2);
    expect(entries[0].taskName).toBe("");
  });

  test("記録中の記録があっても影響せず複製できる", async () => {
    const entry = await createFinishedEntry();
    await startEntryAction({}, form({ taskName: "打ち合わせ" }));
    vi.mocked(refresh).mockClear();

    const state = await duplicateEntryAction(entry.id);

    expect(state).toEqual({ ok: true });
    expect(getRunningEntry(db)).toMatchObject({
      taskName: "打ち合わせ",
      endedAt: null,
    });
    const finishedEntries = listEntriesOfDay(db, now).filter(
      (item) => item.endedAt !== null,
    );
    expect(finishedEntries).toHaveLength(2);
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("記録中の記録の id を渡すと複製せず notFound を返す", async () => {
    await startEntryAction({}, form({ taskName: "打ち合わせ" }));
    const runningEntry = getRunningEntry(db)!;
    vi.mocked(refresh).mockClear();

    const state = await duplicateEntryAction(runningEntry.id);

    expect(state).toEqual({ errors: { form: errors.notFound } });
    expect(listEntriesOfDay(db, now)).toHaveLength(1);
    expect(refresh).not.toHaveBeenCalled();
  });

  test("不正または存在しない id は notFound を返す", async () => {
    expect(await duplicateEntryAction(0)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(await duplicateEntryAction(-1)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(await duplicateEntryAction(1.5)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(await duplicateEntryAction(999)).toEqual({
      errors: { form: errors.notFound },
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
