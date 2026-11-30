import { Suspense } from "react";
import { ArchivedClientsView } from "@/components/clients/ArchivedClientsView";
import { ClientBackLink } from "@/components/clients/ClientFields";
import { messages } from "@/lib/messages";

const t = messages.clients.archived;

/** アーカイブ済みのクライアント。アーカイブの解除と削除ができる */
export default function ArchivedClientsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-6">
      <div className="space-y-2">
        <ClientBackLink />
        <h1 className="text-xl font-bold text-foreground">{t.title}</h1>
      </div>
      <div className="mt-4">
        <Suspense fallback={<p className="text-sm text-muted">{t.loading}</p>}>
          <ArchivedClientsView />
        </Suspense>
      </div>
    </main>
  );
}
