import { messages } from "@/lib/messages";
import { ClientItem } from "./ClientItem";
import type { ClientData } from "./types";

const t = messages.clients.archived;

/** アーカイブしたクライアントの一覧。行のメニューは「アーカイブ解除」と「削除」 */
export function ArchivedClientsContent({
  clients,
}: {
  clients: Pick<ClientData, "id" | "name">[];
}) {
  if (clients.length === 0) {
    return <p className="text-sm text-muted">{t.empty}</p>;
  }
  return (
    <ul
      aria-label={t.title}
      className="divide-y divide-border border-t border-border"
    >
      {clients.map((client) => (
        <li key={client.id}>
          <ClientItem client={client} archived />
        </li>
      ))}
    </ul>
  );
}
