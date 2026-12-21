import pg from "pg";

export function createPool(databaseUrl: string) {
  return new pg.Pool({
    connectionString: databaseUrl,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
  });
}
