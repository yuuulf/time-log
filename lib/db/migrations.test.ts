// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, expect, test } from "vitest";

/** drizzle-kit が生成したマイグレーションの置き場所と、適用する順の一覧 */
const migrationsFolder = join(process.cwd(), "drizzle");
const journal = JSON.parse(
  readFileSync(join(migrationsFolder, "meta", "_journal.json"), "utf8"),
) as { entries: { tag: string }[] };

let sqlite: Database.Database;

/** tag のマイグレーションを、drizzle と同じく statement-breakpoint で区切って流す */
function apply(tag: string) {
  const text = readFileSync(join(migrationsFolder, `${tag}.sql`), "utf8");
  for (const statement of text.split("--> statement-breakpoint")) {
    if (statement.trim() !== "") sqlite.exec(statement);
  }
}

/** 一覧の先頭から tag の前までのマイグレーションを流す */
function applyBefore(tag: string) {
  const index = journal.entries.findIndex((e) => e.tag === tag);
  expect(index).toBeGreaterThan(0);
  for (const entry of journal.entries.slice(0, index)) apply(entry.tag);
}

beforeEach(() => {
  sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
});

afterEach(() => {
  sqlite.close();
});

/** クライアント名を文字で持っていたころのプロジェクトを入れる */
function insertProject(name: string, clientName: string, createdAt: number) {
  sqlite
    .prepare(
      "INSERT INTO projects (name, color, client_name, description, created_at, updated_at) VALUES (?, 'teal', ?, '', ?, ?)",
    )
    .run(name, clientName, createdAt, createdAt);
}

test("0003_add_clients: 入力済みのクライアント名ごとにクライアントを作り、プロジェクトを紐づける", () => {
  applyBefore("0003_add_clients");
  insertProject("社内ツール", "", 1000);
  insertProject("B 社アプリ", "B 社", 2000);
  insertProject("A 社サイト改修", "A 社", 3000);
  insertProject("A 社アプリ", "A 社 ", 4000);

  apply("0003_add_clients");

  // 最初にその名前を使ったプロジェクトの順に作られ、備考は空、アーカイブしていない
  const clients = sqlite
    .prepare(
      "SELECT id, name, note, created_at, archived_at FROM clients ORDER BY id",
    )
    .all() as {
    id: number;
    name: string;
    note: string;
    created_at: number;
    archived_at: number | null;
  }[];
  expect(
    clients.map(({ name, note, created_at, archived_at }) => ({
      name,
      note,
      created_at,
      archived_at,
    })),
  ).toEqual([
    { name: "B 社", note: "", created_at: 2000, archived_at: null },
    { name: "A 社", note: "", created_at: 3000, archived_at: null },
  ]);
  const idOf = (name: string) => clients.find((c) => c.name === name)?.id;

  const projects = sqlite
    .prepare("SELECT name, client_id FROM projects ORDER BY id")
    .all();
  expect(projects).toEqual([
    { name: "社内ツール", client_id: null },
    { name: "B 社アプリ", client_id: idOf("B 社") },
    { name: "A 社サイト改修", client_id: idOf("A 社") },
    { name: "A 社アプリ", client_id: idOf("A 社") },
  ]);
});

test("0003_add_clients: プロジェクトが紐づいたクライアントは DB でも削除できない", () => {
  applyBefore("0003_add_clients");
  insertProject("A 社サイト改修", "A 社", 1000);
  apply("0003_add_clients");

  expect(() => sqlite.exec("DELETE FROM clients")).toThrow(/FOREIGN KEY/);
});

test("0004_drop_project_client_name: クライアント名の列を消しても、プロジェクトとクライアントの紐づけは残る", () => {
  applyBefore("0003_add_clients");
  insertProject("社内ツール", "", 1000);
  insertProject("A 社サイト改修", "A 社", 2000);
  apply("0003_add_clients");

  apply("0004_drop_project_client_name");

  const columns = sqlite
    .prepare("SELECT name FROM pragma_table_info('projects')")
    .all()
    .map((c) => (c as { name: string }).name);
  expect(columns).not.toContain("client_name");
  expect(columns).toContain("client_id");
  const projects = sqlite
    .prepare(
      "SELECT projects.name AS project, clients.name AS client FROM projects LEFT JOIN clients ON clients.id = projects.client_id ORDER BY projects.id",
    )
    .all();
  expect(projects).toEqual([
    { project: "社内ツール", client: null },
    { project: "A 社サイト改修", client: "A 社" },
  ]);
  // 外部キーも残っている
  expect(() => sqlite.exec("DELETE FROM clients")).toThrow(/FOREIGN KEY/);
});

test("0005_project_name_per_client: プロジェクト名はクライアントごとに一意で、クライアントなしどうしも重複できない", () => {
  for (const entry of journal.entries) {
    if (entry.tag === "0005_project_name_per_client") break;
    apply(entry.tag);
  }
  sqlite.exec(
    "INSERT INTO clients (name, created_at, updated_at) VALUES ('A 社', 0, 0), ('B 社', 0, 0)",
  );
  const insert = sqlite.prepare(
    "INSERT INTO projects (name, color, client_id, description, created_at, updated_at) VALUES (?, 'teal', ?, '', 0, 0)",
  );
  insert.run("サイト改修", 1);
  insert.run("社内ツール", null);

  apply("0005_project_name_per_client");

  // 別のクライアント・クライアントなしなら同じ名前を入れられる
  expect(() => insert.run("サイト改修", 2)).not.toThrow();
  expect(() => insert.run("サイト改修", null)).not.toThrow();
  // 同じクライアント・クライアントなしどうしでは入れられない
  expect(() => insert.run("サイト改修", 1)).toThrow(/UNIQUE/);
  expect(() => insert.run("社内ツール", null)).toThrow(/UNIQUE/);
});
