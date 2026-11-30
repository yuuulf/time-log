import { connection } from "next/server";
import { listClients } from "@/lib/clients/repository";
import { getDb } from "@/lib/db";
import { ClientsContent } from "./ClientsContent";

/** クライアントを読んで表示する。リクエストごとに読むため、<Suspense> の中に置く */
export async function ClientsView() {
  // better-sqlite3 は同期 API のため、プリレンダーではなくリクエスト時に読むよう明示する
  await connection();
  const clients = listClients(getDb(), { archived: false }).map(
    ({ id, name }) => ({ id, name }),
  );
  return <ClientsContent clients={clients} />;
}
