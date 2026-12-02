"use client";

import { useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { ProjectIcon } from "@/components/projects/ProjectIcon";
import { fieldFocusVisibleClassName } from "@/components/ui/fieldStyles";
import { nextIndex, usePopover } from "@/components/ui/usePopover";
import { messages } from "@/lib/messages";
import type { EntryProject } from "@/components/projects/types";
import {
  ALL_ENTRIES,
  entryFilterLabel,
  entryFilterQuery,
  type EntryFilter,
  type FilterOptions,
} from "@/lib/time-entries/filter";

const t = messages.history.filter;

/** 絞り込みを見分けるキー（同じ条件なら同じ） */
function filterKey(filter: EntryFilter): string {
  return new URLSearchParams(entryFilterQuery(filter)).toString();
}

type Props = {
  /** 今の絞り込み */
  filter: EntryFilter;
  /** 絞り込みの選択肢 */
  options: FilterOptions;
  /** 表示中の月・期間の URL のクエリ（month、または from・to）。選んだら、これに絞り込みを付けた URL に移る */
  periodQuery: Record<string, string>;
};

/**
 * 「過去の記録」の一覧の絞り込みのプルダウン（WAI-ARIA の listbox）。
 * 「すべて」「プロジェクトなし」「クライアントなし」、クライアントのないプロジェクト、
 * クライアントごとの見出しと「（クライアント名）（すべて）」・プロジェクトの順に並べる。
 * 見出しは選択肢ではない（選べず、矢印キーでも飛ばす）
 */
export function EntryFilterPicker({ filter, options, periodQuery }: Props) {
  const router = useRouter();
  const listId = useId();
  const { open, setOpen, close, rootRef, triggerRef, rootProps } = usePopover();
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);

  const toProject = (project: EntryProject): EntryFilter => ({
    kind: "project",
    project,
  });
  const head: EntryFilter[] = [
    ALL_ENTRIES,
    { kind: "noProject" },
    { kind: "noClient" },
    ...options.withoutClient.map(toProject),
  ];
  const groups = options.groups.map((g) => {
    const items: EntryFilter[] = g.projects.map(toProject);
    if (g.selectable) items.unshift({ kind: "client", client: g.client });
    return { client: g.client, items };
  });
  // キーボードの移動と今の項目の判定に使う、見出しを除いた選択肢の並び（表示の順）
  const items = [...head, ...groups.flatMap((g) => g.items)];
  const selectedKey = filterKey(filter);
  const selectedIndex = items.findIndex((f) => filterKey(f) === selectedKey);
  const name = entryFilterLabel(filter);

  useEffect(() => {
    if (open) optionRefs.current[Math.max(0, selectedIndex)]?.focus();
    // 開いたときだけ今の項目にフォーカスする
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const select = (item: EntryFilter) => {
    close(true);
    if (filterKey(item) === selectedKey) return;
    const query = new URLSearchParams({
      ...periodQuery,
      ...entryFilterQuery(item),
    });
    router.push(`/history?${query}`);
  };

  /** 選択肢を 1 つ描く。index は見出しを除いた選択肢の並び（items）での位置 */
  const renderItem = (item: EntryFilter, index: number) => {
    const selected = index === selectedIndex;
    return (
      <div
        key={filterKey(item)}
        ref={(el) => {
          optionRefs.current[index] = el;
        }}
        role="option"
        aria-selected={selected}
        tabIndex={-1}
        onClick={() => select(item)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select(item);
            return;
          }
          const next = nextIndex(e.key, index, items.length);
          if (next === undefined) return;
          e.preventDefault();
          optionRefs.current[next]?.focus();
        }}
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm whitespace-nowrap text-foreground hover:bg-border/40 focus:bg-border/40 focus:outline-none"
      >
        {item.kind === "project" ? (
          <ProjectIcon
            name={item.project.name}
            color={item.project.color}
            decorative
          />
        ) : (
          <span aria-hidden="true" className="size-4 shrink-0" />
        )}
        <span className="flex-1">{entryFilterLabel(item)}</span>
        <Check
          aria-hidden="true"
          className={`size-4 shrink-0 ${selected ? "text-foreground" : "invisible"}`}
        />
      </div>
    );
  };

  return (
    <div ref={rootRef} className="relative w-60 max-w-full" {...rootProps}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t.button(name)}
        title={name}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex w-full min-w-0 items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-left text-base ${fieldFocusVisibleClassName}`}
      >
        {filter.kind === "project" && (
          <ProjectIcon
            name={filter.project.name}
            color={filter.project.color}
            decorative
          />
        )}
        <span className="min-w-0 flex-1 truncate text-foreground">{name}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted"
        />
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={t.label}
          className="absolute top-full left-0 z-10 mt-1 max-h-72 min-w-full overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg"
        >
          {head.map((item, i) => renderItem(item, i))}
          {groups.map(({ client, items: groupItems }, g) => {
            // まとまりの前にある選択肢の数
            const offset =
              head.length +
              groups.slice(0, g).reduce((n, x) => n + x.items.length, 0);
            const headingId = `${listId}-client-${client.id}`;
            return (
              <div key={client.id} role="group" aria-labelledby={headingId}>
                <div
                  id={headingId}
                  role="presentation"
                  className="px-3 pt-2 pb-1 text-xs text-muted"
                >
                  {client.name}
                </div>
                {groupItems.map((item, i) => renderItem(item, offset + i))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
