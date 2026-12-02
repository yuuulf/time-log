// 普段使いの TimeLog を更新する。開発用のリポジトリで `npm run local:update [-- --branch <名前>]` から実行する。
// 最新を取得してからアプリを止め、更新前の記録を写し、ブランチ（既定は main）の最新にしてビルドし、起動し直して応答を確かめる。
// ビルドに失敗したら更新前の版に、新しい版が応答しなければ更新前の版と記録に戻して、動かし続ける。

import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { backup, restoreBackup } from "./backup.mjs";
import { BEFORE_UPDATE_BACKUP, LABELS, localPaths } from "./config.mjs";
import {
  APP_URL,
  build,
  fetchLatest,
  findMise,
  parseBranch,
  realFs,
  registerAgents,
  runCommand,
  stopAgent,
  switchToLatest,
  waitForApp,
} from "./common.mjs";

/** @param {unknown} error */
const reason = (error) => (error instanceof Error ? error.message : error);

/**
 * @param {{
 *   run: import("./common.mjs").Run;
 *   fs: import("./common.mjs").Fs;
 *   backup: (options: { database: string; backupsDir: string; name?: string }) => Promise<string | null>;
 *   restore: (options: { from: string; database: string }) => Promise<void>;
 *   waitForApp: (url: string) => Promise<boolean>;
 *   paths: ReturnType<typeof localPaths>;
 *   branch: string;
 *   mise: string;
 *   uid: number;
 *   log: (message: string) => void;
 * }} options
 * @returns {Promise<number>} 終了コード。更新できたら 0、失敗して更新前の版に戻したら 1
 */
export async function update({
  run,
  fs,
  backup: takeBackup,
  restore,
  waitForApp: wait,
  paths,
  branch,
  mise,
  uid,
  log,
}) {
  const appDir = paths.appDir;
  if (!fs.exists(join(appDir, ".git"))) {
    throw new Error(
      "普段使いの TimeLog が導入されていません。先に npm run local:install を実行してください。",
    );
  }
  const appLog = join(paths.logsDir, "app.log");
  /** launchd に登録し直してアプリを起動し、応答しなければログの場所を伝えて失敗する */
  const start = async () => {
    registerAgents({ run, fs, mise, paths, uid });
    if (!(await wait(APP_URL))) {
      throw new Error(
        `アプリが応答しません。ログを確認してください: ${appLog}`,
      );
    }
  };

  // 1. 最新を取得する。アプリは動かしたままにし、失敗したら何も変えずに止める
  try {
    fetchLatest({ run, appDir });
  } catch (error) {
    throw new Error(
      `最新を取得できませんでした（${reason(error)}）。アプリは更新前の版で動き続けます。`,
    );
  }
  const previous = run("git", [
    "-C",
    appDir,
    "rev-parse",
    "HEAD",
  ]).stdout.trim();

  // 2. アプリを止める（依存のインストールとビルドは、止めてから行う）
  stopAgent({ run, uid, label: LABELS.app });

  // 3. 更新前の記録を写す。アプリを止めたあとなので、写したあとに記録は変わらない
  /** @type {string | null} */
  let beforeUpdate;
  try {
    beforeUpdate = await takeBackup({
      database: paths.database,
      backupsDir: paths.backupsDir,
      name: BEFORE_UPDATE_BACKUP,
    });
  } catch (error) {
    await start();
    throw new Error(
      `更新前の記録を写せませんでした（${reason(error)}）。アプリは更新前の版で起動し直しました。`,
    );
  }

  // 4. ブランチの最新にしてビルドする。失敗したら更新前の版に戻す（新しい版は起動していないので、記録は戻さない）
  try {
    switchToLatest({ run, appDir, branch });
    build({ run, mise, appDir });
  } catch (error) {
    log(`更新に失敗しました（${reason(error)}）。更新前の版に戻します。`);
    run("git", ["-C", appDir, "reset", "--hard", previous]);
    build({ run, mise, appDir });
    await start();
    log("更新前の版で動かし続けます。");
    return 1;
  }

  // 5. launchd の設定を書き直して登録し直し（アプリも起動し直す）、応答を確かめる。DB の構造の変更はここで当たる
  registerAgents({ run, fs, mise, paths, uid });
  if (await wait(APP_URL)) {
    log(`更新しました: ${APP_URL}`);
    return 0;
  }
  log(
    `新しい版が応答しません（ログ: ${appLog}）。更新前の版と記録に戻します。`,
  );
  stopAgent({ run, uid, label: LABELS.app });
  if (beforeUpdate) {
    await restore({ from: beforeUpdate, database: paths.database });
  }
  run("git", ["-C", appDir, "reset", "--hard", previous]);
  build({ run, mise, appDir });
  await start();
  log("更新前の版と記録で動かし続けます。");
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await update({
      run: runCommand,
      fs: realFs,
      backup,
      restore: restoreBackup,
      waitForApp,
      paths: localPaths(),
      branch: parseBranch(process.argv.slice(2)),
      mise: findMise(),
      uid: process.getuid?.() ?? 0,
      log: console.log,
    });
  } catch (error) {
    console.error(reason(error));
    process.exit(1);
  }
}
