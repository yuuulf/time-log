import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/** クライアント。プロジェクトに紐づける */
export const clients = sqliteTable(
  "clients",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    /** 備考 */
    note: text("note").notNull().default(""),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    /** アーカイブした日時。null ならアーカイブしていない */
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  },
  (table) => [uniqueIndex("clients_name_idx").on(table.name)],
);

export type Client = typeof clients.$inferSelect;

/** プロジェクト。記録に紐づける。color は lib/projects/colors.ts の色のキー */
export const projects = sqliteTable(
  "projects",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    color: text("color").notNull(),
    // プロジェクトが紐づいたクライアントは削除できない。null ならクライアントなし
    clientId: integer("client_id").references(() => clients.id, {
      onDelete: "restrict",
    }),
    description: text("description").notNull().default(""),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    /** アーカイブした日時。null ならアーカイブしていない */
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    // 名前はクライアントごとに一意。クライアントなし（NULL）どうしも重複させないため 0 に置き換えて比べる
    // （drizzle-kit は式の中のカンマで区切ってしまうため、ifnull ではなくカンマのない CASE 式で書く）
    uniqueIndex("projects_client_name_idx").on(
      sql`(CASE WHEN ${table.clientId} IS NULL THEN 0 ELSE ${table.clientId} END)`,
      table.name,
    ),
    index("projects_client_id_idx").on(table.clientId),
  ],
);

export type Project = typeof projects.$inferSelect;

/** 時間の記録。ended_at が null の記録は記録中 */
export const timeEntries = sqliteTable(
  "time_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    taskName: text("task_name").notNull().default(""),
    // 記録が紐づいたプロジェクトは削除できない
    projectId: integer("project_id").references(() => projects.id, {
      onDelete: "restrict",
    }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("time_entries_started_at_idx").on(table.startedAt),
    index("time_entries_project_id_idx").on(table.projectId),
    // 記録中（ended_at IS NULL）は 1 件まで。NULL どうしは一意インデックスで重複扱いにならないため、式に張る
    uniqueIndex("time_entries_one_running_idx")
      .on(sql`(${table.endedAt} IS NULL)`)
      .where(sql`${table.endedAt} IS NULL`),
  ],
);

export type TimeEntry = typeof timeEntries.$inferSelect;
