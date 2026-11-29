// v234 · Stylesheet pruning (owner, 29-nov-2026: «resuelve el problema 2»). app/globals.css grew by layers, one per
// version, each overriding the last. This removes, mechanically and only where it is provably dead:
//   1. selectors that name a class the code never uses (outside :not()/:is()/… arguments), and
//   2. declarations that a later rule with exactly the same selector, in the same @media/@supports context,
//      re-declares with the same or stronger importance (so the earlier one can never win),
// then drops rules left empty. Nothing is reordered. Check the result with scripts/qa-visual.cjs.
//
//   node scripts/css-prune.mjs [--write]      report (and with --write, rewrite app/globals.css)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(root, "package.json"));
const postcss = require(fs.existsSync(path.join(root, "node_modules/postcss")) ? "postcss" : path.join(root, "node_modules/.pnpm/postcss@8.5.23/node_modules/postcss"));

const CSS = path.join(root, "app/globals.css");
const SOURCES = ["app", "components", "lib", "public"].map((d) => path.join(root, d));
const EXT = /\.(tsx?|jsx?|mjs|cjs|html)$/;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") walk(p, out); }
    else if (EXT.test(e.name)) out.push(p);
  }
  return out;
}

// Every identifier-like token in the code counts as a possibly used class (deliberately generous), plus the prefixes
// of classes built at run time (`prefix-${x}`, "prefix-" + x).
const tokens = new Set(), prefixes = new Set();
for (const f of SOURCES.flatMap((d) => walk(d))) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(/[A-Za-z_][\w-]*/g)) tokens.add(m[0]);
  for (const m of src.matchAll(/([A-Za-z_][\w-]*)\$\{/g)) prefixes.add(m[1]);
  for (const m of src.matchAll(/["'`]([A-Za-z_][\w-]*)["'`]\s*\+/g)) prefixes.add(m[1]);
}
const used = (cls) => tokens.has(cls) || [...prefixes].some((p) => p.length >= 3 && cls.startsWith(p));

/** Classes a selector requires (those inside pseudo-class arguments do not make it unmatchable). */
function requiredClasses(sel) {
  let flat = "", depth = 0;
  for (const ch of sel) {
    if (ch === "(") depth++;
    if (depth === 0) flat += ch;
    if (ch === ")") depth--;
  }
  return [...flat.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
}

const NEWER = /\b(dvh|svh|lvh|dvw|svw|lvw|cqw|cqh|cqi|cqb)\b|color-mix\(|oklch\(|oklab\(|\blab\(|\blch\(|light-dark\(|round\(/;

const text = fs.readFileSync(CSS, "utf8");
const ast = postcss.parse(text);
let selectorsRemoved = 0, rulesRemoved = 0, declsRemoved = 0;

// 1 · Dead selectors.
ast.walkRules((rule) => {
  if (rule.parent?.type === "atrule" && /keyframes/i.test(rule.parent.name)) return;
  const keep = rule.selectors.filter((s) => requiredClasses(s).every(used));
  if (keep.length === rule.selectors.length) return;
  selectorsRemoved += rule.selectors.length - keep.length;
  if (!keep.length) { rule.remove(); rulesRemoved++; } else rule.selectors = keep;
});

// 2 · Overridden declarations: walk rules from last to first, remembering what later rules already settle.
const context = (node) => {
  const parts = [];
  for (let p = node.parent; p && p.type !== "root"; p = p.parent) if (p.type === "atrule") parts.unshift(`@${p.name} ${p.params}`);
  return parts.join(" › ");
};
const norm = (s) => s.replace(/\s+/g, " ").trim();
const rules = [];
ast.walkRules((r) => { if (!(r.parent?.type === "atrule" && /keyframes/i.test(r.parent.name))) rules.push(r); });
const settled = new Map(); // key: context|selector → Map(prop → {important})
for (let i = rules.length - 1; i >= 0; i--) {
  const r = rules[i];
  const key = `${context(r)}|${norm(r.selector)}`;
  const later = settled.get(key) ?? new Map();
  const decls = r.nodes.filter((n) => n.type === "decl");
  // Inside one rule a repeated property is a fallback chain: only its last occurrence counts against earlier rules.
  const seenHere = new Map();
  for (const d of decls) seenHere.set(d.prop.toLowerCase(), d);
  for (const d of decls) {
    const prop = d.prop.toLowerCase(), l = later.get(prop);
    if (l && (l.important || !d.important) && !l.newer) { d.remove(); declsRemoved++; }
  }
  for (const [prop, d] of seenHere)
    if (d.parent) {
      const prev = later.get(prop);
      if (!prev || d.important || !prev.important) later.set(prop, { important: d.important, newer: NEWER.test(d.value) || (prev?.newer ?? false) });
    }
  settled.set(key, later);
}

// 3 · Empty rules and at-rules.
let emptied = 0;
const sweep = () => {
  let n = 0;
  ast.walk((node) => {
    if ((node.type === "rule" || (node.type === "atrule" && node.nodes)) && !node.nodes.some((c) => c.type !== "comment")) { node.remove(); n++; }
  });
  return n;
};
for (let n = sweep(); n; n = sweep()) emptied += n;

const out = ast.toResult().css.replace(/\n{3,}/g, "\n\n");
const lines = (s) => s.split("\n").length;
console.log(`css-prune: ${selectorsRemoved} dead selectors (${rulesRemoved} whole rules), ${declsRemoved} overridden declarations, ${emptied} empty blocks; ${lines(text)} → ${lines(out)} lines, ${text.length} → ${out.length} bytes`);
if (process.argv.includes("--write")) fs.writeFileSync(CSS, out);
