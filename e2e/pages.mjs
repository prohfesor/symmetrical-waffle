// Static-hosting smoke test: serves the server-less build (`npm run build:pages`) from a sub-path with
// nothing behind it -- like GitHub Pages -- and checks that saving, autosave and share links work.
import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { check, crashed, exitCode } from "./check.mjs";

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
  await check("loads from a sub-path with no server", async () => (await page.title()) === "Symmetrical Waffle");
  await check("no sign-in UI in the static flavour", async () => (await page.getByRole("button", { name: "Sign in" }).count()) === 0);
  await check("offers saving in the browser", async () => (await page.getByRole("button", { name: /Save in Browser/ }).count()) === 1);
  await check("never calls an API", apiCalls.length === 0);

  // Autosave: edit, reload, the work is back and still marked unsaved.
  await page.locator(".project-title-input").fill("Static Plate");
  await page.locator(".params-panel textarea").fill("width = 150\nheight = 60\nhole_d = 8\nhole_margin = 15\n");
  await page.waitForTimeout(900); // autosave debounce
  await page.reload();
  await page.waitForSelector("canvas");
  await check(
    "autosave restores the title after a reload",
    async () => (await page.locator(".project-title-input").inputValue()) === "Static Plate",
  );
  await check("autosave restores the params", async () => /width = 150/.test(await page.locator(".params-panel textarea").inputValue()));
  await check("restored work is still marked unsaved", async () => (await page.locator(".unsaved-dot").count()) === 1);

  // Save in the browser; after that a reload needs no autosave and the project is listed.
  await page.getByRole("button", { name: /Save in Browser/ }).click();
  await page.getByRole("button", { name: /Update Saved Copy/ }).waitFor();
  await check("saving clears the unsaved mark", async () => (await page.locator(".unsaved-dot").count()) === 0);
  await page.reload();
  await page.waitForSelector("canvas");
  await check(
    "after saving, a reload starts from the sample again (autosave cleared)",
    async () => (await page.locator(".project-title-input").inputValue()) === "L-Bracket Plate",
  );
  await page
    .getByRole("button", { name: /Projects/ })
    .first()
    .click();
  await page.waitForSelector(".project-list li");
  await check("the saved project is listed", async () => /Static Plate/.test(await page.locator(".project-list").innerText()));
  await page.locator(".project-list-main").first().click();
  await page.waitForFunction(() => document.querySelector(".project-title-input")?.value === "Static Plate");
  await check("opening it restores the params", async () => /width = 150/.test(await page.locator(".params-panel textarea").inputValue()));

  // Share link carries the drawing; a different browser profile (fresh context) opens it.
  await page.getByRole("button", { name: "Share link" }).click();
  await page.getByRole("button", { name: "Link copied!" }).waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await check("share link is a snapshot link on the same path", link.startsWith(base + "#/s/"));
  const other = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
  const otherProblems = [];
  other.on("console", (m) => {
    if (["error", "warning"].includes(m.type())) otherProblems.push(m.text());
  });
  await other.goto(link);
  await other.waitForFunction(() => document.querySelector(".project-title-input")?.value === "Static Plate");
  await check("another browser opens the shared drawing with its params", async () =>
    /width = 150/.test(await other.locator(".params-panel textarea").inputValue()),
  );
  await check(
    "the opened copy is not marked unsaved and not bound to the sender's saved copy",
    async () =>
      (await other.locator(".unsaved-dot").count()) === 0 && (await other.getByRole("button", { name: /Save in Browser/ }).count()) === 1,
  );

  // A damaged link says so.
  const bad = await (await browser.newContext()).newPage();
  await bad.goto(base + "#/s/AAAA");
  await bad.locator(".issues-panel").waitFor();
  await check("a damaged link shows an inline error", async () =>
    /damaged|incomplete/.test(await bad.locator(".issues-panel").innerText()),
  );

  // Editing regressions, each in a fresh profile. World coordinates; the default view is centred on (60, 40) at 4 px/mm.
  const openFresh = async (init) => {
    const p = await (await browser.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
    p.on("dialog", (d) => d.accept());
    p.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
    if (init) await p.addInitScript(init);
    await p.goto(base);
    // Clicks are aimed by the canvas's size, which is measured only after the first render.
    await p.waitForFunction(() => {
      const canvas = document.querySelector("canvas");
      return canvas && Math.abs(parseFloat(canvas.style.width) - canvas.parentElement.clientWidth) < 1;
    });
    return p;
  };
  const clickAt = async (p, x, y) => {
    const box = await p.locator("canvas").boundingBox();
    await p.mouse.click(box.x + box.width / 2 + (x - 60) * 4, box.y + box.height / 2 - (y - 40) * 4);
  };
  const HOLE1 = [19, 15];
  const HOLE2 = [109, 15];
  const radius = (p) => p.locator(".property-panel label", { hasText: "radius" }).locator("input");
  /** Before checking that something did *not* happen: gives it the time to. */
  const settle = (p) => p.waitForTimeout(300);
  const unsaved = async (p) => (await p.locator(".unsaved-dot").count()) === 1;

  const fields = await openFresh();
  await clickAt(fields, ...HOLE1);
  await radius(fields).focus();
  await fields.locator(".params-panel textarea").focus();
  await settle(fields);
  await check("visiting a field without changing it is not an edit", async () => !(await unsaved(fields)));
  await radius(fields).fill("=hole_d");
  await clickAt(fields, ...HOLE2);
  await check("a half-typed value does not leak into the next entity", async () => (await radius(fields).inputValue()) === "=hole_d / 2");
  await clickAt(fields, 23, 15); // hole1 again: its radius is now 8
  await check("...it is committed to the entity it was typed for", async () => (await radius(fields).inputValue()) === "=hole_d");
  await radius(fields).fill("=hole_d / 4");
  await clickAt(fields, 60, 60); // empty space
  await clickAt(fields, 17, 15);
  await check("clicking empty space commits the value too", async () => (await radius(fields).inputValue()) === "=hole_d / 4");

  const keys = await openFresh();
  await clickAt(keys, ...HOLE1);
  await keys.getByRole("button", { name: /Print/ }).click();
  await keys.locator("[data-sheet]").first().click();
  await keys.keyboard.press("Delete");
  await settle(keys);
  await check("Delete does nothing behind a dialog", async () => !(await unsaved(keys)));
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
  await check("switching tools finishes a polyline", async () => /polyline/i.test(await keys.locator(".property-panel h3").innerText()));

  // Dimension tools, on the sample plate: 120 x 80 with holes of 8 mm.
  const dims = await openFresh();
  const dimensionAt = async (x, y) => {
    await dims.keyboard.press("s");
    await clickAt(dims, x, y);
    return (await dims.locator(".property-panel").innerText()).replace(/\s+/g, " ");
  };
  await dims.keyboard.press("F3"); // picking points works with object snap off
  await dims.keyboard.press("t");
  await clickAt(dims, 15, 15);
  await clickAt(dims, 60, 60); // no point here: ignored
  await clickAt(dims, 105, 15);
  await clickAt(dims, 60, 30);
  await check("a distance dimension measures between two points", async () =>
    /value = 90 Target: distance hole1.center to hole2.center/.test(await dimensionAt(50, 30)),
  );
  await dims.keyboard.press("o");
  await clickAt(dims, ...HOLE2);
  await clickAt(dims, 105, 25); // 6 mm outside the hole; the leader runs at 45 degrees
  await check("a diameter dimension measures a circle", async () =>
    /value = \u23008 Target: diameter of hole2/.test(await dimensionAt(109.9, 19.9)),
  );
  await dims.keyboard.press("a");
  for (const p of [
    [30, 50],
    [40, 50],
    [30, 60],
  ])
    await clickAt(dims, ...p);
  await dims.keyboard.press("g");
  await clickAt(dims, 37.07, 57.07);
  await clickAt(dims, 45, 50);
  await check("an angle dimension measures an arc", async () =>
    /value = 90° Target: included angle of arc/.test(await dimensionAt(40.6, 60.6)),
  );
  await dims.keyboard.press("l");
  for (const p of [
    [70, 50],
    [90, 50],
    [70, 50],
    [90, 70],
  ])
    await clickAt(dims, ...p);
  await dims.keyboard.press("g");
  await clickAt(dims, 85, 50);
  await clickAt(dims, 85, 65);
  await clickAt(dims, 79.24, 53.83); // 10 mm from the corner, at 22.5 degrees
  await check("the same tool measures the angle between two lines", async () =>
    /value = 45° Target: angle between line\S* and line/.test(await dimensionAt(79.24, 53.83)),
  );
  await dims.locator(".params-panel textarea").fill("width = 100\nheight = 80\nhole_d = 8\nhole_margin = 15");
  await clickAt(dims, 60, 70); // empty space: leaves the field
  await check("dimensions follow the parameters", async () => /value = 70/.test(await dimensionAt(50, 30)));

  // Undo and redo.
  const undoing = await openFresh();
  const button = (name) => undoing.getByRole("button", { name, exact: true });
  const corner = () => undoing.locator(".property-panel label", { hasText: "corner.x" }).locator("input").inputValue();
  await clickAt(undoing, 60, 0); // the plate's edge
  const canvasBox = await undoing.locator("canvas").boundingBox();
  const screen = (x, y) => [canvasBox.x + canvasBox.width / 2 + (x - 60) * 4, canvasBox.y + canvasBox.height / 2 - (y - 40) * 4];
  await undoing.mouse.move(...screen(0, 0));
  await undoing.mouse.down();
  await undoing.mouse.move(...screen(-20, -10), { steps: 8 });
  await undoing.mouse.up();
  await check("dragging moves the corner", async () => (await corner()) === "-20");
  await undoing.keyboard.press("Control+z");
  await check("one undo takes back a whole drag", async () => (await corner()) === "0" && !(await unsaved(undoing)));
  await check("there is nothing more to undo", async () => button("Undo").isDisabled());
  await undoing.keyboard.press("Control+Shift+z");
  await check("redo brings it back", async () => (await corner()) === "-20" && (await button("Redo").isDisabled()));
  await button("Undo").click();
  await clickAt(undoing, ...HOLE1);
  await radius(undoing).fill("=hole_d");
  await undoing.keyboard.press("Control+z");
  await check("undo in a field takes back the typing", async () => (await radius(undoing).inputValue()) === "=hole_d / 2");
  await clickAt(undoing, 60, 60); // empty space: leaves the field
  await undoing.keyboard.press("p");
  await radius(undoing).waitFor({ state: "detached" });
  for (const p of [
    [20, 60],
    [50, 60],
    [50, 50],
  ])
    await clickAt(undoing, ...p);
  await undoing.keyboard.press("Control+z");
  await undoing.keyboard.press("Enter");
  await undoing.keyboard.press("s");
  await clickAt(undoing, 35, 60);
  await check(
    "undo while drawing takes back the last click",
    async () => (await undoing.locator(".property-panel legend").allInnerTexts()).join().toLowerCase() === "segment 1",
  );

  // Dialogs.
  await button("About / Help").click();
  await check("a dialog takes the focus", async () => undoing.evaluate(() => document.activeElement.closest("dialog") !== null));
  await undoing.keyboard.press("Control+z");
  await undoing.keyboard.press("Escape");
  await check("Esc closes it and gives the focus back", async () =>
    undoing.evaluate(() => !document.querySelector("dialog") && document.activeElement.classList.contains("help-btn")),
  );
  await check("undo does nothing behind a dialog", async () => (await undoing.locator(".property-panel legend").count()) === 1);
  await button("About / Help").click();
  await undoing.locator("dialog h2").click();
  await settle(undoing);
  await check("a click inside a dialog leaves it open", async () => (await undoing.locator("dialog").count()) === 1);
  await undoing.mouse.click(5, 5);
  await check("a click outside closes it", async () => (await undoing.locator("dialog").count()) === 0);

  // Side panels.
  await undoing.getByRole("button", { name: "Hide Parameters" }).click();
  await check("a collapsed panel leaves its room to the canvas", async () => (await undoing.locator("canvas").boundingBox()).x < 40);
  await undoing.reload();
  await check(
    "...and stays collapsed after a reload",
    async () => (await undoing.getByRole("button", { name: "Show Parameters" }).count()) === 1,
  );
  await undoing.getByRole("button", { name: "Show Parameters" }).click();
  await check("...until it is opened again", async () => undoing.locator(".params-panel textarea").isVisible());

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
  await check("Save from the menu includes the field being edited", async () =>
    (await desktop.evaluate(() => window.savedText)).includes('"radius": "=hole_d"'),
  );

  // Share links and unsaved work.
  const sharer = await openFresh();
  await sharer.locator(".project-title-input").fill("My work");
  await sharer.waitForTimeout(900);
  await sharer.goto("about:blank");
  await sharer.goto(link);
  await sharer.waitForFunction(() => document.querySelector(".project-title-input")?.value === "Static Plate");
  await check("a link that is only viewed stays in the address bar", sharer.url() === link);
  await sharer.locator(".project-title-input").fill("Shared edit");
  await sharer.waitForTimeout(900);
  await sharer.reload();
  await sharer.waitForSelector("canvas");
  await check(
    "a reload keeps changes to a shared drawing",
    async () => (await sharer.locator(".project-title-input").inputValue()) === "Shared edit",
  );
  await sharer.getByRole("button", { name: "Restore" }).click();
  await check(
    "work from before the link can be restored",
    async () =>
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
  await check("a broken reference is listed as an issue", async () =>
    /Invalid point reference/.test(await files.locator(".issues-panel").innerText()),
  );
  const refusal = files.waitForEvent("dialog");
  await openFile({ entities: [null], dimensions: [] });
  await check("a damaged file is refused with a message", async () => /damaged/.test((await refusal).message()));
  await check("...and the editor is still there", async () => (await files.locator("canvas").count()) === 1);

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
  await check("a crash shows a message and lets the work be saved", rescued.suggestedFilename() === "recovered.wafflecad.json");

  await check("no console errors/warnings", problems.length === 0 && otherProblems.length === 0);
  if (problems.length || otherProblems.length) console.log(problems, otherProblems);
  if (process.env.E2E_SCREENSHOT_DIR) await page.screenshot({ path: path.join(process.env.E2E_SCREENSHOT_DIR, "pages.png") });
} catch (err) {
  crashed(err);
} finally {
  await browser?.close();
  server.close();
}
process.exit(exitCode());
