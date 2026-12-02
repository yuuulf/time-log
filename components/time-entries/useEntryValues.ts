"use client";

import { useRef, useState, useTransition } from "react";
import {
  updateEntryAction,
  type ActionState,
} from "@/lib/time-entries/actions";
import type { EntryItemData } from "./EntryItem";
import {
  FIELDS,
  sameValue,
  toValues,
  type Field,
  type Values,
} from "./entryValues";

export type EntryErrors = NonNullable<ActionState["errors"]>;

/**
 * 記録の修正の入力値（一覧の行とタイムラインの入力欄で共通）。
 * - 値は state で持ち、誤りのときに入力した値を残す
 * - 保存のあとに props（entry）が新しくなったら、編集していない欄と送った値のままの欄を保存された値に合わせる
 *   （日の境目での分割や前後の空白の除去で、サーバーが値を変えて保存したときも画面を合わせる）
 * - 保存済みの値とも送った値とも違う欄（isUnsaved）があるときだけ送る（保存中・保存直後に同じ値を送り直さない）
 */
export function useEntryValues(entry: EntryItemData) {
  const isRunning = entry.endedAt === null;
  const saved = toValues(entry);

  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<EntryErrors>({});
  // 最後に送った値。保存に失敗したら null に戻す
  const [sent, setSent] = useState<Values | null>(null);
  const [prevSaved, setPrevSaved] = useState(saved);
  if (FIELDS.some((f) => saved[f] !== prevSaved[f])) {
    setPrevSaved(saved);
    setSent(null);
    setValues((current) => {
      const next = { ...current };
      for (const f of FIELDS) {
        const unchanged = sameValue(f, current[f], prevSaved[f]);
        const wasSent = sent !== null && sameValue(f, current[f], sent[f]);
        if (unchanged || wasSent) next[f] = saved[f];
      }
      return next;
    });
  }

  const [, startSaving] = useTransition();
  // 保存中の保存の結果。閉じるときに待つ
  const pendingRef = useRef<Promise<boolean> | null>(null);

  /** 値をすべて送って保存する（サーバーはまとめて入力チェックする）。保存できたら true */
  const save = (next: Values, projectId: number | null): Promise<boolean> => {
    const formData = new FormData();
    formData.set("taskName", next.taskName);
    formData.set("projectId", projectId === null ? "" : String(projectId));
    formData.set("startedAt", next.startedAt);
    if (!isRunning) formData.set("endedAt", next.endedAt);
    setSent(next);
    const promise = new Promise<boolean>((resolve) => {
      startSaving(async () => {
        const result = await updateEntryAction(entry.id, {}, formData);
        const ok = result.ok === true;
        setErrors(ok ? {} : (result.errors ?? {}));
        if (!ok) setSent(null);
        resolve(ok);
      });
    });
    pendingRef.current = promise;
    void promise.then(() => {
      if (pendingRef.current === promise) pendingRef.current = null;
    });
    return promise;
  };

  /** 記録の欄（記録中の記録では終了時刻を除く） */
  const fields = FIELDS.filter((f) => !(isRunning && f === "endedAt"));

  /** 保存済みの値とも送った値とも違う（送っていない）欄か */
  const isUnsaved = (field: Field) =>
    !sameValue(field, values[field], saved[field]) &&
    !(sent !== null && sameValue(field, values[field], sent[field]));

  /** 送っていない値があるか */
  const hasUnsaved = () => fields.some(isUnsaved);

  /**
   * フォーカスを外したとき・Enter で確定する。送っていない値があれば送る。
   * なければ（すべての欄を保存済みの値に戻したときなど）欄の誤りの表示を消す
   */
  const commit = (projectId: number | null) => {
    if (hasUnsaved()) {
      void save(values, projectId);
      return;
    }
    if (FIELDS.some((f) => errors[f])) {
      setErrors((current) => {
        const next = { ...current };
        for (const f of FIELDS) delete next[f];
        return next;
      });
    }
  };

  return {
    isRunning,
    fields,
    saved,
    values,
    setValues,
    errors,
    setErrors,
    save,
    commit,
    hasUnsaved,
    /** 保存中なら、その結果（保存できたら true）。保存中でなければ null */
    pending: () => pendingRef.current,
  };
}
