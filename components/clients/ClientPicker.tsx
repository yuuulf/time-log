"use client";

import { useEffect, useId, useRef } from "react";
import { Check, ChevronDown } from "lucide-react";
import { fieldFocusVisibleClassName } from "@/components/ui/fieldStyles";
import { nextIndex, usePopover } from "@/components/ui/usePopover";
import { messages } from "@/lib/messages";

const t = messages.projects;

/** 選択肢・今の値に出すクライアント */
export type ClientOption = { id: number; name: string };

type Props = {
  /** ボタンの id（ラベルの htmlFor から指す） */
  id?: string;
  /** 今のクライアント。なければ null */
  value: ClientOption | null;
  /** 選択肢のクライアント（アーカイブしていないもの、登録順） */
  clients: ClientOption[];
  /** 選んだときに呼ぶ。「クライアントなし」なら null */
  onChange: (clientId: number | null) => void;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/**
 * プロジェクトのクライアントを選ぶ、入力欄と同じ見た目のプルダウン（WAI-ARIA の listbox）。
 * 選択肢は「クライアントなし」と渡したクライアント。今の値が選択肢にない（アーカイブしたクライアントが
 * 紐づいている）ときは、ボタンにその名前を出し、どの選択肢も選ばれている表示にしない
 */
export function ClientPicker({
  id,
  value,
  clients,
  onChange,
  disabled,
  ...aria
}: Props) {
  const listId = useId();
  const { open, setOpen, close, rootRef, triggerRef, rootProps } = usePopover();
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const options: (ClientOption | null)[] = [null, ...clients];
  const selectedIndex = options.findIndex(
    (o) => (o?.id ?? null) === (value?.id ?? null),
  );
  const name = value?.name ?? t.noClient;

  useEffect(() => {
    if (open) optionRefs.current[Math.max(0, selectedIndex)]?.focus();
    // 開いたときだけ今の項目にフォーカスする
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const select = (option: ClientOption | null) => {
    close(true);
    if ((option?.id ?? null) !== (value?.id ?? null)) {
      onChange(option?.id ?? null);
    }
  };

  return (
    <div ref={rootRef} className="relative min-w-0" {...rootProps}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={t.clientButton(name)}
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
        className={`flex w-full min-w-0 items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-left text-base disabled:opacity-50 aria-[invalid=true]:border-danger ${fieldFocusVisibleClassName}`}
        {...aria}
      >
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
          aria-label={t.client}
          className="absolute top-full left-0 z-10 mt-1 max-h-72 min-w-full overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg"
        >
          {options.map((option, index) => {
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
                <span
                  className={`flex-1 ${option ? "text-foreground" : "text-muted"}`}
                >
                  {option?.name ?? t.noClient}
                </span>
                <Check
                  aria-hidden="true"
                  className={`size-4 shrink-0 ${selected ? "text-foreground" : "invisible"}`}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
