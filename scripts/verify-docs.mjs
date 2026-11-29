// v234 · Documentation drift check (owner, 29-nov-2026: «resuelve el problema 5»: docs that no longer match the code).
// Fails when docs/STATE.md stops describing the code it sits next to:
//   1. the catalogue table lists every enabled game of lib/games.ts with its version and state
//      (VERIFIED = server replay, INTEGRATED = result not yet verified end to end), and nothing else;
//   2. STATE.md names the latest database migration;
//   3. the app version (lib/productIdentity.ts) has its release notes in docs/releases/;
//   4. every docs link in STATE.md, TRASPASO.md and docs/README.md points to a file that exists.
// Runs in `pnpm lint`. Needs no database.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const problems = [];

// The registry, read from source (no build needed): id, version, enabled, verification.
const games = read("lib/games.ts");
const entries = [];
for (const m of games.matchAll(/^ {2}\{\n([\s\S]*?)^ {2}\},?$|^ {2}\{ (.*) \},?$/gm)) {
  const block = m[1] ?? m[2];
  const id = /\bid: ?"([a-z0-9-]+)"/.exec(block)?.[1];
  const version = /\bversion: ?"([\d.]+)"/.exec(block)?.[1];
  const enabled = !/\benabled: ?false\b/.test(block);
  const verification = /verification: ?"([a-z-]+)"/.exec(block)?.[1];
  if (id && version) entries.push({ id, version, enabled, verification });
}
if (entries.length < 5) problems.push(`lib/games.ts: could not read the registry (${entries.length} entries)`);

const state = read("docs/STATE.md");
const rows = new Map();
for (const m of state.matchAll(/^\| ([a-z0-9-]+) \| [^|]+ \| ([\d.]+) \| (VERIFIED|INTEGRATED)[^|]*\|/gm)) rows.set(m[1], { version: m[2], status: m[3] });
for (const g of entries.filter((e) => e.enabled)) {
  const row = rows.get(g.id);
  const status = g.verification === "server-replay" || g.verification === "server-commands" ? "VERIFIED" : "INTEGRATED";
  if (!row) problems.push(`STATE.md catalogue: ${g.id} ${g.version} is missing`);
  else {
    if (row.version !== g.version) problems.push(`STATE.md catalogue: ${g.id} says ${row.version}, code has ${g.version}`);
    if (row.status !== status) problems.push(`STATE.md catalogue: ${g.id} says ${row.status}, code is ${status}`);
  }
}
for (const id of rows.keys()) if (!entries.some((e) => e.id === id && e.enabled)) problems.push(`STATE.md catalogue: ${id} is not an enabled game`);

const migrations = fs.readdirSync(path.join(root, "db/migrations")).filter((f) => /^\d{3}-.*\.sql$/.test(f)).sort();
const last = migrations.at(-1)?.slice(0, 3);
if (last && !new RegExp(`\\b${last}\\b`).test(state)) problems.push(`STATE.md does not mention the latest migration (${last})`);

const appVersion = /APP_VERSION = "(\d+)\.(\d+)"/.exec(read("lib/productIdentity.ts"));
if (appVersion) {
  const notes = `docs/releases/v${appVersion[1]}${appVersion[2]}-saturn.md`;
  if (!fs.existsSync(path.join(root, notes))) problems.push(`app ${appVersion[1]}.${appVersion[2]} has no release notes (${notes})`);
}

for (const doc of ["docs/STATE.md", "docs/TRASPASO.md", "docs/README.md"]) {
  if (!fs.existsSync(path.join(root, doc))) { problems.push(`${doc} is missing`); continue; }
  for (const m of read(doc).matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    if (!fs.existsSync(path.join(root, path.dirname(doc), decodeURIComponent(target)))) problems.push(`${doc}: broken link ${target}`);
  }
}

if (problems.length) {
  console.error(`Docs drift (${problems.length}):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`docs ok: catalogue (${entries.filter((e) => e.enabled).length} games), migration ${last}, release notes, links`);
