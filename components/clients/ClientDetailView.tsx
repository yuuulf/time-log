import { connection } from "next/server";
import { getClient, listProjectsOfClient } from "@/lib/clients/repository";
import { getDb } from "@/lib/db";
import { ClientDetail, ClientNotFound } from "./ClientDetail";

/** URL の id のクライアントを読んで詳細を表示する。リクエストごとに読むため、<Suspense> の中に置く */
export async function ClientDetailView({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // better-sqlite3 は同期 API のため、プリレンダーではなくリクエスト時に読むよう明示する
  await connection();
  const { id } = await params;
  const clientId = /^[1-9]\d*$/.test(id) ? Number(id) : null;
  const db = getDb();
  const client = clientId === null ? undefined : getClient(db, clientId);
  if (!client) return <ClientNotFound />;
  return (
    <ClientDetail
      client={{ id: client.id, name: client.name, note: client.note }}
      projects={listProjectsOfClient(db, client.id)}
      archived={client.archivedAt !== null}
    />
  );
}
