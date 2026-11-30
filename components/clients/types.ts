import type { Client } from "@/lib/db/schema";

/** 画面に渡すクライアント */
export type ClientData = Pick<Client, "id" | "name" | "note">;
