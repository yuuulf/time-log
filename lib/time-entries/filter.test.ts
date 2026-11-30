// @vitest-environment node
import { describe, expect, test } from "vitest";
import {
  entryFilterFileName,
  entryFilterLabel,
  entryFilterQuery,
  filterOptions,
  resolveEntryFilter,
  type EntryFilter,
} from "./filter";

const a = { id: 1, name: "A 社" };
const b = { id: 2, name: "B 社" };
const own = { id: 12, name: "社内ツール", color: "green", client: null };
const siteA = { id: 11, name: "サイト改修", color: "teal", client: a };
const app = { id: 13, name: "アプリ", color: "red", client: a };
const siteB = { id: 10, name: "サイト改修", color: "blue", client: b };
// 登録順（id の順）
const projects = [siteB, siteA, own, app];

describe("filterOptions", () => {
  test("クライアントなしのプロジェクトと、クライアントの登録順のまとまりに分ける", () => {
    const options = filterOptions(projects, [a, b]);

    expect(options.withoutClient).toEqual([own]);
    expect(options.groups).toEqual([
      { client: a, selectable: true, projects: [siteA, app] },
      { client: b, selectable: true, projects: [siteB] },
    ]);
  });

  test("アーカイブしたクライアント（clients にない）のまとまりは「（すべて）」を選べない", () => {
    const options = filterOptions(projects, [b]);

    expect(options.groups.map((g) => [g.client.name, g.selectable])).toEqual([
      ["A 社", false],
      ["B 社", true],
    ]);
  });

  test("選べるプロジェクトのないクライアントのまとまりは作らない", () => {
    const c = { id: 3, name: "C 社" };
    const options = filterOptions(projects, [a, b, c]);

    expect(options.groups.map((g) => g.client.name)).toEqual(["A 社", "B 社"]);
  });
});

describe("resolveEntryFilter", () => {
  const options = filterOptions(projects, [a, b]);
  const resolve = (params: Record<string, string | string[]>) =>
    resolveEntryFilter(params, options);

  test("クエリがなければ「すべて」", () => {
    expect(resolve({ month: "2026-11" })).toEqual({ kind: "all" });
  });

  test("project=none は「プロジェクトなし」、client=none は「クライアントなし」", () => {
    expect(resolve({ project: "none" })).toEqual({ kind: "noProject" });
    expect(resolve({ client: "none" })).toEqual({ kind: "noClient" });
  });

  test("project=<id> はそのプロジェクト（クライアント付き）", () => {
    expect(resolve({ project: "11" })).toEqual({
      kind: "project",
      project: siteA,
    });
    expect(resolve({ project: "12" })).toEqual({
      kind: "project",
      project: own,
    });
  });

  test("client=<id> はそのクライアント", () => {
    expect(resolve({ client: "2" })).toEqual({ kind: "client", client: b });
  });

  test("project と client の両方があれば project を使う", () => {
    expect(resolve({ project: "10", client: "1" })).toEqual({
      kind: "project",
      project: siteB,
    });
  });

  test("複数の値があれば最初の値を使う", () => {
    expect(resolve({ project: ["13", "10"] })).toEqual({
      kind: "project",
      project: app,
    });
  });

  test.each([
    ["空", { project: "" }],
    ["数でない", { project: "abc" }],
    ["0", { client: "0" }],
    ["負の数", { project: "-1" }],
    ["小数", { project: "1.5" }],
    ["先頭が 0", { project: "011" }],
    ["存在しない（アーカイブした）プロジェクト", { project: "99" }],
    ["存在しない（アーカイブした）クライアント", { client: "99" }],
  ])("正しくない値（%s）は「すべて」", (_, params) => {
    expect(resolve(params)).toEqual({ kind: "all" });
  });

  test("アーカイブしたクライアントは「すべて」、そのプロジェクトは選べる", () => {
    const withArchivedA = filterOptions(projects, [b]);

    expect(resolveEntryFilter({ client: "1" }, withArchivedA)).toEqual({
      kind: "all",
    });
    expect(resolveEntryFilter({ project: "13" }, withArchivedA)).toEqual({
      kind: "project",
      project: app,
    });
  });
});

const filters: [string, EntryFilter][] = [
  ["すべて", { kind: "all" }],
  ["プロジェクトなし", { kind: "noProject" }],
  ["クライアントなし", { kind: "noClient" }],
  ["クライアント", { kind: "client", client: a }],
  ["クライアントのあるプロジェクト", { kind: "project", project: siteA }],
  ["クライアントのないプロジェクト", { kind: "project", project: own }],
];

test.each(
  filters.map(([name, filter], i) => [
    name,
    filter,
    [
      {},
      { project: "none" },
      { client: "none" },
      { client: "1" },
      { project: "11" },
      { project: "12" },
    ][i],
  ]),
)("entryFilterQuery: %s", (_, filter, query) => {
  expect(entryFilterQuery(filter)).toEqual(query);
});

test("entryFilterQuery を解釈し直すと同じ絞り込みになる", () => {
  const options = filterOptions(projects, [a, b]);
  for (const [, filter] of filters) {
    expect(resolveEntryFilter(entryFilterQuery(filter), options)).toEqual(
      filter,
    );
  }
});

test("entryFilterLabel: ボタン・選択肢に出す名前", () => {
  expect(filters.map(([, f]) => entryFilterLabel(f))).toEqual([
    "すべて",
    "プロジェクトなし",
    "クライアントなし",
    "A 社（すべて）",
    "サイト改修",
    "社内ツール",
  ]);
});

test("entryFilterFileName: CSV のファイル名に付ける名前（プロジェクトはクライアント名付き）", () => {
  expect(filters.map(([, f]) => entryFilterFileName(f))).toEqual([
    undefined,
    "プロジェクトなし",
    "クライアントなし",
    "A 社",
    "A 社 サイト改修",
    "社内ツール",
  ]);
});
