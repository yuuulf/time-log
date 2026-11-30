import { Suspense } from "react";
import { ClientsView } from "@/components/clients/ClientsView";
import { messages } from "@/lib/messages";

/** クライアント。一覧と登録・編集・削除 */
export default function ClientsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-6">
      <h1 className="text-xl font-bold text-foreground">
        {messages.clients.title}
      </h1>
      <div className="mt-4">
        <Suspense
          fallback={
            <p className="text-sm text-muted">{messages.clients.loading}</p>
          }
        >
          <ClientsView />
        </Suspense>
      </div>
    </main>
  );
}
