import assert from "node:assert/strict";
import { secureDatabaseUrl } from "../lib/server/databaseUrl";

// v236 · Which database URLs may hold durable matches.
const neon = "postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech/neondb";
assert.equal(secureDatabaseUrl(`${neon}?sslmode=require`, true), true, "Neon as it comes: verified by node-postgres");
assert.equal(secureDatabaseUrl(`${neon}?sslmode=require&channel_binding=require`, true), true);
assert.equal(secureDatabaseUrl(`${neon}?sslmode=verify-full`, true), true);
assert.equal(secureDatabaseUrl(`${neon}?sslmode=verify-full&uselibpqcompat=true`, true), true);
for (const bad of ["", "?sslmode=disable", "?sslmode=allow", "?sslmode=no-verify", "?sslmode=require&uselibpqcompat=true"])
  assert.equal(secureDatabaseUrl(neon + bad, true), false, bad || "no sslmode");
assert.equal(secureDatabaseUrl("postgres://qa:qa@127.0.0.1:5432/x", false), true, "local outside Vercel");
assert.equal(secureDatabaseUrl("postgres://qa:qa@127.0.0.1:5432/x", true), false, "never local on Vercel");
assert.equal(secureDatabaseUrl("mysql://x@h/db?sslmode=verify-full", true), false);
assert.equal(secureDatabaseUrl(undefined, true), false);
console.log("Database URL: Neon's sslmode=require accepted (verified by pg 8), unverified modes and local-on-Vercel refused");
