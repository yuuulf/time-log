import { connection, type NextRequest } from "next/server";
import { listClientOptions } from "@/lib/clients/repository";
import { getDb } from "@/lib/db";
import { messages } from "@/lib/messages";
import { listProjects } from "@/lib/projects/repository";
import { toEntriesCsv } from "@/lib/time-entries/csv";
import {
  entryFilterFileName,
  filterOptions,
  resolveEntryFilter,
} from "@/lib/time-entries/filter";
import {
  resolveHistoryQuery,
  toHistorySearchParams,
} from "@/lib/time-entries/history";
import { listEntriesBetween } from "@/lib/time-entries/repository";

/** 日本語のファイル名を受け取れないブラウザ向けの名前 */
const FALLBACK_FILENAME = "timelog.csv";

/**
 * filename*（RFC 5987）の値にする。encodeURIComponent は ' ( ) * をそのまま残すが、
 * RFC 5987 ではこれらも % で書く必要がある
 */
function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * 「過去の記録」ページで表示中の月・期間の記録を CSV で返す。
 * クエリ（month、または from・to と、絞り込みの project・client）はページと同じ
 * resolveHistoryQuery・resolveEntryFilter で解釈し、画面の記録と一致させる
 */
export async function GET(request: NextRequest) {
  // better-sqlite3 は同期 API のため、プリレンダーではなくリクエスト時に読むよう明示する
  await connection();
  // 同じ名前のクエリが複数あっても、ページと同じく最初の値を使う
  const params = toHistorySearchParams(request.nextUrl.searchParams);
  const view = resolveHistoryQuery(params, new Date());
  if (view.mode === "rangeError") {
    return new Response(view.error, {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const db = getDb();
  const filter = resolveEntryFilter(
    params,
    filterOptions(listProjects(db, { archived: false }), listClientOptions(db)),
  );
  const entries = listEntriesBetween(
    db,
    view.range.from,
    view.range.to,
    filter,
  );
  const filename = messages.history.csv.filename(
    view.heading,
    entryFilterFileName(filter),
  );
  return new Response(toEntriesCsv(entries), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      // 日本語のファイル名は filename*（RFC 6266 / 5987）で渡す
      "Content-Disposition": `attachment; filename="${FALLBACK_FILENAME}"; filename*=UTF-8''${encodeRfc5987(filename)}`,
    },
  });
}
