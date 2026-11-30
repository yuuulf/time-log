import { connection } from "next/server";
import { listClientOptions } from "@/lib/clients/repository";
import { getDb } from "@/lib/db";
import { ProjectForm } from "./ProjectForm";

/** クライアントの選択肢を読んで登録のフォームを表示する。リクエストごとに読むため、<Suspense> の中に置く */
export async function ProjectFormView() {
  // better-sqlite3 は同期 API のため、プリレンダーではなくリクエスト時に読むよう明示する
  await connection();
  return <ProjectForm clients={listClientOptions(getDb())} />;
}
