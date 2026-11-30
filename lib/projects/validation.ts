import { messages } from "@/lib/messages";
import { isProjectColor, type ProjectColor } from "./colors";

/** プロジェクト名の最大文字数 */
export const PROJECT_NAME_MAX_LENGTH = 100;
/** 説明の最大文字数 */
export const DESCRIPTION_MAX_LENGTH = 1000;

const errors = messages.projects.errors;

export type ProjectFieldErrors = Partial<
  Record<"name" | "color" | "clientId" | "description" | "form", string>
>;

export type ProjectInput = {
  name: string;
  color: ProjectColor;
  /** 紐づけるクライアントの id。null ならクライアントなし */
  clientId: number | null;
  description: string;
};

export type ProjectValidationResult =
  { ok: true; value: ProjectInput } | { ok: false; errors: ProjectFieldErrors };

/** FormData などから受け取る値（未入力なら null） */
type RawValue = FormDataEntryValue | null | undefined;

function asText(value: RawValue): string {
  return typeof value === "string" ? value.trim() : "";
}

/** 絵文字などを 1 文字と数えるため、コードポイント単位で数える */
function length(text: string): number {
  return [...text].length;
}

/**
 * プロジェクトの登録・編集の入力をチェックする。名前・説明の前後の空白は除く。
 * クライアントは id の形だけを確かめ、存在するかは呼ぶ側で確かめる
 */
export function validateProjectInput(input: {
  name: RawValue;
  color: RawValue;
  clientId: RawValue;
  description: RawValue;
}): ProjectValidationResult {
  const fieldErrors: ProjectFieldErrors = {};

  const name = asText(input.name);
  if (name === "") fieldErrors.name = errors.nameRequired;
  else if (length(name) > PROJECT_NAME_MAX_LENGTH)
    fieldErrors.name = errors.nameTooLong;

  const color = input.color;
  if (!isProjectColor(color)) fieldErrors.color = errors.colorRequired;

  const client = parseOptionalId(input.clientId);
  if (!client.ok) fieldErrors.clientId = errors.clientUnavailable;

  const description = asText(input.description);
  if (length(description) > DESCRIPTION_MAX_LENGTH)
    fieldErrors.description = errors.descriptionTooLong;

  if (
    Object.keys(fieldErrors).length > 0 ||
    !isProjectColor(color) ||
    !client.ok
  ) {
    return { ok: false, errors: fieldErrors };
  }
  return {
    ok: true,
    value: { name, color, clientId: client.id, description },
  };
}

/**
 * フォームで選んだ、省略できる id（プロジェクト・クライアント）の値を読む。
 * 空なら「なし」（null）、正の整数ならその id、それ以外は不正
 */
function parseOptionalId(
  value: RawValue,
): { ok: true; id: number | null } | { ok: false } {
  const text = typeof value === "string" ? value.trim() : "";
  if (text === "") return { ok: true, id: null };
  if (!/^[1-9]\d*$/.test(text)) return { ok: false };
  const id = Number(text);
  if (!Number.isSafeInteger(id)) return { ok: false };
  return { ok: true, id };
}

/**
 * 記録のフォームで選んだプロジェクトの値を読む。
 * 空なら「プロジェクトなし」（null）、正の整数ならその id、それ以外は不正
 */
export function parseProjectId(
  value: RawValue,
): { ok: true; projectId: number | null } | { ok: false } {
  const result = parseOptionalId(value);
  return result.ok ? { ok: true, projectId: result.id } : result;
}
