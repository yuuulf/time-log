import { connection } from "next/server";
import { getDb } from "@/lib/db";
import { listProjects } from "@/lib/projects/repository";
import { ProjectsContent } from "./ProjectsContent";

/** プロジェクトを読んで表示する。リクエストごとに読むため、<Suspense> の中に置く */
export async function ProjectsView() {
  // better-sqlite3 は同期 API のため、プリレンダーではなくリクエスト時に読むよう明示する
  await connection();
  // 一覧で使う項目だけを渡す（説明は一覧に出さない）
  const projects = listProjects(getDb(), { archived: false }).map(
    ({ id, name, color, client }) => ({ id, name, color, client }),
  );
  return <ProjectsContent projects={projects} />;
}
