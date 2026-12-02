"use client";

import {
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from "react";
import {
  updateProjectAction,
  type ProjectActionState,
} from "@/lib/projects/actions";
import { isComposing } from "@/lib/keyboard";
import { messages } from "@/lib/messages";
import {
  BackLink,
  ProjectFields,
  type ProjectFieldValues,
  type ProjectTextField,
} from "./ProjectFields";
import type { ProjectClient, ProjectData } from "./types";

const t = messages.projects;

/** プロジェクトが見つからないときの表示 */
export function ProjectNotFound() {
  return (
    <div className="space-y-4">
      <BackLink />
      <p className="text-foreground">{t.detail.notFound}</p>
    </div>
  );
}

type Values = ProjectFieldValues;
type TextField = ProjectTextField;
type Errors = NonNullable<ProjectActionState["errors"]>;
type TextElement = HTMLInputElement | HTMLTextAreaElement;

const FIELDS: (keyof Values)[] = ["name", "color", "clientId", "description"];

function toValues(project: ProjectData): Values {
  const { name, color, client, description } = project;
  return {
    name,
    color,
    clientId: client ? String(client.id) : "",
    description,
  };
}

/**
 * プロジェクトの詳細。名前・色・クライアント・説明をすべて表示し、その場で編集する。
 * 文字の項目は値を変えてフォーカスが外れたとき（名前は Enter でも）に保存し、Escape で元に戻す。
 * 色とクライアントは選んだときに保存する。入力エラーのときは保存せず、入力した値を残す
 */
export function ProjectDetail({
  project,
  clients,
  archived = false,
}: {
  project: ProjectData;
  /** クライアントの選択肢（アーカイブしていないもの、登録順） */
  clients: ProjectClient[];
  /** アーカイブしたプロジェクトなら true。見出しの下にその旨を出す */
  archived?: boolean;
}) {
  const id = useId();
  const saved = toValues(project);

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
      const result = await updateProjectAction(project.id, {}, formData);
      setErrors(result.ok ? {} : (result.errors ?? {}));
    });
  };

  /**
   * 欄を保存済みの値に戻したとき。ほかの欄（色・クライアントを含む）に保存していない値が残っていれば、
   * その値で保存し直す（誤りがあれば理由を出す）。どの欄も保存済みと同じなら誤りの表示を消す
   */
  const handleRevert = (next: Values) => {
    if (FIELDS.some((f) => next[f] !== saved[f])) save(next);
    else setErrors({});
  };

  const handleBlur = (field: TextField) => {
    if (skipBlurSave.current) {
      // Escape で戻した直後。state はまだ古いので、戻した値で判断する
      skipBlurSave.current = false;
      handleRevert({ ...values, [field]: saved[field] });
      return;
    }
    if (values[field] === saved[field]) handleRevert(values);
    else save(values);
  };

  const handleKeyDown = (field: TextField, e: KeyboardEvent<TextElement>) => {
    // 変換の確定の Enter などは入力の操作として扱わない（blur すると確定中の文字が二重に入る）
    if (isComposing(e)) return;
    // 説明（複数行）の Enter は改行にする
    if (e.key === "Enter" && field !== "description") {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      skipBlurSave.current = true;
      setValues({ ...values, [field]: saved[field] });
      e.currentTarget.blur();
    }
  };

  const handleColorChange = (color: string) => {
    const next = { ...values, color };
    setValues(next);
    save(next);
  };

  const handleClientChange = (clientId: string) => {
    const next = { ...values, clientId };
    setValues(next);
    save(next);
  };

  const fieldProps = (field: TextField) => ({
    onBlur: () => handleBlur(field),
    onKeyDown: (e: KeyboardEvent<TextElement>) => handleKeyDown(field, e),
  });

  return (
    <div className="space-y-6">
      {/* 見出しの下はほかのページと同じ 16px（外側の space-y-6 の 24px を詰める） */}
      <div className="mb-4 space-y-2">
        <BackLink />
        <h1 className="text-xl font-bold break-words text-foreground">
          {project.name}
        </h1>
        {archived && <p className="text-sm text-muted">{t.archived.notice}</p>}
      </div>
      <div className="space-y-4">
        <ProjectFields
          idPrefix={id}
          values={values}
          errors={errors}
          onChange={(field, value) => setValues({ ...values, [field]: value })}
          onColorChange={handleColorChange}
          clients={clients}
          savedClient={project.client}
          onClientChange={handleClientChange}
          fieldProps={fieldProps}
        />
        {errors.form && (
          <p role="alert" className="text-sm text-danger">
            {errors.form}
          </p>
        )}
      </div>
    </div>
  );
}
