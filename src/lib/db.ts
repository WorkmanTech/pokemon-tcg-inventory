import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

// Lazy client — the env read and `neon(...)` call happen on first use, not at
// module load. Without this, `next build` crashes during "Collecting page
// data" whenever DATABASE_URL isn't in the build environment. See
// `src/lib/CLAUDE.md` ("Env reads are lazy").

function buildSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}
function buildDb() {
  return drizzle(lazySql(), { schema });
}

type SqlClient = ReturnType<typeof buildSql>;
type DbClient = ReturnType<typeof buildDb>;

let _sql: SqlClient | undefined;
function lazySql(): SqlClient {
  return (_sql ??= buildSql());
}

let _db: DbClient | undefined;
function lazyDb(): DbClient {
  return (_db ??= buildDb());
}

// Preserve the existing import shape (`sql` callable as a tagged template,
// `db` with Drizzle's query builder). The Proxy resolves the real client on
// first property access or invocation.

export const sql = new Proxy(function () {} as unknown as SqlClient, {
  apply(_target, thisArg, args) {
    return Reflect.apply(lazySql(), thisArg, args);
  },
  get(_target, prop) {
    const client = lazySql() as unknown as Record<PropertyKey, unknown>;
    const value = client[prop];
    return typeof value === "function" ? value.bind(lazySql()) : value;
  },
});

export const db = new Proxy({} as DbClient, {
  get(_target, prop) {
    const d = lazyDb() as unknown as Record<PropertyKey, unknown>;
    const value = d[prop];
    return typeof value === "function" ? value.bind(lazyDb()) : value;
  },
});
