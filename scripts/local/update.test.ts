// @vitest-environment node
import { describe, expect, test } from "vitest";
import { localPaths } from "./config.mjs";
import { update } from "./update.mjs";

const paths = localPaths("/Users/someone");
const app = paths.appDir;
const mise = "/opt/homebrew/bin/mise";
const beforeUpdate = `${paths.backupsDir}/timelog-before-update.db`;

/**
 * 偽のコマンド。failOn に一致するコマンドを、その回数だけ失敗させる。
 * responses は waitForApp が順に返す値（足りなければ true）
 */
function fake({
  failOn = "",
  failTimes = 0,
  installed = true,
  responses = [] as boolean[],
  backupFails = false,
  database = true,
} = {}) {
  const commands: string[] = [];
  const backups: { database: string; backupsDir: string; name?: string }[] = [];
  const restores: { from: string; database: string }[] = [];
  /** 起きたことを順に並べる（コマンドとバックアップ・戻すことの前後を確かめる） */
  const events: string[] = [];
  let failures = 0;
  const waits = [...responses];
  return {
    commands,
    backups,
    restores,
    events,
    options: {
      run: (
        command: string,
        args: string[],
        options: { cwd?: string } = {},
      ) => {
        const line =
          [command, ...args].join(" ") +
          (options.cwd ? ` @${options.cwd}` : "");
        commands.push(line);
        events.push(line);
        if (failOn && line.includes(failOn) && failures < failTimes) {
          failures += 1;
          throw new Error(`失敗: ${line}`);
        }
        return {
          status: args[0] === "print" ? 1 : 0,
          stdout: args.includes("rev-parse") ? "abc123\n" : "",
        };
      },
      fs: {
        exists: (path: string) => installed && path === `${app}/.git`,
        mkdir: () => {},
        writeFile: () => {},
      },
      backup: async (options: {
        database: string;
        backupsDir: string;
        name?: string;
      }) => {
        events.push("backup");
        if (backupFails) throw new Error("ディスクがいっぱいです");
        backups.push(options);
        return database ? `${options.backupsDir}/${options.name}` : null;
      },
      restore: async (options: { from: string; database: string }) => {
        events.push("restore");
        restores.push(options);
      },
      waitForApp: async () => {
        events.push("wait");
        return waits.shift() ?? true;
      },
      paths,
      branch: "main",
      mise,
      uid: 501,
      log: () => {},
    },
  };
}

const stopApp = [
  "launchctl bootout gui/501/local.timelog.app",
  "launchctl print gui/501/local.timelog.app",
];
const register = [
  ...stopApp,
  `launchctl bootstrap gui/501 ${paths.launchAgentsDir}/local.timelog.app.plist`,
  "launchctl bootout gui/501/local.timelog.backup",
  "launchctl print gui/501/local.timelog.backup",
  `launchctl bootstrap gui/501 ${paths.launchAgentsDir}/local.timelog.backup.plist`,
];
const build = [
  `${mise} exec -- npm ci @${app}`,
  `${mise} exec -- npm run build @${app}`,
];
const rollback = [`git -C ${app} reset --hard abc123`, ...build];

describe("更新する", () => {
  test("取得 → アプリを止める → 更新前の記録 → 最新にしてビルド → 登録し直して応答を確かめる、の順に行う", async () => {
    const f = fake();

    expect(await update(f.options)).toBe(0);
    expect(f.events).toEqual([
      `git -C ${app} fetch origin`,
      `git -C ${app} rev-parse HEAD`,
      ...stopApp,
      "backup",
      `git -C ${app} checkout -B main origin/main`,
      ...build,
      ...register,
      "wait",
    ]);
    expect(f.backups).toEqual([
      {
        database: paths.database,
        backupsDir: paths.backupsDir,
        name: "timelog-before-update.db",
      },
    ]);
    expect(f.restores).toEqual([]);
  });

  test("--branch で別のブランチの最新にできる", async () => {
    const f = fake();
    await update({ ...f.options, branch: "add-local-operation" });

    expect(f.commands).toContain(
      `git -C ${app} checkout -B add-local-operation origin/add-local-operation`,
    );
  });
});

describe("最新を取得できない", () => {
  test("アプリを止めず、ビルドもせずに、取得の失敗を伝えて止める", async () => {
    const f = fake({ failOn: "fetch origin", failTimes: 1 });

    await expect(update(f.options)).rejects.toThrow("最新を取得できません");
    expect(f.events).toEqual([`git -C ${app} fetch origin`]);
  });
});

describe("更新前の記録を写せない", () => {
  test("アプリを起動し直してから、失敗を伝えて止める", async () => {
    const f = fake({ backupFails: true });

    await expect(update(f.options)).rejects.toThrow(
      "更新前の記録を写せませんでした",
    );
    expect(f.events.slice(f.events.indexOf("backup"))).toEqual([
      "backup",
      ...register,
      "wait",
    ]);
  });
});

describe("ビルドに失敗する", () => {
  test("記録は戻さず、更新前の版に戻してビルドし直し、登録し直して終了コード 1 で終わる", async () => {
    const f = fake({ failOn: "npm run build", failTimes: 1 });

    expect(await update(f.options)).toBe(1);
    expect(f.events.slice(f.events.indexOf("backup"))).toEqual([
      "backup",
      `git -C ${app} checkout -B main origin/main`,
      ...build,
      ...rollback,
      ...register,
      "wait",
    ]);
    expect(f.restores).toEqual([]);
  });
});

describe("新しい版が応答しない", () => {
  test("アプリを止めて記録と版を戻し、ビルドし直して登録し直し、終了コード 1 で終わる", async () => {
    const f = fake({ responses: [false, true] });

    expect(await update(f.options)).toBe(1);
    expect(f.events.slice(f.events.indexOf("wait"))).toEqual([
      "wait",
      ...stopApp,
      "restore",
      ...rollback,
      ...register,
      "wait",
    ]);
    expect(f.restores).toEqual([
      { from: beforeUpdate, database: paths.database },
    ]);
  });

  test("更新前に記録がなかったときは、記録は戻さずに版を戻す", async () => {
    const f = fake({ responses: [false, true], database: false });

    expect(await update(f.options)).toBe(1);
    expect(f.restores).toEqual([]);
    expect(f.commands).toContain(`git -C ${app} reset --hard abc123`);
  });

  test("戻しても応答しなければ、ログの場所を伝えて失敗する", async () => {
    const f = fake({ responses: [false, false] });

    await expect(update(f.options)).rejects.toThrow(`${paths.logsDir}/app.log`);
    expect(f.restores).toHaveLength(1);
  });
});

describe("導入していない", () => {
  test("導入を案内して、何もせずに止める", async () => {
    const f = fake({ installed: false });

    await expect(update(f.options)).rejects.toThrow("npm run local:install");
    expect(f.events).toEqual([]);
  });
});
