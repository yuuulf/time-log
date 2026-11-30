import type { ClientOption } from "@/components/clients/ClientPicker";
import type { Project } from "@/lib/db/schema";

/** プロジェクトに紐づいたクライアント・クライアントの選択肢 */
export type ProjectClient = ClientOption;

/** 画面に渡すプロジェクト。client は紐づいたクライアント（アーカイブ済みでもよい）、なければ null */
export type ProjectData = Pick<
  Project,
  "id" | "name" | "color" | "description"
> & { client: ProjectClient | null };

/** 記録に付けて表示するプロジェクト */
export type { EntryProject } from "@/lib/time-entries/repository";
