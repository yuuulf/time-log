"use client";

import {
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import {
  updateClientAction,
  type ClientActionState,
} from "@/lib/clients/actions";
import { isComposing } from "@/lib/keyboard";
import { messages } from "@/lib/messages";
import {
  ClientBackLink,
  ClientFields,
  type ClientFieldValues,
  type ClientTextField,
} from "./ClientFields";
import type { ClientData } from "./types";

const t = messages.clients;

/** クライアントが見つからないときの表示 */
export function ClientNotFound() {
  return (
    <div className="space-y-4">
      <ClientBackLink />
      <p className="text-foreground">{t.detail.notFound}</p>
    </div>
  );
}

type Values = ClientFieldValues;
type Field = ClientTextField;
type Errors = NonNullable<ClientActionState["errors"]>;
type TextElement = HTMLInputElement | HTMLTextAreaElement;

const FIELDS: Field[] = ["name", "note"];

function toValues({ name, note }: ClientData): Values {
  return { name, note };
}

/**
 * クライアントの詳細。クライアント名・備考をその場で編集し、紐づいているプロジェクトの名前を並べる（表示のみ）。
 * 値を変えてフォーカスが外れたとき（クライアント名は Enter でも）に保存し、Escape で元に戻す。
 * 入力エラーのときは保存せず、入力した値を残す
 */
export function ClientDetail({
  client,
  projects,
  archived = false,
}: {
  client: ClientData;
  /** 紐づいているプロジェクト（アーカイブ済みを含む、登録順） */
  projects: { id: number; name: string }[];
  /** アーカイブしたクライアントなら true。見出しの下にその旨を出す */
  archived?: boolean;
}) {
  const id = useId();
  const saved = toValues(client);

  // 入力エラーのときに入力した値を残すため、値は state で持つ
  const [values, setValues] = useState(saved);
  // 保存の後に props が新しくなったら、編集中でない欄（前の保存済みの値のままの欄）だけを合わせる
  const [prevSaved, setPrevSaved] = useState(saved);
  if (FIELDS.some((f) => saved[f] !== prevSaved[f])) {
    setPrevSaved(saved);
    setValues((current) => {
      const next = { ...current };
      for (const f of FIELDS) {
        if (current[f] === prevSaved[f]) next[f] = saved[f];
      }
      return next;
    });
  }

  const [errors, setErrors] = useState<Errors>({});
  const [, startSaving] = useTransition();
  // Escape で戻したときは、続く blur で保存しない
  const skipBlurSave = useRef(false);

  /** 今の値をすべて送って保存する（サーバーはまとめて入力チェックする） */
  const save = (next: Values) => {
    const formData = new FormData();
    for (const f of FIELDS) formData.set(f, next[f]);
    startSaving(async () => {
      const result = await updateClientAction(client.id, {}, formData);
      setErrors(result.ok ? {} : (result.errors ?? {}));
    });
  };

  /** その欄のエラーを消す。保存済みの値に戻したときは、保存しないのでここで消す */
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
    if (values[field] === saved[field]) clearError(field);
    else save(values);
  };

  const handleKeyDown = (field: Field, e: KeyboardEvent<TextElement>) => {
    // 変換の確定の Enter などは入力の操作として扱わない（blur すると確定中の文字が二重に入る）
    if (isComposing(e)) return;
    // 備考（複数行）の Enter は改行にする
    if (e.key === "Enter" && field !== "note") {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      skipBlurSave.current = true;
      setValues({ ...values, [field]: saved[field] });
      e.currentTarget.blur();
    }
  };

  const fieldProps = (field: Field) => ({
    onBlur: () => handleBlur(field),
    onKeyDown: (e: KeyboardEvent<TextElement>) => handleKeyDown(field, e),
  });

  return (
    <div className="space-y-6">
      {/* 見出しの下はほかのページと同じ 16px（外側の space-y-6 の 24px を詰める） */}
      <div className="mb-4 space-y-2">
        <ClientBackLink />
        <h1 className="text-xl font-bold break-words text-foreground">
          {client.name}
        </h1>
        {archived && <p className="text-sm text-muted">{t.archived.notice}</p>}
      </div>
      <div className="space-y-4">
        <ClientFields
          idPrefix={id}
          values={values}
          errors={errors}
          onChange={(field, value) => setValues({ ...values, [field]: value })}
          fieldProps={fieldProps}
        />
        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
      </div>
      <section aria-labelledby={`${id}-projects`} className="space-y-1">
        <h2 id={`${id}-projects`} className="text-sm text-muted">
          {t.projects}
        </h2>
        {projects.length === 0 ? (
          <p className="text-sm text-muted">{t.noProjects}</p>
        ) : (
          <ul className="space-y-1">
            {projects.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="break-words text-foreground underline-offset-4 hover:underline"
                >
                  {project.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
