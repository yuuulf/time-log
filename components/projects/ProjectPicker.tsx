"use client";

import { useEffect, useId, useRef } from "react";
import { Check, ChevronDown } from "lucide-react";
import { fieldFocusVisibleClassName } from "@/components/ui/fieldStyles";
import { nextIndex, usePopover } from "@/components/ui/usePopover";
import { messages } from "@/lib/messages";
import { ProjectIcon } from "./ProjectIcon";
import type { EntryProject } from "./types";

const t = messages.timeEntries;

const VARIANTS = {
  inline: "border-transparent px-2 py-2 text-sm hover:border-border",
  field: "border-border bg-background px-3 py-2 text-base",
} as const;

type Props = {
  /** 今のプロジェクト。なければ null */
  value: EntryProject | null;
  /** 選択肢のプロジェクト（登録順）。表示ではクライアントごとにまとめ直す */
  projects: EntryProject[];
  /** 選んだときに呼ぶ。「プロジェクトなし」なら null */
  onChange: (projectId: number | null) => void;
  disabled?: boolean;
  /** 見た目。inline は一覧用（枠線はポインタを合わせたときだけ）、field はフォーム用（常に枠線、入力欄と同じ高さ） */
  variant?: "inline" | "field";
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** クライアントごとのまとまり */
type ClientGroup = {
  client: NonNullable<EntryProject["client"]>;
  projects: EntryProject[];
};

/**
 * 選択肢をクライアントなしのプロジェクトと、クライアントごとのまとまり（クライアントの登録順＝id の順）に分ける。
 * まとまりの中は受け取った順（登録順）のまま
 */
export function groupProjectsByClient(projects: EntryProject[]): {
  withoutClient: EntryProject[];
  groups: ClientGroup[];
} {
  const withoutClient: EntryProject[] = [];
  const groups = new Map<number, ClientGroup>();
  for (const project of projects) {
    if (!project.client) {
      withoutClient.push(project);
      continue;
    }
    const group = groups.get(project.client.id) ?? {
      client: project.client,
      projects: [],
    };
    group.projects.push(project);
    groups.set(project.client.id, group);
  }
  return {
    withoutClient,
    groups: [...groups.values()].sort((a, b) => a.client.id - b.client.id),
  };
}

/**
 * 色のアイコン付きのプロジェクトのプルダウン（WAI-ARIA の listbox）。
 * ボタンに今のプロジェクトのアイコンと名前を出し、選択肢にもそれぞれの色のアイコンを出す。
 * 選択肢は「プロジェクトなし」、クライアントなしのプロジェクト、クライアントごとの見出しとプロジェクトの順に並べる。
 * 見出しは選択肢ではない（選べず、矢印キーでも飛ばす）
 */
export function ProjectPicker({
  value,
  projects,
  onChange,
  disabled,
  variant = "inline",
  ...aria
}: Props) {
  const listId = useId();
  const { open, setOpen, close, rootRef, triggerRef, rootProps } = usePopover();
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const { withoutClient, groups } = groupProjectsByClient(projects);
  // キーボードの移動と今の項目の判定に使う、見出しを除いた選択肢の並び（表示の順）
  const options: (EntryProject | null)[] = [
    null,
    ...withoutClient,
    ...groups.flatMap((g) => g.projects),
  ];
  // 今の値が選択肢にない（アーカイブしたプロジェクトが紐づいている）ときは -1 で、どれも選ばれている表示にしない
  const selectedIndex = options.findIndex(
    (o) => (o?.id ?? null) === (value?.id ?? null),
  );
  const name = value?.name ?? t.noProject;

  useEffect(() => {
    if (open) optionRefs.current[Math.max(0, selectedIndex)]?.focus();
    // 開いたときだけ今の項目にフォーカスする
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const select = (option: EntryProject | null) => {
    close(true);
    if ((option?.id ?? null) !== (value?.id ?? null)) {
      onChange(option?.id ?? null);
    }
  };

  /** 選択肢を 1 つ描く。index は見出しを除いた選択肢の並び（options）での位置 */
  const renderOption = (option: EntryProject | null, index: number) => {
    const selected = index === selectedIndex;
    return (
      <div
        key={option?.id ?? "none"}
        ref={(el) => {
          optionRefs.current[index] = el;
        }}
        role="option"
        aria-selected={selected}
        tabIndex={-1}
        onClick={() => select(option)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select(option);
            return;
          }
          const next = nextIndex(e.key, index, options.length);
          if (next === undefined) return;
          e.preventDefault();
          optionRefs.current[next]?.focus();
        }}
        className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm whitespace-nowrap hover:bg-border/40 focus:bg-border/40 focus:outline-none"
      >
        {option ? (
          <ProjectIcon name={option.name} color={option.color} decorative />
        ) : (
          <span aria-hidden="true" className="size-4 shrink-0" />
        )}
        <span className={`flex-1 ${option ? "text-foreground" : "text-muted"}`}>
          {option?.name ?? t.noProject}
        </span>
        <Check
          aria-hidden="true"
          className={`size-4 shrink-0 ${selected ? "text-foreground" : "invisible"}`}
        />
      </div>
    );
  };

  return (
    <div ref={rootRef} className="relative min-w-0" {...rootProps}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={t.projectButton(name)}
        title={name}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex w-full min-w-0 items-center gap-2 rounded-md border text-left disabled:opacity-50 aria-[invalid=true]:border-danger ${fieldFocusVisibleClassName} ${VARIANTS[variant]}`}
        {...aria}
      >
        {value && (
          <ProjectIcon name={value.name} color={value.color} decorative />
        )}
        <span
          className={`min-w-0 flex-1 truncate ${value ? "text-foreground" : "text-muted"}`}
        >
          {name}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted"
        />
      </button>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={t.project}
          className="absolute top-full left-0 z-10 mt-1 max-h-72 min-w-full overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg"
        >
          {[null, ...withoutClient].map((option, i) => renderOption(option, i))}
          {groups.map(({ client, projects: groupProjects }, g) => {
            // まとまりの前にある選択肢の数（「プロジェクトなし」とクライアントなし、前のまとまり）
            const offset =
              1 +
              withoutClient.length +
              groups.slice(0, g).reduce((n, x) => n + x.projects.length, 0);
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
                {groupProjects.map((option, i) =>
                  renderOption(option, offset + i),
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
