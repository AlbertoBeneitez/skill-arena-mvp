// v234 · Visual regression check (owner, 29-nov-2026: «resuelve el problema 2»: a visual change must not break another
// screen). Captures the app's main screens at three phone sizes with animations and canvases frozen, and compares two
// captures pixel by pixel. Plays no match: it only opens screens.
//
//   node scripts/qa-visual.cjs capture <dir>        screenshots into <dir>
//   node scripts/qa-visual.cjs compare <dirA> <dirB> exit 1 if any screen differs (diff images written into <dirB>)
//
// Env: QA_BASE_URL (default http://127.0.0.1:3200, e.g. scripts/sim/start-server.sh), QA_AUTH_SECRET (the server's
// AUTH_SECRET, to sign the test account's session), QA_CHROMIUM (browser path), PLAYWRIGHT_MODULE_PATH.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright-core");
const { createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.QA_BASE_URL || "http://127.0.0.1:3200";
const SECRET = process.env.QA_AUTH_SECRET || "sim-local-secret-0123456789-abcdefghijkl";
const EXE = process.env.QA_CHROMIUM || ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/usr/bin/chromium"].find((p) => fs.existsSync(p));
const SIZES = [[375, 667], [390, 844], [430, 932]];
const FREEZE = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
canvas{visibility:hidden!important}`;

function session(sub, name) {
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ p: "google", sub, n: name, iat: now, exp: now + 3600 })).toString("base64url");
  return `${body}.${createHmac("sha256", SECRET).update(body).digest("base64url")}`;
}

async function page(browser, [w, h], sub) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
  await ctx.addCookies([{ name: "ga_session", value: session(sub, "Visual QA"), url: BASE }]);
  const p = await ctx.newPage();
  await p.addInitScript((css) => {
    // Random choices of the page (default avatar, decorations) repeat on every run.
    let t = 1;
    Math.random = () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    const add = () => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); };
    if (document.head) add(); else document.addEventListener("DOMContentLoaded", add);
  }, FREEZE);
  return { ctx, p };
}

// Every image on the page loaded (lazy covers otherwise land between two captures), then a short rest.
const settle = async (p) => {
  await p.waitForTimeout(500);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(400);
};

async function capture(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ["--no-sandbox"] });
  try {
    for (const size of SIZES) {
      const tag = `${size[0]}x${size[1]}`;
      const shot = async (p, name) => { await settle(p); await p.screenshot({ path: path.join(dir, `${tag}-${name}.png`) }); };
      // 0 · Not signed in: the welcome screen.
      {
        const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid" });
        const p = await ctx.newPage();
        await p.addInitScript((css) => { document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); }); }, FREEZE);
        await p.goto(BASE + "/", { waitUntil: "load" });
        await shot(p, "00-welcome");
        await ctx.close();
      }
      // 1 · A new player: the avatar setup and the picker (nothing is created).
      {
        const { ctx, p } = await page(browser, size, `visual-new-${tag}`);
        await p.goto(BASE + "/", { waitUntil: "load" });
        await shot(p, "01-setup");
        await p.getByText(/elegir avatar/i).first().click();
        await shot(p, "02-avatar-picker");
        await ctx.close();
      }
      // 2 · The same returning account on every run.
      const { ctx, p } = await page(browser, size, "visual-qa-account");
      await p.goto(BASE + "/", { waitUntil: "load" });
      await settle(p);
      if (await p.getByText(/elegir avatar/i).count()) {
        await p.getByText(/elegir avatar/i).first().click();
        await settle(p);
        await p.locator(".avatarMenuGrid button").first().click();
        await p.locator("input:not([type=file])").first().fill("Visual QA");
        await p.getByRole("button", { name: /continuar/i }).first().click();
        await settle(p);
      }
      if (await p.getByRole("button", { name: /^entrar$/i }).count()) await shot(p, "02b-welcome-back");
      await p.getByRole("button", { name: /^entrar$/i }).first().click({ timeout: 4000 }).catch(() => {});
      await shot(p, "03-home");
      await p.evaluate(() => window.scrollTo(0, 700));
      await shot(p, "04-home-scrolled");
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.locator(".gxStudioTab").first().click();
      await shot(p, "05-studio-welcome");
      await p.getByRole("button", { name: /enviar juego/i }).last().click();
      await shot(p, "06-studio-form");
      await p.locator(".studioBack").click();
      await p.locator(".gxTabBar button").nth(1).click();
      await shot(p, "07-groups");
      await p.locator(".gxTabBar button").nth(2).click();
      await shot(p, "08-profile");
      await p.locator(".avatarSections button").nth(1).click();
      await shot(p, "09-ranking");
      await p.locator(".rankingKinds button").nth(0).click();
      await shot(p, "10-ranking-real");
      await p.locator(".rankingKinds button").nth(2).click();
      await shot(p, "11-ranking-games");
      await p.locator(".avatarSections button").nth(2).click().catch(() => {});
      await shot(p, "12-avatar-third");
      await p.locator(".appHeader button[aria-label]").last().click();
      await shot(p, "13-settings");
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  console.log(`visual capture: ${fs.readdirSync(dir).filter((f) => f.endsWith(".png")).length} screens in ${dir}`);
}

async function compare(a, b) {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ["--no-sandbox"] });
  const p = await browser.newPage();
  let failed = 0;
  try {
    for (const f of fs.readdirSync(a).filter((x) => x.endsWith(".png") && !x.includes(".diff")).sort()) {
      const other = path.join(b, f);
      if (!fs.existsSync(other)) { console.log(`MISSING ${f}`); failed++; continue; }
      const r = await p.evaluate(async ([x, y]) => {
        const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
        const [ia, ib] = await Promise.all([load(x), load(y)]);
        if (ia.width !== ib.width || ia.height !== ib.height) return { size: true };
        const c = document.createElement("canvas"); c.width = ia.width; c.height = ia.height;
        const g = c.getContext("2d");
        g.drawImage(ia, 0, 0); const da = g.getImageData(0, 0, c.width, c.height).data;
        g.drawImage(ib, 0, 0); const img = g.getImageData(0, 0, c.width, c.height); const db = img.data;
        let n = 0;
        for (let i = 0; i < da.length; i += 4) {
          const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
          if (d > 24) { n++; db[i] = 255; db[i + 1] = 0; db[i + 2] = 255; } else { db[i + 3] = 60; }
        }
        g.putImageData(img, 0, 0);
        return { n, total: da.length / 4, png: n ? c.toDataURL("image/png") : null };
      }, ["data:image/png;base64," + fs.readFileSync(path.join(a, f)).toString("base64"), "data:image/png;base64," + fs.readFileSync(other).toString("base64")]);
      if (r.size) { console.log(`SIZE ${f}`); failed++; continue; }
      if (r.n) {
        failed++;
        fs.writeFileSync(path.join(b, f.replace(".png", ".diff.png")), Buffer.from(r.png.split(",")[1], "base64"));
        console.log(`DIFF ${f}: ${r.n} px (${((100 * r.n) / r.total).toFixed(3)} %)`);
      }
    }
  } finally {
    await browser.close();
  }
  console.log(failed ? `visual compare: ${failed} screen(s) differ` : "visual compare: identical");
  process.exit(failed ? 1 : 0);
}

const [mode, x, y] = process.argv.slice(2);
if (mode === "capture" && x) capture(x).catch((e) => { console.error(e); process.exit(1); });
else if (mode === "compare" && x && y) compare(x, y).catch((e) => { console.error(e); process.exit(1); });
else { console.error("usage: qa-visual.cjs capture <dir> | compare <dirA> <dirB>"); process.exit(2); }
