"use client";

import type { FocusEventHandler, KeyboardEventHandler } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { fieldFocusClassName } from "@/components/ui/fieldStyles";
import { messages } from "@/lib/messages";

const t = messages.clients;

/** クライアントの項目の値 */
export type ClientFieldValues = { name: string; note: string };

/** 文字で入力する項目 */
export type ClientTextField = keyof ClientFieldValues;

type TextElement = HTMLInputElement | HTMLTextAreaElement;

/** 欄ごとに足す props（詳細画面のその場の編集で使う） */
export type ClientFieldExtraProps = {
  onBlur?: FocusEventHandler<TextElement>;
  onKeyDown?: KeyboardEventHandler<TextElement>;
};

type Props = {
  /** 欄の id の頭に付ける文字列（useId の値） */
  idPrefix: string;
  values: ClientFieldValues;
  /** 欄ごとのエラー */
  errors: Partial<Record<ClientTextField, string>>;
  onChange: (field: ClientTextField, value: string) => void;
  fieldProps?: (field: ClientTextField) => ClientFieldExtraProps;
  /** true なら欄に name を付ける（フォームで送るとき） */
  named?: boolean;
};

/** クライアントの詳細画面・登録画面・アーカイブ済みの画面の上の、一覧へ戻るリンク */
export function ClientBackLink() {
  return (
    <Link
      href="/clients"
      className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t.detail.backToList}
    </Link>
  );
}

/** クライアントの項目（クライアント名・備考）の並び。詳細画面と登録画面で共通 */
export function ClientFields({
  idPrefix,
  values,
  errors,
  onChange,
  fieldProps,
  named = false,
}: Props) {
  const errorId = (field: ClientTextField) => `${idPrefix}-${field}-error`;
  const props = (field: ClientTextField) => ({
    id: `${idPrefix}-${field}`,
    name: named ? field : undefined,
    value: values[field],
    onChange: (e: { target: { value: string } }) =>
      onChange(field, e.target.value),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? errorId(field) : undefined,
    className: `w-full rounded-md border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted aria-[invalid=true]:border-danger ${fieldFocusClassName}`,
    ...fieldProps?.(field),
  });
  const label = (field: ClientTextField, text: string) => (
    <label
      htmlFor={`${idPrefix}-${field}`}
      className="block text-sm text-muted"
    >
      {text}
    </label>
  );
  const errorText = (field: ClientTextField) =>
    errors[field] && (
      <p id={errorId(field)} role="alert" className="text-sm text-danger">
        {errors[field]}
      </p>
    );

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        {label("name", t.name)}
        <input type="text" {...props("name")} />
        {errorText("name")}
      </div>
      <div className="space-y-1">
        {label("note", t.note)}
        <textarea rows={8} placeholder={t.notePlaceholder} {...props("note")} />
        {errorText("note")}
      </div>
    </div>
  );
}
