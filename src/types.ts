import type { Pool } from "pg";

export type Principal = {
  role: "admin" | "steward" | "member";
  communityId?: string;
  id: string;
};

export type Database = Pick<Pool, "query" | "connect">;
