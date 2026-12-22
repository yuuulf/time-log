"use client";

import {
  useActionState,
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import { Copy, MoreVertical, Play, Trash2 } from "lucide-react";
import { ProjectPicker } from "@/components/projects/ProjectPicker";
import type { EntryProject } from "@/components/projects/types";
import { DropdownMenu } from "@/components/ui/DropdownMenu";
import { IconButton } from "@/components/ui/IconButton";
import { fieldFocusClassName } from "@/components/ui/fieldStyles";
import {
  deleteEntryAction,
  duplicateEntryAction,
  resumeEntryAction,
} from "@/lib/time-entries/actions";
import { isComposing } from "@/lib/keyboard";
import { FIELDS, type Field } from "./entryValues";
import { useEntryValues } from "./useEntryValues";
import { messages } from "@/lib/messages";
import {
  formatDuration,
  formatTime,
  parseDateTimeLocalValue,
} from "@/lib/time";

const t = messages.timeEntries;

export type EntryItemData = {
  id: number;
  taskName: string;
  startedAt: Date;
  /** null なら記録中 */
  endedAt: Date | null;
  /** 紐づいたプロジェクト。なければ null */
  project?: EntryProject | null;
};

/**
 * 記録 1 件の行。タスク名・開始時刻・終了時刻をその場で編集し、値を変えてフォーカスが外れたとき
 * （または Enter）に保存する。Escape でその欄を保存済みの値に戻す。
 * 「その他の操作」のメニューには、終了した記録なら「複製」（確認なしでそのまま追加）と「削除」（確認あり）を置く。
 * 終了した記録には再開ボタンを置き、同じタスク名・プロジェクトで記録を始める
 */
export function EntryItem({
  entry,
  projects = [],
}: {
  entry: EntryItemData;
  /** プロジェクトの選択肢（登録順） */
  projects?: EntryProject[];
}) {
  const id = useId();
  // 入力値と誤り、保存（保存された値への合わせ方と、送り直さない判断を含む）
  const {
    isRunning,
    saved,
    values,
    setValues,
    errors,
    setErrors,
    save,
    commit,
  } = useEntryValues(entry);
  // プロジェクトも同じく、エラーのときに選んだ値を残し、props が変わったら合わせる
  const savedProjectId = entry.project?.id ?? null;
  const [projectId, setProjectId] = useState(savedProjectId);
  const [prevProjectId, setPrevProjectId] = useState(savedProjectId);
  if (savedProjectId !== prevProjectId) {
    setPrevProjectId(savedProjectId);
    if (projectId === prevProjectId) setProjectId(savedProjectId);
  }
  const project =
    projects.find((p) => p.id === projectId) ??
    (entry.project?.id === projectId ? entry.project : null);

  // 入力欄で編集している時刻の欄。ふだんは時分だけを表示する
  const [editingTime, setEditingTime] = useState<"startedAt" | "endedAt">();
  // Escape で戻したときは、続く blur で保存しない
  const skipBlurSave = useRef(false);

  const [deleteError, setDeleteError] = useState<string>();
  const [deleting, startDeleting] = useTransition();
  const [duplicateError, setDuplicateError] = useState<string>();
  const [duplicating, startDuplicating] = useTransition();
  // 再開は記録の id から、元の記録と同じタスク名・プロジェクトで始める
  const [resumeState, resumeAction, resuming] = useActionState(
    () => resumeEntryAction(entry.id),
    {},
  );
  const resumeError = resumeState.errors?.form;

  /** その欄のエラーを消す（Escape で保存済みの値に戻したとき） */
  const clearError = (field: Field) => {
    if (!errors[field]) return;
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleBlur = (field: Field) => {
    if (skipBlurSave.current) {
      skipBlurSave.current = false;
      clearError(field);
      return;
    }
    commit(projectId);
  };

  const handleKeyDown = (field: Field, e: KeyboardEvent<HTMLInputElement>) => {
    // 変換の確定の Enter などは入力の操作として扱わない（blur すると確定中の文字が二重に入る）
    if (isComposing(e)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      skipBlurSave.current = true;
      setValues({ ...values, [field]: saved[field] });
      e.currentTarget.blur();
    }
  };

  const handleDuplicate = () => {
    startDuplicating(async () => {
      const result = await duplicateEntryAction(entry.id);
      setDuplicateError(result.errors?.form);
    });
  };

  const handleDelete = () => {
    if (!window.confirm(t.confirmDelete)) return;
    startDeleting(async () => {
      const result = await deleteEntryAction(entry.id);
      setDeleteError(result.errors?.form);
    });
  };

  const handleProjectChange = (nextProjectId: number | null) => {
    setProjectId(nextProjectId);
    void save(values, nextProjectId);
  };

  const fieldErrors = (["projectId", ...FIELDS] as const).flatMap((f) =>
    errors[f] ? [{ field: f, message: errors[f] }] : [],
  );
  const rowError = errors.form ?? deleteError ?? duplicateError ?? resumeError;

  const input = (field: Field, label: string, className: string) => (
    <>
      <label htmlFor={`${id}-${field}`} className="sr-only">
        {label}
      </label>
      <input
        id={`${id}-${field}`}
        type={field === "taskName" ? "text" : "datetime-local"}
        step={field === "taskName" ? undefined : 1}
        placeholder={field === "taskName" ? t.untitled : undefined}
        value={values[field]}
        onChange={(e) => setValues({ ...values, [field]: e.target.value })}
        autoFocus={field !== "taskName" && editingTime === field}
        onBlur={() => {
          handleBlur(field);
          if (field !== "taskName") setEditingTime(undefined);
        }}
        onKeyDown={(e) => handleKeyDown(field, e)}
        aria-invalid={errors[field] ? true : undefined}
        aria-describedby={errors[field] ? `${id}-${field}-error` : undefined}
        className={`min-w-0 rounded-md border border-transparent px-2 py-1.5 text-foreground tabular-nums placeholder:text-muted hover:border-border ${fieldFocusClassName} aria-[invalid=true]:border-danger [&::-webkit-calendar-picker-indicator]:hidden ${className}`}
      />
    </>
  );

  /**
   * 時刻の欄。ふだんは時分を出すボタンで、押すかフォーカスすると同じ位置に日付と時分秒の入力欄を重ねて出す。
   * 入力エラーのある欄は、保存済みに見えないよう、直すまで入力欄のまま（行の流れの中に）出す
   */
  const timeField = (field: "startedAt" | "endedAt", label: string) => {
    const hasError = Boolean(errors[field]);
    const showInput = editingTime === field || hasError;
    const date = parseDateTimeLocalValue(values[field]);
    return (
      <div className={`relative shrink-0 ${hasError ? "" : "w-14"}`}>
        {!hasError && (
          <button
            type="button"
            aria-label={t.timeButton(label, values[field].slice(11))}
            onClick={() => setEditingTime(field)}
            onFocus={() => setEditingTime(field)}
            tabIndex={showInput ? -1 : 0}
            className={`w-full rounded-md border border-transparent px-2 py-1.5 text-left text-foreground tabular-nums hover:border-border ${showInput ? "invisible" : ""}`}
          >
            {date ? formatTime(date) : t.noTime}
          </button>
        )}
        {showInput &&
          input(
            field,
            label,
            hasError
              ? "w-56 bg-transparent"
              : "absolute top-1/2 left-0 z-10 w-56 -translate-y-1/2 border-primary bg-background shadow-lg",
          )}
      </div>
    );
  };

  return (
    <div className="space-y-1 py-2">
      {/* 本文が広いとき（lg）は 1 行に、狭いときはプロジェクトとタスク名の段と、時刻・作業時間・ボタンの段に分ける */}
      <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-3">
        <div className="flex min-w-0 items-center gap-2 lg:flex-1">
          {/* プロジェクトはタスク名の左側に、色のアイコンと名前で示す。選ぶと保存する */}
          <div className="w-40 shrink-0 sm:w-60">
            <ProjectPicker
              value={project}
              projects={projects}
              onChange={handleProjectChange}
              aria-invalid={errors.projectId ? true : undefined}
              aria-describedby={
                errors.projectId ? `${id}-projectId-error` : undefined
              }
            />
          </div>
          {input("taskName", t.taskName, "flex-1 bg-transparent")}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-1">
            {timeField("startedAt", t.startedAt)}
            <span aria-hidden="true" className="text-muted">
              {t.timeSeparator}
            </span>
            {isRunning ? (
              // 終了時刻の欄の代わりに空きを置き、他の行と列を揃える
              <span aria-hidden="true" className="w-14 shrink-0" />
            ) : (
              timeField("endedAt", t.endedAt)
            )}
          </div>
          <div className="ml-auto flex items-center gap-3">
            <p className="w-20 text-right text-sm font-medium text-foreground tabular-nums">
              {entry.endedAt
                ? formatDuration(
                    entry.endedAt.getTime() - entry.startedAt.getTime(),
                  )
                : t.running}
            </p>
            <div className="flex gap-2">
              {isRunning ? (
                // 再開ボタンの代わりに同じ大きさの空きを置き、他の行と列を揃える
                <span aria-hidden="true" className="size-10 shrink-0" />
              ) : (
                <form action={resumeAction}>
                  <IconButton
                    type="submit"
                    icon={Play}
                    label={t.actions.resume}
                    disabled={resuming}
                  />
                </form>
              )}
              {/* 記録の操作は「その他の操作」のメニューにまとめる。終了した記録は「複製」を「削除」の上に置く */}
              <DropdownMenu
                icon={MoreVertical}
                label={t.actions.more}
                disabled={deleting || duplicating}
                items={[
                  ...(!isRunning
                    ? [
                        {
                          label: t.actions.duplicate,
                          icon: Copy,
                          onSelect: handleDuplicate,
                        },
                      ]
                    : []),
                  {
                    label: t.actions.delete,
                    icon: Trash2,
                    onSelect: handleDelete,
                    variant: "danger" as const,
                  },
                ]}
              />
            </div>
          </div>
        </div>
      </div>
      {fieldErrors.map(({ field, message }) => (
        <p
          key={field}
          id={`${id}-${field}-error`}
          role="alert"
          className="text-sm text-danger"
        >
          {message}
        </p>
      ))}
      {rowError && (
        <p role="alert" className="text-sm text-danger">
          {rowError}
        </p>
      )}
    </div>
  );
}
