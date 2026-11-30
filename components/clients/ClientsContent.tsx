import { Archive, Plus } from "lucide-react";
import { IconLink } from "@/components/ui/IconLink";
import { TextLink } from "@/components/ui/TextButton";
import { messages } from "@/lib/messages";
import { ClientItem } from "./ClientItem";
import type { ClientData } from "./types";

const t = messages.clients;

/** クライアントのページの中身。登録した順の一覧と、登録画面へ移る「新規作成」を置く */
export function ClientsContent({
  clients,
}: {
  clients: Pick<ClientData, "id" | "name">[];
}) {
  return (
    <section aria-labelledby="client-list-heading" className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="client-list-heading"
          className="text-lg font-semibold text-foreground"
        >
          {t.listHeading}
        </h2>
        <div className="flex gap-2">
          <TextLink href="/clients/new" icon={Plus}>
            {t.actions.add}
          </TextLink>
          <IconLink
            href="/clients/archived"
            icon={Archive}
            label={t.actions.archived}
          />
        </div>
      </div>
      {clients.length === 0 ? (
        <p className="text-sm text-muted">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {clients.map((client) => (
            <li key={client.id}>
              <ClientItem client={client} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
