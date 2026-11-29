/**
 * v236 · Whether DATABASE_URL may hold durable matches (owner's beta, 29-nov-2026). A remote database must be reached
 * with its certificate verified. Until v235 only `sslmode=verify-full` was accepted, and Neon gives `sslmode=require`,
 * so durable matches never switched on in Vercel. With the node-postgres in this repo (pg 8 / pg-connection-string 2),
 * `require`, `prefer` and `verify-ca` are aliases of `verify-full`: the server certificate and host name are checked.
 * They stop being safe with `uselibpqcompat=true` (libpq meaning: encryption without verification), so that is refused,
 * as are `disable`, `allow` and `no-verify`. A local database is accepted only outside Vercel.
 */
const VERIFIED = new Set(["require", "prefer", "verify-ca", "verify-full"]);

export function secureDatabaseUrl(raw: string | undefined, onVercel = process.env.VERCEL === "1"): boolean {
  if (!raw) return false;
  let url: URL;
  try { url = new URL(raw); } catch { return false; }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) return false;
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return !onVercel;
  const mode = url.searchParams.get("sslmode") ?? "";
  if (mode === "verify-full") return true;
  return VERIFIED.has(mode) && url.searchParams.get("uselibpqcompat") !== "true";
}
