/** SQLite のエラーのコード（原因をたどって最初に見つかったもの）が code か */
function hasSqliteCode(error: unknown, code: string): boolean {
  for (let e: unknown = error; e instanceof Error; e = e.cause) {
    if ((e as { code?: unknown }).code === code) return true;
  }
  return false;
}

/** 一意インデックスに当たったか（確かめてから保存するまでの間に同じ値が登録された場合など） */
export function isUniqueViolation(error: unknown): boolean {
  return hasSqliteCode(error, "SQLITE_CONSTRAINT_UNIQUE");
}

/** 外部キーに当たったか（確かめてから保存するまでの間に紐づける先が削除された場合など） */
export function isForeignKeyViolation(error: unknown): boolean {
  return hasSqliteCode(error, "SQLITE_CONSTRAINT_FOREIGNKEY");
}
