// @vitest-environment node
import { expect, test } from "vitest";
import { groupProjectsByClient } from "./group";

const a = { id: 1, name: "A 社" };
const b = { id: 2, name: "B 社" };

test("クライアントなしのプロジェクトと、クライアントの登録順のまとまりに分け、まとまりの中は受け取った順のまま", () => {
  const projects = [
    { id: 10, client: b },
    { id: 11, client: a },
    { id: 12, client: null },
    { id: 13, client: a },
  ];

  const { withoutClient, groups } = groupProjectsByClient(projects);

  expect(withoutClient.map((p) => p.id)).toEqual([12]);
  expect(
    groups.map((g) => [g.client.name, g.projects.map((p) => p.id)]),
  ).toEqual([
    ["A 社", [11, 13]],
    ["B 社", [10]],
  ]);
});

test("プロジェクトがなければ、どちらも空", () => {
  expect(groupProjectsByClient([])).toEqual({ withoutClient: [], groups: [] });
});
