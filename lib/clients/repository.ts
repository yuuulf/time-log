import { asc, count, eq, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { clients, projects, type Client } from "@/lib/db/schema";
import type { ClientInput } from "./validation";

/**
 * クライアントを登録した順に返す。archived が false ならアーカイブしていないもの、
 * true ならアーカイブしたものだけを返す（呼ぶ側が意図して選ぶよう、引数は必須）
 */
export function listClients(
  db: Db,
  { archived }: { archived: boolean },
): Client[] {
  return db
    .select()
    .from(clients)
    .where(
      archived ? isNotNull(clients.archivedAt) : isNull(clients.archivedAt),
    )
    .orderBy(asc(clients.id))
    .all();
}

/** プロジェクトのクライアントの選択肢。アーカイブしていないクライアントの id と名前を登録した順に返す */
export function listClientOptions(db: Db): { id: number; name: string }[] {
  return db
    .select({ id: clients.id, name: clients.name })
    .from(clients)
    .where(isNull(clients.archivedAt))
    .orderBy(asc(clients.id))
    .all();
}

/** クライアントを 1 件返す。なければ undefined */
export function getClient(db: Db, id: number): Client | undefined {
  return db.select().from(clients).where(eq(clients.id, id)).get();
}

/** 名前が一致するクライアントを返す。なければ undefined */
export function findClientByName(db: Db, name: string): Client | undefined {
  return db.select().from(clients).where(eq(clients.name, name)).get();
}

/** クライアントを登録する。入力チェック済みの値を渡す */
export function createClient(db: Db, input: ClientInput, now: Date): Client {
  return db
    .insert(clients)
    .values({ ...input, createdAt: now, updatedAt: now })
    .returning()
    .get();
}

/** クライアントを編集する。入力チェック済みの値を渡す。存在しなければ undefined を返す */
export function updateClient(
  db: Db,
  id: number,
  input: ClientInput,
  now: Date,
): Client | undefined {
  return db
    .update(clients)
    .set({ ...input, updatedAt: now })
    .where(eq(clients.id, id))
    .returning()
    .get();
}

/**
 * クライアントをアーカイブする（archivedAt に日時）、または解除する（null）。
 * 存在しなければ false を返す
 */
export function setClientArchived(
  db: Db,
  id: number,
  archivedAt: Date | null,
  now: Date,
): boolean {
  const updated = db
    .update(clients)
    .set({ archivedAt, updatedAt: now })
    .where(eq(clients.id, id))
    .returning({ id: clients.id })
    .get();
  return updated !== undefined;
}

/**
 * クライアントを削除する。プロジェクト（アーカイブ済みを含む）が 1 件でも紐づいていれば
 * 削除せず "in-use" を返す（DB の外部キーでも削除は禁止している）
 */
export function deleteClient(
  db: Db,
  id: number,
): "deleted" | "in-use" | "not-found" {
  return db.transaction((tx) => {
    const linked = tx
      .select({ value: count() })
      .from(projects)
      .where(eq(projects.clientId, id))
      .get();
    if ((linked?.value ?? 0) > 0) return "in-use";
    const deleted = tx
      .delete(clients)
      .where(eq(clients.id, id))
      .returning({ id: clients.id })
      .get();
    return deleted ? "deleted" : "not-found";
  });
}

/** クライアントに紐づいたプロジェクトを、アーカイブしたものも含めて登録した順に返す */
export function listProjectsOfClient(
  db: Db,
  clientId: number,
): { id: number; name: string }[] {
  return db
    .select({ id: projects.id, name: projects.name })
    .from(projects)
    .where(eq(projects.clientId, clientId))
    .orderBy(asc(projects.id))
    .all();
}
