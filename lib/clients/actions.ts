"use server";

import { refresh } from "next/cache";
import { getDb } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { messages } from "@/lib/messages";
import {
  createClient,
  deleteClient,
  findClientByName,
  getClient,
  setClientArchived,
  updateClient,
} from "./repository";
import { validateClientInput, type ClientFieldErrors } from "./validation";

/** フォームに返す結果。errors があれば保存していない */
export type ClientActionState = { ok?: boolean; errors?: ClientFieldErrors };

const errors = messages.clients.errors;
const notFound: ClientActionState = { errors: { form: errors.notFound } };
const nameTaken: ClientActionState = { errors: { name: errors.nameTaken } };

/** クライアントから渡された id を確かめる */
function isValidId(id: unknown): id is number {
  return typeof id === "number" && Number.isInteger(id) && id > 0;
}

function readInput(formData: FormData) {
  return validateClientInput({
    name: formData.get("name"),
    note: formData.get("note"),
  });
}

/**
 * 保存する。write は保存できたら true、対象が見つからなければ false を返す。
 * 名前の重複は一意インデックスでも守り、同じ文言を返す
 */
function save(write: () => boolean): ClientActionState {
  try {
    if (!write()) return notFound;
  } catch (error) {
    if (isUniqueViolation(error)) return nameTaken;
    throw error;
  }
  refresh();
  return { ok: true };
}

/** クライアントを登録する。名前の重複はアーカイブしたクライアントも含めて比べる */
export async function createClientAction(
  _prev: ClientActionState,
  formData: FormData,
): Promise<ClientActionState> {
  const result = readInput(formData);
  if (!result.ok) return { errors: result.errors };
  const db = getDb();
  if (findClientByName(db, result.value.name)) return nameTaken;
  return save(() => {
    createClient(db, result.value, new Date());
    return true;
  });
}

/** クライアントを編集する。`updateClientAction.bind(null, id)` の形で使う */
export async function updateClientAction(
  id: number,
  _prev: ClientActionState,
  formData: FormData,
): Promise<ClientActionState> {
  if (!isValidId(id)) return notFound;
  const db = getDb();
  if (!getClient(db, id)) return notFound;
  const result = readInput(formData);
  if (!result.ok) return { errors: result.errors };
  const sameName = findClientByName(db, result.value.name);
  if (sameName && sameName.id !== id) return nameTaken;
  return save(
    () => updateClient(db, id, result.value, new Date()) !== undefined,
  );
}

/** クライアントを削除する。プロジェクトが紐づいていれば削除しない */
export async function deleteClientAction(
  id: number,
): Promise<ClientActionState> {
  if (!isValidId(id)) return notFound;
  const result = deleteClient(getDb(), id);
  if (result === "not-found") return notFound;
  if (result === "in-use") return { errors: { form: errors.inUse } };
  refresh();
  return { ok: true };
}

/** アーカイブ・解除の共通の処理。archive が true ならアーカイブ、false なら解除する */
function setArchived(id: number, archive: boolean): ClientActionState {
  if (!isValidId(id)) return notFound;
  const now = new Date();
  if (!setClientArchived(getDb(), id, archive ? now : null, now)) {
    return notFound;
  }
  refresh();
  return { ok: true };
}

/** クライアントをアーカイブする。一覧とプロジェクトのクライアントの選択肢から外れる */
export async function archiveClientAction(
  id: number,
): Promise<ClientActionState> {
  return setArchived(id, true);
}

/** クライアントのアーカイブを解除する */
export async function unarchiveClientAction(
  id: number,
): Promise<ClientActionState> {
  return setArchived(id, false);
}
