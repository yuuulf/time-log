"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, MoreVertical, Trash2 } from "lucide-react";
import { DropdownMenu } from "@/components/ui/DropdownMenu";
import {
  archiveClientAction,
  deleteClientAction,
  unarchiveClientAction,
} from "@/lib/clients/actions";
import { messages } from "@/lib/messages";
import type { ClientData } from "./types";

const t = messages.clients;

/**
 * クライアント一覧の 1 行。クライアント名（詳細画面へのリンク）だけを出す。
 * 編集は詳細画面で行う。「その他の操作」のメニューには、アーカイブ（アーカイブ済みの一覧では解除）と、
 * 確認してからの削除を置く
 */
export function ClientItem({
  client,
  archived = false,
}: {
  client: Pick<ClientData, "id" | "name">;
  /** アーカイブ済みの一覧の行なら true。メニューが「アーカイブ解除」になる */
  archived?: boolean;
}) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  /** 操作を呼び、失敗の理由を行の下に出す */
  const run = (
    action: (id: number) => Promise<{ errors?: { form?: string } }>,
  ) =>
    startTransition(async () => {
      const result = await action(client.id);
      setError(result.errors?.form);
    });

  const handleDelete = () => {
    if (!window.confirm(t.confirmDelete)) return;
    run(deleteClientAction);
  };

  return (
    <div className="space-y-1 py-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={`/clients/${client.id}`}
            className="min-w-0 font-medium break-words text-foreground underline-offset-4 hover:underline"
          >
            {client.name}
          </Link>
        </div>
        <DropdownMenu
          icon={MoreVertical}
          label={t.actions.more}
          disabled={pending}
          items={[
            // アーカイブ・解除は元に戻せるので確認しない
            archived
              ? {
                  label: t.actions.unarchive,
                  icon: ArchiveRestore,
                  onSelect: () => run(unarchiveClientAction),
                }
              : {
                  label: t.actions.archive,
                  icon: Archive,
                  onSelect: () => run(archiveClientAction),
                },
            {
              label: t.actions.delete,
              icon: Trash2,
              onSelect: handleDelete,
              variant: "danger",
            },
          ]}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
