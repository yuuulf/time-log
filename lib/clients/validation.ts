import { messages } from "@/lib/messages";

/** クライアント名の最大文字数 */
export const CLIENT_NAME_MAX_LENGTH = 100;
/** 備考の最大文字数 */
export const NOTE_MAX_LENGTH = 1000;

const errors = messages.clients.errors;

export type ClientFieldErrors = Partial<
  Record<"name" | "note" | "form", string>
>;

export type ClientInput = { name: string; note: string };

export type ClientValidationResult =
  { ok: true; value: ClientInput } | { ok: false; errors: ClientFieldErrors };

/** FormData などから受け取る値（未入力なら null） */
type RawValue = FormDataEntryValue | null | undefined;

function asText(value: RawValue): string {
  return typeof value === "string" ? value.trim() : "";
}

/** 絵文字などを 1 文字と数えるため、コードポイント単位で数える */
function length(text: string): number {
  return [...text].length;
}

/** クライアントの登録・編集の入力をチェックする。クライアント名・備考の前後の空白は除く */
export function validateClientInput(input: {
  name: RawValue;
  note: RawValue;
}): ClientValidationResult {
  const fieldErrors: ClientFieldErrors = {};

  const name = asText(input.name);
  if (name === "") fieldErrors.name = errors.nameRequired;
  else if (length(name) > CLIENT_NAME_MAX_LENGTH)
    fieldErrors.name = errors.nameTooLong;

  const note = asText(input.note);
  if (length(note) > NOTE_MAX_LENGTH) fieldErrors.note = errors.noteTooLong;

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, errors: fieldErrors };
  }
  return { ok: true, value: { name, note } };
}
