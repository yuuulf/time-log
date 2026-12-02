// 普段使いの記録のバックアップ。日付（日本時間）ごとに 1 つ作り、新しい BACKUP_KEEP 個だけを残す。
// launchd（ログイン時と毎日 12:00）と `npm run local:backup` から実行する。

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { BACKUP_KEEP, localPaths } from "./config.mjs";

const NAME = /^timelog-(\d{4}-\d{2}-\d{2})\.db$/;

/** 書きかけのファイル（前の日の分や、更新前の記録の分を含む） */
const TEMP_NAME = /^timelog-.+\.db\.tmp$/;

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * その日（日本時間）のバックアップのファイル名（「timelog-2026-11-20.db」）
 *
 * @param {Date} date
 */
export function backupFileName(date) {
  return `timelog-${dateFormatter.format(date)}.db`;
}

/**
 * 消すバックアップのファイル名。バックアップの形の名前のものを日付の新しい順に並べ、keep 個より後ろを返す。
 * ほかの名前のファイルは対象にしない。
 *
 * @param {string[]} names ディレクトリにあるファイル名
 * @param {number} [keep]
 */
export function backupsToDelete(names, keep = BACKUP_KEEP) {
  return names
    .filter((name) => NAME.test(name))
    .sort()
    .reverse()
    .slice(keep);
}

/**
 * SQLite のオンラインバックアップで記録を複製し、古いバックアップを消す。
 * WAL に残っている書き込み途中の分も含め、アプリが動いている間でも壊れていない複製を作る。
 * 一時ファイルに書いてから名前を変えるので、途中で止まっても同じ日の前の分は壊れない。失敗したら一時ファイルを消し、前に残った一時ファイルも次にとるときに消す。
 *
 * name を指定すると、日付の名前の代わりにその名前で作る（更新前の記録など。日付の名前の形でなければ、残す数に数えず消さない）。
 *
 * @param {{ database: string; backupsDir: string; now?: Date; name?: string; keep?: number; log?: (message: string) => void }} options
 * @returns {Promise<string | null>} 作ったバックアップのパス。記録がなければ null
 */
export async function backup({
  database,
  backupsDir,
  now = new Date(),
  name = backupFileName(now),
  keep = BACKUP_KEEP,
  log = console.log,
}) {
  if (!existsSync(database)) {
    log(`記録がないため、バックアップをとりませんでした: ${database}`);
    return null;
  }
  mkdirSync(backupsDir, { recursive: true });
  // 前に途中で止まった書きかけのファイルを消す
  for (const name of readdirSync(backupsDir)) {
    if (TEMP_NAME.test(name)) rmSync(join(backupsDir, name), { force: true });
  }
  const target = join(backupsDir, name);
  const temp = `${target}.tmp`;
  try {
    const db = new Database(database, { readonly: true, fileMustExist: true });
    try {
      await db.backup(temp);
    } finally {
      db.close();
    }
    // 複製は元の WAL モードを引き継ぐ。開いたときに -wal・-shm のファイルができないよう、1 つのファイルで完結させる
    const copy = new Database(temp);
    try {
      copy.pragma("journal_mode = DELETE");
    } finally {
      copy.close();
    }
    renameSync(temp, target);
  } catch (error) {
    // 途中で失敗したら、書きかけのファイルを残さない
    rmSync(temp, { force: true });
    throw error;
  }
  for (const name of backupsToDelete(readdirSync(backupsDir), keep)) {
    rmSync(join(backupsDir, name), { force: true });
  }
  log(`バックアップをとりました: ${target}`);
  return target;
}

/**
 * 記録をバックアップの内容に戻す。アプリを止めてから呼ぶ。
 * 止めたあとでも残っていることがある -wal・-shm を消し（残すと戻したあとの記録に混ざる）、
 * 一時ファイルに写してから名前を変える
 *
 * @param {{ from: string; database: string }} options
 */
export async function restoreBackup({ from, database }) {
  rmSync(`${database}-wal`, { force: true });
  rmSync(`${database}-shm`, { force: true });
  const temp = `${database}.tmp`;
  try {
    copyFileSync(from, temp);
    renameSync(temp, database);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

// `node scripts/local/backup.mjs` で実行したとき。記録の場所は DATABASE_URL があればそれを使う
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const paths = localPaths();
  await backup({
    database: process.env.DATABASE_URL ?? paths.database,
    backupsDir: paths.backupsDir,
  });
}
