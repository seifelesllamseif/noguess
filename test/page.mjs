// Opens the built page in Chrome, with a stand-in for Claude: it can be read and used by everyone, from the keyboard and on
// a small phone too, nothing jumps, and nothing someone wrote gets lost. `pnpm page` builds it first.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright-core";

const temp = mkdtempSync(join(tmpdir(), "noguess-page-")), root = join(import.meta.dirname, "..");
const axe = join(root, "node_modules/axe-core/axe.min.js");

// Answers in the shape each prompt asks for. SLOWLY in the words keeps it at work, BREAK makes it fail.
writeFileSync(join(temp, "claude"), `#!/usr/bin/env node
const said = require("node:fs").readFileSync(0, "utf8"), url = "https://one.example/a";
if (said.includes("BREAK")) { console.error("Error: not logged in"); process.exit(1); }
const raw = {
  name: "Lending in one building", title: "Only tools", change: "It starts with tools only.", text: "Neighbours in one building lend each other tools, and nothing else.",
  points: [{ part: "what", text: "One list of tools for a building.", basis: "guess" }, { part: "who", text: "People who live in one building.", basis: "guess" }], next: ["Ask five neighbours what they last borrowed."],
  questions: [["Who holds the list?", ["The landlord", "A neighbour"]], ["What may it cost?", ["Nothing", "A little"]]].map(([q, options]) => ({ q, options })),
  directions: ["A cupboard for all", "Ask, never list"].map((title) => ({ title, change: "The building owns the tools.", cost: "Somebody has to look after them.", text: "The rest stays as it is." })),
  others: [{ name: "Lendly", text: "Lends tools between neighbours.", url }], support: [], against: [], gap: "", answers: [],
};
setTimeout(() => console.log([{ type: "user", message: { content: [{ type: "tool_result", content: url }] } }, { type: "result", result: JSON.stringify(raw) }].map((e) => JSON.stringify(e)).join("\\n")), said.includes("SLOWLY") ? 60000 : 300);
`, { mode: 0o755 });

const said = "Neighbours in one building lend each other the things they use once a year, like a drill or a ladder.";
/** An idea with something in every place there is. */
function idea(id, name = "Lending in one building") {
  const point = (part, basis, text, url) => ({ part, basis, text, ...(url && { url }) }), url = "https://one.example/a", at = new Date().toISOString();
  const sheet = { next: ["Ask five neighbours what they last borrowed."], points: [
    point("problem", "said", "People buy a drill and use it once a year."), point("what", "said", "An app where neighbours lend each other things."),
    point("instead", "found", "They ask in the chat of the building.", url), point("why", "guess", "Asking is quicker, and less awkward."), point("why", "said", "It is free.")] };
  const grown = (id, parent, title) => ({ id, parent, at, title, change: "It starts with tools only.", text: `${said} It starts with tools only.`, words: [{ said: "only tools" }], sheet });
  writeFileSync(join(temp, `${id}.json`), JSON.stringify({ id, name, state: "shaping", current: 1, open: [{ q: "Who pays when it breaks?", how: "look up" }, { q: "What does it earn?", how: "later" }], versions: [
    { id: 1, parent: null, at, title: "First thought", change: "", text: said, words: [{ said }, { asked: "Is this right?", said: "It is free." }], sheet,
      questions: [{ q: "Who holds the list?", options: ["The landlord", "A neighbour"] }, { q: "What may it cost?", options: ["Nothing", "A little"] }],
      directions: [...["A cupboard for the building", "Ask, never list"].map((title) => ({ title, change: "The building owns the tools, and lends them.", cost: "Somebody has to look after them.", text: `${said} The building buys them once, and everyone who lives there can take one out with a code. Nobody has to remember who has what.`, parts: ["what", "risk"] })),
        { title: "The card covers damage", change: "Whoever breaks a thing pays for it with their card.", cost: "Nobody without a card can take part.", text: "What breaks is paid for." }],
      research: { at, others: [{ name: "Lendly", text: "Lends tools between neighbours.", url }], support: [{ text: "Most drills run for minutes.", url }], against: [{ text: "Few come back clean.", url }], gap: "Nobody does it for one building.", answers: [] } },
    grown(2, 1, "Only tools"), grown(3, 2, "With a deposit"), grown(4, 1, "The landlord runs it")] }));
}

const port = await new Promise((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const server = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port)], { cwd: root, env: { ...process.env, IDEAS_DIR: temp, CLAUDE_BIN: join(temp, "claude") }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ok, no) => { server.once("exit", () => no(new Error("the page did not start: is it built?"))); server.stdout.on("data", (d) => /Ready/.test(d) && ok()); });
const browser = await chromium.launch({ channel: "chrome" });
/** Whatever happens, nothing of it goes on. */
function end(code) {
  server.removeAllListeners("exit");
  server.kill();
  rmSync(temp, { recursive: true, force: true });
  process.exit(code);
}
process.on("uncaughtException", (e) => { console.log(`FAILED  ${e.message}`); end(1); });

/** Nothing moves any more. What is new in a text stays marked for some seconds, and a list fades with the scrolling: neither is waited for. */
const still = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.timeline !== document.timeline || a.effect.target.matches(".fresh") || a.effect.getComputedTiming().endTime === Infinity));
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" }).first();
const loads = new Map();

/** An idea of its own for each check, open on a page. */
async function open(id, options) {
  if (id) idea(id);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...options });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => { e.message = `the page of ${id || "no idea"} broke: ${e.message}`; throw e; });
  await page.goto(`http://127.0.0.1:${port}/${id ? "#" + id : ""}`);
  await page.locator("aside").waitFor();
  await still(page);
  loads.set(page, 0);
  page.on("load", () => loads.set(page, loads.get(page) + 1));
  return page;
}

/** What someone who does not see well, or has no mouse, could not read or use here. */
async function clean(page, screen, part) {
  // Whatever can be pressed says so under the pointer, and no words are joined by a dot or a dash.
  const plain = await page.evaluate((part) => {
    const at = part ? document.querySelector(part) : document.body, seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const press = "button:enabled, a[href], summary, label:has(:enabled), [role=menuitem], [role=menuitemradio], [role=option], [role=tab], [role=switch], [role=radio], [onclick]";
    return [...at.querySelectorAll(press)].filter((e) => seen(e) && !e.closest("[inert]") && !e.matches("[aria-disabled=true], [data-disabled]") && getComputedStyle(e).cursor !== "pointer").map((e) => `no pointer: ${e.outerHTML.slice(0, 160)}`)
      .concat(at.innerText.split("\n").filter((line) => /·|\s[-–—]\s/.test(line)));
  }, part);
  assert.deepEqual(plain, [], screen);
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: axe });
  const run = (glass) => page.evaluate(async ([part, glass]) => {
    const html = document.documentElement, had = html.hasAttribute("data-glass");
    html.toggleAttribute("data-glass", glass);
    // Through glass it cannot see what is behind the words: those are looked at without it too.
    const found = await axe.run({ include: [part ?? "html"], exclude: ["[data-base-ui-portal]:has([data-slot=tooltip-content])"] }, { runOnly: glass ? ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] : { type: "rule", values: ["color-contrast"] } });
    html.toggleAttribute("data-glass", had);
    return found.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`));
  }, [part, glass]);
  assert.deepEqual([...await run(true), ...await run(false)], [], screen);
}

/** Axe cannot see what is behind the words on glass, so that is measured: each word against the lightest and the darkest of what a picture without the words shows there. */
async function readable(page, screen) {
  const words = await page.evaluate(() => {
    const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
    const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true }), rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement;
      if (!n.data.trim() || e.closest("script, style, .sr-only, .shimmer, :disabled, [inert], [aria-hidden=true]") || !e.checkVisibility({ opacityProperty: true })) continue;
      range.selectNodeContents(n);
      const style = getComputedStyle(e), size = parseFloat(style.fontSize);
      let light = 1;
      for (let up = e; up; up = up.parentElement) light *= getComputedStyle(up).opacity;
      for (const { left, top, width, height } of range.getClientRects()) {
        // All of it is seen: nothing lies over it, and what it scrolls in does not cut it.
        const seen = [[1, 1], [width / 2, height / 2], [width - 1, height - 1]].every(([x, y]) => { const on = document.elementFromPoint(left + x, top + y); return on && (e.contains(on) || on.contains(e)); });
        if (width > 2 && seen) out.push({ text: n.data.trim().slice(0, 40), color: rgba(style.color), light, at: [left, top, width, height], least: size >= 24 || (size >= 18.66 && style.fontWeight >= 700) ? 3 : 4.5 });
      }
    }
    return out;
  });
  const calm = await page.addStyleTag({ content: "* { transition: none !important }" }), hide = await page.addStyleTag({ content: "*, *::placeholder { color: transparent !important; caret-color: transparent !important } svg { visibility: hidden !important }" });
  const picture = (await page.screenshot()).toString("base64");
  await hide.evaluate((e) => { e.remove(); document.querySelectorAll("*").forEach((e) => getComputedStyle(e).color); });
  await calm.evaluate((e) => e.remove());
  const dim = await page.evaluate(async ([words, picture]) => {
    const image = await createImageBitmap(await (await fetch("data:image/png;base64," + picture)).blob()), ctx = new OffscreenCanvas(image.width, image.height).getContext("2d", { willReadFrequently: true }), k = image.width / innerWidth;
    ctx.drawImage(image, 0, 0);
    const part = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4, bright = ([r, g, b]) => 0.2126 * part(r) + 0.7152 * part(g) + 0.0722 * part(b);
    return words.flatMap(({ text, color, light, at, least }) => {
      const { data } = ctx.getImageData(...at.map((n) => Math.round(n * k))), all = [];
      for (let i = 0; i < data.length; i += 4) all.push([data[i], data[i + 1], data[i + 2]]);
      all.sort((a, b) => bright(a) - bright(b));
      // Not the very first and last: a line of a pixel under a letter is no background.
      const ratio = Math.min(...[0.02, 0.98].map((q) => { const back = all[Math.floor(q * (all.length - 1))], alpha = (color[3] / 255) * light, [a, b] = [bright(back), bright(back.map((c, i) => color[i] * alpha + c * (1 - alpha)))]; return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }));
      return ratio < least ? [`${ratio.toFixed(2)} "${text}"`] : [];
    });
  }, [words, picture]);
  assert.deepEqual(dim, [], screen);
}

/** Nothing hangs out of the window or is cut off by what it is in, and the page never moves sideways. */
async function fits(page, screen) {
  const out = await page.evaluate(() => {
    const panels = [...document.querySelectorAll("aside, main ~ header, section[aria-label], [role=dialog], [role=menu]")].filter((e) => !e.closest("[inert]") && e.checkVisibility({ opacityProperty: true }));
    const outside = ({ left, top, right, bottom }) => left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
    const cut = (e) => { const { overflowX, textOverflow } = getComputedStyle(e); return e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(overflowX) && textOverflow !== "ellipsis" && !e.closest("svg, [inert]"); };
    return [...(document.documentElement.scrollWidth > innerWidth ? ["the page moves sideways"] : []), ...panels.filter((e) => outside(e.getBoundingClientRect())).map((e) => `out of the window: ${e.outerHTML.slice(0, 140)}`),
      ...panels.flatMap((e) => [e, ...e.querySelectorAll("*")]).filter(cut).map((e) => `cut off: ${e.outerHTML.slice(0, 140)}`)];
  });
  assert.deepEqual(out, [], screen);
}

const TOOLS = "section[aria-label=Tools]"; // the map behind them is looked at on its own, and is partly covered here
/** Every screen there is, in four walks at the same time, each through an idea of its own. */
async function screens(name, options) {
  const phone = options.viewport?.width < 640, wrong = [];
  const walk = async (id, go) => {
    const page = await open(id, { reducedMotion: "reduce", ...options });
    const look = async (screen, part) => { await sleep(150); await still(page); for (const check of [readable, clean, fits]) await check(page, screen, part).catch((e) => wrong.push(`${screen}: ${e.actual?.join("\n    ") ?? e.message}`)); if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, `${name}-${screen.replaceAll(" ", "-")}.png`) }); };
    const press = async (what) => { await button(page, what).click(); await sleep(250); }, away = async () => { await page.keyboard.press("Escape"); await sleep(250); };
    await go({ page, look, press, away, side: async () => { if (phone) await press("Show the sidebar"); } });
  };
  const idea = async ({ page, look, press, away }) => {
    await look("an idea");
    const way = button(page, "More about A cupboard for the building");
    await way.focus(); await page.keyboard.press("Enter"); await look("a direction turned over"); await page.keyboard.press("Enter"); await page.keyboard.press("Shift+Digit2");
    for (const part of ["Why they would switch", "What must be true"]) await press(part), await look(part);
    await away();
    await press("Change it"); await look("change it", TOOLS); await away(); await away();
    await press(/^Ask me/); await look("a question", TOOLS);
    await press("I don’t know"); await look("not known", TOOLS); await press("The landlord"); await sleep(300); await press("Something else"); await look("own words", TOOLS);
  };
  const work = async ({ page, look, press, away, side }) => {
    const change = async (words) => { await press("Change it"); await page.getByLabel("What would you change?").fill(words); await page.keyboard.press("Enter"); await sleep(300); };
    await change("SLOWLY"); await look("a version on its way"); await press("Stop");
    await change("BREAK"); await page.getByRole("alert").or(page.getByText("not logged in")).first().waitFor(); await look("it did not work", TOOLS); await press("Close");
    await change("Tools only."); await button(page, "Stop").waitFor({ state: "detached" }); await look("a new version");
    await press("Web"); await page.getByText("found on the web").waitFor(); await look("found on the web", TOOLS); await press("Close");
    await press("Build it"); await look("build it"); await page.getByLabel("Folder of the project").fill(join(temp, `built-${name}`)); await press("Hand over"); await page.getByText("The map is in").waitFor(); await look("handed over"); await away();
    await side(); await press("New idea"); await look("a new idea");
  };
  const read = async ({ page, look, press }) => {
    await press("Open");
    for (const tab of await page.getByRole("tab").all()) { await tab.click(); await sleep(250); await look(`tab ${(await tab.innerText()).replace(/\s*\d+$/, "")}`); }
    await button(page, "Version 1, show another").click(); await page.getByRole("menu").waitFor(); await look("the versions menu", "[role=menu]");
  };
  const bars = async ({ page, look, press, away, side }) => {
    await side(); await look("the sidebar");
    await press("Settings"); await page.getByRole("radio", { name: "Sound", exact: true }).click(); await sleep(350); await look("settings", "[role=dialog]"); await away();
    await press("Help"); await look("help", "[role=dialog]"); await page.getByRole("tab", { name: "Keys" }).click(); await sleep(400); await look("keys", "[role=dialog]"); await away();
    await press("Search"); await look("search"); await page.keyboard.type("zzz"); await look("nothing found"); await away();
    if (phone) await press("Hide the sidebar");
    await press(/mark it as something else/); await page.getByRole("menu").waitFor(); await look("the states menu", "[role=menu]"); await away();
    if (!phone) { await press(/^Zoom/); await look("the zoom menu", "[role=menu]"); await away(); }
  };
  await Promise.all(Object.entries({ idea, work, read, bars }).map(([which, go]) => walk(`${name}-${which}`, go)));
  assert.ok(!wrong.length, wrong.join("\n  "));
}

/** Every key that is pressed goes somewhere one can see, and what was opened gives the focus back. */
async function keyboard() {
  const page = await open("keyboard"), seen = new Set();
  for (let on = true; on;) {
    await page.keyboard.press("Tab");
    const look = () => page.evaluate(() => {
      const e = document.activeElement, r = e.getBoundingClientRect(), name = e.getAttribute("aria-label") ?? e.innerText.replace(/\s+/g, " ");
      const over = [[r.left + 4, r.top + 4], [r.right - 4, r.bottom - 4]].map(([x, y]) => document.elementFromPoint(x, y)).filter((o) => !e.contains(o) && !o?.contains(e)).map((o) => o?.outerHTML.slice(0, 80) ?? "outside");
      return { name, over, on: e !== document.body, ring: e === document.body || getComputedStyle(e).boxShadow !== "none" || getComputedStyle(e.closest(".node") ?? e).boxShadow !== "none" };
    });
    let at = await look();
    for (let n = 0; n < 20 && (at.over.length || !at.ring); n++) { await sleep(60); at = await look(); }
    assert.ok(!at.over.length && at.ring, `the focus is hidden on ${JSON.stringify(at)}`);
    seen.add(at.name);
    ({ on } = at);
  }
  for (const name of ["Change it", "Ask me 2", "Directions", "Web", "Build it", "Open", "Compare", "Search", "Settings", "Help", "New idea", "Go this way", "More about Ask, never list", "Version 2 Only tools", "Why they would switch"]) assert.ok(seen.has(name), `Tab does not reach ${name}: ${[...seen]}`);
  for (const name of ["Open", "Build it", "Search", "Settings", "Help", "Compare"]) {
    await button(page, name).focus();
    await page.keyboard.press("Enter");
    const dialog = page.locator("[role=dialog]");
    await dialog.waitFor();
    await page.waitForFunction(() => document.querySelector("[role=dialog]").contains(document.activeElement)).catch(() => assert.fail(`${name} leaves the focus behind`));
    await sleep(250);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.innerText), name, "what was opened gives the focus back");
  }
  await button(page, "Change it").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Only ladders");
  await page.keyboard.press("Escape");
  await page.getByLabel("What would you change?").waitFor({ state: "detached" });
}

/** The old and the new just after `el` was pressed: how much one sees of each. All goes fifty times slower, or a slow computer sees only the end. */
async function between(page, cdp, el, next) {
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
  const seen = await el.evaluate(async (el, next) => {
    el.click();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const light = (e) => { if (!e?.checkVisibility()) return 0; let l = 1; for (; e; e = e.parentElement) l *= getComputedStyle(e).opacity; return l; };
    const old = [...document.querySelectorAll(".leaving")];
    return [old.length ? Math.min(...old.map(light)) : light(document.querySelector("[data-slot=tabs-content][hidden]")), light([...document.querySelectorAll(next)].find((e) => !e.closest(".leaving")))];
  }, next);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await still(page);
  return seen;
}

/** What was read fades out before the next one fades in. */
async function fading() {
  const page = await open("fading"), cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  const fades = async (what, el, next) => { const [was, is] = await between(page, cdp, el, next); assert.ok(was > 0 && is < 1, `${what}: the old at ${was}, the new at ${is}`); };
  const tabs = async (where) => {
    const all = page.getByRole("tab"), many = await all.count();
    assert.ok(many > 1, where);
    for (let i = many - 1; i >= 0; i--) if (await all.nth(i).getAttribute("aria-selected") !== "true") await fades(`${where}, tab ${i + 1}`, all.nth(i), "[data-slot=tabs-content]:not([hidden])");
  };
  await fades("a part", button(page, "Why they would switch"), "[data-size=open1] h2");
  await fades("back to the text", button(page, "Close"), "[data-size=open1] h2");
  await button(page, "Help").click();
  await sleep(300);
  await tabs("help");
  await page.keyboard.press("Escape");
  await button(page, "Open").click();
  await sleep(300);
  await tabs("an idea");
  await fades("the next version", button(page, "Newer version"), "[role=dialog] [data-slot=tabs-content]");
  await page.keyboard.press("Escape");
}

/** What someone wrote is theirs until it was used: it lives through a failure, a stop and a new page. */
async function kept() {
  const page = await open("kept"), field = page.locator("#above > :not(.leaving)").getByLabel("What would you change?");
  const change = async (words) => { if (!await field.count()) await button(page, "Change it").click(); if (words) await field.fill(words); };
  await change("BREAK it");
  await page.keyboard.press("Enter");
  await page.getByText("not logged in").waitFor();
  await change();
  assert.equal(await field.inputValue(), "BREAK it");
  await change("SLOWLY");
  await page.keyboard.press("Enter");
  await button(page, "Stop").click();
  await button(page, "Change it").waitFor();
  assert.equal(loads.get(page), 0, "the page never loads anew");
  await page.reload();
  await change();
  assert.equal(await field.inputValue(), "SLOWLY");
  await change("Tools only.");
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 5, Only tools" }).waitFor();
  await change();
  assert.equal(await field.inputValue(), "", "what was used is gone");
  await page.keyboard.press("Escape");
  // An answer that was picked too.
  await button(page, "Back to the version before").click();
  await button(page, /^Ask me/).click();
  await sleep(350);
  await page.keyboard.press("1");
  await page.getByText("What may it cost?").waitFor();
  await page.reload();
  await button(page, /^Ask me/).click();
  await page.getByText("What may it cost?").waitFor();
  await sleep(350);
  await page.keyboard.press("2");
  await page.getByRole("group", { name: "Version 6, Only tools" }).waitFor();
  const { versions } = JSON.parse(readFileSync(join(temp, "kept.json"), "utf8"));
  assert.deepEqual(versions.at(-1).words.slice(-2), [{ asked: "Who holds the list?", said: "The landlord" }, { asked: "What may it cost?", said: "A little" }]);
}

/** Versions branch, and every way back to one goes there; what is on the screen stays where it was. */
async function going() {
  for (let i = 0; i < 12; i++) idea(`going-${i}`);
  const page = await open("going"), at = (id) => page.locator(`[id='n:${id}'][role=group]`).waitFor(), tree = page.locator("aside nav[aria-label=Versions] svg path");
  assert.equal(await tree.count(), 3, "a line from each version to the one it grew out of");
  await page.keyboard.press("Shift+Digit1");
  await still(page);
  await page.locator("[id='n:2']").getByRole("button").click();
  await at(2);
  await page.keyboard.press("ControlOrMeta+z"); await at(1);
  await page.keyboard.press("ControlOrMeta+Shift+z"); await at(2);
  await still(page);
  // The browser's own search scrolls the map, and what it found is pressed at once: where that goes counts.
  assert.ok(await page.locator("[id='n:4'] [data-small]").evaluate((e) => { const map = e.closest("main"); map.scrollLeft = 90; const had = map.scrollLeft; e.click(); return had; }), "there was nothing to scroll");
  await at(4);
  await still(page);
  const inside = await page.locator("[id='n:4']").evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= document.querySelector("aside").getBoundingClientRect().right && r.right <= innerWidth && r.top >= 64 && r.bottom <= innerHeight - 72; });
  assert.ok(inside, "the version is not where the map went");
  const row = (name) => page.locator("aside nav[aria-label=Versions]").getByRole("button", { name }).click();
  await row(/With a deposit/); await at(3);
  await row(/The landlord runs it/); await at(4);
  // A list fades only where it goes on.
  const ends = (top) => page.locator("aside nav[aria-label=Ideas] .goes-on").evaluate(async (e, top) => { e.scrollTop = top; for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); return ["--above", "--under"].map((name) => parseFloat(getComputedStyle(e).getPropertyValue(name)) > 0); }, top);
  assert.deepEqual([await ends(0), await ends(1e6)], [[false, true], [true, false]]);
  const toggle = button(page, /^(Hide|Show) the sidebar$/), stood = await toggle.boundingBox();
  await page.keyboard.press("ControlOrMeta+b");
  await button(page, "Show the sidebar").waitFor();
  await still(page);
  assert.deepEqual(await toggle.boundingBox(), stood);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("deposit");
  await page.keyboard.press("Enter");
  await at(3);
  await still(page);
  // A drag moves the map and opens nothing.
  const { x, y } = await page.locator("[id='n:3']").boundingBox();
  await page.mouse.move(x + 500, y + 20);
  await page.mouse.down();
  await page.mouse.move(x + 560, y + 60, { steps: 4 });
  await page.mouse.up();
  const now = await page.locator("[id='n:3']").boundingBox();
  assert.deepEqual([now.x - x, now.y - y].map(Math.round), [60, 40]);
  assert.equal(await page.getByRole("dialog").count(), 0);
}

/** What a version grew out of shows whole or not at all, however wide the window is, and what does show stands over the middle of the toolbar. */
async function halves() {
  const page = await open("halves", { reducedMotion: "reduce" });
  await button(page, /3\s*With a deposit/).click();
  const seen = async () => {
    await sleep(100);
    await still(page);
    return page.evaluate(() => {
      const [before, card] = ["2", "3"].map((id) => { const e = document.getElementById("n:" + id), { left, right } = e.getBoundingClientRect(); return { shows: e.checkVisibility({ opacityProperty: true }), left, right }; });
      const { left, width } = document.querySelector("section[aria-label=Tools]").getBoundingClientRect();
      return { before, card, middle: left + width / 2, edge: document.querySelector("aside nav") ? document.querySelector("aside").getBoundingClientRect().right : 0 };
    });
  };
  for (const side of ["open", "shut"]) {
    if (side === "shut") await page.keyboard.press("ControlOrMeta+b");
    for (const width of [900, 1100, 1280, 1440, 1728, 2000]) {
      await page.setViewportSize({ width, height: 900 });
      const { before, card, middle, edge } = await seen(), where = `${width} wide with the sidebar ${side}`, { left } = before.shows ? before : card;
      assert.ok(left > edge && card.right < width, `${where}: half of a version is in view, from ${left} to ${card.right}`);
      assert.ok(Math.abs((left + card.right) / 2 - middle) < 2, `${where}: from ${left} to ${card.right} is not over the middle of the toolbar, ${middle}`);
    }
  }
  // Out of the way, it is still there for who comes to it by key.
  await page.setViewportSize({ width: 1280, height: 900 });
  assert.ok(!(await seen()).before.shows);
  await page.keyboard.press("Shift"); // from here on the keyboard is used
  await page.locator("[id='n:2'] [data-small]").focus();
  const { before } = await seen();
  assert.ok(before.shows && before.left > 0, "the focus is on a version one does not see");
}

/** A direction turns over where it hangs, by pointer and by key: all of its back is in view, and what can be pressed is what one sees. */
async function turning() {
  const page = await open("turning", { viewport: { width: 1280, height: 720 } }), way = button(page, "More about A cupboard for the building");
  const seen = async () => {
    await still(page);
    return page.evaluate(() => {
      const tag = document.getElementById("n:way0"), side = tag.querySelector(".side:not([inert])"), go = side.querySelector("button"), r = go.getBoundingClientRect(), t = tag.getBoundingClientRect();
      return { side: side === tag.querySelector(".side") ? "front" : "back", facing: go.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), whole: side.firstElementChild.offsetHeight <= side.clientHeight && t.top >= 64 && t.bottom <= innerHeight - 72 };
    });
  };
  const box = await way.boundingBox(), at = [box.x + 200, box.y + 60], version = page.locator("[id='n:1']"), stood = await version.boundingBox();
  assert.deepEqual(await seen(), { side: "front", facing: true, whole: true });
  await page.mouse.click(...at);
  assert.deepEqual(await seen(), { side: "back", facing: true, whole: true });
  assert.ok(await page.locator("[id='n:way0']").getByText("everyone who lives there").isVisible());
  // What it changes shows in the flower, for as long as the pointer is on it.
  assert.deepEqual(await page.locator(".flower[data-picked] .petal").evaluateAll((all) => all.map((p, i) => p.matches("[data-lit]") && i).filter((i) => i !== false)), [2, 5]);
  await still(page);
  const lit = (all) => all.filter((e) => getComputedStyle(e).color === getComputedStyle(document.body).color).map((e) => e.textContent.replace("\n", " "));
  assert.deepEqual(await page.locator("[id='n:1'] .bloom button").evaluateAll(lit), ["What it is", "What must be true"], "other names are lit too");
  await page.mouse.move(5, 400);
  assert.equal(await page.locator(".flower[data-picked]").count(), 0);
  await way.focus();
  await page.keyboard.press("Enter");
  assert.deepEqual(await seen(), { side: "front", facing: true, whole: true });
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "More about A cupboard for the building", "the focus stays on it");
  assert.deepEqual(await version.boundingBox(), stood, "the view does not go back to where it was");
  await page.mouse.move(...at); await page.mouse.down(); await page.mouse.move(at[0] + 60, at[1] - 20, { steps: 4 }); await page.mouse.up();
  assert.equal((await seen()).side, "front", "a drag turns it over");
  // From the back too it becomes a version, even where the back has less to say than the front.
  await button(page, "More about The card covers damage").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 5, The card covers damage" }).waitFor();
}

/** A direction is taken by pulling its handle to the end of its way, and by nothing less. The map stays where it is. */
async function pulling() {
  const page = await open("pulling", { viewport: { width: 1280, height: 720 } }), tag = page.locator("[id='n:way0']"), version = page.locator("[id='n:1']");
  const seen = async () => ({ pull: await tag.evaluate((e) => +getComputedStyle(e).getPropertyValue("--pull")), cards: await page.locator("main [id^='n:']:not([id^='n:way'])").count(), at: await version.boundingBox() });
  const card = await tag.boundingBox(), handle = await tag.locator(".side:not([inert]) .pull").boundingBox(), { cards, at } = await seen();
  assert.ok(handle.width < card.width / 2, "it takes the whole card before one needs it");
  const far = await tag.evaluate((e) => (e.offsetWidth - 62) * e.getBoundingClientRect().width / e.offsetWidth);
  const pull = async (part) => { const x = handle.x + 14, y = handle.y + 14; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + far * part, y, { steps: 6 }); await sleep(150); };
  await pull(0.7);
  const held = await seen();
  assert.ok(held.pull > 0.55 && held.pull < 0.65, `pulled 0.7 of the way, it is at ${held.pull}`);
  assert.deepEqual(held.at, at, "the map comes along");
  await page.mouse.up();
  await still(page);
  assert.deepEqual(await seen(), { pull: 0, cards, at }, "let go too early, it is not as it was");
  await pull(1.1);
  await page.getByRole("status").getByText("Turning that way").waitFor();
  await page.mouse.up();
  await page.getByRole("group", { name: "Version 5, A cupboard for the building" }).waitFor();
}

/** The petals go from what was known to what is known now, where one can see it. */
async function filling() {
  const page = await open("filling"), cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  const full = (id) => page.locator(`[id='n:${id}'] .bloom .petal .full`).evaluateAll((all) => all.map((e) => +new DOMMatrix(getComputedStyle(e).transform).a.toFixed(2)));
  const had = [1, 0, 1, 1, 0.5, 0, 0.58];
  assert.deepEqual(await full(1), had);
  await button(page, "Why they would switch").click();
  await still(page);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
  await button(page, "That’s right").click();
  await button(page, "Not quite").waitFor({ state: "detached" });
  assert.deepEqual(await full(1), had, "it is full at once");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await still(page);
  assert.deepEqual(await full(1), [1, 0, 1, 1, 1, 0, 0.67]);
  // What was just made still has the petals of the one it grew out of while it opens.
  await button(page, "Change it").click();
  await page.getByLabel("What would you change?").fill("Only tools");
  await page.evaluate(() => { new MutationObserver(() => { if (document.querySelector("[id='n:5'][role=group]")) for (const a of document.getAnimations()) a.pause(); }).observe(document.body, { childList: true, subtree: true, attributes: true }); });
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 5, Only tools" }).waitFor();
  assert.deepEqual(await full(5), [1, 0, 1, 1, 1, 0, 0.67]);
  const waits = await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.matches("[id='n:5'] .bloom .full")).map((a) => a.effect.getTiming().delay));
  assert.ok(waits.length && Math.min(...waits) > 400, `its petals fill before it is open: ${waits}`);
}

/** All stands where it belongs from the first picture on: as the page opens, and as another idea does. */
async function placed() {
  idea("placed-2", "Something else");
  const page = await open("placed"), stands = () => page.evaluate(async () => {
    const at = []; let el;
    while (at.length < 12) { await new Promise(requestAnimationFrame); el = [...document.querySelectorAll("[id='n:1']")].find((e) => !e.closest(".leaving")); if (el) at.push(Math.round(el.getBoundingClientRect().top)); }
    return [...new Set(at)];
  });
  for (const go of [() => page.reload({ waitUntil: "commit" }), () => button(page, "Something else Shaping").click()]) {
    await go();
    const first = await stands();
    await still(page);
    assert.deepEqual(first, [Math.round((await page.locator("[id='n:1']").last().boundingBox()).y)], "it slides to its place");
  }
}

/** What belongs to a text that reads from the right stands on its side: on the card, on a direction and in the panel. */
async function mirrored() {
  const page = await open("mirrored"), file = join(temp, "mirrored.json");
  const sides = async () => {
    await button(page, "Open").click();
    await page.getByRole("tabpanel").waitFor();
    return page.evaluate(() => ["[data-size=open1] h2 + p", "[id='n:way0'] .side", "[role=tabpanel]"].map((at) => getComputedStyle(document.querySelector(at)).direction));
  };
  assert.deepEqual(await sides(), ["ltr", "ltr", "ltr"]);
  writeFileSync(file, readFileSync(file, "utf8").replaceAll(said, "الناس في حارتنا يشترون خبز زيادة كل يوم."));
  await page.reload();
  assert.deepEqual(await sides(), ["rtl", "rtl", "rtl"]);
}

/** No tooltip opens over a card that stands on the toolbar, not even under a pointer that never moved. */
async function quiet() {
  const page = await open("quiet"), tips = () => page.locator("[data-slot=tooltip-content]").count();
  await button(page, "Directions").hover();
  await sleep(700);
  assert.equal(await tips(), 1, "what the toolbar does is not said");
  await button(page, "Web").click();
  await page.getByText("found on the web").waitFor();
  await sleep(700);
  assert.equal(await tips(), 0, "a tooltip lies over what was found");
  await button(page, "Ask me 2").hover();
  await sleep(700);
  assert.equal(await tips(), 0, "a tooltip lies over what was found");
}

const small = (width) => ({ viewport: { width, height: 700 }, hasTouch: true });
const CHECKS = {
  light: () => screens("light", {}), dark: () => screens("dark", { colorScheme: "dark" }),
  phone: () => screens("phone", small(390)), narrow: () => screens("narrow", { ...small(320), colorScheme: "dark" }),
  keyboard, fading, kept, going, halves, quiet, turning, pulling, filling, placed, mirrored,
};
const asked = process.argv.slice(2), failed = [];
await Promise.all(Object.entries(CHECKS).filter(([name]) => !asked.length || asked.includes(name)).map(async ([name, check]) => {
  const since = Date.now();
  try { await check(); console.log(`ok      ${name} (${((Date.now() - since) / 1000).toFixed(1)}s)`); }
  catch (e) { failed.push(name); console.log(`FAILED  ${name}: ${e.message}`); }
}));
await browser.close();
end(failed.length ? 1 : 0);
