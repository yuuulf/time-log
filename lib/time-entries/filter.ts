import { messages } from "@/lib/messages";
import { groupProjectsByClient } from "@/lib/projects/group";
import type { HistorySearchParams } from "./history";
import type { EntryProject } from "./repository";

/** 絞り込みに使うクライアント */
export type FilterClient = { id: number; name: string };

/** 「過去の記録」の一覧の絞り込み */
export type EntryFilter =
  | { kind: "all" }
  | { kind: "noProject" }
  | { kind: "noClient" }
  | { kind: "client"; client: FilterClient }
  | { kind: "project"; project: EntryProject };

/** 絞り込みなし */
export const ALL_ENTRIES: EntryFilter = { kind: "all" };

/** 絞り込みの選択肢（「すべて」「プロジェクトなし」「クライアントなし」の後に並べるもの） */
export type FilterOptions = {
  /** クライアントのないプロジェクト（登録順） */
  withoutClient: EntryProject[];
  /** クライアントごとのまとまり（クライアントの登録順） */
  groups: {
    client: FilterClient;
    /** 「（クライアント名）（すべて）」を選べるか（アーカイブしたクライアントでは選べない） */
    selectable: boolean;
    /** そのクライアントのプロジェクト（登録順） */
    projects: EntryProject[];
  }[];
};

/**
 * 絞り込みの選択肢を作る。projects はアーカイブしていないプロジェクト、clients はアーカイブしていないクライアント。
 * まとまりはプロジェクトのプルダウンと同じ（選べるプロジェクトのないクライアントのまとまりは作らない）
 */
export function filterOptions(
  projects: EntryProject[],
  clients: FilterClient[],
): FilterOptions {
  const { withoutClient, groups } = groupProjectsByClient(projects);
  const activeClientIds = new Set(clients.map((c) => c.id));
  return {
    withoutClient,
    groups: groups.map(({ client, projects: groupProjects }) => ({
      client,
      selectable: activeClientIds.has(client.id),
      projects: groupProjects,
    })),
  };
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** 正の整数の文字列なら数に、それ以外は undefined */
function parseId(value: string): number | undefined {
  return /^[1-9]\d*$/.test(value) ? Number(value) : undefined;
}

/**
 * URL のクエリ（project・client）から絞り込みを決める。両方あれば project を使う。
 * 正しくない値や、選択肢にないプロジェクト・クライアント（アーカイブしたもの・存在しないもの）は「すべて」にする
 */
export function resolveEntryFilter(
  params: HistorySearchParams,
  options: FilterOptions,
): EntryFilter {
  const project = first(params.project);
  if (project !== undefined) {
    if (project === "none") return { kind: "noProject" };
    const id = parseId(project);
    const found = [
      ...options.withoutClient,
      ...options.groups.flatMap((g) => g.projects),
    ].find((p) => p.id === id);
    return found ? { kind: "project", project: found } : ALL_ENTRIES;
  }
  const client = first(params.client);
  if (client !== undefined) {
    if (client === "none") return { kind: "noClient" };
    const id = parseId(client);
    const group = options.groups.find(
      (g) => g.selectable && g.client.id === id,
    );
    return group ? { kind: "client", client: group.client } : ALL_ENTRIES;
  }
  return ALL_ENTRIES;
}

/** 絞り込みを表す URL のクエリ。「すべて」なら空 */
export function entryFilterQuery(filter: EntryFilter): Record<string, string> {
  switch (filter.kind) {
    case "all":
      return {};
    case "noProject":
      return { project: "none" };
    case "noClient":
      return { client: "none" };
    case "client":
      return { client: String(filter.client.id) };
    case "project":
      return { project: String(filter.project.id) };
  }
}

/** プルダウンのボタン・選択肢に出す絞り込みの名前 */
export function entryFilterLabel(filter: EntryFilter): string {
  const t = messages.history.filter;
  switch (filter.kind) {
    case "all":
      return t.all;
    case "noProject":
      return messages.timeEntries.noProject;
    case "noClient":
      return t.noClient;
    case "client":
      return t.client(filter.client.name);
    case "project":
      return filter.project.name;
  }
}

/**
 * CSV のファイル名に付ける絞り込みの名前。「すべて」なら undefined。
 * クライアントはクライアント名、プロジェクトはクライアントがあればクライアント名を前に付ける（同じ名前のプロジェクトを見分ける）
 */
export function entryFilterFileName(filter: EntryFilter): string | undefined {
  switch (filter.kind) {
    case "all":
      return undefined;
    case "client":
      return filter.client.name;
    case "project":
      return filter.project.client
        ? `${filter.project.client.name} ${filter.project.name}`
        : filter.project.name;
    default:
      return entryFilterLabel(filter);
  }
}
