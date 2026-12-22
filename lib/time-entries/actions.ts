"use server";

import { refresh } from "next/cache";
import { getDb } from "@/lib/db";
import { messages } from "@/lib/messages";
import { getProject } from "@/lib/projects/repository";
import { parseProjectId } from "@/lib/projects/validation";
import type { Db } from "@/lib/db/client";
import {
  createEntry,
  deleteEntry,
  getEntry,
  startEntry,
  stopRunningEntry,
  updateEntry,
} from "./repository";
import {
  validateCreateInput,
  validateStartInput,
  validateUpdateInput,
  type FieldErrors,
} from "./validation";

/** フォームに返す結果。errors があれば保存していない */
export type ActionState = { ok?: boolean; errors?: FieldErrors };

const notFound: ActionState = {
  errors: { form: messages.timeEntries.errors.notFound },
};

const projectNotFound: ActionState = {
  errors: { projectId: messages.projects.errors.notFound },
};
const projectUnavailable: ActionState = {
  errors: { projectId: messages.timeEntries.errors.projectUnavailable },
};

/**
 * フォームで選んだプロジェクトを読む。空ならプロジェクトなし（null）。
 * 値が不正・プロジェクトが削除されていれば projectNotFound、アーカイブしたプロジェクトなら projectUnavailable を返す。
 * ただし current（今紐づいているプロジェクト）はアーカイブしていても受け付ける
 */
function readProjectId(
  db: Db,
  value: FormDataEntryValue | null,
  current: number | null = null,
): { ok: true; projectId: number | null } | { ok: false; state: ActionState } {
  const parsed = parseProjectId(value);
  if (!parsed.ok) return { ok: false, state: projectNotFound };
  const { projectId } = parsed;
  if (projectId === null || projectId === current) {
    return { ok: true, projectId };
  }
  const project = getProject(db, projectId);
  if (!project) return { ok: false, state: projectNotFound };
  if (project.archivedAt !== null) {
    return { ok: false, state: projectUnavailable };
  }
  return { ok: true, projectId };
}

/** クライアントから渡された id を確かめる */
function isValidId(id: unknown): id is number {
  return typeof id === "number" && Number.isInteger(id) && id > 0;
}

/** 記録を開始する。記録中の記録は同じ時刻で終了する。プロジェクトは選んでいなければなし */
export async function startEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const result = validateStartInput({ taskName: formData.get("taskName") });
  if (!result.ok) return { errors: result.errors };
  const db = getDb();
  const project = readProjectId(db, formData.get("projectId"));
  if (!project.ok) return project.state;

  startEntry(db, {
    taskName: result.value.taskName,
    projectId: project.projectId,
    now: new Date(),
  });
  refresh();
  return { ok: true };
}

/**
 * 終了した記録を再開する。その記録と同じタスク名・プロジェクト（アーカイブしていても）で記録を始める。
 * 記録中の記録は同じ時刻で終了する
 */
export async function resumeEntryAction(id: number): Promise<ActionState> {
  if (!isValidId(id)) return notFound;
  const db = getDb();
  const entry = getEntry(db, id);
  if (!entry) return notFound;

  startEntry(db, {
    taskName: entry.taskName,
    projectId: entry.projectId,
    now: new Date(),
  });
  refresh();
  return { ok: true };
}

/**
 * 終了した記録を複製する。同じタスク名・プロジェクト（アーカイブしていても）・開始時刻・終了時刻で
 * 新しい終了済みの記録を追加する。元の記録と記録中の記録は変えない
 */
export async function duplicateEntryAction(id: number): Promise<ActionState> {
  if (!isValidId(id)) return notFound;
  const db = getDb();
  const entry = getEntry(db, id);
  if (!entry || entry.endedAt === null) return notFound;

  createEntry(
    db,
    {
      taskName: entry.taskName,
      projectId: entry.projectId,
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
    },
    new Date(),
  );
  refresh();
  return { ok: true };
}

/** 終了済みの記録を追加する（タイムラインの入力欄から）。記録中の記録は変えない */
export async function createEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const now = new Date();
  const result = validateCreateInput(
    {
      taskName: formData.get("taskName"),
      startedAt: formData.get("startedAt"),
      endedAt: formData.get("endedAt"),
    },
    now,
  );
  if (!result.ok) return { errors: result.errors };
  const db = getDb();
  const project = readProjectId(db, formData.get("projectId"));
  if (!project.ok) return project.state;

  createEntry(db, { ...result.value, projectId: project.projectId }, now);
  refresh();
  return { ok: true };
}

/** 記録中の記録を終了する */
export async function stopEntryAction(): Promise<void> {
  stopRunningEntry(getDb(), new Date());
  refresh();
}

/** 記録を修正する。`updateEntryAction.bind(null, id)` の形で使う */
export async function updateEntryAction(
  id: number,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isValidId(id)) return notFound;
  const db = getDb();
  const entry = getEntry(db, id);
  if (!entry) return notFound;

  const now = new Date();
  const result = validateUpdateInput(
    {
      taskName: formData.get("taskName"),
      startedAt: formData.get("startedAt"),
      endedAt: formData.get("endedAt"),
    },
    {
      isRunning: entry.endedAt === null,
      now,
      saved: { startedAt: entry.startedAt, endedAt: entry.endedAt },
    },
  );
  if (!result.ok) return { errors: result.errors };
  const project = readProjectId(db, formData.get("projectId"), entry.projectId);
  if (!project.ok) return project.state;

  if (
    !updateEntry(db, id, { ...result.value, projectId: project.projectId }, now)
  ) {
    return notFound;
  }
  refresh();
  return { ok: true };
}

/** 記録を削除する */
export async function deleteEntryAction(id: number): Promise<ActionState> {
  if (!isValidId(id) || !deleteEntry(getDb(), id)) return notFound;
  refresh();
  return { ok: true };
}
