"use server";

import { refresh } from "next/cache";
import { getClient } from "@/lib/clients/repository";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/client";
import { isForeignKeyViolation, isUniqueViolation } from "@/lib/db/errors";
import { messages } from "@/lib/messages";
import {
  createProject,
  deleteProject,
  findProjectByName,
  getProject,
  setProjectArchived,
  updateProject,
} from "./repository";
import { validateProjectInput, type ProjectFieldErrors } from "./validation";

/** フォームに返す結果。errors があれば保存していない */
export type ProjectActionState = { ok?: boolean; errors?: ProjectFieldErrors };

const errors = messages.projects.errors;
const notFound: ProjectActionState = { errors: { form: errors.notFound } };
const nameTaken: ProjectActionState = { errors: { name: errors.nameTaken } };
const nameTakenInClient: ProjectActionState = {
  errors: { clientId: errors.nameTakenInClient },
};
const clientUnavailable: ProjectActionState = {
  errors: { clientId: errors.clientUnavailable },
};

/** クライアントから渡された id を確かめる */
function isValidId(id: unknown): id is number {
  return typeof id === "number" && Number.isInteger(id) && id > 0;
}

function readInput(formData: FormData) {
  return validateProjectInput({
    name: formData.get("name"),
    color: formData.get("color"),
    clientId: formData.get("clientId"),
    description: formData.get("description"),
  });
}

/**
 * 選んだクライアントを紐づけられるか。クライアントなし（null）と、今紐づいているクライアント
 * （current。アーカイブ済みでもよい）は紐づけられる。それ以外は、あってアーカイブしていなければ紐づけられる
 */
function canLinkClient(
  db: Db,
  clientId: number | null,
  current: number | null = null,
): boolean {
  if (clientId === null || clientId === current) return true;
  const client = getClient(db, clientId);
  return client !== undefined && client.archivedAt === null;
}

/**
 * 保存する。write は保存できたら true、対象が見つからなければ false を返す。
 * 名前の重複は一意インデックスで、クライアントの削除は外部キーでも守り、同じ文言を返す
 */
function save(write: () => boolean): ProjectActionState {
  try {
    if (!write()) return notFound;
  } catch (error) {
    if (isUniqueViolation(error)) return nameTaken;
    if (isForeignKeyViolation(error)) return clientUnavailable;
    throw error;
  }
  refresh();
  return { ok: true };
}

/** プロジェクトを登録する */
export async function createProjectAction(
  _prev: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  const result = readInput(formData);
  if (!result.ok) return { errors: result.errors };
  const db = getDb();
  // 名前の重複は同じクライアント（クライアントなしどうしを含む）の中で比べる
  if (findProjectByName(db, result.value.name, result.value.clientId)) {
    return nameTaken;
  }
  if (!canLinkClient(db, result.value.clientId)) return clientUnavailable;
  return save(() => {
    createProject(db, result.value, new Date());
    return true;
  });
}

/** プロジェクトを編集する。`updateProjectAction.bind(null, id)` の形で使う */
export async function updateProjectAction(
  id: number,
  _prev: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  if (!isValidId(id)) return notFound;
  const db = getDb();
  const project = getProject(db, id);
  if (!project) return notFound;
  const result = readInput(formData);
  if (!result.ok) return { errors: result.errors };
  // 保存するクライアントの中で比べる（クライアントだけを変えた場合も、移る先に同じ名前があれば保存しない）
  const sameName = findProjectByName(
    db,
    result.value.name,
    result.value.clientId,
  );
  if (sameName && sameName.id !== id) {
    // 名前はそのままでクライアントだけを変えたときは、クライアントの欄に出す
    const onlyClientChanged =
      result.value.name === project.name &&
      result.value.clientId !== project.clientId;
    return onlyClientChanged ? nameTakenInClient : nameTaken;
  }
  if (!canLinkClient(db, result.value.clientId, project.clientId)) {
    return clientUnavailable;
  }
  return save(
    () => updateProject(db, id, result.value, new Date()) !== undefined,
  );
}

/** プロジェクトを削除する。記録が紐づいていれば削除しない */
export async function deleteProjectAction(
  id: number,
): Promise<ProjectActionState> {
  if (!isValidId(id)) return notFound;
  const result = deleteProject(getDb(), id);
  if (result === "not-found") return notFound;
  if (result === "in-use") return { errors: { form: errors.inUse } };
  refresh();
  return { ok: true };
}

/** アーカイブ・解除の共通の処理。archive が true ならアーカイブ、false なら解除する */
function setArchived(id: number, archive: boolean): ProjectActionState {
  if (!isValidId(id)) return notFound;
  const now = new Date();
  if (!setProjectArchived(getDb(), id, archive ? now : null, now)) {
    return notFound;
  }
  refresh();
  return { ok: true };
}

/** プロジェクトをアーカイブする。一覧と記録の選択肢から外れる */
export async function archiveProjectAction(
  id: number,
): Promise<ProjectActionState> {
  return setArchived(id, true);
}

/** プロジェクトのアーカイブを解除する */
export async function unarchiveProjectAction(
  id: number,
): Promise<ProjectActionState> {
  return setArchived(id, false);
}
