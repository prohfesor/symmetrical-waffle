// Static-hosting smoke test: serves the server-less build (`npm run build:pages`) from a sub-path with
// nothing behind it -- like GitHub Pages -- and checks that saving, autosave and share links work.
import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "packages/ui/dist-pages");
const PREFIX = "/symmetrical-waffle/";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (!url.pathname.startsWith(PREFIX)) return void res.writeHead(404).end("not found"); // like Pages: no API, nothing outside the repo path
  const rel = url.pathname.slice(PREFIX.length) || "index.html";
  const file = path.join(dist, path.normalize(rel));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return void res.writeHead(404).end("not found");
  res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}${PREFIX}`;

let failed = false;
const check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed = true;
};

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  const problems = [];
  const apiCalls = [];
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.includes("/api/")) apiCalls.push(r.url());
  });
  page.on("dialog", (d) => d.accept());

  await page.goto(base);
  await page.waitForSelector("canvas");
  check("loads from a sub-path with no server", (await page.title()) === "Parametric CAD");
  check("no sign-in UI in the static flavour", (await page.getByRole("button", { name: "Sign in" }).count()) === 0);
  check("offers saving in the browser", (await page.getByRole("button", { name: /Save in Browser/ }).count()) === 1);
  check("never calls an API", apiCalls.length === 0);

  // Autosave: edit, reload, the work is back and still marked unsaved.
  await page.locator(".project-title-input").fill("Static Plate");
  await page.locator(".params-panel textarea").fill("width = 150\nheight = 60\nhole_d = 8\nhole_margin = 15\n");
  await page.waitForTimeout(900); // autosave debounce
  await page.reload();
  await page.waitForSelector("canvas");
  check("autosave restores the title after a reload", (await page.locator(".project-title-input").inputValue()) === "Static Plate");
  check("autosave restores the params", /width = 150/.test(await page.locator(".params-panel textarea").inputValue()));
  check("restored work is still marked unsaved", (await page.locator(".unsaved-dot").count()) === 1);

  // Save in the browser; after that a reload needs no autosave and the project is listed.
  await page.getByRole("button", { name: /Save in Browser/ }).click();
  await page.getByRole("button", { name: /Update Saved Copy/ }).waitFor();
  check("saving clears the unsaved mark", (await page.locator(".unsaved-dot").count()) === 0);
  await page.reload();
  await page.waitForSelector("canvas");
  check(
    "after saving, a reload starts from the sample again (autosave cleared)",
    (await page.locator(".project-title-input").inputValue()) === "L-Bracket Plate",
  );
  await page
    .getByRole("button", { name: /Projects/ })
    .first()
    .click();
  await page.waitForSelector(".project-list li");
  check("the saved project is listed", /Static Plate/.test(await page.locator(".project-list").innerText()));
  await page.locator(".project-list-main").first().click();
  await page.waitForFunction(() => document.querySelector(".project-title-input")?.value === "Static Plate");
  check("opening it restores the params", /width = 150/.test(await page.locator(".params-panel textarea").inputValue()));

  // Share link carries the drawing; a different browser profile (fresh context) opens it.
  await page.getByRole("button", { name: "Share link" }).click();
  await page.getByRole("button", { name: "Link copied!" }).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  check("share link is a snapshot link on the same path", link.startsWith(base + "#/s/"));
  const other = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
  const otherProblems = [];
  other.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) otherProblems.push(m.text());
  });
  await other.goto(link);
  await other.waitForFunction(() => document.querySelector(".project-title-input")?.value === "Static Plate");
  check(
    "another browser opens the shared drawing with its params",
    /width = 150/.test(await other.locator(".params-panel textarea").inputValue()),
  );
  check(
    "the opened copy is not marked unsaved and not bound to the sender's saved copy",
    (await other.locator(".unsaved-dot").count()) === 0 && (await other.getByRole("button", { name: /Save in Browser/ }).count()) === 1,
  );

  // A damaged link says so.
  const bad = await (await browser.newContext()).newPage();
  await bad.goto(base + "#/s/AAAA");
  await bad.locator(".issues-panel").waitFor();
  check("a damaged link shows an inline error", /damaged|incomplete/.test(await bad.locator(".issues-panel").innerText()));

  // Editing regressions, each in a fresh profile. World coordinates; the default view is centred on (60, 40) at 4 px/mm.
  const openFresh = async (init) => {
    const p = await (await browser.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    if (init) await p.addInitScript(init);
    await p.goto(base);
    await p.waitForSelector("canvas");
    return p;
  };
  const clickAt = async (p, x, y) => {
    const box = await p.locator("canvas").boundingBox();
    await p.mouse.click(box.x + box.width / 2 + (x - 60) * 4, box.y + box.height / 2 - (y - 40) * 4);
  };
  const HOLE1 = [19, 15];
  const HOLE2 = [109, 15];
  const radius = (p) => p.locator(".property-panel label", { hasText: "radius" }).locator("input");
  const unsaved = async (p) => (await p.locator(".unsaved-dot").count()) === 1;

  const fields = await openFresh();
  await clickAt(fields, ...HOLE1);
  await radius(fields).focus();
  await fields.locator(".params-panel textarea").focus();
  check("visiting a field without changing it is not an edit", !(await unsaved(fields)));
  await radius(fields).fill("=hole_d");
  await clickAt(fields, ...HOLE2);
  check("a half-typed value does not leak into the next entity", (await radius(fields).inputValue()) === "=hole_d / 2");
  await clickAt(fields, 23, 15); // hole1 again: its radius is now 8
  check("...it is committed to the entity it was typed for", (await radius(fields).inputValue()) === "=hole_d");
  await radius(fields).fill("=hole_d / 4");
  await clickAt(fields, 60, 60); // empty space
  await clickAt(fields, 17, 15);
  check("clicking empty space commits the value too", (await radius(fields).inputValue()) === "=hole_d / 4");

  const keys = await openFresh();
  await clickAt(keys, ...HOLE1);
  await keys.getByRole("button", { name: /Print/ }).click();
  await keys.locator("[data-sheet]").first().click();
  await keys.keyboard.press("Delete");
  check("Delete does nothing behind a dialog", !(await unsaved(keys)));
  await keys.getByRole("button", { name: "Cancel" }).click();
  await keys.keyboard.press("p");
  for (const p of [
    [20, 60],
    [50, 60],
    [50, 50],
  ])
    await clickAt(keys, ...p);
  await keys.keyboard.press("s");
  await clickAt(keys, 35, 60);
  check("switching tools finishes a polyline", /polyline/i.test(await keys.locator(".property-panel h3").innerText()));

  // The desktop shell's menu shortcuts leave the focus in the field; the bridge is faked here.
  const desktop = await openFresh(() => {
    window.wafflecadNative = {
      saveText: async ({ content }) => ((window.savedText = content), { canceled: false }),
      setDirty: () => {},
      onMenuAction: (callback) => ((window.menu = callback), () => {}),
    };
  });
  await clickAt(desktop, ...HOLE1);
  await radius(desktop).fill("=hole_d");
  await desktop.evaluate(() => window.menu("save"));
  await desktop.waitForFunction(() => window.savedText);
  check(
    "Save from the menu includes the field being edited",
    (await desktop.evaluate(() => window.savedText)).includes('"radius": "=hole_d"'),
  );

  // Share links and unsaved work.
  const sharer = await openFresh();
  await sharer.locator(".project-title-input").fill("My work");
  await sharer.waitForTimeout(900);
  await sharer.goto("about:blank");
  await sharer.goto(link);
  await sharer.waitForFunction(() => document.querySelector(".project-title-input")?.value === "Static Plate");
  check("a link that is only viewed stays in the address bar", sharer.url() === link);
  await sharer.locator(".project-title-input").fill("Shared edit");
  await sharer.waitForTimeout(900);
  await sharer.reload();
  await sharer.waitForSelector("canvas");
  check("a reload keeps changes to a shared drawing", (await sharer.locator(".project-title-input").inputValue()) === "Shared edit");
  await sharer.getByRole("button", { name: "Restore" }).click();
  check(
    "work from before the link can be restored",
    (await sharer.locator(".project-title-input").inputValue()) === "My work" && (await sharer.locator(".set-aside-panel").count()) === 0,
  );

  // A drawing with a broken reference opens, with the problem listed; one that isn't a drawing is refused.
  const files = await openFresh();
  const openFile = async (document) => {
    const chooser = files.waitForEvent("filechooser");
    await files.getByRole("button", { name: "Open File" }).click();
    const buffer = Buffer.from(JSON.stringify({ formatVersion: 1, document, paramsText: "" }));
    await (await chooser).setFiles({ name: "x.json", mimeType: "application/json", buffer });
  };
  await openFile({ entities: [{ id: "a", kind: "circle", radius: 5, center: { kind: "anchor", ref: "foo" } }], dimensions: [] });
  await files.locator(".issues-panel").waitFor();
  check("a broken reference is listed as an issue", /Invalid point reference/.test(await files.locator(".issues-panel").innerText()));
  const refusal = files.waitForEvent("dialog");
  await openFile({ entities: [null], dimensions: [] });
  check("a damaged file is refused with a message", /damaged/.test((await refusal).message()));
  check("...and the editor is still there", (await files.locator("canvas").count()) === 1);

  // Whatever else goes wrong must not leave a blank page.
  const crash = await (await browser.newContext()).newPage();
  await crash.addInitScript(() => {
    localStorage.setItem("wafflecad:autosave", '{"document":{"entities":[],"dimensions":[]},"paramsText":""}');
    window.ResizeObserver = class {
      constructor() {
        throw new Error("simulated failure");
      }
    };
  });
  await crash.goto(base);
  await crash.locator(".crash-screen").waitFor();
  const [rescued] = await Promise.all([crash.waitForEvent("download"), crash.getByRole("button", { name: /Save unsaved work/ }).click()]);
  check("a crash shows a message and lets the work be saved", rescued.suggestedFilename() === "recovered.wafflecad.json");

  check("no console errors/warnings", problems.length === 0 && otherProblems.length === 0);
  if (problems.length || otherProblems.length) console.log(problems, otherProblems);
  if (process.env.E2E_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.E2E_SCREENSHOT_DIR, "pages.png") });
} catch (err) {
  console.error(err);
  failed = true;
} finally {
  await browser?.close();
  server.close();
}
process.exit(failed ? 1 : 0);
