import {
  and,
  asc,
  count,
  eq,
  getTableColumns,
  isNotNull,
  isNull,
} from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { clients, projects, timeEntries, type Project } from "@/lib/db/schema";
import type { ProjectInput } from "./validation";

/** 紐づいたクライアント（アーカイブ済みでも返す）を合わせたプロジェクト。クライアントなしなら client は null */
export type ProjectWithClient = Project & {
  client: { id: number; name: string } | null;
};

/** プロジェクトに紐づいたクライアントを合わせて読むクエリ */
function selectWithClient(db: Db) {
  return db
    .select({
      ...getTableColumns(projects),
      client: { id: clients.id, name: clients.name },
    })
    .from(projects)
    .leftJoin(clients, eq(projects.clientId, clients.id));
}

/**
 * プロジェクトを、紐づいたクライアントと合わせて登録した順に返す。archived が false ならアーカイブしていないもの、
 * true ならアーカイブしたものだけを返す（呼ぶ側が意図して選ぶよう、引数は必須）
 */
export function listProjects(
  db: Db,
  { archived }: { archived: boolean },
): ProjectWithClient[] {
  return selectWithClient(db)
    .where(
      archived ? isNotNull(projects.archivedAt) : isNull(projects.archivedAt),
    )
    .orderBy(asc(projects.id))
    .all();
}

/**
 * プロジェクトをアーカイブする（archivedAt に日時）、または解除する（null）。
 * 存在しなければ false を返す
 */
export function setProjectArchived(
  db: Db,
  id: number,
  archivedAt: Date | null,
  now: Date,
): boolean {
  const updated = db
    .update(projects)
    .set({ archivedAt, updatedAt: now })
    .where(eq(projects.id, id))
    .returning({ id: projects.id })
    .get();
  return updated !== undefined;
}

/** プロジェクトを 1 件返す。なければ undefined */
export function getProject(db: Db, id: number): ProjectWithClient | undefined {
  return selectWithClient(db).where(eq(projects.id, id)).get();
}

/**
 * 同じクライアント（clientId が null ならクライアントなし）の中で、名前が一致するプロジェクトを返す。
 * アーカイブしたプロジェクトも含む。なければ undefined
 */
export function findProjectByName(
  db: Db,
  name: string,
  clientId: number | null,
): Project | undefined {
  return db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.name, name),
        clientId === null
          ? isNull(projects.clientId)
          : eq(projects.clientId, clientId),
      ),
    )
    .get();
}

/** プロジェクトを登録する。入力チェック済みの値を渡す */
export function createProject(db: Db, input: ProjectInput, now: Date): Project {
  return db
    .insert(projects)
    .values({ ...input, createdAt: now, updatedAt: now })
    .returning()
    .get();
}

/** プロジェクトを編集する。入力チェック済みの値を渡す。存在しなければ undefined を返す */
export function updateProject(
  db: Db,
  id: number,
  input: ProjectInput,
  now: Date,
): Project | undefined {
  return db
    .update(projects)
    .set({ ...input, updatedAt: now })
    .where(eq(projects.id, id))
    .returning()
    .get();
}

/**
 * プロジェクトを削除する。記録が 1 件でも紐づいていれば削除せず "in-use" を返す
 * （DB の外部キーでも削除は禁止している）
 */
export function deleteProject(
  db: Db,
  id: number,
): "deleted" | "in-use" | "not-found" {
  return db.transaction((tx) => {
    const linked = tx
      .select({ value: count() })
      .from(timeEntries)
      .where(eq(timeEntries.projectId, id))
      .get();
    if ((linked?.value ?? 0) > 0) return "in-use";
    const deleted = tx
      .delete(projects)
      .where(eq(projects.id, id))
      .returning({ id: projects.id })
      .get();
    return deleted ? "deleted" : "not-found";
  });
}
