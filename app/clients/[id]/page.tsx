import { Suspense } from "react";
import { ClientDetailView } from "@/components/clients/ClientDetailView";
import { messages } from "@/lib/messages";

/** クライアントの詳細。全項目と紐づいているプロジェクトを表示し、その場で編集する */
export default function ClientDetailPage({
  params,
}: PageProps<"/clients/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-6">
      {/* params はリクエストごとに決まるので、<Suspense> の中で待つ */}
      <Suspense
        fallback={
          <p className="text-sm text-muted">
            {messages.clients.detail.loading}
          </p>
        }
      >
        <ClientDetailView params={params} />
      </Suspense>
    </main>
  );
}
