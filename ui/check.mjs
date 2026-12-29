// Opens the built page in Chrome, with a stand-in for Claude: it can be read and used by everyone, from the keyboard and on
// a small phone too, nothing jumps, and nothing someone wrote gets lost. It wants the page and the program built first.
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright-core";

const temp = realpathSync(mkdtempSync(join(tmpdir(), "noguess-page-"))), noguess = join(import.meta.dirname, "../target/debug/noguess"), home = join(temp, "home"), bin = join(temp, "bin");
const axe = join(import.meta.dirname, "node_modules/axe-core/axe.min.js");

// Answers as Claude does, in the shape each prompt asks for: its searches first, then the words as they come. SLOWLY in what it is
// told stops it half way, BREAK makes it fail. In another language it says a line with a word before it and each Arabic one as
// bread, and writes down which lines it was asked for.
writeFileSync(join(temp, "claude"), `#!/usr/bin/env node
const { readFileSync, appendFileSync } = require("node:fs"), said = readFileSync(0, "utf8"), shape = process.argv[process.argv.indexOf("--system-prompt") + 1], url = "https://one.example/a";
if (said.includes("BREAK")) { console.error("Error: not logged in"); process.exit(1); }
const into = /^INTO: (.+)/.exec(said)?.[1], lines = into && JSON.parse(said.slice(said.lastIndexOf("<data>") + 6, said.lastIndexOf("</data>")));
if (into) appendFileSync(${JSON.stringify(join(temp, "asked"))}, JSON.stringify([into, ...Object.values(lines)]) + "\\n");
const sheet = { points: [{ part: "what", text: "One list of tools for a building.", basis: "guess" }, { part: "who", text: "People who live in one building.", basis: "guess", ...(said.includes("for everyone in the house") && { quote: "for everyone in the house" }) }], next: ["Ask five neighbours what they last borrowed."] }, name = "Lending in one building";
const raw = shape.includes('"unknown"') ? { lines: [1, 2, 3, 4].map((n) => ({ n, quote: "few of them come back clean", text: "Few come back clean." })) }
  : into ? { lang: into, lines: Object.fromEntries(Object.entries(lines).map(([n, line]) => [n, "There " + line.replace(/\\p{Script=Arabic}+/gu, "bread")])) }
  : shape.includes('"questions"') ? { ...(shape.includes('"points"') && { name, ...sheet }), questions: said.includes("NOTHING TO ASK") ? [] : [["Who holds the list?", "risk", ["The landlord", "A neighbour"]], ["What may it cost?", "hard", ["Nothing", "A little"]]].map(([q, part, options]) => ({ q, part, options })) }
  : shape.includes('"directions"') ? { directions: (ways => ways ? [1, 2, 3].map((n) => "Way " + (ways + n)) : ["A cupboard for all", "Ask, never list", "Only one street"])(said.split("SAW THESE ALREADY")[1]?.match(/^- /gm).length).map((title) => ({ title, change: "The building owns the tools.", cost: "Somebody has to look after them.", text: "The rest stays as it is." })) }
  : shape.includes('"percent"') ? { title: "A month of lending in one building", unit: "€", lines: [["Fees", ["homes in the building", 30, 60], ["of them borrow something", 20, 50, true], ["euros from each home", 1, 3]], ["Repairs", ["homes in the building", 30, 60], ["euros of wear for each home", 0.5, 1]], ["The cupboard", ["euros of rent", 10, 25]]].map(([name, ...of], i) => ({ name, ...(i && { out: true }), of: of.map(([name, low, high, percent]) => ({ name, low, high, percent, quote: "", find: null, how: "Count the bells at the door" })) })), money: "€", ...Object.fromEntries(Object.entries({ once: [["euros for twenty tools", 80, 200], ["euros for a cupboard", 40, 100]], people: [["people in shared houses in the city", 40000, 60000], ["of them with a chat of the building", 4000, 9000], ["who lend after a year", 60, 200]] }).map(([of, all]) => [of, all.map(([name, low, high]) => ({ name, low, high }))])) }
  : shape.includes("THE NUMBERS is") ? { answers: [{ n: 1, text: "In a tool library in Kent 26% of the members borrow in a month.", url, low: 26, high: 26 }] }
  : shape.includes('"days"') ? { tries: [[4, "Ask five neighbours what they last borrowed, and from whom."], [5, "Put a list on the door of the building, and see who writes on it."], [4, "Lend your own drill to three of them."]].map(([n, what]) => ({ n, do: what, days: 7, costs: "under 5 euros", who: [{ name: "The chat of the building", why: "They ask each other there already" }, { name: "The caretaker", why: "Knows who borrows what" }], say: "Hello, I live on the third floor. When did you last need a tool you do not own, and what did you do?", yes: "Three of five borrowed one this year.", no: "Nobody did, or they bought one." })) }
  : shape.includes("WHAT THEY TRY") ? { who: [{ name: "Tool Library Kent", why: "They have lent for years", url }] }
  : shape.includes('"works"') ? { first: "One neighbour asks for a drill, and one who has it answers.", not: ["Payments between neighbours", "A map of who has what", "Ratings"], works: "Ten things are lent in four weeks." }
  : shape.includes('"morning"') ? { prompt: "An app where the people of one building lend each other tools.", morning: ["The app", "A name and a logo"], lacks: said.includes("NOTHING OF OURS") ? [] : [["Forty flats that trust the list", "a year", "Ask the caretaker to sign it"], ["The word of the landlord", "months", "Write to the landlord"]].map(([text, takes, first]) => ({ text, takes, first })) }
  : shape.includes('"signs"') ? { signs: said.includes("NOTHING NEW") ? [] : [[150, "why", "The city pays for tools that neighbours share."], [12, "risk", "A big shop lends drills for a euro.", true], [20, "who", "Cellars in new houses are half as big."]].map(([days, part, text, against]) => { const day = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10); return { part, text, when: day.slice(0, 7), url: "https://" + day + ".example/a", against }; }), land: "gb", typed: ["borrow a drill", "tool library"] }
  : shape.includes('"others"') ? { others: [{ name: "Lendly", text: "Lends tools between neighbours.", url }], support: [], against: [], gap: "", answers: [], land: "gb", typed: ["borrow a drill", "tool library"] }
  : shape.includes('"title"') ? { title: "Only tools", change: "It starts with tools only.", name, text: "Neighbours in one building lend each other tools, and nothing else.", ...sheet } : { name, ...sheet };
const slowly = said.includes("SLOWLY"), text = JSON.stringify(raw), out = (...all) => console.log(all.map((e) => JSON.stringify(e)).join("\\n")), event = (event) => ({ type: "stream_event", event });
const search = (id, query) => ({ type: "assistant", message: { content: [{ type: "tool_use", id, input: { query } }] } }), found = (tool_use_id, all) => ({ type: "user", message: { content: [{ type: "tool_result", tool_use_id, content: all.map((n) => "https://" + n + ".example/a").join(" ") }] } });
if (raw.others || raw.answers || raw.signs || shape.includes("WHAT THEY TRY")) out(search("a", "tools lent between neighbours"), search("b", "why lending apps failed"), search("c", "what a shared shed costs"), found("a", raw.signs?.map((f) => f.url.slice(8, 18)).concat("four", "five") ?? ["one", "two", "three", "four", "five"]), ...(slowly ? [] : [found("b", ["one"]), found("c", ["one"])]));
const words = text.match(/\\S+\\s*/g), much = !slowly ? words.length : raw.others || raw.answers || raw.signs ? 0 : words.length / 2;
if (process.argv.includes("--include-partial-messages")) out(event({ type: "message_start" }), ...words.slice(0, much).map((text) => event({ type: "content_block_delta", delta: { type: "text_delta", text } })));
setTimeout(() => out({ type: "result", result: text }), slowly ? 60000 : 300);
`, { mode: 0o755 });

// What the page would have this computer do. Nothing of it leaves the folder of this check, and no window opens on anyone's
// screen: the folder window makes a new folder for an idea, and for a project it gives what .which says.
const atNomiss = await new Promise((ok) => { const s = createServer((_, res) => res.setHeader("Content-Type", "text/html").end("<title>its map</title>")).listen(0, "127.0.0.1", () => ok(s.address().port)); });
for (const at of [home, bin]) mkdirSync(at);
symlinkSync(process.execPath, join(bin, "node"));
const PICKS = `case "$*" in *"Where is this idea built?"*) mkdir "$HOME/picked-$$" && echo "$HOME/picked-$$";; *) cat "$HOME/.which" 2> /dev/null;; esac`;
for (const [name, does] of Object.entries({
  curl: `[ -e "$HOME/.opens" ] || exit 6; printf 'We lent it all. Few of them come back clean, and some never.\\n200\\t\\ttext/html'`, osascript: PICKS, zenity: PICKS, kdialog: PICKS, ssh: "exit 1", npm: "sleep 0.5",
  "google-chrome": `for at in "$@"; do case $at in --print-to-pdf=*) to=\${at#*=};; esac; done; cat "$at" > "$HOME/.page"; while [ -e "$HOME/.slow" ]; do sleep 0.1; done; echo "%PDF-1.4 made here" > "$to"`,
  nomiss: `echo "$1 $PWD" >> "$HOME/.nomiss"; echo "nomiss map for this: http://127.0.0.1:${atNomiss}/#\${PWD##*/}  (live)"`,
  cloudflared: `for a; do case $a in http*) echo "$a" > "$HOME/.door$$"; mv "$HOME/.door$$" "$HOME/.door";; esac; done; echo Your tunnel will expire in 60 minutes. Upgrade; echo https://made-up.free.pinggy.net; exec cat > /dev/null`,
})) writeFileSync(join(bin, name), `#!/bin/sh\n${does}\n`, { mode: 0o755 });

const said = "Neighbours in one building lend each other the things they use once a year, like a drill or a ladder.";
/** An idea with something in every place there is. */
function idea(id, name = "Lending in one building") {
  const point = (part, basis, text, more) => ({ part, basis, text, ...more }), url = "https://one.example/a", at = new Date().toISOString();
  const asks = { text: "They ask in the chat of the building.", url, quote: "we just ask in the group, every week", date: "2020-02-16" };
  const sheet = { next: ["Ask five neighbours what they last borrowed."], points: [
    point("problem", "said", "People buy a drill and use it once a year.", { quote: "the things they use once a year", mark: "use once a year" }), point("what", "said", "An app where neighbours lend each other things."),
    { part: "instead", basis: "found", ...asks }, point("why", "guess", "Asking is quicker, and less awkward."), point("why", "said", "It is free.")] };
  const grown = (id, parent, title) => ({ id, parent, at, title, change: "It starts with tools only.", text: `${said} It starts with tools only.`, words: [{ said: "only tools" }], sheet });
  writeFileSync(join(temp, `${id}.json`), JSON.stringify({ id, name, state: "shaping", current: 1, open: [{ q: "Who pays when it breaks?", how: "look up" }, { q: "What does it earn?", how: "later" }], versions: [
    { id: 1, parent: null, at, tokens: 31000, title: "First thought", change: "", text: said, words: [{ said }, { asked: "Is this right?", said: "It is free." }], sheet,
      questions: [{ q: "Who holds the list?", options: ["The landlord", "A neighbour"] }, { q: "What may it cost?", options: ["Nothing", "A little"] }],
      directions: [...["A cupboard for the building", "Ask, never list"].map((title) => ({ title, change: "The building owns the tools, and lends them.", cost: "Somebody has to look after them.", text: `${said} The building buys them once, and everyone who lives there can take one out with a code. Nobody has to remember who has what.`, parts: ["what", "risk"] })),
        { title: "The card covers damage", change: "Whoever breaks a thing pays for it with their card.", cost: "Nobody without a card can take part.", text: "What breaks is paid for." }],
      research: { at, searches: 12, tokens: 24000, land: "gb", typed: ["borrow a drill", "tool library"], others: [{ name: "Lendly", text: "Lends tools between neighbours.", url, quote: "lends tools between neighbours" }], support: [asks, { text: "Most drills run for minutes.", url }], against: [{ text: "Few come back clean.", url, quote: "few of them come back clean", date: "2024-09-28" }], gap: "Nobody does it for one building.", answers: [] } },
    grown(2, 1, "Only tools"), grown(3, 2, "With a deposit"), grown(4, 1, "The landlord runs it")] }));
}

const khubz = "الناس في حارتنا يشترون خبز زيادة كل يوم، وما يبقى منه يرمى في المساء. نريد قائمة بالمخابز التي بقي عندها خبز، حتى يأخذه من يحتاجه قبل أن تغلق، ولا يضيع منه شيء بعد اليوم.";
const saved = (id) => JSON.parse(readFileSync(join(temp, `${id}.json`), "utf8"));
/** The idea of a page is another one from here on. */
async function rewrite(page, id, change) {
  const idea = saved(id);
  for (const v of idea.versions) change(v);
  writeFileSync(join(temp, `${id}.json`), JSON.stringify(idea));
  await page.reload();
  await page.locator("aside").waitFor();
  await still(page);
}
/** In Arabic, but for its name and its points. */
const arabic = (page, id) => rewrite(page, id, (v) => { v.text = v.text.replace(said, khubz); for (const w of v.words) w.said = w.said.replace(said, khubz); for (const d of v.directions ?? []) d.text = d.text.replace(said, khubz); });
/** The AI does not get further than half way with it, and has nothing yet that it could look for. */
const slowly = (page, id) => rewrite(page, id, (v) => { v.text += " SLOWLY"; delete v.directions; delete v.questions; delete v.research; });
/** The numbers of an idea: one of them stands in two lines, and one is known. */
const count = (name, low, high, more) => ({ name, low, high, basis: "guess", how: "Count the bells at the door", ...more }), homes = count("homes in the building", 30, 60);
const NUMBERS = { title: "A month of lending in one building", unit: "€", at: "2026-01-02T03:04:05.000Z", lines: [
  { name: "Fees", of: [homes, count("of them borrow something", 20, 50, { percent: true }), count("euros from each home", 2, 2, { basis: "said", quote: "two euros a month" })] },
  { name: "Repairs", out: true, of: [homes, count("euros of wear for each home", 0.5, 1)] }],
  once: [count("euros for twenty tools", 80, 200), count("euros for a cupboard", 40, 100)], money: "€", people: [count("people in shared houses in the city", 40000, 60000), count("of them with a chat of the building", 4000, 9000), count("who lend after a year", 60, 200)] };
/** What is built first. */
const PLAN = [{ of: "first", text: "One neighbour asks for a drill, and one who has it answers.", basis: "said" }, { of: "in", text: "Names on the doors", basis: "said" }, { of: "not", text: "Payments between neighbours", basis: "guess" }, { of: "works", text: "Ten things are lent in four weeks.", basis: "guess" }];
/** Something to try out, and what came of one that is over. */
const TRIES = { do: "Ask five neighbours what they last borrowed.", yes: "Three of five borrowed one this year.", no: "Nobody did, or they bought one.", part: "why", about: "Asking is quicker, and less awkward." };
const trial = (daysAgo) => ({ ...TRIES, at: "2026-01-02T03:04:05.000Z", days: 7, costs: "under 5 euros", who: [{ name: "The caretaker", why: "Knows who borrows what" }], say: "Hello, I live on the third floor.", ...(daysAgo !== undefined && { since: new Date(Date.now() - daysAgo * 864e5).toISOString() }) });
/** Something about the whole idea is another one from here on. */
async function has(page, id, more) { writeFileSync(join(temp, `${id}.json`), JSON.stringify({ ...saved(id), ...more })); await page.reload(); await page.locator("aside").waitFor(); await still(page); }
/** A project that has a map, as someone else wrote it. */
function project(at) {
  mkdirSync(join(at, "map/01-idea"), { recursive: true });
  const step = (status, says) => `---\nstatus: ${status}\n---\n\n## Decision\n\n${says}\n`;
  for (const [path, text] of Object.entries({
    "MAP.md": "---\nstage: 3\n---\n\n# Bread on the corner\n\nA list of the bakeries that have bread left over.\n", "01-idea/problem.md": step("done", "Bread is thrown away every evening."),
    "01-idea/target-audience.md": step("in-progress", "People who live near a bakery.\n\n## Tasks\n\n- Confirm with the user: People who live near a bakery."),
  })) writeFileSync(join(at, "map", path), text);
}

const server = spawn(noguess, ["--port", "0"], { env: { ...process.env, HOME: home, PATH: `${bin}:/usr/bin:/bin`, NOGUESS_DIR: temp, CLAUDE_BIN: join(temp, "claude") }, stdio: ["ignore", "pipe", "inherit"] });
/** What it gives to open: the key is in it. */
const given = await new Promise((ok, no) => { server.once("exit", () => no(new Error("the page did not start: is it built?"))); server.stdout.on("data", (d) => { const at = /http\S+/.exec(d)?.[0]; if (at) ok(at); }); }), [address, key] = given.split("#k=");
const browser = await chromium.launch({ channel: "chrome" });
/** Whatever happens, nothing of it goes on. */
function end(code) {
  server.removeAllListeners("exit");
  server.kill();
  rmSync(temp, { recursive: true, force: true });
  process.exit(code);
}
process.on("uncaughtException", (e) => { console.log(`FAILED  ${e.message}`); end(1); });

/** What was just asked for is on the screen, and has been for that long: on a busy computer the next picture comes late. */
const drawn = (page, ms = 0) => page.evaluate((ms) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, ms)))), ms);
/** Nothing moves any more. What is new in a text stays marked for some seconds, and a list fades with the scrolling: neither is waited for. */
const still = async (page) => { await drawn(page); await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.timeline !== document.timeline || a.effect.target.matches(".fresh") || a.effect.getComputedTiming().endTime === Infinity)); };
const PARTS = ["The problem", "Who it is for", "What it is", "What they use today", "Why they would switch", "What must be true", "What is hard to copy"];
/** Once there is a score, a part has its own beside its name. */
const button = (page, name) => page.getByRole("button", { name: PARTS.includes(name) ? new RegExp(`^${name}( \\d+)?$`) : name, exact: typeof name === "string" }).first();
/** What the card asks: these words over it, and not over the one before that, which still fades out. */
const titled = (page, name) => page.locator(".node [role=group]:not(.leaving *)").getByRole("heading", { name });
/** Waits until a question was there to see for a moment: what is pressed sooner is no answer to it. */
const asks = async (page, q) => { await titled(page, q).waitFor(); await drawn(page, 300); };
/** Answers both questions, by their numbers. */
const answers = async (page) => { for (const [q, n] of [["Who holds the list?", "1"], ["What may it cost?", "2"]]) { await asks(page, q); await page.keyboard.press(n); } };
/** Waits until `is` holds: only a busy computer needs long. */
const until = async (is, what) => { for (const since = Date.now(); !await (async () => is())().catch(() => false); await sleep(50)) assert.ok(Date.now() - since < 30000, what); };
/** The one button for whatever comes next, also while something stands above the toolbar. */
const onTo = (page) => page.locator(`${TOOLS} button:has(> .holds)`);
/** One of the things to do with the idea: on its wire at the card, or behind the dots of the toolbar in a small window. */
const CAN = ["Change it", "Ask me", "Other ways", "Web", "Why now", "Copycat", "Numbers", "Try it for real", "Build it"];
const more = async (page, what) => { if (await button(page, "More").count()) await button(page, "More").click(); await button(page, what).click(); };
/** On to the window where it is built, by way of what is built first. */
const toBuild = async (page) => { const brief = page.getByRole("group", { name: /^The brief/ }); if (!await brief.count()) await more(page, "Build it"); await brief.waitFor(); await still(page); await brief.getByRole("button", { name: /^Build it/ }).click(); await page.getByRole("dialog").waitFor(); };
/** Fingers on the glass, where each is, and which it is where that is not its place in the list. */
const touching = async (page) => { const cdp = await page.context().newCDPSession(page); return (type, ...on) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: on.map(([x, y, id], i) => ({ x, y, id: id ?? i })) }); };
const loads = new Map(), opened = new AsyncLocalStorage();

async function fresh(whose, options) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...options });
  opened.getStore().push(page);
  page.on("pageerror", (e) => { e.message = `the page of ${whose} broke: ${e.message}`; throw e; });
  page.on("console", (m) => { if (/Content.Security.Policy/i.test(m.text())) throw new Error(`the page of ${whose} may not do what it does: ${m.text()}`); });
  return page;
}
/** An idea of its own for each check, open on a page. */
async function open(id, options) {
  if (id) idea(id);
  const page = await fresh(id || "no idea", options);
  await page.addInitScript((key) => localStorage.setItem("noguess-key", key), key);
  await page.goto(`${address}${id ? "#" + id : ""}`);
  await page.locator("aside").waitFor();
  await still(page);
  loads.set(page, 0);
  page.on("load", () => loads.set(page, loads.get(page) + 1));
  return page;
}

/** The link to an idea: the same each time. The clipboard would be one for all the checks. */
const link = (page, id) => page.evaluate(async (id) => (await (await fetch("/api/share", { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("noguess-key")}` }, body: JSON.stringify({ id, do: "invite", answers: true }) })).json()).data, id);
/** The page of whoever has that link. The tunnel leads nowhere here: they come straight to the door it would lead to. */
async function guest(link, options) {
  const page = await fresh("a guest", options);
  await page.goto(readFileSync(join(home, ".door"), "utf8").trim() + "/idea" + link.split("/idea")[1]);
  await page.locator("main").waitFor();
  await still(page);
  return page;
}

/** What someone who does not see well, or has no mouse, could not read or use here. */
async function clean(page, screen, part) {
  // Whatever can be pressed says so under the pointer, and no words are joined by a dot or a dash.
  const plain = await page.evaluate((part) => {
    const at = part ? document.querySelector(part) : document.body, seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const press = "button:enabled, a[href], summary, label:has(:enabled):not(:has(textarea, [role=combobox])), [role=menuitem], [role=menuitemradio], [role=option], [role=tab], [role=switch], [role=radio], [onclick]";
    return [...at.querySelectorAll(press)].filter((e) => seen(e) && !e.closest("[inert]") && !e.matches("[aria-disabled=true], [data-disabled]") && getComputedStyle(e).cursor !== "pointer").map((e) => `no pointer: ${e.outerHTML.slice(0, 160)}`)
      .concat(at.innerText.split("\n").filter((line) => /·|\s[-–—]\s/.test(line)));
  }, part);
  assert.deepEqual(plain, [], screen);
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: axe });
  const look = (glass) => page.evaluate(async ([part, glass]) => {
    const html = document.documentElement, had = html.hasAttribute("data-glass"), later = window.setTimeout;
    html.toggleAttribute("data-glass", glass);
    // Before it says what it found it lets the page go on, and breaks if something goes from it then: it says so at once.
    window.setTimeout = (go, ms) => ms ? later(go, ms) : queueMicrotask(go);
    // Through glass it cannot see what is behind the words: those are looked at without it, and on it by `readable`.
    const found = await axe.run({ include: [part ?? "html"], exclude: ["[data-base-ui-portal]:has([data-slot=tooltip-content])"] }, glass ? { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"], rules: { "color-contrast": { enabled: false } } } : { runOnly: { type: "rule", values: ["color-contrast"] } }).finally(() => { window.setTimeout = later; html.toggleAttribute("data-glass", had); });
    // What is on the map may lie half under a bar: one moves it.
    return found.violations.flatMap((v) => v.nodes.filter((n) => v.id !== "target-size" || !document.querySelector(n.target[0])?.closest(".world")).map((n) => `${v.id}: ${n.html.slice(0, 160)} ${n.any[0]?.message ?? ""}`));
  }, [part, glass]);
  // Without the glass a panel is another colour, at once and not over a moment.
  const calm = await page.addStyleTag({ content: "* { transition: none !important }" }), wrong = [...await look(true), ...await look(false)];
  await calm.evaluate((e) => e.remove());
  assert.deepEqual(wrong, [], screen);
}

/** Axe cannot see what is behind the words on glass, so that is measured: each word against the lightest and the darkest of what a picture without the words shows there. */
async function readable(page, screen) {
  // What Nod says is gone in two seconds, and what it is over is there again.
  const said = await page.addStyleTag({ content: ".says { visibility: hidden }" });
  const words = await page.evaluate(() => {
    const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
    const ctx = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true }), rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement;
      if (!n.data.trim() || e.closest("script, style, .sr-only, .shimmer, :disabled, [inert], [aria-hidden=true]") || e.offsetHeight < 2 || !e.checkVisibility({ opacityProperty: true })) continue; // a word that is a pixel high is for who hears the page
      range.selectNodeContents(n);
      const style = getComputedStyle(e), size = parseFloat(style.fontSize);
      let light = 1;
      for (let up = e; up; up = up.parentElement) light *= getComputedStyle(up).opacity;
      const list = e.closest(".goes-on"), cut = list?.getBoundingClientRect(), fade = (at) => parseFloat(getComputedStyle(list).getPropertyValue(at));
      for (const { left, top, width, height } of range.getClientRects()) {
        // All of it is seen: nothing lies over it, and what it scrolls in does not cut it.
        const seen = [[1, 1], [width / 2, height / 2], [width - 1, height - 1]].every(([x, y]) => { const on = document.elementFromPoint(left + x, top + y); return on && (e.contains(on) || on.contains(e)); });
        const faded = innerWidth < 640 && e.closest(".world") && (top < 76 || top + height > innerHeight - 84) // under the bars of a phone the map is not seen
          || list && (top < cut.top + fade("--above") || top + height > cut.bottom - fade("--under")); // nor is what a list that goes on has further up or down
        if (width > 2 && seen && !faded) out.push({ text: n.data.trim().slice(0, 40), color: rgba(style.color), light, at: [left, top, width, height], least: size >= 24 || (size >= 18.66 && style.fontWeight >= 700) ? 3 : 4.5 });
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
  await said.evaluate((e) => e.remove());
  assert.deepEqual(dim, [], screen);
}

/** Nothing hangs out of the window or is cut off by what it is in, the page never moves sideways, and what the page itself says in a few words is on one line. */
async function fits(page, screen, part, own = "") {
  const out = await page.evaluate((own) => {
    const panels = [...document.querySelectorAll("aside, main ~ header, main ~ header > div, section[aria-label], [role=dialog], [role=menu]")].filter((e) => !e.closest("[inert]") && e.checkVisibility({ opacityProperty: true }));
    const outside = ({ left, top, right, bottom }) => left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
    const cut = (e) => { const { overflowX, textOverflow } = getComputedStyle(e); return e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1 && /hidden|clip/.test(overflowX) && textOverflow !== "ellipsis" && !e.closest("svg, input, [inert]"); };
    const short = (e) => getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth && !e.closest("input, [inert]") && !own.includes(e.textContent.trim());
    // Not their `own` words but in the head of a card, nor what is broken in two on purpose, as the names around its flower are.
    const lines = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement;
      if (!n.data.trim() || n.data.trim().includes("\n") || own.includes(n.data.trim()) && !e.closest("header") || e.closest("script, style, .sr-only, bdi:not(header bdi), .paper, svg, textarea, [inert], [aria-hidden=true]") || e.offsetHeight < 2 || !e.checkVisibility({ opacityProperty: true })) continue;
      range.selectNodeContents(n);
      const near = e.closest(".world") ? new DOMMatrix(getComputedStyle(e.closest(".world")).transform).a : 1; // how large the map is shown
      if (range.getBoundingClientRect().height > 2 * near * parseFloat(getComputedStyle(e).fontSize)) lines.push(`on two lines: ${n.data.trim()}`);
    }
    return [...lines, ...(document.documentElement.scrollWidth > innerWidth ? ["the page moves sideways"] : []), ...panels.filter((e) => outside(e.getBoundingClientRect())).map((e) => `out of the window: ${e.outerHTML.slice(0, 140)}`),
      ...panels.flatMap((e) => [e, ...e.querySelectorAll("*")]).filter(cut).map((e) => `cut off: ${e.outerHTML.slice(0, 140)}`), ...[...document.querySelectorAll(".truncate")].filter((e) => e.checkVisibility({ opacityProperty: true }) && short(e)).map((e) => `cut short: ${e.textContent}`)];
  }, own);
  assert.deepEqual(out, [], screen);
}

const DIALOG = "[role=dialog]", WRONG = "p[role=alert]", TOOLS = "section[aria-label=Tools]"; // the map behind them is looked at on its own, and is partly covered here
/** For this page it is stopped once it is told to be, and does not answer until `page.unroute(address)`. */
const stops = (page) => page.route("**/api/stop", async (route) => { await page.route(address, (route) => route.abort()); await route.fulfill({ body: '{"data":null}' }); });
/** The answer of a computer that has no window to choose a folder in, or no nomiss. */
const without = (page, what) => page.route("**/api/projects", (route) => route.request().postData()?.includes(`"${what}"`) ? route.fulfill({ contentType: "application/x-ndjson", body: '{"data":null}\n' }) : route.continue());
/** All that is in the ideas, and all that the stand-in for Claude says. */
const theirs = () => readdirSync(temp).filter((f) => /\.json$|^claude$/.test(f)).map((f) => readFileSync(join(temp, f), "utf8")).join("\n");
/** Every screen there is, in ten walks, each through an idea of its own. This is one of them. */
async function screens(name, options, which) {
  const phone = options.viewport?.width < 640, wrong = [];
  const walk = async (id, go) => {
    const page = await open(id, { reducedMotion: "reduce", bypassCSP: true, ...options });
    // A keyboard whose keys have longer names than a Mac's.
    if (name === "narrow") { await page.addInitScript(() => Object.defineProperty(navigator, "platform", { get: () => "Win32" })); await page.reload(); await page.locator("aside").waitFor(); }
    const look = async (screen, part, on = page) => { if (part) await on.locator(part).first().waitFor(); await sleep(150); await still(on); for (const check of [readable, clean, fits]) await check(on, screen, part, theirs()).catch((e) => wrong.push(`${screen}: ${e.actual?.join("\n    ") ?? e.message}`)); if (process.env.SHOTS) await on.screenshot({ path: join(process.env.SHOTS, `${name}-${screen.replaceAll(" ", "-")}.png`) }); };
    const press = async (what, on = page) => { if (CAN.includes(what)) await more(on, what); else await button(on, what).click(); await sleep(250); }, away = async () => { await page.keyboard.press("Escape"); await sleep(250); };
    await go({ id, page, look, press, away, side: async () => { if (phone) await press("Show the sidebar"); } });
  };
  const idea = async ({ page, look, press, away }) => {
    await look("an idea");
    const way = button(page, "More about A cupboard for the building");
    await way.focus(); await page.keyboard.press("Enter"); await look("a direction turned over"); await page.keyboard.press("Enter"); await page.keyboard.press("Shift+Digit2");
    for (const part of ["Why they would switch", "What must be true"]) await press(part), await look(part);
    await press("Why they would switch"); await press("Not quite"); await page.keyboard.type(" But only downstairs."); await look("put right where it stands"); await away();
    await away();
    await press("Change it"); await look("change it", TOOLS); await away(); await away();
    await press("Ask me"); await look("a question"); await press("The landlord"); await asks(page, "What may it cost?"); await press("Something else"); await page.locator(".node textarea:not(.leaving *)").waitFor(); await look("own words");
    await press("The one before"); await titled(page, "Who holds the list?").waitFor(); await look("answered already"); await press("Close");
    if (phone) await press("More"), await look("what one can do", TOOLS);
  };
  const work = async ({ page, look, press, away, side }) => {
    const change = async (words) => { await press("Change it"); await page.getByLabel("In your own words").fill(words); await page.keyboard.press("Enter"); await sleep(300); };
    await change("SLOWLY"); await look("a version on its way"); await press("Stop");
    await change("BREAK"); await page.getByText("not logged in").waitFor(); await look("it did not work", TOOLS); await press("Close");
    await page.route(/\/api\/ideas\/./, (route) => route.fulfill({ contentType: "application/x-ndjson", body: '{"error":"Get Claude Code first"}\n' })); await change("Tools."); await page.getByRole("link", { name: "Get it" }).waitFor(); await look("no Claude yet", TOOLS); await press("Close"); await page.unrouteAll();
    await change("Tools only."); await button(page, "Stop").waitFor({ state: "detached" }); await look("a new version");
    await press("Web"); await press("Search again"); await page.getByRole("group", { name: /^Score \d+ of 100$/ }).waitFor(); await look("the score after one more search"); await press(/close to it already/); await look("found on the web"); await page.locator(DIALOG).getByRole("button", { name: "Close" }).click(); await page.locator(DIALOG).waitFor({ state: "detached" }); await away();
    await press("Build it"); await page.getByRole("group", { name: "The brief", exact: true }).waitFor(); await look("the brief");
    if (phone) { await page.mouse.move(160, 350); await page.mouse.wheel(0, 300); await sleep(200); } // what lies under the bar is brought up first
    await press("That’s right: Ratings"); await press("Put it in: Ratings"); await press("It works when: change it"); await page.keyboard.type(" Or five."); await look("a brief put right"); await page.keyboard.press("Enter"); await sleep(300);
    await press(/^Build it/, page.getByRole("group", { name: "The brief", exact: true })); await look("build it", DIALOG); await press(/Choose…$/); await page.locator(DIALOG).getByText("picked-").waitFor(); await look("in another folder", DIALOG);
    await press("Hand over"); await page.getByText("Its map is there").waitFor(); await look("handed over", DIALOG);
    await without(page, "open"); await press("Open in nomiss"); await page.getByText("Not installed yet").waitFor(); await look("no nomiss yet", DIALOG); await away();
    await side(); await press("New idea"); await look("a new idea"); await page.getByLabel("Your idea").fill(said.repeat(3)); await look("a new idea in words"); await page.getByLabel("Your idea").fill("");
  };
  const watch = async ({ id, page, look, press }) => {
    await slowly(page, id);
    await press("Web"); await page.getByRole("group", { name: "Getting your score" }).getByText("5 pages").waitFor(); await look("on its way to the score");
    if (!phone) { await press("Close"); await press("The problem"); await look("at something else meanwhile"); await press(/show how far it is$/); await page.getByRole("group", { name: "Getting your score" }).getByText("5 pages").waitFor(); }
    await press("Stop");
    await press("Why now"); await button(page, "2 more").waitFor(); await look("searching the web"); await press("Stop");
    await more(page, "Other ways"); await page.getByText(/(^|: )(A cupboard for all|Ask, never list)$/).first().waitFor(); await look("looking for directions"); await press("Stop");
    await more(page, "Copycat"); await page.getByText("A name and a logo").waitFor(); await look("a night at work"); await press("Stop");
  };
  const share = async ({ id, page, look, press, away }) => {
    await page.evaluate(() => { navigator.clipboard.writeText = async () => {}; });
    await press("Share"); await look("share", DIALOG); await press(/Copy link$/); await button(page, "Anyone with the link: Can answer").waitFor(); await sleep(1600);
    // What a guest may run is only the page's own: what is looked at here is brought in, so that is let through.
    const more = { reducedMotion: "reduce", bypassCSP: true, ...options }, sara = await guest(await link(page, id), more), omar = await guest(await link(page, id), more), type = (on, words) => on.keyboard.type(words), inside = (on) => on.getByRole("main", { name: "Canvas" }).waitFor();
    await look("an invitation", undefined, sara); await type(sara, "Sara"); await sleep(400); await look("a name on it", undefined, sara); await press("Open the idea", sara); await inside(sara); await look("a guest", undefined, sara);
    await type(omar, "sara"); await press("Open the idea", omar); await omar.locator(WRONG).waitFor(); await look("a name that is taken", undefined, omar);
    await omar.getByLabel("Your name").fill("Omar"); await press("Open the idea", omar); await inside(omar);
    await button(page, "Omar: Can answer").waitFor(); await press("Sara: Can answer"); await look("who has access", DIALOG); await away();
    await press("Why they would switch", sara); await press("That’s right", sara); await look("a guest says yes", undefined, sara);
    await press("Why they would switch", omar); await press("Not quite", omar); await type(omar, " But only downstairs."); await look("a guest writes", undefined, omar); await omar.keyboard.press("Enter"); await omar.getByText("You said").first().waitFor(); await look("a guest said it", undefined, omar);
    await press("What must be true", omar); await look("nothing said, for a guest", undefined, omar);
    await press("Say what you think", omar); await type(omar, "I would pay a little."); await look("what a guest thinks", TOOLS, omar); await omar.keyboard.press("Enter"); await button(omar, "Sent").waitFor();
    await press("Close", omar); await press(/^Your answers/, omar); await look("a guest’s answers", DIALOG, omar);
    await press("Why they would switch"); await page.getByText("Omar", { exact: true }).first().waitFor(); await look("what they said of it"); await press("Close");
    await button(page, "Answers 3").waitFor(); await press("Answers 3"); await look("answers", DIALOG); await away();
    await press("Share"); await press("Sara: Can answer"); await press("Remove"); await button(page, /Copy new link$/).waitFor(); await look("a new link", DIALOG); await sara.getByText("This link is over").waitFor(); await look("a link that is over", undefined, sara);
    await sara.route("**/data*", (route) => route.abort()); await sara.reload(); await sara.getByText("No answer yet").waitFor(); await look("nobody answers", undefined, sara);
    const bare = await fresh("without the key", more); await bare.goto(address); await bare.getByText("Not the whole link").waitFor(); await sleep(400); await look("without the key", undefined, bare);
    // The program goes on here, for the others.
    await stops(page); assert.ok((await page.locator("main ~ header").evaluate((e) => [...e.querySelectorAll("button, img, .lands")].filter((b) => b.checkVisibility({ visibilityProperty: true })).every((b) => { const { top, bottom } = b.getBoundingClientRect(), bar = e.getBoundingClientRect(); return Math.abs(top + bottom - bar.top - bar.bottom) < 3; }))), "something in the bar at the top is not on its line"); await press("Stop noguess"); await look("stop it?", DIALOG); await press("Stop"); await page.getByText("It is stopped").waitFor(); await sleep(400); await look("stopped");
  };
  const read = async ({ page, look, press }) => {
    await press("Open");
    for (const tab of await page.getByRole("tab").all()) { await tab.click(); await sleep(250); await look(`tab ${(await tab.innerText()).replace(/\s*\d+$/, "")}`); }
    await button(page, "Version 1, show another").click(); await page.getByRole("menu").waitFor(); await look("the versions menu", "[role=menu]");
  };
  const bars = async ({ page, look, press, away, side }) => {
    await side(); await look("the sidebar");
    await press(/^Delete /); await look("delete it?", DIALOG); await press("Cancel");
    await press("Settings"); await page.getByRole("radio", { name: "Sound", exact: true }).click(); await sleep(350); await look("settings", DIALOG); await away();
    await press("Help"); await look("help", DIALOG); await page.getByRole("tab", { name: "Keys" }).click(); await sleep(400); await look("keys", DIALOG); await away();
    await press("Search"); await look("search"); await page.keyboard.type("zzz"); await look("nothing found"); await away();
    if (phone) await press("Hide the sidebar");
    await press(/mark it as something else/); await page.getByRole("menu").waitFor(); await look("the states menu", "[role=menu]"); await away();
    if (!phone) { await press(/^Zoom/); await look("the zoom menu", "[role=menu]"); await away(); }
  };
  const sends = async ({ page, look, press, away }) => {
    if (!phone) { await press("Export"); await page.getByRole("menu").waitFor(); await look("the export menu", "[role=menu]"); await away(); }
    const options = async () => { await page.keyboard.press("ControlOrMeta+k"); await page.getByRole("combobox").fill("Export"); await page.keyboard.press("Enter"); await page.getByRole("dialog").getByText("Save as PDF").waitFor(); await sleep(350); };
    await options(); await look("export", DIALOG);
    await page.getByRole("radiogroup", { name: "Compare with" }).getByRole("radio", { name: "2" }).click(); await look("export what changed", DIALOG); await away();
    await arabic(page, `${name}-sends`);
    await options(); await look("which language", DIALOG);
    await page.getByRole("radio", { name: "Other…" }).click(); await sleep(300); await look("another language", DIALOG);
    await page.getByLabel("Which language?").fill("BREAK"); await page.keyboard.press("Enter"); await page.getByText("not logged in").waitFor(); await sleep(300); await look("no translation", DIALOG);
    await page.getByRole("radio", { name: "Both" }).click(); await page.locator(".paper.two").first().waitFor(); await page.getByText("Translating").waitFor({ state: "detached" }); await look("export in both", DIALOG);
  };
  const moves = async ({ page, look, press, away, side }) => {
    project(join(home, `bread-${name}`));
    await side(); await press("New idea"); await press("From nomiss"); await look("which project");
    await without(page, "choose"); await press("Another folder…"); await page.getByLabel("Folder of the project").fill("~/nowhere"); await press("Bring it in"); await page.getByText("No nomiss map in").waitFor(); await look("no map there");
    await press(new RegExp(`/bread-${name}$`)); await page.getByRole("group", { name: "Version 1, From its map" }).waitFor(); await look("from its map");
    await press("The problem"); await look("its map says"); await away();
    await press("Build it"); await look("its map has it", DIALOG); await away();
    await press("Change it"); await page.getByLabel("In your own words").fill("Only tools"); await page.keyboard.press("Enter"); await page.getByRole("group", { name: "Version 2, Only tools" }).waitFor();
    await press("Build it"); await look("hand it back", DIALOG); await press("Hand over"); await page.getByText("Now a task there").waitFor(); await look("handed back", DIALOG);
  };
  const real = async ({ page, look, press, away }) => {
    await press("Score 31 of 100"); await page.getByRole("group", { name: "Score 31 of 100" }).waitFor(); await look("the score"); await away();
    await press("Numbers"); await page.getByText("A month of lending").waitFor(); await look("the numbers");
    await press(/homes in the building/); await look("another number"); await page.getByRole("group", { name: "Fees" }).getByLabel("How much, homes in the building").fill("48"); await page.keyboard.press("Enter"); await sleep(600); await look("a number that is known");
    await press("Look them up"); await press(/a page says something of it/); await page.getByText("In a tool library").waitFor(); await look("a number from the web");
    for (const part of ["To start", "The market"]) { await page.getByRole("radio", { name: part }).click(); await look(`the numbers, ${part}`); } await press("Close");
    await press("Copycat"); await page.getByRole("heading", { name: "A copy lacks two things" }).waitFor(); await sleep(400); await look("a copy of one night"); await press("Forty flats that trust the list"); await look("what a copy lacks"); await press("That night"); await look("that night again"); await press("Close");
    await press("Why now"); await page.getByRole("heading", { name: "3 new things to check" }).waitFor(); await look("what is new"); await press("That’s right", page.getByRole("group", { name: "Why now" }).locator("ul:not([inert])")); await page.getByRole("heading", { name: "1 new thing against it" }).waitFor(); await look("what is new and right"); await press("Close");
    await press("Try it for real"); await page.getByText("I’ll try it", { exact: true }).first().waitFor(); await look("what to try");
    await press("Right if: change it"); await page.keyboard.type(" Or two."); await look("what counts as yes"); await page.keyboard.press("Enter"); await press(/^(1 )?I’ll try it/); await page.getByText("Day 1 of 7").first().waitFor(); await sleep(300); await look("a try under way");
    await press(/Find real places$/); await page.getByRole("link", { name: "Tool Library Kent" }).waitFor(); await look("who to go to");
    await press(/^What happened\?/); await look("what came of it"); await press(/Something else$/); await page.keyboard.type("Four of five, but they only ask their family."); await look("what came of it in own words"); await page.keyboard.press("Enter");
    await page.getByRole("group", { name: "Version 5, Only tools" }).waitFor(); await look("after a try");
  };
  /** From the first words to the three ends there are. */
  const score = async ({ id, page, look, press, away }) => {
    const slow = (on) => rewrite(page, id, (v) => { v.text = v.text.replace(" SLOWLY", "") + (on ? " SLOWLY" : ""); for (const key of ["sheet", "questions", "directions", "research"]) delete v[key]; }), there = () => page.getByRole("group", { name: /^Score \d+ of 100$/ }).waitFor();
    await slow(true); await look("not scored yet"); await press(/^Score it/); await page.getByText("Reading your idea").first().waitFor(); await look("reading it"); await press("Stop");
    await slow(false); await press(/^Score it/); await titled(page, "Who holds the list?").waitFor(); await until(() => button(page, /mark it as something else/).isEnabled(), "the search goes on"); await look("the first question"); await press("The landlord"); await asks(page, "What may it cost?");
    await press("Something else"); await page.locator(".node textarea:not(.leaving *)").waitFor(); await page.keyboard.type("SLOWLY"); await page.keyboard.press("Enter"); await page.getByText(/^Took in your 2 answers/).waitFor(); await look("weighing it up"); await press("Stop");
    await press(/^Score it/); await sleep(300); await press("Stop"); await rewrite(page, id, () => {}); await page.evaluate(() => sessionStorage.clear()); await page.reload(); await page.locator("aside").waitFor(); await still(page);
    await press(/^Answer 2 questions/); await answers(page); await there(); await look("still shaky");
    for (const [n, says] of [[4, "Worth a real try"], [7, "Ready to build"]]) {
      await rewrite(page, id, (v) => { if (v.id > 4) v.sheet.points = ["problem", "who", "what", "instead", "why", "risk", "hard"].flatMap((part, i) => i < n ? [1, 2].map((k) => ({ part, basis: "found", text: `What a page says of it, ${part} ${k}.`, url: `https://one.example/${k}`, quote: "it says so" })) : [{ part, basis: "guess", text: `Nobody knows this yet, ${part}.` }]); });
      await press(/^Score \d+ of 100$/); await page.getByRole("heading", { name: says }).waitFor(); await look(says); await away(); await look(`${says}, on the map`);
    }
  };
  await walk(`${name}-${which}`, { real, idea, work, watch, share, read, bars, sends, moves, score }[which]);
  assert.ok(!wrong.length, wrong.join("\n  "));
}

/** Every key that is pressed goes somewhere one can see, and what was opened gives the focus back. */
async function keyboard() {
  const page = await open("keyboard"), seen = new Set();
  for (let on = true; on;) {
    await page.keyboard.press("Tab");
    const look = () => page.evaluate(() => {
      const e = document.activeElement, r = e.getBoundingClientRect(), name = e.getAttribute("aria-label") ?? e.innerText.replace(/\s+/g, " ");
      const round = getComputedStyle(e).borderRadius === "50%" ? r.height / 2 - 4 : 0, over = [[r.left + 4, r.top + 4 + round], [r.right - 4, r.bottom - 4 - round]].map(([x, y]) => document.elementFromPoint(x, y)).filter((o) => !e.contains(o) && !o?.contains(e)).map((o) => o?.outerHTML.slice(0, 80) ?? "outside");
      return { name, over, on: e !== document.body, ring: e === document.body || getComputedStyle(e).boxShadow !== "none" || getComputedStyle(e.closest(".node") ?? e).boxShadow !== "none" };
    });
    let at = await look();
    for (let n = 0; n < 80 && (at.over.length || !at.ring); n++) { await sleep(60); at = await look(); }
    assert.ok(!at.over.length && at.ring, `the focus is hidden on ${JSON.stringify(at)}`);
    seen.add(at.name);
    ({ on } = at);
  }
  for (const name of ["Change it Any part of it", "Ask me 2 to answer", "Three others", "Web 4 found", "Why now What is new", "Copycat Can it be copied?", "Numbers How big it could be", "Try it for real A small real test", "Build it nomiss or a PDF", "Work it in Space", "Auto", "Export", "Share", "Open", "Compare", "Search", "Settings", "Help", "New idea", "Go this way", "More about Ask, never list", "Version 2 Only tools Score 31", "Score 31 of 100", "Why they would switch 50"]) assert.ok(seen.has(name), `Tab does not reach ${name}: ${[...seen]}`);
  await page.route(/api\/projects\?id=/, async (route) => { await sleep(300); await route.continue(); }); // where it can be built is not always known at once
  for (const name of ["Open", "Share", "Search", "Settings", "Help", "Compare"]) {
    await button(page, name).focus();
    await page.keyboard.press("Enter");
    const dialog = page.locator(DIALOG);
    await dialog.waitFor();
    await page.waitForFunction(() => document.querySelector("[role=dialog]").contains(document.activeElement)).catch(() => assert.fail(`${name} leaves the focus behind`));
    await sleep(250);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.innerText.split("\n")[0]), name, "what was opened gives the focus back");
  }
  // Building it goes by way of its brief, and comes back to that.
  const brief = page.getByRole("group", { name: "The brief", exact: true }); // not while it is written
  await button(page, "Build it").focus(); await page.keyboard.press("Enter"); await brief.waitFor(); await still(page); await sleep(900);
  await page.keyboard.press("Space"); await page.locator(DIALOG).waitFor(); await page.waitForFunction(() => document.querySelector("[role=dialog]").contains(document.activeElement));
  await sleep(250); await page.keyboard.press("Escape"); await page.locator(DIALOG).waitFor({ state: "detached" });
  assert.ok(await brief.count(), "the brief is gone with the window"); await page.keyboard.press("Escape"); await button(page, "Build it").waitFor(); await still(page);
  // Unless the person went on already: a quick hand opens the next while the last still closes.
  const cdp = await page.context().newCDPSession(page), pace = (playbackRate) => cdp.send("Animation.setPlaybackRate", { playbackRate });
  await cdp.send("Animation.enable");
  await button(page, "Settings").click();
  await page.locator(DIALOG).waitFor();
  await pace(0.1);
  await page.keyboard.press("Escape");
  await button(page, "Help").click();
  await page.locator("[role=dialog][aria-label=Settings]").waitFor({ state: "detached" });
  await pace(1);
  const inHelp = () => document.querySelector("[role=dialog][aria-label=Help]")?.contains(document.activeElement);
  await page.waitForFunction(inHelp); await sleep(100);
  assert.ok(await page.evaluate(inHelp), "what closes takes the focus away from what was opened since");
  await page.keyboard.press("Escape");
  await page.locator(DIALOG).waitFor({ state: "detached" });
  // From a menu too.
  await button(page, "Export").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("[role=menu]")?.contains(document.activeElement));
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await sleep(250);
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Export", "the export gives the focus back");
  await button(page, "Change it").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Only ladders");
  await page.keyboard.press("Escape");
  await page.getByLabel("In your own words").waitFor({ state: "detached" });
}

/** The old and the new just after `el` was pressed: how much one sees of each. All goes fifty times slower, or a slow computer sees only the end. */
async function between(page, cdp, el, next, gone = "[data-slot=tabs-content][hidden]") {
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
  const seen = await el.evaluate(async (el, [next, gone]) => {
    el.click();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const light = (e) => { if (!e?.checkVisibility()) return 0; let l = 1; for (; e; e = e.parentElement) l *= getComputedStyle(e).opacity; return l; };
    const old = [...document.querySelectorAll(".leaving")];
    return [old.length ? Math.min(...old.map(light)) : Math.max(...[...document.querySelectorAll(gone)].map(light)), light([...document.querySelectorAll(next)].find((e) => !e.closest(".leaving")))];
  }, [next, gone]);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  // They have been seen. On a slow computer one that began at the other speed may not come to its end by itself.
  await page.evaluate(() => document.getAnimations().forEach((a) => a.timeline !== document.timeline || a.effect.getComputedTiming().endTime === Infinity || a.finish()));
  await still(page);
  return seen;
}

/** What was read fades out before the next one fades in. */
async function fading() {
  const page = await open("fading"), cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  const fades = async (what, el, next, gone) => { const [was, is] = await between(page, cdp, el, next, gone); assert.ok(was > 0 && is < 1, `${what}: the old at ${was}, the new at ${is}`); };
  const tabs = async (where) => {
    const all = page.getByRole("tab"), many = await all.count();
    assert.ok(many > 1, where);
    for (let i = many - 1; i >= 0; i--) if (await all.nth(i).getAttribute("aria-selected") !== "true") await fades(`${where}, tab ${i + 1}`, all.nth(i), "[data-slot=tabs-content]:not([hidden])");
  };
  await fades("a part", button(page, "Why they would switch"), "[data-size=open1] h2");
  await fades("back to the text", button(page, "Close"), "[data-size=open1] h2");
  await button(page, "Help").click();
  await still(page);
  await tabs("help");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" }); // on a slow computer its tabs would be there for a while beside the next ones
  await button(page, "Open").click();
  await still(page);
  await tabs("an idea");
  await fades("the next version", button(page, "Newer version"), "[role=dialog] [data-slot=tabs-content]");
  await page.keyboard.press("Escape");
  await rewrite(page, "fading", (v) => { v.numbers = NUMBERS; });
  await more(page, "Numbers"); await still(page);
  for (const part of ["The market", "To start", "The sum"]) await fades(`the numbers, ${part}`, page.getByRole("radio", { name: part }), ".panes > section:not([inert])", ".panes > section[inert]");
}

/** What someone wrote is theirs until it was used: it lives through a failure, a stop and a new page. */
async function kept() {
  const page = await open("kept"), field = page.locator("#above > :not(.leaving)").getByLabel("In your own words");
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
  await more(page, "Ask me");
  await asks(page, "Who holds the list?");
  await page.keyboard.press("1");
  await titled(page, "What may it cost?").waitFor();
  await page.reload();
  await more(page, "Ask me");
  await asks(page, "What may it cost?");
  await page.keyboard.press("2");
  await page.getByRole("group", { name: "Version 6, Only tools" }).waitFor();
  assert.deepEqual(saved("kept").versions.at(-1).words.slice(-2), [{ asked: "Who holds the list?", said: "The landlord" }, { asked: "What may it cost?", said: "A little" }]);
  // What is written about a part belongs to that idea, though each has the same parts.
  const part = page.getByLabel("What must be true, in your own words"), to = async (id) => { idea(id); await page.goto(`${address}#${id}`); await page.getByRole("group", { name: "Version 1, First thought" }).waitFor(); await still(page); await button(page, "What must be true").click(); await part.waitFor(); };
  await to("this-one");
  await part.fill("The landlord agrees");
  await to("that-one");
  assert.equal(await part.inputValue(), "", "what was written about one idea is in another");
  await to("this-one");
  assert.equal(await part.inputValue(), "The landlord agrees");
  // What was answered so far goes along with any other change: it is not left behind with this version.
  await page.keyboard.press("Escape");
  await more(page, "Ask me"); await asks(page, "Who holds the list?"); await page.keyboard.press("1"); await titled(page, "What may it cost?").waitFor(); await button(page, "Close").click();
  await change("Tools only.");
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 5, Only tools" }).waitFor();
  assert.deepEqual(saved("this-one").versions.at(-1).words.slice(-2), [{ asked: "Who holds the list?", said: "The landlord" }, { said: "Tools only." }]);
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

/** What a version grew out of shows whole or not at all, however wide the window is, and the one a person is at, with what is on its wires, stands over the middle of the toolbar. */
async function halves() {
  const page = await open("halves", { reducedMotion: "reduce" });
  await button(page, /3\s*With a deposit/).click();
  const seen = async () => {
    // By the second frame the page knows its new size.
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await still(page);
    return page.evaluate(() => {
      const [before, card] = ["2", "3"].map((id) => { const e = document.getElementById("n:" + id), { left, right } = e.getBoundingClientRect(); return { shows: e.checkVisibility({ opacityProperty: true }), left, right }; });
      const { left, width } = document.querySelector("section[aria-label=Tools]").getBoundingClientRect();
      card.right = Math.max(card.right, ...[...document.querySelectorAll("nav > .node")].map((e) => e.getBoundingClientRect().right));
      return { before, card, middle: left + width / 2, edge: document.querySelector("aside nav") ? document.querySelector("aside").getBoundingClientRect().right : 0 };
    });
  };
  for (const side of ["open", "shut"]) {
    if (side === "shut") await page.keyboard.press("ControlOrMeta+b");
    for (const width of [900, 1100, 1280, 1440, 1728, 2000]) {
      await page.setViewportSize({ width, height: 900 });
      const { before, card, middle, edge } = await seen(), where = `${width} wide with the sidebar ${side}`, { left } = before.shows ? before : card;
      assert.ok(left > edge && card.right < width, `${where}: half of a version is in view, from ${left} to ${card.right}`);
      assert.ok(Math.abs((card.left + card.right) / 2 - middle) < 2, `${where}: from ${card.left} to ${card.right} is not over the middle of the toolbar, ${middle}`);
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
  const box = await way.boundingBox(), at = [box.x + box.width * 0.7, box.y + box.height * 0.3], version = page.locator("[id='n:1']"), stood = await version.boundingBox();
  assert.deepEqual(await seen(), { side: "front", facing: true, whole: true });
  await page.mouse.click(...at);
  assert.deepEqual(await seen(), { side: "back", facing: true, whole: true });
  assert.ok(await page.locator("[id='n:way0']").getByText("everyone who lives there").isVisible());
  // What it changes shows in the flower, for as long as the pointer is on it.
  assert.deepEqual(await page.locator(".flower[data-picked] .petal").evaluateAll((all) => all.map((p, i) => p.matches("[data-lit]") && i).filter((i) => i !== false)), [2, 5]);
  await still(page);
  const lit = (all) => all.filter((e) => getComputedStyle(e).color === getComputedStyle(document.body).color).map((e) => e.textContent.replace("\n", " ").replace(/ \d+$/, ""));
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
  await page.getByRole("group", { name: "Version 5, A cupboard for the building" }).waitFor();
  await page.mouse.up();
}

/** The wires of a version run through a tie. It goes with its card and where one drags it, never under a card, and holds what one draws a line across. The map stays where it is. */
async function tying() {
  const page = await open("tying"), ties = page.locator(".tie:not(.off, [data-tie^=can]) .band"), card = (id) => page.locator(`[id='n:${id}']`);
  const middle = async (what) => { const { x, y, width, height } = await what.boundingBox(); return [x + width / 2, y + height / 2]; };
  const rest = () => page.evaluate(async () => { const all = () => [...document.querySelectorAll("[data-to], .tie")].map((e) => e.getAttribute("d") ?? e.getAttribute("transform")).join(); for (let had; had !== all();) { had = all(); for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame); } });
  /** Which wires go through a tie. */
  const held = (n) => page.evaluate((n) => { const { x, y, width, height } = document.querySelectorAll(".tie:not(.off, [data-tie^=can]) .band")[n].getBoundingClientRect(), inside = (p) => p.x > x - 1 && p.x < x + width + 1 && p.y > y - 1 && p.y < y + height + 1; return [...document.querySelectorAll("[data-to]:not([data-down])")].filter((e) => Array.from({ length: 400 }, (_, i) => e.getPointAtLength((e.getTotalLength() * i) / 399).matrixTransform(e.getScreenCTM())).some(inside)).map((e) => `${e.dataset.from}>${e.dataset.to}`); }, n);
  const drag = async ([x, y], [u, v]) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(u, v, { steps: 6 }); }, beside = async () => { const [x, y] = await middle(ties.first()), b = await card(1).boundingBox(); return [x - b.x - b.width, y - b.y - b.height / 2].map(Math.round); };
  // It stays where its wires part while the cards move: past its own, or past what stands beside that.
  await card(2).getByRole("button").click();
  const far = await page.evaluate(async () => { const all = [], end = performance.now() + 700, own = document.getElementById("n:1"), next = document.getElementById("n:2"); while (performance.now() < end) { await new Promise(requestAnimationFrame); await new Promise((ok) => setTimeout(ok)); const x = +/translate\(([^,]+)/.exec(document.querySelector(".tie").getAttribute("transform"))[1]; all.push(Math.min(Math.abs(x - own.offsetLeft - own.offsetWidth - 32), Math.abs(next.offsetLeft - x - 64))); } return all; });
  assert.ok(Math.max(...far) <= 1, `on its way it is ${far} from where they part`);
  await page.keyboard.press("ControlOrMeta+z"); await page.locator("[id='n:1'][role=group]").waitFor();
  await page.keyboard.press("Shift+Digit1");
  await still(page); await rest();
  assert.equal(await ties.count(), 1);
  assert.deepEqual(await held(0), ["1>2", "1>4"]);
  assert.ok(await ties.first().evaluate((e) => { const { x, y, height } = e.getBoundingClientRect(); return Array.from({ length: 9 }, (_, i) => document.elementFromPoint(x - i - 1, y + height / 2)?.closest(".tie")).every((tie) => tie === e.parentElement); }), "it is harder to take when the map is further away");
  // A line across both ties them again, further on.
  const map = await card(1).boundingBox(), [x, y] = await middle(ties.first()), z = map.width / await card(1).evaluate((e) => e.offsetWidth);
  await page.keyboard.down("Shift");
  await drag([x + 24 * z, y - 30 * z], [x + 26 * z, y + 40 * z]);
  assert.equal(await page.locator("main > .tying-says").textContent(), "2 wires"); // over the cards, not under them
  assert.equal(await page.locator("[data-to][data-lit]").count(), 2);
  await page.mouse.up(); await rest();
  assert.deepEqual([await held(0), await held(1)], [["1>2", "1>4"], ["1>2", "1>4"]]);
  // With Shift held a press is still a press.
  await card(2).click(); await page.keyboard.up("Shift");
  await page.locator("[id='n:2'][role=group]").waitFor();
  await page.keyboard.press("ControlOrMeta+z"); await page.locator("[id='n:1'][role=group]").waitFor();
  await page.keyboard.press("Shift+Digit1"); await still(page); await rest();
  // Untied, its wires are free from there on, and those of the other one stay in it.
  await page.mouse.dblclick(...await middle(ties.nth(1))); await rest();
  assert.equal(await ties.count(), 1);
  // It is where the hand is, and stays there, for whoever comes back too.
  const from = await middle(ties.first());
  await drag(from, [from[0] + 10 * z, from[1] - 60 * z]);
  assert.deepEqual((await middle(ties.first())).map((v, i) => Math.abs(v - from[i] - [10, -60][i] * z) < 2), [true, true], "it is not where the hand is");
  await page.mouse.up(); await rest();
  const at = await beside();
  assert.deepEqual(await card(1).boundingBox(), map, "the map comes along");
  await page.reload(); await page.locator(".tie").first().waitFor(); await page.keyboard.press("Shift+Digit1"); await still(page); await rest();
  assert.deepEqual(await beside(), at, "it is not where it was left");
  await drag(await middle(ties.first()), await middle(card(2)));
  const on = await page.evaluate(() => { const t = document.querySelector(".tie .band").getBoundingClientRect(); return [...document.querySelectorAll(".node")].filter((e) => { const r = e.getBoundingClientRect(); return t.left < r.right && t.right > r.left && t.top < r.bottom && t.bottom > r.top; }).map((e) => e.id); });
  assert.deepEqual(on, [], "it lies under a card");
  await page.mouse.up(); await rest();
  await page.mouse.dblclick(...await middle(ties.first())); await rest();
  assert.equal(await ties.count(), 0);
  await page.reload(); await still(page); await rest();
  assert.equal(await ties.count(), 0, "it is back");
  // What the browser kept and nobody can read any more stops nothing.
  await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (key.startsWith("noguess-ties-")) localStorage[key] = "null"; });
  await page.reload(); await ties.first().waitFor();
  // Who wants less motion sees each where it goes, at once.
  const calm = await open("tying-calm", { reducedMotion: "reduce" }), lines = () => calm.evaluate(async () => { await new Promise(requestAnimationFrame); return [...document.querySelectorAll("[data-to]")].map((e) => e.getAttribute("d")); });
  await calm.keyboard.press("Shift+Digit1"); await still(calm); await sleep(300);
  const [u, v] = await middle(calm.locator(".tie .band").first());
  await calm.mouse.move(u, v); await calm.mouse.down(); await calm.mouse.move(u + 8, v - 50); await calm.mouse.up();
  const first = await lines(); await sleep(150);
  assert.deepEqual(await lines(), first, "the wires swing");
  // One hand at a time: a second finger, or a second press with Shift held, does not pull it away from the first, and leaves nothing behind.
  {
    await page.keyboard.press("Shift+Digit1"); await still(page); await rest();
    const fingers = await touching(page), [x, y] = await middle(ties.first()), other = [x + 300, y + 220], after = [x + 340, y + 260], spot = await card(1).boundingBox();
    await fingers("touchStart", [x, y]); await fingers("touchMove", [x, y - 12]); await fingers("touchStart", [x, y - 12], other); await fingers("touchMove", [x, y - 12], after); await rest();
    assert.deepEqual([(await middle(ties.first())).map(Math.round), await card(1).boundingBox()], [[x, y - 12].map(Math.round), spot], "a second finger pulls it away, or moves the map");
    await fingers("touchEnd"); await rest();
    await page.keyboard.down("Shift");
    await fingers("touchStart", [x + 20, y - 90]); await fingers("touchMove", [x + 20, y - 60]); await fingers("touchStart", [x + 20, y - 60], other); await fingers("touchMove", [x + 20, y - 60], after); await fingers("touchEnd");
    await page.keyboard.up("Shift"); await sleep(400);
    assert.equal(await page.locator(".tying, .tying-says").count(), 0, "a line nobody draws is still there");
  }
}

/** Two fingers on the map: it gets as much bigger as they part, what is between them stays there, and the one that is left moves it on. */
async function pinching() {
  const page = await open("pinching", small(390)), card = page.getByRole("group", { name: "Version 1, First thought" }), fingers = await touching(page);
  const at = async () => { await page.evaluate(() => new Promise(requestAnimationFrame)); const { x, y, width } = await card.boundingBox(); return [x, y, width]; }, near = (a, b, what) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1), `${what}: ${a} and ${b}`);
  const [x, y, width] = await at(), k = 220 / 140, big = [190 - (190 - x) * k, 380 - (380 - y) * k, width * k];
  await fingers("touchStart", [120, 380]);
  await fingers("touchStart", [120, 380], [260, 380]);
  for (let i = 5; i <= 40; i += 5) await fingers("touchMove", [120 - i, 380], [260 + i, 380]);
  near(await at(), big, "it does not go with two fingers");
  await fingers("touchMove", [110, 400], [330, 400]);
  near(await at(), [big[0] + 30, big[1] + 20, big[2]], "it does not go along with both");
  await fingers("touchEnd", [110, 400]);
  await fingers("touchMove", [300, 390, 1]);
  near(await at(), [big[0], big[1] + 10, big[2]], "it does not go on with the one that is left");
  await fingers("touchEnd");
  near(await at(), [big[0], big[1] + 10, big[2]], "it jumps when it is let go");
  // What is only pressed still is.
  await page.keyboard.press("Shift+Digit2");
  await still(page);
  await button(page, "The problem").tap();
  await page.getByRole("heading", { name: "The problem" }).waitFor();
}

/** The petals and the stem go from what was known to what is known now, where one can see it. */
async function filling() {
  const page = await open("filling"), cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  const full = (id) => page.locator(`[id='n:${id}'] .bloom .petal .full`).evaluateAll((all) => all.map((e) => +new DOMMatrix(getComputedStyle(e).transform).a.toFixed(2)));
  // Twice as much is twice as large, not twice as long.
  await rewrite(page, "filling", (v) => { v.sheet.points = v.sheet.points.filter((p) => p.text !== "It is free."); });
  const had = [0.71, 0, 0.71, 0.82, 0, 0, 0];
  assert.deepEqual(await full(1), had);
  await button(page, "Why they would switch").click();
  await still(page);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });
  await button(page, "That’s right").click();
  await page.locator("[data-size=open1] li").filter({ hasText: "less awkward" }).getByRole("button", { name: "That’s right", pressed: true }).waitFor();
  assert.deepEqual(await full(1), had, "it is full at once");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await still(page);
  assert.deepEqual(await full(1), [0.71, 0, 0.71, 0.82, 0.71, 0, 0]);
  // What was just made still has the petals of the one it grew out of while it opens.
  await button(page, "Change it").click();
  await page.getByLabel("In your own words").fill("It is for everyone in the house"); // which says who it is for
  await page.evaluate(() => { new MutationObserver(() => { if (document.querySelector("[id='n:5'][role=group]")) for (const a of document.getAnimations()) a.pause(); }).observe(document.body, { childList: true, subtree: true, attributes: true }); });
  await page.keyboard.press("Enter");
  await page.locator("[id='n:5'][role=group]").waitFor({ state: "attached" }); // it stands still at whatever size it had by then
  assert.deepEqual(await full(5), [0.71, 0, 0.71, 0.82, 0.71, 0, 0]);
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
  assert.ok(await page.getByText("Something else").evaluate((e) => !!e.closest("[inert]")), "the other ideas are in the way");
  for (const go of [() => page.reload({ waitUntil: "commit" }), async () => { await button(page, /the other ideas$/).click(); await button(page, /^Something else/).click(); }]) {
    await go();
    const first = await stands();
    await still(page);
    assert.deepEqual(first, [Math.round((await page.locator("[id='n:1']").last().boundingBox()).y)], "it slides to its place");
  }
}

/** What belongs to a text that reads from the right stands on its side: on the card, on a direction and in the panel. A name of it that is too long keeps its beginning. */
async function mirrored() {
  const page = await open("mirrored");
  const sides = async () => {
    await button(page, "Open").click();
    await page.getByRole("tabpanel").waitFor();
    return page.evaluate(() => ["[data-size=open1] h2 + p", "[id='n:way0'] .side", "[role=tabpanel]"].map((at) => getComputedStyle(document.querySelector(at)).direction));
  };
  assert.deepEqual(await sides(), ["ltr", "ltr", "ltr"]);
  await arabic(page, "mirrored");
  assert.deepEqual(await sides(), ["rtl", "rtl", "rtl"]);
  assert.ok(await page.locator("[data-size=open1] button", { hasText: "Guesses" }).evaluate((e) => { const all = e.lastElementChild, n = all.firstElementChild, of = document.createRange(); of.selectNodeContents(all); of.setStartAfter(n); return n.getBoundingClientRect().right <= of.getBoundingClientRect().left + 1; }), "it says of how many before it says how many");
  await rewrite(page, "mirrored", (v) => { v.title = khubz; });
  const cut = (where) => page.evaluate(([title, where]) => [...document.querySelectorAll(`${where} *`)].filter((e) => getComputedStyle(e).textOverflow === "ellipsis" && e.textContent.includes(title)).map((e) => getComputedStyle(e).direction), [khubz, where]);
  await button(page, "Export").click();
  await page.getByRole("menu").waitFor();
  assert.deepEqual(await cut("[role=menu]"), ["rtl"], "a long name is cut off where it begins");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Hide the sidebar").click();
  await button(page, "More").click();
  assert.deepEqual(await cut("#above header"), ["rtl"], "a long name is cut off where it begins on a card");
}

/** What can be done with an idea is on wires around its card: at its side, and under it where other ways will hang. Behind it while there is something else to do. */
async function wiring() {
  const page = await open("wiring"), nav = page.getByRole("navigation", { name: "What you can do with it" }), all = nav.getByRole("button"), card = page.locator("[id='n:1']");
  /** Where they are, and whether each has its wire. The one to the next version goes past all of them. */
  const look = () => page.evaluate(() => {
    const card = document.getElementById("n:1").getBoundingClientRect(), box = (e) => e.getBoundingClientRect(), on = [...document.querySelectorAll("nav > .node")].map((e) => [e, box(e)]);
    const at = (line, part) => { const p = line.getPointAtLength(line.getTotalLength() * part).matrixTransform(line.getScreenCTM()); return [p.x, p.y]; }, off = ([x, y], b) => Math.max(b.left - x, x - b.right, b.top - y, y - b.bottom);
    const past = [...document.querySelectorAll("[data-from='1'][data-to='2']")].flatMap((line) => Array.from({ length: 200 }, (_, i) => at(line, i / 199)));
    return on.map(([e, b]) => ({
      name: e.querySelector("button").innerText.split("\n")[0], side: b.left > card.right ? "right" : b.top > card.bottom ? "below" : "over",
      seen: b.left > 0 && b.right < innerWidth && b.top > 60 && b.bottom < innerHeight - 60 && e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)),
      wired: [...document.querySelectorAll(`[data-to='${e.id.slice(2)}']`)].some((line) => Math.abs(off(at(line, 1), b)) < 2 && Math.abs(off(at(line, 0), card)) < 2),
      apart: on.every(([o, c]) => o === e || Math.max(c.left - b.right, b.left - c.right, c.top - b.bottom, b.top - c.bottom) > 5) && past.every((p) => off(p, b) > 1),
    }));
  });
  const says = (name, side) => ({ name, side, seen: true, wired: true, apart: true }), beside = ["Change it", "Ask me", "Web", "Why now", "Copycat", "Numbers", "Try it for real", "Build it"].map((name) => says(name, "right"));
  assert.deepEqual(new Set((await look()).map((o) => JSON.stringify(o))), new Set([...beside, says("Three others", "below")].map((o) => JSON.stringify(o))));
  const back = async () => { await still(page); await sleep(300); await until(async () => (await look()).filter((o) => o.seen && o.wired && o.apart).length === 9, "they do not come back"); };
  // One thing at a time: the card has all the room, and gives it back.
  const middle = async () => { const { x, width } = await card.boundingBox(), t = await page.locator(TOOLS).boundingBox(); return Math.abs(x + width / 2 - t.x - t.width / 2); };
  await button(page, "Ask me").click();
  await page.getByRole("group", { name: "A question" }).waitFor(); await still(page);
  assert.deepEqual([await all.count(), await middle() < 2], [0, true], "they are there while one answers");
  // Their wires come with them on a computer that is too busy to draw the first of it at once, too.
  await page.evaluate(() => new MutationObserver((_, o) => { if (!document.querySelector("nav > .node")) return; o.disconnect(); for (const end = performance.now() + 700; performance.now() < end;); }).observe(document.body, { childList: true, subtree: true }));
  await page.keyboard.press("Escape");
  await button(page, "Build it").waitFor(); await back();
  // Nor do they stay away when they are wanted again before they are gone.
  await button(page, "Ask me").click(); await page.keyboard.press("Escape");
  await button(page, "More about Ask, never list").waitFor(); await back();
  // Their own tie is theirs: the wires of the versions do not go with it.
  const tie = page.locator(".tie:not(.off) .band").nth(1), next = () => page.locator("[data-to='2']").getAttribute("d");
  let had; do { had = await next(); await sleep(200); } while (had !== await next()); // it swings out first
  const { x, y, width, height } = await tie.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2); await page.mouse.down(); await page.mouse.move(x + 4, y - 60, { steps: 5 }); await page.mouse.up(); await sleep(400);
  assert.ok((await tie.boundingBox()).y < y - 30, "it cannot be dragged"); assert.equal(await next(), had);
  // A part that is picked is what other ways are asked for, and no other.
  await button(page, "Change it").click();
  const which = page.getByRole("group", { name: "Which part" });
  await which.getByRole("button", { name: "Who it is for" }).click();
  await page.getByRole("heading", { name: "Who it is for" }).waitFor(); await still(page);
  assert.deepEqual([await which.getByRole("button", { pressed: true }).allInnerTexts(), await page.locator(TOOLS).getByLabel("In your own words").locator("..").innerText()], [["Who it is for"], "Who it is for, in your own words"]);
  await page.locator(".flower[data-open] .petal").nth(2).click(); // on the flower it is the same
  await page.getByRole("heading", { name: "What it is" }).waitFor();
  assert.deepEqual(await which.getByRole("button", { pressed: true }).allInnerTexts(), ["What it is"]);
  const asks = page.waitForRequest((r) => r.method() === "POST" && /"part"/.test(r.postData() ?? ""));
  await button(page, "Show me three other ways for it").click();
  assert.equal(JSON.parse((await asks).postData()).part, "what");
  await button(page, "More about Way 4").waitFor();
  // In a small window they are behind the toolbar's dots, all of them.
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Hide the sidebar").click();
  await button(page, "More").click();
  assert.deepEqual(await page.locator(TOOLS).locator(".option").allInnerTexts(), CAN.map((what) => what.replace(" for real", "")));
}

/** A PDF is a file: it comes by itself, Nod says so, and the page stays as it is. */
async function saving() {
  const page = await open("saving", { colorScheme: "dark" }), dialog = page.getByRole("dialog"), at = join(home, ".page"), slow = join(home, ".slow");
  await page.evaluate(() => { window.print = () => { window.printed = true; }; });
  const file = async (go) => { const [down] = await Promise.all([page.waitForEvent("download"), go()]); return [down.suggestedFilename(), readFileSync(await down.path(), "latin1")]; };
  writeFileSync(slow, "");
  const made = file(async () => { await button(page, "Export").click(); await page.getByRole("menuitem").first().click(); });
  await page.locator(".mascot[data-does=write]").waitFor();
  // Whoever goes on meanwhile is not held up.
  await button(page, "The problem").click(); await page.getByRole("heading", { name: "The problem" }).waitFor();
  rmSync(slow);
  const [pdf] = await Promise.all([made, page.locator(".says").getByText("Your PDF is ready").waitFor()]); // he says it for two seconds
  assert.deepEqual(pdf, ["Lending in one building, version 1.pdf", "%PDF-1.4 made here\n"]);
  const html = readFileSync(at, "utf8");
  for (const part of ["<title>Lending in one building, version 1</title>", "size: A4", "People buy a drill", "Lendly"]) assert.ok(html.includes(part), `not in the file: ${part}`);
  assert.doesNotMatch(html, /<script|src="http|url\(["']?(http|\/)/, "it asks for something from elsewhere");
  assert.deepEqual(await page.evaluate(() => [window.printed, document.documentElement.classList.contains("dark"), !!document.getElementById("paper")]), [undefined, true, false], "the page itself is printed");
  // From where one builds it too.
  await button(page, "Close").click();
  await toBuild(page);
  await dialog.getByText("As a PDF").waitFor();
  assert.equal((await file(() => dialog.getByRole("button", { name: "Download" }).click()))[0], "Lending in one building, version 1.pdf");
}

/** Every language there is, by the name it has itself: what one types finds it by that or by ours, and the keyboard is enough. */
async function naming() {
  const page = await open("naming"), dialog = page.getByRole("dialog"), list = dialog.getByRole("listbox"), on = () => list.getByRole("option", { selected: true }), more = async () => { await dialog.getByRole("radio", { name: "Other…" }).click(); await list.waitFor(); };
  await button(page, "Export").click(); await page.getByRole("menuitem", { name: "More options…" }).click();
  // On a phone held sideways the window keeps to the screen, and scrolls to what it has no room for.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => { const { top, bottom } = document.querySelector("[role=dialog]").getBoundingClientRect(); return top >= 0 && bottom <= innerHeight; });
  await dialog.getByRole("button", { name: "Close" }).hover({ timeout: 3000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await more();
  assert.ok(await list.getByRole("option").count() > 50);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Which language?");
  for (const typed of ["arab", "العر", "ar"]) { await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.type(typed); assert.equal(await on().innerText(), "العربية\nArabic", typed); }
  // By its whole name, and before what is only partly that comes what they typed.
  const types = async (typed) => { await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.insertText(typed); await sleep(50); return (await list.getByRole("option").allInnerTexts()).map((says) => says.replace("\n", ", ")); };
  assert.deepEqual([await types("tiếng Việt"), await types("Português (Brasil)"), (await types("Canadian French")).slice(0, 2)], [["Tiếng Việt, Vietnamese"], ["Português (Brasil), Portuguese (Brazil)"], ["Canadian French", "Français, French"]]);
  // The Enter that ends a word of an input method picks nothing.
  await page.evaluate(() => { for (const says of [{ isComposing: true }, { keyCode: 229 }]) document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, ...says })); });
  await sleep(200);
  assert.ok(await list.isVisible(), "it is picked in the middle of a word");
  // Down goes to the row below, and what is on the list is seen.
  await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.press("Backspace");
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowDown");
  assert.ok(await on().evaluate((e) => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return a.top >= b.top && a.bottom <= b.bottom && e.id === document.activeElement.getAttribute("aria-activedescendant"); }), "the one it is at is out of sight");
  await page.keyboard.press("Escape");
  await list.waitFor({ state: "detached" });
  assert.ok(await dialog.getByRole("button", { name: "Save as PDF" }).isEnabled(), "Escape closes more than the list");
  // From wherever they are in the window by then.
  await more(); await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Escape");
  await list.waitFor({ state: "detached" });
  assert.ok(await dialog.isVisible() && await dialog.evaluate((e) => e.contains(document.activeElement)), "Escape closes more than the list");
  await more(); await page.keyboard.type("arab"); await page.keyboard.press("Enter");
  await dialog.getByRole("radio", { name: "Arabic", checked: true }).waitFor();
  await dialog.getByText("Translating").waitFor({ state: "detached" });
  // One that is on no list is taken as it is written.
  await more(); await page.keyboard.type("Klingon"); assert.equal(await on().innerText(), "Klingon");
  await page.keyboard.press("Enter");
  await dialog.getByRole("radio", { name: "Klingon", checked: true }).waitFor();
}

/** No tooltip opens over a card that stands on the toolbar, not even under a pointer that never moved. */
async function quiet() {
  const page = await open("quiet"), tips = page.locator("[data-slot=tooltip-content]"), auto = page.getByRole("switch", { name: "Auto" });
  await auto.hover();
  await tips.waitFor();
  await button(page, "Change it").click();
  await page.getByLabel("In your own words").waitFor();
  await tips.waitFor({ state: "detached" }); // the one from before
  const none = async () => { await sleep(700); assert.deepEqual(await tips.allInnerTexts(), [], "a tooltip lies over the card"); };
  await none();
  await auto.hover(); await none();
}

/** What was found stands beside its page's own words and age, and its link opens that page at them, or asks the person to look. What the idea leaves out comes first, and first of that what speaks against it. */
async function proving() {
  const page = await open("proving"), dialog = page.getByRole("dialog"), web = async () => { await button(page, "Open").click(); await dialog.getByRole("tab", { name: /^Web/ }).click(); await still(page); };
  const rows = () => dialog.locator("[role=tabpanel] h3").evaluateAll((all) => all.map((h3) => h3.innerText.replace(/\s+/g, " ").trim())), finds = () => dialog.locator("[role=tabpanel] li").evaluateAll((all) => all.map((li) => [...li.children].map((e) => e.innerText.replace(/\s+/g, " ").trim())));
  await web();
  assert.deepEqual(await rows(), ["Speaks against it not worked in", "What there is already not worked in", "Speaks for it not worked in", "Speaks for it", "What nobody seems to do yet"]);
  assert.deepEqual(await finds(), [["Few come back clean.", "few of them come back clean", "one.example Sep 2024"], ["Lendly", "Lends tools between neighbours.", "lends tools between neighbours", "one.example"],
    ["Most drills run for minutes.", "Check it on one.example"], ["They ask in the chat of the building.", "we just ask in the group, every week", "one.example Feb 2020"]]);
  const links = dialog.locator("[role=tabpanel] li a"), at = "https://one.example/a#:~:text=";
  assert.deepEqual(await links.evaluateAll((all) => all.map((a) => a.getAttribute("href"))), [`${at}few%20of%20them%20come%20back%20clean`, `${at}lends%20tools%20between%20neighbours`, "https://one.example/a", `${at}we%20just%20ask%20in%20the%20group%2C%20every%20week`]);
  await page.context().route("https://one.example/**", (route) => route.fulfill({ contentType: "text/html", body: '<p style="margin: 300vh 0">We lent it all. Few of them come back clean, and some never.</p>' }));
  const [there] = await Promise.all([page.context().waitForEvent("page"), links.first().click()]);
  await there.waitForFunction(() => scrollY > innerHeight); await there.close();
  await dialog.getByText(/^\d\d [A-Z][a-z]{2} \d+, 12 searches, 24k tokens$/).waitFor();
  await dialog.getByText(/^\d\d [A-Z][a-z]{2} \d+, 31k tokens$/).waitFor();
  // How often people type that is seen where they do: by a press, and nothing is asked there before.
  const trends = dialog.getByRole("link", { name: /Trends/ });
  assert.deepEqual([await trends.getAttribute("href"), await trends.getAttribute("rel")], ["https://trends.google.com/trends/explore?date=today%205-y&geo=GB&q=borrow%20a%20drill,tool%20library", "noreferrer"]);
  // One that an earlier noguess saved, which looked on no page: it opens, and says no more than it knows.
  await rewrite(page, "proving", (v) => { delete v.tokens; for (const p of v.sheet.points) { delete p.quote; delete p.date; } if (v.research) { for (const key of ["searches", "tokens", "land", "typed"]) delete v.research[key]; for (const f of ["others", "support", "against"].flatMap((kind) => v.research[kind])) { delete f.quote; delete f.date; } } });
  await web();
  assert.deepEqual(await rows(), ["Speaks against it", "What there is already", "Speaks for it", "What nobody seems to do yet"]);
  assert.deepEqual((await finds()).map((find) => find.at(-1)), Array(4).fill("Check it on one.example"));
  assert.deepEqual([await dialog.getByText(/^\d\d [A-Z][a-z]{2} \d+$/).count(), await trends.count()], [2, 0]);
}

/** The ways out of a page: each gives what came of it. No browser is here to draw a PDF, so that the page prints it itself. */
async function ways(page) {
  await page.route("**/api/pdf", (route) => route.fulfill({ status: 400, contentType: "application/json", body: '{"error":"No browser is here that can do it"}' }));
  await page.evaluate(() => { window.print = () => { window.printed = document.title; }; });
  const pick = async (name) => { await button(page, "Export").click(); await page.getByRole("menuitem", { name }).click(); };
  /** What is on the paper, which is not there for longer than it takes to print it. */
  const paper = async () => {
    await page.waitForFunction(() => window.printed);
    await page.emulateMedia({ media: "print" });
    const got = await page.evaluate(() => {
      const all = document.getElementById("paper"), got = { title: window.printed, text: all.innerText, dir: getComputedStyle(all.querySelector(".cover, .paper")).direction, page: document.querySelector("main").checkVisibility(), wide: [...all.querySelectorAll("*")].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth || getComputedStyle(e, "::before").content !== "none").map((e) => e.outerHTML.slice(0, 120)) };
      // From how much to how much stands in the order it is read in, and how much before what it is.
      const walk = document.createTreeWalker(all, NodeFilter.SHOW_TEXT), is = (node, at) => { const r = document.createRange(); r.setStart(node, at); r.setEnd(node, at + 1); return r.getBoundingClientRect(); };
      /** Whether the one stands left of the other. Where a line ends between them nothing is wrong with either. */
      const before = (node, one, other, should) => { const [a, b] = [is(node, one), is(node, other)]; return Math.abs(a.top - b.top) > a.height / 2 ? should : a.left < b.left; };
      got.mixed = []; got.many = 0;
      for (let node; (node = walk.nextNode());) {
        for (const m of node.data.matchAll(/(\d[\d,.]*)M?\P{L}*(to|إلى)\P{L}*?(\d)/gu)) { got.many++; const should = m[2] === "to"; if (before(node, m.index, m.index + m[0].length - 1, should) !== should) got.mixed.push(node.data); }
        if (got.text.includes("إلى")) for (const m of node.data.matchAll(/\dM?\P{L}*\p{Script=Arabic}/gu)) if (before(node, m.index, m.index + m[0].length - 1, false)) got.mixed.push(node.data);
      }
      window.printed = null; dispatchEvent(new Event("afterprint"));
      return { ...got, after: document.title, left: !!document.getElementById("paper") };
    });
    await page.emulateMedia({ media: null });
    assert.deepEqual([got.page, got.left, got.after, got.wide, got.mixed], [false, false, "noguess", [], []], "the page is on the paper, or the paper stays on the page");
    return got;
  };
  const file = async (go) => { const [down] = await Promise.all([page.waitForEvent("download"), go()]); return { name: down.suggestedFilename(), data: readFileSync(await down.path()) }; };
  /** The words of a drawing, and how it is drawn. */
  const drawn = (svg) => ({ svg, words: svg.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), high: +/height="(\d+)"/.exec(svg)[1] });
  return { pick, paper, file, drawn, shown: async () => drawn(decodeURIComponent((await page.locator("[role=dialog] img[src^='data:image/svg']:not(.leaving *)").getAttribute("src")).split(",").slice(1).join(","))), asked: (to) => { try { return readFileSync(join(temp, "asked"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter(([into]) => into === to).map(([, ...lines]) => lines); } catch { return []; } } };
}
const OURS = /no\s?guess|no\s?miss/i, FOREIGN = /\p{Script=Arabic}/u;

/** What goes out is the person's own: under its name, with each part of it, a guess marked as one, and nothing of ours. */
async function exporting() {
  // In a browser that speaks Arabic: an idea in English stays English all the same.
  const page = await open("exporting", { permissions: ["clipboard-read", "clipboard-write"], locale: "ar-EG" }), { pick, paper, file, drawn, shown } = await ways(page), name = "Lending in one building, version 1";
  await pick("Save as PDF");
  const { title, text, dir } = await paper();
  assert.deepEqual([title, dir], [name, "ltr"], "an idea in English is not asked about");
  for (const part of ["Lending in one building", said, ...PARTS, "Partly known", "Nothing said yet", "1 / 5", "Who pays when it breaks?", "Lendly", "September 28, 2024", "not checked", "one.example", "A cupboard for the building"]) assert.ok(text.includes(part), `not on the paper: ${part}`);
  assert.doesNotMatch(text, OURS);
  assert.doesNotMatch(text, FOREIGN);
  const svg = await file(() => pick("Download as SVG")), { words } = drawn(svg.data.toString());
  assert.equal(svg.name, `${name}.svg`);
  for (const part of ["Lending in one building", said, ...PARTS, "Asking is quicker, and less awkward.", "Found on the web"]) assert.ok(words.includes(part), `not in the picture: ${part}`);
  assert.doesNotMatch(words, OURS);
  const png = await file(() => pick("Download as PNG"));
  assert.deepEqual([png.name, png.data.toString("latin1", 1, 4), png.data.readUInt32BE(16)], [`${name}.png`, "PNG", 2 * +/width="(\d+)"/.exec(svg.data)[1]]);
  await pick("Copy as Markdown");
  const copied = await (await page.waitForFunction(async () => /^# [^]*/.exec(await navigator.clipboard.readText())?.[0])).jsonValue();
  assert.deepEqual(copied.match(/^.*\(A guess\)$/gm), ["- Asking is quicker, and less awkward. (A guess)"]);
  assert.match(copied, /^# Lending in one building\n\n.*\n\n## What is known and what is a guess\n\n### The problem\n\n- People buy a drill/);
  assert.match(copied, /^- \*\*Lendly\*\*: Lends tools between neighbours\. \(https:\/\/one\.example\/a\)$/m);
  for (const [text, says] of [["Few come back clean.", "September 28, 2024"], ["Most drills run for minutes.", "not checked"]]) assert.ok(copied.includes(`\n- ${text} (${says}, https://one.example/a)\n`), `not in the copy: ${says}`);
  assert.doesNotMatch(copied, OURS);
  assert.doesNotMatch(copied, FOREIGN);
  // More of it: another version, what changed since one, and without what the signs mean.
  await pick("More options…");
  const dialog = page.getByRole("dialog"), choose = (row, one) => dialog.getByRole("radiogroup", { name: row }).getByRole("radio", { name: one }).click(), whole = await shown();
  assert.deepEqual(await dialog.locator(".sheet").evaluate((e) => { const at = e.getBoundingClientRect(), box = e.parentElement.getBoundingClientRect(); return ["left", "top", "width", "height"].map((side) => Math.round(at[side] - box[side])); }), [0, 0, 0, 0], "the paper's first page is not in its place in the window");
  assert.deepEqual(await dialog.getByRole("radiogroup", { name: "Language" }).getByRole("radio").allInnerTexts(), ["English", "Other…"], "a language is offered that they never wrote or picked");
  await choose("Version", "2");
  assert.match((await shown()).words, /It starts with tools only\. /);
  await dialog.getByRole("switch", { name: "Legend" }).click();
  const bare = await shown();
  assert.ok(bare.high < whole.high && !bare.words.includes("Found on the web"), "what the signs mean is still there");
  await choose("Compare with", "1");
  assert.match((await shown()).svg, /text-decoration="underline"[^>]*>[^<]*It starts with tools only\./);
  await dialog.getByRole("button", { name: "Save as PDF" }).click();
  const changed = await paper();
  assert.equal(changed.title, "Lending in one building, version 2");
  assert.ok(changed.text.includes("It starts with tools only.") && !changed.text.includes("Lendly"));
  // What was tried and the numbers go along, each with what it stands on, and what they come to.
  await page.keyboard.press("Escape"); await dialog.waitFor({ state: "detached" });
  await rewrite(page, "exporting", (v) => { if (v.id === 1) { v.numbers = NUMBERS; v.brief = PLAN; v.words.push({ asked: TRIES.do, said: "Four of five did.", tried: true, about: TRIES.about, yes: TRIES.yes, no: TRIES.no }); } });
  await has(page, "exporting", { try: { ...trial(1), do: "Put a list on the door." } });
  const more = await ways(page);
  await more.pick("Save as PDF");
  const sum = await more.paper(), all = ["What was tried", TRIES.do, "Four of five did.", `Right if: ${TRIES.yes}`, `Wrong if: ${TRIES.no}`, "The numbers", NUMBERS.title, "Fees", "€12 to €60", "× 20 to 50% of them borrow something", "− €15 to €60", "Something is left 4 of 10 times", "50 ways it can go, all as likely", "To start", "€120 to €300", "+ 40 to 100 euros for a cupboard", "Earned back in a year 1 of 10 times", "The market", "4,000 to 9,000 of them with a chat of the building", "1 in 385 of them is yours after a year", "The brief", "The first version", "In it too", "Not in it", "It works when", ...PLAN.map((it) => it.text), "Put a list on the door."];
  for (const part of all) assert.ok(sum.text.replaceAll("\u2212", "−").includes(part), `not on the paper: ${part}`);
  assert.equal(sum.many, 12);
  await more.pick("Copy as Markdown");
  const written = await (await page.waitForFunction(async () => /^# [^]*What was tried[^]*/.exec(await navigator.clipboard.readText())?.[0])).jsonValue();
  for (const part of ["\n### Fees: €12 to €60\n\n- 30 to 60 homes in the building (A guess)\n- × 20 to 50% of them borrow something (A guess)\n- × 2 euros from each home\n", `\n- **${TRIES.do}** Four of five did.\n  - Right if: ${TRIES.yes}\n  - Wrong if: ${TRIES.no}\n`, "\n**What is left: ", "\n### To start: €120 to €300\n\n- 80 to 200 euros for twenty tools (A guess)\n- + 40 to 100 euros for a cupboard (A guess)\n\n**Months to earn it back: 4 or more**\n\n### The market\n\n- 40,000 to 60,000 people", `\n## The brief\n\n- **The first version**: ${PLAN[0].text}\n- **In it too**: Names on the doors\n- **Not in it**: Payments between neighbours (A guess)\n- **It works when**: ${PLAN[3].text} (A guess)\n`, "\n- Put a list on the door.\n"]) assert.ok(written.includes(part), `not in the copy: ${part}`);
}

/** An idea that is not in English goes out as the person wants it: as it is, in its language, in another one, or in both. They are asked once. */
async function speaking() {
  const page = await open("speaking");
  await arabic(page, "speaking");
  await rewrite(page, "speaking", (v) => { v.numbers = { ...NUMBERS, title: "شهر في عمارة واحدة", unit: "جنيه", lines: [{ name: "الدخل", of: [count("بيت في العمارة", 30, 60), count("جنيه من كل بيت", 10, 20)] }, { name: "الصيانة", out: true, of: [count("جنيه في الشهر", 100, 400)] }], money: "جنيه", once: [count("جنيه ثمن الأدوات", 800, 2000)], people: [count("شخص في المدينة", 3e6, 5e6), count("منهم في عمارات", 800000, 2e6), count("بعد سنة", 60, 200)] }; v.brief = [{ of: "first", text: "جار يطلب مثقابا ومن عنده واحد يرد", basis: "said" }, { of: "not", text: "الدفع بين الجيران", basis: "guess" }, { of: "works", text: "عشرة أشياء تعار في أربعة أسابيع", basis: "guess" }]; });
  const { pick, paper, file, drawn, shown, asked } = await ways(page), dialog = page.getByRole("dialog"), choose = (one) => dialog.getByRole("radio", { name: one, exact: true }).click(), done = () => dialog.getByText("Translating").waitFor({ state: "detached" });
  await pick("Save as PDF");
  await dialog.getByText("Which language do you want?").waitFor();
  assert.ok(!await page.evaluate(() => window.printed), "it is printed before they said so");
  assert.equal(await dialog.getByRole("radiogroup", { name: "Language" }).getByRole("radio", { checked: true }).count(), 0, "one is picked for them");
  await choose("Arabic");
  const own = await paper();
  await dialog.waitFor({ state: "detached" });
  assert.deepEqual([own.dir, own.title, own.many], ["rtl", "Lending in one building، النسخة 1", 10]);
  for (const label of ["المشكلة", "لمن هي", "ما يجب أن يكون صحيحًا", "تخمين", "ما يقوله الويب", "الموجز", "النسخة الأولى", "ليس فيها", "تنجح عندما", "تكلفة البداية", "تعود التكلفة خلال سنة", "من كل 10 مرات", "50 احتمالًا، كلها متساوية", "السوق", "منهم معك بعد سنة"]) assert.ok(own.text.includes(label), `not in Arabic: ${label}`);
  for (const label of [...PARTS, "A guess", "The brief", "To start", "of 10 times", "as likely", "yours after"]) assert.ok(!own.text.includes(label), `still in English: ${label}`);
  const svg = await file(() => pick("Download as SVG"));
  assert.equal(svg.name, "Lending in one building، النسخة 1.svg", "they are asked again");
  assert.ok(drawn(svg.data.toString()).words.includes("المشكلة"));
  assert.deepEqual(asked("Arabic"), [], "what is known here is asked of the model");
  // Both of them, beside each other, each on the side it is read from.
  await pick("More options…");
  // For as long as it is at it, what was there before cannot be had. Watched from inside: from here it may be over by then.
  await dialog.evaluate((e) => { window.seen = []; new MutationObserver(() => { if (e.innerText.includes("Translating")) window.seen.push([...e.querySelectorAll("button")].filter((b) => /PDF|PNG/.test(b.innerText)).every((b) => b.disabled) || !!e.querySelector(".paper.two")); }).observe(e, { childList: true, subtree: true, attributes: true }); });
  await choose("Both");
  await page.waitForFunction(() => window.seen.length);
  await done();
  assert.ok(await page.evaluate(() => window.seen.every(Boolean)), "what was there before goes out");
  assert.deepEqual(await dialog.locator(".paper.two .cover .row:first-of-type > div").evaluateAll((all) => all.slice(0, 2).map((e) => [e.lang, getComputedStyle(e).direction])), [["ar", "rtl"], ["en", "ltr"]]);
  const [right, left] = await dialog.locator(".paper.two .cover .row > div").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().left)); // the one before it is still fading out
  assert.ok(right > left, "the languages are not beside each other");
  const both = (await shown()).words;
  for (const part of ["المشكلة", "The problem", "There bread bread"]) assert.ok(both.includes(part), `not in both: ${part}`);
  // Another version: only what is new in it is asked for.
  const had = asked("English").flat();
  await page.evaluate(() => { window.seen = []; });
  await dialog.getByRole("radiogroup", { name: "Version" }).getByRole("radio", { name: "2" }).click();
  await page.waitForFunction(() => window.seen.length);
  await done();
  assert.deepEqual(asked("English").flat().slice(had.length), [`${khubz} It starts with tools only.`, "Only tools"]);
  // One that fails says why, and what was there can still be had.
  await choose("Other…");
  await dialog.getByLabel("Which language?").fill("BREAK");
  await page.keyboard.press("Enter");
  await dialog.getByRole("alert").getByText("not logged in").waitFor();
  assert.ok(await dialog.getByRole("radio", { name: "Both" }).isChecked());
  await choose("As is");
  await dialog.locator(".paper[dir=rtl]:not(.two)").getByText("The problem", { exact: true }).first().waitFor();
  assert.deepEqual(saved("speaking").out, []);
  await dialog.getByRole("button", { name: "Save as PDF" }).click();
  assert.equal((await paper()).many, 10); // ours around it, theirs in it
}

/** A new idea begins in one slim bar: the other ways to begin stand behind it, and duck into it as one writes. */
async function beginning() {
  const page = await open("beginning", { viewport: { width: 1280, height: 760 } }), field = page.getByRole("textbox", { name: "Your idea" }); // not the one that fades out with the idea before
  await button(page, "New idea").click();
  await still(page);
  /** Which of its cards one can see and press. */
  const cards = () => page.evaluate(() => [...document.querySelectorAll(".fan > button")].filter((b) => { const { x, y, width, height } = b.querySelector(".card > span").getBoundingClientRect(); return b.contains(document.elementFromPoint(x + width / 2, y + height / 2)); }).map((b) => b.innerText));
  const bar = () => page.locator(".bar").evaluate((e) => { const { bottom, height } = e.getBoundingClientRect(); return { bottom: Math.round(bottom), height }; }), all = ["From nomiss", "Your notes", "An example"];
  const empty = await bar();
  assert.ok(empty.height < 56, `the bar is ${empty.height} high with nothing in it`);
  assert.deepEqual(await cards(), all);
  assert.ok(await field.evaluate((e) => e === document.activeElement), "one cannot begin to write at once");
  await page.keyboard.type("Neighbours lend");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("each other things.");
  await still(page);
  assert.deepEqual(await cards(), [], "they stand in the way of what one writes");
  assert.equal(await field.inputValue(), "Neighbours lend\neach other things.");
  const long = await bar();
  assert.ok(long.height > empty.height + 20 && long.bottom === empty.bottom, `it does not grow upwards: ${JSON.stringify([empty, long])}`);
  await page.reload();
  await page.locator("aside").waitFor();
  await still(page);
  assert.match(await field.inputValue(), /^Neighbours/, "what one began to write is gone");
  await field.fill("");
  await still(page);
  assert.deepEqual(await cards(), all, "they do not come back");
  // From the keyboard too, and the bar says what each one is.
  await page.keyboard.press("Shift+Tab");
  await page.getByText("This is how rough it may be").waitFor();
  const notes = async (name, text) => { const picks = page.waitForEvent("filechooser"); await button(page, "Your notes").click(); await (await picks).setFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) }); };
  for (const [name, text, why] of [["holiday.txt", Buffer.from([0xff, 0xd8, 0xff, 0]), "holiday.txt is not a text file"], ["all.md", "x".repeat(8001), "all.md is longer than the 8,000 letters that fit here"], ["none.md", " \n", "There is nothing in none.md"]]) {
    await notes(name, text);
    await page.getByText(why).waitFor();
    assert.equal(await field.inputValue(), "");
  }
  await notes("notes.md", "\ufeffOne shelf for the whole building.\n");
  await page.waitForFunction(() => document.querySelector(".bar textarea").value);
  assert.equal(await field.inputValue(), "One shelf for the whole building.");
  assert.ok(await field.evaluate((e) => e === document.activeElement));
  assert.equal(await page.locator(WRONG).count(), 0, "it still says that it did not work");
  await field.fill("");
  await still(page);
  // The example writes itself. Sent before its end, all of it is sent, once.
  await button(page, "An example").click();
  await page.waitForFunction(() => document.querySelector(".bar textarea").value.length > 5);
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: /^Version 1/ }).waitFor();
  await titled(page, "Who holds the list?").waitFor(); // it goes on to its score at once
  const made = readdirSync(temp).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(temp, f), "utf8"))).filter((i) => /^Everyone in my building/.test(i.versions[0].text));
  assert.equal(made.length, 1);
  assert.match(made[0].versions[0].words[0].said, /^Everyone in my building .* each other things\?$/);
  await button(page, "New idea").click();
  assert.equal(await field.inputValue(), "", "what was used is gone");
  // The flower stands above the bar, and glides to the side as the idea is sent: it does not jump there.
  await still(page);
  const middle = (what) => page.locator(what).first().evaluate((e) => { const { x, width } = e.getBoundingClientRect(); return x + width / 2; }), flower = ".flower[data-open]", from = await middle(flower);
  assert.ok(Math.abs(from - await middle(".bar")) < 1, "the flower is not above the bar");
  const cdp = await page.context().newCDPSession(page), words = "A crate in the hall where neighbours leave what others may borrow.";
  await field.fill(words);
  await still(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.01 });
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: /^Version 1/ }).waitFor();
  const soon = await middle(flower);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await page.evaluate(() => document.getAnimations().forEach((a) => a.timeline !== document.timeline || a.effect.getComputedTiming().endTime === Infinity || a.finish()));
  await still(page);
  const to = await middle(flower);
  assert.ok(from - to > 100 && from - soon < (from - to) / 2, `it jumps to the side: from ${from} over ${soon} to ${to}`);
  // Closed, what they are asked waits, and their words are there to read.
  await titled(page, "Who holds the list?").waitFor(); await still(page); await page.keyboard.press("Escape"); await page.getByText(words).first().waitFor();
}

/** Who does nothing for a while Nod shows the way, as a mouse like any other: small, upright, his name on it, its tip at the end of the words. What is under it can be pressed. */
async function showing() {
  await Promise.all(Object.entries(LOOKS).map(async ([name, options]) => {
    const page = await open(`showing-${name}`, options), picture = async (what) => process.env.SHOTS && page.screenshot({ path: join(process.env.SHOTS, `${name}-${what}.png`) });
    const is = (does) => page.locator(`.mascot[data-does="${does}"]`).waitFor();
    const points = async (el, says) => {
      await is("points");
      const look = () => el.evaluate((e) => {
        const words = document.createRange(); words.selectNodeContents(e);
        const end = [...words.getClientRects()].at(-1), [, x, y] = /translate\((\S+) (\S+)\)/.exec(document.querySelector(".over > svg > g").getAttribute("transform")), b = document.querySelector(".mascot [data-rim=body]").getBoundingClientRect(), tag = document.querySelector(".says > span")?.getBoundingClientRect();
        return { x: +x, y: +y, off: Math.hypot(x - end.right, y - end.bottom), wide: b.width, tall: b.height, says: document.querySelector(".says")?.textContent, below: tag && tag.top > end.bottom && tag.bottom <= innerHeight && tag.right <= innerWidth };
      });
      let at;
      await until(async () => { at = await look(); return at.off < 3.5 && at.wide < 18 && at.tall > at.wide && at.tall < 26 && at.says === says && at.below; }, "it is no mouse at the end of the words");
      return at;
    };
    // Whoever has more than one idea has been here before: this one is new.
    await page.evaluate(() => localStorage.setItem("noguess-known", "")); await rewrite(page, `showing-${name}`, (v) => { v.sheet.points = v.sheet.points.filter((p) => p.basis !== "found"); delete v.directions; }); // no score yet, and no search he would hurry to
    await page.waitForFunction(() => performance.now() > 18000);
    assert.notEqual(await page.locator(".mascot").getAttribute("data-does"), "points", "he does not let one read");
    const { x, y } = await points(button(page, /^Answer 2 questions/), options.hasTouch ? "NodOn from here" : "NodPress Space");
    await picture("shows-next");
    await page.mouse.click(x, y);
    await points(page.locator(".node [role=group] h2"), "Nod");
    await picture("shows-question");
    await is(""); await page.locator(".mascot [data-face]").waitFor(); // he comes back out of it
    // Something opens before what he points at: he leaves off.
    await page.evaluate(() => dispatchEvent(new CustomEvent("mascot", { detail: ["points", "", document.querySelector(".node [role=group] h2")] })));
    await is("points"); await page.keyboard.press("ControlOrMeta+k"); await is("");
    await page.keyboard.press("Escape");
  }));
}

/** A page with Nod on it, who thinks of nothing by himself: that is up to chance. And a way to wait until he does something. */
async function withNod(id) {
  const page = await fresh(id);
  await page.addInitScript((key) => {
    Math.random = () => 0.9; localStorage.setItem("mascot", "met"); sessionStorage.setItem("mascot", "met"); localStorage.setItem("noguess-key", key);
    new MutationObserver(() => { window.greeted ||= !!document.querySelector("[data-does=hello]"); window.fell ||= !!document.querySelector("[data-does=falls]"); }).observe(document, { attributes: true, childList: true, subtree: true }); // both are over soon
  }, key);
  idea(id);
  await page.goto(`${address}#${id}`);
  const is = async (does, on = page) => { await on.locator(`.mascot[data-does="${does}"]`).waitFor(); assert.doesNotMatch(await on.locator(".mascot").innerHTML(), /NaN|undefined/, does); };
  await page.waitForFunction(() => window.greeted);
  await is("");
  await button(page, "The problem").click(); // where someone is at something he shows nobody the way on
  return [page, is];
}
/** The longest time in which nothing of the page was drawn anew, out of `ms`. */
const rests = async (on, ms) => on.evaluate((ms) => new Promise((ok) => {
  const real = window.requestAnimationFrame, from = performance.now(), at = [from];
  window.requestAnimationFrame = (f) => { at.push(performance.now()); return real(f); };
  setTimeout(() => { window.requestAnimationFrame = real; at.push(performance.now()); ok(Math.max(...at.slice(1).map((t, i) => t - at[i]))); }, ms);
}), ms);

/** Nod lives under the flower: he looks where the hand is, and can be petted, carried off and thrown. Nothing of him runs while nothing happens. */
async function living() {
  const [page, is] = await withNod("living"), nod = page.locator(".mascot");
  const box = () => nod.locator("[data-whole]").boundingBox(), hand = async (x, y) => { const b = await box(); await page.mouse.move(b.x + b.width / 2 + x, b.y + b.height / 2 + y, { steps: 4 }); };
  /** How far to the right his eyes are, and how far down. */
  const eyes = () => nod.evaluate((g) => ["1", "2"].map((n) => [...g.querySelectorAll("[data-eye]")].reduce((sum, e) => sum + +/\((\S+) (\S+)\)/.exec(e.getAttribute("transform"))[n], 0) / 2));
  for (const [where, x, y, ok] of [["left", -300, 0, (at) => at[0] < -0.15], ["right", 300, 0, (at) => at[0] > 0.15], ["up", 0, -200, (at) => at[1] < -0.08], ["down", 0, 200, (at) => at[1] > 0.05]]) {
    await hand(x, y);
    let at = await eyes();
    for (let i = 0; i < 20 && !ok(at); i++) { await hand(x + (i % 2), y); await sleep(150); at = await eyes(); } // he looks after a hand only while it moves
    assert.ok(ok(at), `he does not look ${where}, where the hand is: ${at}`);
  }
  assert.ok(await rests(page, 4000) > 700, "he never comes to rest");
  // A poke, and carried off: the map stays where it is, and he comes back to his flower.
  const map = () => page.locator(".world").evaluate((e) => e.style.transform), stood = await map(), home = await box();
  await hand(0, 0); await page.mouse.down(); await page.mouse.up();
  await is("giggle"); await is("");
  await hand(0, 0); await page.mouse.down(); await hand(160, -60);
  await is("held");
  await until(async () => (await box()).x > home.x + 100, "he does not come along");
  await sleep(300); // he comes to rest there
  assert.equal(await map(), stood);
  // Where the hand is he is, in each frame: quick, resting and trembling.
  await page.evaluate(() => {
    const whole = document.querySelector(".mascot [data-whole]"), at = [NaN, NaN]; let drawn = at;
    addEventListener("pointermove", (e) => { at[0] = e.clientX; at[1] = e.clientY; }, true);
    window.off = [];
    // The hand of the last frame, and where he is once that is drawn: a timer may come only after the next one.
    (function each() { requestAnimationFrame(() => { drawn = [...at]; setTimeout(() => { const [x, y] = drawn, neck = new DOMPoint(0, -0.9).matrixTransform(whole.getScreenCTM()); if (x) window.off.push(Math.hypot(neck.x - x, neck.y - y)); }); each(); }); })();
  });
  for (let i = 0; i < 50; i++) { await page.mouse.move(800 + 250 * Math.sin(i / 5), 400 + 60 * Math.sin(i / 3)); await sleep(8); }
  for (let i = 0; i < 30; i++) { await page.mouse.move(800 + i % 2, 400); await sleep(8); }
  await sleep(300);
  const off = await page.evaluate(() => window.off);
  assert.ok(off.length > 30 && Math.max(...off) < 1.5, `he does not keep still in the hand, ${Math.max(...off)} px off it: ${off.map((n) => n.toFixed(1))}`);
  // Put down anywhere, he soon goes home.
  const lets = async () => { await page.evaluate(() => { window.fell = false; }); await page.mouse.up(); await page.waitForFunction(() => window.fell); }, back = () => page.locator(".flower .mascot").waitFor();
  await lets(); await back();
  /** Carried there, then thrown, this far in each of so many moves. */
  const throws = async (x, y, dx, dy, many) => {
    await hand(0, 0); await page.mouse.down(); await page.mouse.move(x, y, { steps: 5 }); await is("held");
    for (let i = 1; i <= many; i++) { await sleep(12); await page.mouse.move(x + i * dx, y + i * dy); }
    await lets();
  };
  // Against the side of the window he is a ball, bounces off it, and none of him is ever far outside. Where the computer is slow the hand may have stopped before it lets go: that is no throw. The moment he touches it may lie between two pictures.
  let flight = [0]; const bounced = () => Math.max(...flight) > 1340 && Math.max(...flight) - flight.at(-1) > 20;
  for (let i = 0; i < 5 && !bounced(); i++) {
    await back(); await throws(700, 500, 70, 0, 9);
    flight = await page.evaluate(() => new Promise((ok) => { const at = [], step = () => { const b = document.querySelector(".mascot [data-whole]").getBoundingClientRect(); at.push(b.x + b.width / 2); at.length < 60 ? requestAnimationFrame(step) : ok(at); }; step(); }));
  }
  assert.ok(Math.max(...flight) < 1440 && bounced(), `he does not bounce off the wall: ${flight.map(Math.round)}`);
  await back();
  // To him the bar and the card on it are solid, from the side, from above and from below, however fast he is: he rolls over none of their buttons.
  const deep = () => page.evaluate(() => new Promise((ok) => {
    const solid = [...document.querySelectorAll("#above > section, section[aria-label=Tools]")].map((e) => e.getBoundingClientRect());
    let most = 0;
    (function each() {
      const him = document.querySelector(".mascot"), b = him.querySelector("[data-whole]").getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (him.dataset.does !== "falls") return ok(most);
      most = Math.max(most, ...solid.map((s) => Math.min(x - s.left, s.right - x, y - s.top, s.bottom - y)));
      requestAnimationFrame(each);
    })();
  }));
  /** On the edge of the card, where he belongs while it is open. */
  const looks = () => page.waitForFunction(() => { const him = document.querySelector(".over .mascot [data-whole]")?.getBoundingClientRect(), card = document.querySelector("#above > section").getBoundingClientRect(); return him && Math.abs(him.bottom - card.y) < 12 && Math.abs(card.right - 76 - him.x - him.width / 2) < 12; });
  await button(page, "Change it").click(); await still(page); await looks();
  const bar = await page.getByRole("region", { name: "Tools" }).boundingBox(), card = await page.locator("#above > section").boundingBox(), ground = bar.y + bar.height - 8;
  for (const [what, ...way] of [["the bar", bar.x - 240, ground, 40, 0, 4], ["the card", card.x + card.width / 2, 60, 0, 60, Math.floor((card.y - 100) / 60)], ["the card from below", card.x - 160, ground, 45, -5, 3]]) {
    await throws(...way);
    const most = await deep();
    assert.ok(most < 1, `he gets ${Math.round(most)} px into ${what}`);
    await looks();
  }
  await page.keyboard.press("Escape"); await back(); await sleep(1000); // the idea takes the room of the card, and he goes with it
  // Let go over what one reads or presses he does not lie down there: he goes home at once.
  await hand(0, 0); await page.mouse.down(); await page.mouse.move(150, 400, { steps: 5 }); await is("held"); await sleep(300); await page.mouse.up();
  const since = Date.now(); await back();
  assert.ok(Date.now() - since < 1800, `he is in the way in the sidebar for ${Date.now() - since} ms`);
  // As large as ever, however near one looks.
  await page.mouse.move(900, 300);
  await page.keyboard.down("ControlOrMeta"); for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -120); await page.keyboard.up("ControlOrMeta");
  await sleep(1200);
  assert.ok((await box()).height < 60, `he grows with the map: ${(await box()).height}`);
}

/** What the AI does Nod does, and an idea the AI is at is not handed over. Who wants nothing to move has him as still as a picture. */
async function helping() {
  const [page, is] = await withNod("helping");
  await button(page, "Close").click();
  await rewrite(page, "helping", (v) => { v.text += " SLOWLY"; delete v.directions; delete v.questions; delete v.research; });
  const hands = button(page, "Build it"), stands = button(page, /^Not settled|^Shaping|mark it as something else$/), listed = async (what) => { await page.keyboard.press("ControlOrMeta+k"); await page.getByRole("combobox").fill(what); await sleep(200); const n = await page.getByRole("option", { name: new RegExp("^" + what) }).count(); await page.keyboard.press("Escape"); await page.getByRole("dialog").waitFor({ state: "detached" }); return n; };
  assert.ok(await hands.isEnabled() && await stands.isEnabled() && await listed("Build it") && await listed("Mark as"));
  await more(page, "Other ways"); await is("write");
  if (process.env.SHOTS) { await sleep(700); await page.screenshot({ path: join(process.env.SHOTS, "types.png") }); }
  // An idea the AI is at is not handed over, nor put away.
  assert.ok(!await hands.count() && await stands.isDisabled() && !await listed("Build it") && !await listed("Mark as"), "it can be handed over or put away while the AI works on it");
  await button(page, "Stop").click(); await is("");
  assert.ok(await hands.isEnabled() && await stands.isEnabled());
  await more(page, "Web"); await is("search");
  // When he has pointed at something he goes on with what the AI does.
  await button(page, "Stop").evaluate((e) => dispatchEvent(new CustomEvent("mascot", { detail: ["points", "", e] })));
  await is("points"); await is("search");
  await button(page, "Stop").click(); await is("");
  await rewrite(page, "helping", (v) => { v.text = v.text.replace("SLOWLY", "BREAK"); });
  await Promise.all([is("oops"), more(page, "Other ways")]);
  // Nor does he leave it to show the way on: what did not work is what they are at now.
  await sleep(2800); assert.notEqual(await page.locator(".mascot").getAttribute("data-does"), "points", "he shows the way on over what went wrong");
  // Who wants nothing to move sees the same in his face, and nothing runs.
  const calm = await open("calm", { reducedMotion: "reduce" });
  await is("", calm); await sleep(2500); await is("", calm);
  assert.ok(await calm.locator(".mascot [data-eye]").first().evaluate((e) => e.getBBox().height) > 0.3, "his eyes are shut");
  assert.ok(await rests(calm, 1000) > 900, "he moves for who wants nothing to move");
}

/** Settings have him as a cat, as a dot with a face and as no more than a dot. He stands on their edge as one chooses, and does the same as either. */
async function choosing() {
  for (const [had, has] of [[true, 1], [false, 0]]) { // it was a switch once
    const page = await fresh("an old choice");
    await page.addInitScript(([key, mascot]) => { localStorage.setItem("noguess-key", key); localStorage.setItem("noguess-prefs", JSON.stringify({ mascot })); }, [key, had]);
    idea("choosing-had"); await page.goto(`${address}#choosing-had`); await page.locator(".bloom .petal").first().waitFor(); await (has ? page.locator(".mascot").waitFor() : sleep(300));
    assert.deepEqual([await page.locator(".mascot").count(), await page.locator("[data-needs] .bloom .dot").count()], [has, 1 - has], `${had} was stored`);
  }
  await Promise.all(Object.entries(LOOKS).map(async ([name, options]) => {
    const page = await open(`choosing-${name}`, options), nod = page.locator(".mascot"), panel = page.getByRole("dialog", { name: "Settings" });
    const choose = async (what) => { await panel.getByRole("radio", { name: what, exact: true }).click(); await still(page); };
    // A phone remembers whether the sidebar was open.
    const settings = async () => { if (await button(page, "Show the sidebar").count()) await button(page, "Show the sidebar").click(); await button(page, "Settings").click(); await still(page); };
    await settings();
    // He is a dot once nothing of the cat is left, and the other way round.
    const looks = () => nod.evaluate((g) => ["[data-mouth]", "[data-hand]"].map((q) => g.querySelector(q).style.display !== "none").concat(+/scale\((\S+)/.exec(g.querySelector("[data-whiskers]").getAttribute("transform"))[1] < -0.5));
    const turns = (to) => until(async () => String(await looks()) === String(to), `he does not turn into it: ${to}`);
    await turns([false, false, true]);
    // On its upper edge one sees him, however little room there is.
    const stands = async () => { const [him, it] = [await nod.locator("[data-whole]").boundingBox(), await panel.boundingBox()]; return him.y < it.y - 10 && Math.abs(him.y + him.height - it.y) < 12 && him.x > it.x && him.x + him.width < it.x + it.width; };
    await until(stands, "he does not stand on the edge of the settings");
    await choose("Dot with a face"); await turns([true, true, false]);
    if (process.env.SHOTS) { await sleep(500); await page.screenshot({ path: join(process.env.SHOTS, `${name}-choosing.png`) }); }
    for (const what of ["think", "search", "read", "write", "ask", "glad", "oops"]) {
      await page.evaluate((what) => dispatchEvent(new CustomEvent("mascot", { detail: [what] })), what);
      await page.locator(`.mascot[data-does="${what}"]`).waitFor(); await sleep(150);
      assert.doesNotMatch(await nod.innerHTML(), /NaN|undefined/, what);
    }
    await choose("Plain dot"); await nod.waitFor({ state: "detached" });
    await page.reload(); await page.locator("[data-needs] .bloom .dot").waitFor(); await sleep(400);
    assert.equal(await nod.count(), 0, "he is there again");
    await settings();
    await choose("Cat"); await nod.waitFor(); await turns([false, false, true]);
  }));
}

/** What the browser does for paper is no change of the theme. */
async function printing() {
  // Only a browser that is dark itself tells the page of light paper: one that is told to look dark does not.
  const dark = await chromium.launch({ channel: "chrome", args: ["--force-dark-mode"] });
  try {
    const page = await dark.newPage({ colorScheme: null });
    idea("printing");
    await page.addInitScript((key) => localStorage.setItem("noguess-key", key), key);
    await page.goto(`${address}#printing`);
    await page.locator("aside").waitFor();
    const all = await page.evaluate(() => { window.themes = []; const html = document.documentElement; new MutationObserver(() => themes.push(html.className)).observe(html, { attributeFilter: ["class"] }); return [html.classList.contains("dark"), matchMedia("(prefers-color-scheme: dark)").matches]; });
    assert.deepEqual(all, [true, true]);
    await page.pdf(process.env.SHOTS && { path: join(process.env.SHOTS, "printing.pdf"), preferCSSPageSize: true });
    await sleep(300);
    assert.deepEqual(await page.evaluate(() => [document.documentElement.classList.contains("dark"), themes.filter((c) => !/\bdark\b/.test(c))]), [true, []], "the theme changes as it prints");
  } finally { await dark.close(); }
}

/** The version says when there is a newer one, what changed in it, and gets it once it is held. */
async function updating() {
  const page = await fresh("updating", { bypassCSP: true }), old = readFileSync(join(import.meta.dirname, "../Cargo.toml"), "utf8").match(/^version = "(.+)"/m)[1], posts = [];
  await page.addInitScript((key) => localStorage.setItem("noguess-key", key), key);
  const says = (data) => ({ contentType: "application/json", body: JSON.stringify(data) }), foot = page.locator("aside footer");
  let why = null, went = says({ error: "npm: EACCES permission denied" });
  await page.route("**/api/update*", (route) => route.request().method() === "POST" ? (posts.push(1), route.fulfill(went)) : route.fulfill(says({ data: { version: old, latest: "9.9.9", newer: true, why, releases: [{ version: "9.9.9", date: "2027-01-02", says: "- **Better.** With `much` more\n- [How](https://one.example/a)\n  it went" }, { version: old, date: null, says: "- **Good.**" }] } })));
  idea("updating");
  await page.goto(`${address}#updating`);
  await foot.getByRole("button", { name: "Update to 9.9.9" }).click();
  const panel = page.getByRole("dialog", { name: "Version" }), hold = panel.getByRole("button", { name: "Hold to update" });
  await panel.getByText("noguess 9.9.9 is out").waitFor();
  await still(page);
  await clean(page, "a newer version", "[role=dialog]");
  assert.deepEqual(await panel.getByRole("listitem").allInnerTexts(), ["Better. With much more", "How it went", "Good."]);
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "updating.png") });
  // A press is not enough, and letting go half way neither.
  await hold.click();
  await hold.hover(); await page.mouse.down(); await sleep(600); await page.mouse.up(); await sleep(900);
  assert.equal(posts.length, 0, "a press alone replaces the program");
  const holds = async () => { const had = posts.length; await hold.hover(); await page.mouse.down(); await until(() => posts.length > had, "held for long, it still does not begin"); await page.mouse.up(); };
  await holds();
  await panel.getByRole("alert").getByText("EACCES").waitFor();
  assert.equal(posts.length, 1);
  await page.keyboard.press("Escape");
  // What is being written is not lost with the page.
  await button(page, "Change it").click();
  await page.locator(TOOLS).getByRole("textbox").fill("Tools only");
  await foot.getByRole("button", { name: "Update to 9.9.9" }).click();
  went = says({ data: null });
  let loads = 0;
  page.on("load", () => loads++);
  await page.route(address, async (route) => { const is = await route.fetch(); await route.fulfill({ response: is, body: (await is.text()).replace(`content="${old}"`, 'content="9.9.9"') }); });
  await holds();
  await panel.getByText("9.9.9 runs now").waitFor();
  assert.equal(loads, 0, "what was being written is gone");
  await panel.getByRole("button", { name: "Open it" }).click();
  await foot.getByRole("button", { name: "v9.9.9, what is new" }).or(foot.getByRole("button", { name: "Update to 9.9.9" })).waitFor();
  // Where nothing here can bring it, it says how it comes.
  why = "This one was built from its source: pull that and build it again";
  await page.reload();
  await foot.getByRole("button", { name: "Update to 9.9.9" }).click();
  await panel.getByText(why).waitFor();
  assert.equal(await hold.count(), 0);
}

/** One thing after the other: Space is the way on from anywhere, a number answers, and what is left goes to the AI. What is asked is not passed by with a tap. */
async function stepping() {
  const page = await open("stepping"), step = page.locator(".node [role=group]"), asked = (text) => titled(page, text).waitFor();
  const unsure = step.getByRole("button", { name: /I don’t know/ }), next = onTo(page), says = async (what) => assert.match(await next.innerText(), what);
  /** Keeps Space pressed so long. */
  const hold = async (ms) => { await page.keyboard.down("Space"); await sleep(ms); await page.keyboard.up("Space"); };
  /** The page stands still for so long, from the next key on. */
  const stands = (ms) => page.evaluate((ms) => addEventListener("keydown", () => setTimeout(() => { for (const end = performance.now() + ms; performance.now() < end;); }), { once: true }), ms);
  await rewrite(page, "stepping", (v) => { delete v.research; delete v.directions; v.sheet.points = v.sheet.points.filter((p) => p.basis !== "found"); }); // there is no score yet
  await says(/^Answer 2 questions\s*Space$/);
  await page.keyboard.press("Space");
  await asked("Who holds the list?");
  // A tap is no answer, nor is it one for who lets go too soon or does something else meanwhile.
  await still(page); await says(/^I don’t know\s*Hold Space$/);
  for (const ms of [0, 0, 0, 250]) { await hold(ms); await sleep(120); }
  await page.keyboard.down("Space"); await sleep(200); await page.mouse.click(1000, 780); await sleep(600); await page.keyboard.up("Space");
  await page.keyboard.down("Space"); await sleep(200); await page.evaluate(() => dispatchEvent(new Event("blur"))); await sleep(600); await page.keyboard.up("Space");
  await stands(700); await hold(0);
  await sleep(300);
  await asked("Who holds the list?");
  assert.deepEqual([await unsure.getAttribute("aria-pressed"), await page.locator("[data-holds]").count()], ["false", 0], "it is passed by with a tap");
  // Held, that row and the button fill up, it is ticked, and then it goes on: by one, however long it is held.
  await page.evaluate(() => new MutationObserver(() => { window.ticked ||= !!document.querySelector(".node [role=group] [data-next][aria-pressed=true]"); }).observe(document.body, { attributeFilter: ["aria-pressed"], subtree: true })); // for a moment only
  await page.keyboard.down("Space");
  await page.locator("[data-next][data-holds]").waitFor(); await next.and(page.locator("[data-holds]")).waitFor();
  if (process.env.SHOTS) { await sleep(230); await page.screenshot({ path: join(process.env.SHOTS, "unsure.png") }); }
  await page.waitForFunction(() => window.ticked);
  await asked("What may it cost?");
  for (let i = 0; i < 5; i++) { await page.keyboard.down("Space"); await sleep(60); }
  await sleep(600);
  await page.keyboard.up("Space");
  await asked("What may it cost?");
  await button(page, "The one before").click(); await asked("Who holds the list?");
  assert.equal(await unsure.getAttribute("aria-pressed"), "true", "one does not see what was answered");
  await stands(900); await hold(700); await asks(page, "What may it cost?"); await still(page);
  // In a field it is a space, and what is written there is an answer.
  await page.keyboard.press("3");
  await page.getByLabel("In your own words").waitFor();
  await page.keyboard.type("As much as a coffee");
  assert.equal(await page.getByLabel("In your own words").inputValue(), "As much as a coffee");
  await still(page); await says(/^Score it\s*Space$/); // the last one leads there
  // Closed, it goes on with what they wrote, up to the score.
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  await page.getByRole("group", { name: /^Version 5/ }).waitFor();
  assert.deepEqual(saved("stepping").versions.at(-1).words.slice(-1), [{ asked: "What may it cost?", said: "As much as a coffee" }]);
  await page.getByRole("group", { name: /^Score \d+ of 100$/ }).waitFor(); await still(page); await page.keyboard.press("Escape"); await button(page, "Change it").waitFor();
  // What is new stands in the middle of what is free, all of it.
  await still(page); await sleep(500); await still(page);
  const [cards, tools, aside] = await Promise.all([page.locator("[id='n:5'], .option").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON())), page.locator(TOOLS).boundingBox(), page.locator("aside").boundingBox()]);
  const [left, top] = ["left", "top"].map((side) => Math.min(...cards.map((c) => c[side]))), [right, bottom] = ["right", "bottom"].map((side) => Math.max(...cards.map((c) => c[side])));
  assert.ok(Math.abs((left + right) / 2 - tools.x - tools.width / 2) < 2 && left > aside.x + aside.width && top > 60 && bottom < tools.y, `the new version is not in the middle: ${JSON.stringify([left, top, right, bottom, tools])}`);
}

/** With Auto on the AI goes on by itself up to the score, also where nobody is there to answer: what only they know counts as not known then. It asks once, searches once, and never hands over by itself. */
async function going_on() {
  const page = await open("alone"), sent = [], there = page.getByRole("group", { name: /^Score \d+ of 100$/ });
  page.on("request", (r) => { if (r.method() === "POST") sent.push(JSON.parse(r.postData()).do); });
  await rewrite(page, "alone", (v) => { for (const key of ["sheet", "questions", "directions", "research"]) delete v[key]; });
  await page.getByRole("switch", { name: "Auto" }).click();
  await asks(page, "Who holds the list?");
  // What they wrote and closed is their answer, and holds nothing up.
  await button(page, "Something else").click(); await page.keyboard.type("Whoever lives on"); await page.keyboard.press("Escape");
  // For who is there it waits: a hand that moves is somebody.
  for (let i = 0; i < 12; i++) { await sleep(500); await page.mouse.move(700 + i, 850); }
  assert.ok(await titled(page, "Who holds the list?").count() && !saved("alone").open.some((o) => o.q === "Who holds the list?"), "it answers for the person");
  await there.waitFor(); await sleep(3000);
  const { current, versions, open: later } = saved("alone");
  assert.deepEqual([sent, versions.length, later.filter((o) => o.how === "look up").map((o) => o.q).slice(-2)], [["read", "look", "use"], 5, ["Who pays when it breaks?", "What may it cost?"]], "it goes round and round");
  assert.ok(versions.at(-1).words.some((w) => w.asked === "Who holds the list?" && w.said === "Whoever lives on"), "what they wrote is lost");
  assert.equal(await page.getByRole("dialog").count(), 0, "it hands over by itself");
  // On an older version it leaves them alone, after a reload too, until they go on from there.
  const is = () => { const now = saved("alone"); return [now.current, now.versions.length]; }, older = versions.find((v) => v.id === current).parent;
  await page.keyboard.press("Escape"); await page.keyboard.press("ControlOrMeta+z"); await sleep(3000);
  assert.deepEqual(is(), [older, versions.length], "it goes on where one only looks back");
  await page.reload(); await page.locator(`[id='n:${older}'][role=group]`).waitFor(); await sleep(3000);
  assert.deepEqual(is(), [older, versions.length], "it goes on where one only looks back");
  await page.keyboard.press("ControlOrMeta+Shift+z"); await page.locator(`[id='n:${current}'][role=group]`).waitFor();
  // What fails is not begun again by itself once that is closed, only by whoever presses.
  const bad = await open("fails"), tries = [], closes = bad.getByRole("region", { name: "It did not work" }).getByRole("button", { name: "Close" });
  bad.on("request", (r) => { if (r.method() === "POST") tries.push(r.url()); });
  await rewrite(bad, "fails", (v) => { v.text += " BREAK"; delete v.sheet; });
  await bad.getByRole("switch", { name: "Auto" }).click();
  await closes.click();
  await sleep(2500);
  assert.equal(tries.length, 1, "it fails again and again");
  await bad.keyboard.press("Space");
  await closes.waitFor();
}

/** A project comes in from its nomiss map, and goes back into it: no AI is asked, a guess stays one, and nothing there is written over. */
async function moving() {
  for (let i = 0; i < 20; i++) idea(`moving-${i}`);
  // Not in the person's own folder, so no list has it.
  const at = join(temp, "moving-project"), page = await open("moving", { viewport: { width: 1280, height: 640 } });
  project(at);
  await button(page, "New idea").click();
  await still(page);
  await button(page, "From nomiss").click();
  await button(page, /^(Another|Choose a) folder…$/).click(); // and closed without one: nothing came of it
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => /folder…$/.test(b.innerText) && !b.disabled));
  assert.deepEqual([await page.locator(WRONG).count(), await page.getByLabel("Folder of the project").count()], [0, 0]);
  writeFileSync(join(home, ".which"), join(at, "map"));
  await button(page, /^(Another|Choose a) folder…$/).click();
  await page.getByRole("group", { name: "Version 1, From its map" }).waitFor();
  assert.equal(await button(page, "Stop").count(), 0, "an AI reads what the map says already");
  assert.equal(await page.getByRole("group", { name: "Version 1, From its map" }).getByRole("heading").first().innerText(), "Bread on the corner");
  await page.locator("aside nav[aria-label=Ideas] > :first-child").getByText("Bread on the corner").waitFor();
  await still(page);
  await button(page, "The problem").click();
  await page.getByText("Its map says").waitFor();
  await button(page, "Who it is for").click();
  await button(page, "That’s right").waitFor();
  await page.keyboard.press("Escape");
  await button(page, "Build it").click();
  await page.getByText("Version 1 is in its map").waitFor();
  await page.keyboard.press("Escape");
  await button(page, "Change it").click();
  await page.getByLabel("In your own words").fill("Only tools");
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 2, Only tools" }).waitFor();
  await button(page, "Build it").click();
  await page.getByText("Hand version 2 back").waitFor();
  await page.getByRole("dialog").getByText("moving-project").waitFor();
  await page.getByText("Adds to 3 steps").waitFor(); // what it is, who it is for, and what is to be found out
  await button(page, "Hand over").click();
  await page.getByText("Now a task there").waitFor();
  const read = (path) => readFileSync(join(at, "map", path), "utf8");
  assert.match(read("01-idea/initial-concept.md"), /^- \[ \] Say in MAP\.md what the project is now: Neighbours in one building/m);
  assert.match(read("01-idea/target-audience.md"), /near a bakery\.\n- \[ \] Confirm with the user, then write in the Decision, what the idea says now: People who live in one building\.\n/);
  assert.match(read("02-discovery/unknowns.md"), /^- \[ \] Find out: Ask five neighbours what they last borrowed\.$/m);
  assert.match(read("MAP.md"), /# Bread on the corner\n\nA list of the bakeries that have bread left over\.\n$/);
  await page.keyboard.press("Escape");
  await sleep(300);
  await button(page, "Build it").click();
  await page.getByText("Version 2 is in its map").waitFor();
}

/** The link of a noguess that was started for a project opens the idea behind it, once however often it is opened, and only with the key to this page. */
async function folder() {
  const at = join(temp, "folder & project"), page = await fresh("a project"), from = `&from=${encodeURIComponent(at)}`, here = page.locator("aside nav[aria-label=Ideas] > :first-child");
  project(at);
  const to = async (link) => { await page.goto("about:blank"); await page.goto(link); await page.locator("aside").waitFor(); await still(page); };
  const mine = async () => (await page.evaluate(async () => (await (await fetch("/api/ideas", { headers: { Authorization: `Bearer ${localStorage.getItem("noguess-key")}` } })).json()).data)).filter((r) => saved(r.id).map?.folder === at);
  await to(given);
  await to(`${address}#k=${"0".repeat(32)}${from}`);
  assert.deepEqual([await mine(), await here.innerText().then((s) => /Bread/.test(s))], [[], false], "a link anyone could make brings a folder in");
  for (let i = 0; i < 2; i++) {
    await to(given + from);
    await page.getByRole("group", { name: "Version 1, From its map" }).waitFor();
    await here.getByText("Bread on the corner").waitFor();
    assert.deepEqual([(await mine()).length, page.url().includes("from")], [1, false]);
  }
  // An idea is often called something else than its folder: both stand there, and either one finds it.
  await page.getByRole("group", { name: "Version 1, From its map" }).getByText("folder & project").waitFor();
  await here.getByText("folder & project").waitFor();
  await button(page, "New idea").click();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("folder & pro");
  await page.getByRole("option", { name: /Bread on the corner.*folder & project/ }).click();
  await here.getByText("Bread on the corner").waitFor();
  // It is gone since: the page says so and goes on.
  rmSync(at, { recursive: true });
  await to(given + from);
  const says = page.getByLabel("It did not work").getByText(/No nomiss map in/);
  await says.waitFor();
  await still(page);
  assert.ok(await says.evaluate((e) => e.checkVisibility({ opacityProperty: true }) && !e.closest("[inert]")), "with no idea open nobody sees what went wrong");
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "folder-gone.png") });
}

/** An idea becomes a project in a folder that is picked, never typed, and nomiss opens on it: no command is left to the person. */
async function opening() {
  const page = await open("opening"), dialog = page.getByRole("dialog"), told = (folder) => readFileSync(join(home, ".nomiss"), "utf8").split("\n").filter((line) => line.endsWith(`/${folder}`)).map((line) => line.split(" ")[0]);
  const nomiss = async (folder) => {
    const [tab] = await Promise.all([page.waitForEvent("popup"), button(page, "Open in nomiss").click()]);
    await tab.waitForURL(new RegExp(`:${atNomiss}/#${folder}$`));
    assert.equal(await tab.evaluate(() => window.opener), null, "the other page can reach this one");
    await tab.close();
    await dialog.waitFor({ state: "detached" });
  };
  await toBuild(page);
  await dialog.getByText(/^New folder in /).waitFor(); // beside the project another check has at that moment, if one has
  await dialog.getByText("lending-in-one-building", { exact: true }).waitFor();
  assert.equal(await dialog.locator("input").count(), 0, "a folder has to be typed");
  await button(page, /Choose…$/).click();
  await dialog.getByText("In ~", { exact: true }).waitFor();
  const folder = await dialog.getByText(/^picked-\d+$/).innerText();
  await button(page, "Hand over").click();
  await dialog.getByText("Its map is there").waitFor();
  assert.match(readFileSync(join(home, folder, "map/MAP.md"), "utf8"), /# Lending in one building/);
  assert.doesNotMatch(await dialog.innerText(), /nomiss serve|cd ~/, "a command is left to the person");
  await nomiss(folder);
  // Its agents are told of the map the first time, and not again.
  assert.deepEqual(told(folder), ["init", "serve"]);
  await toBuild(page);
  await dialog.getByText("Version 1 is in its map").waitFor();
  await nomiss(folder);
  assert.deepEqual(told(folder), ["init", "serve", "serve"]);
  // Unlinked, it can be built anywhere; where it was is still picked, so that handing it over takes that back.
  await toBuild(page);
  await button(page, "Unlink").click();
  await dialog.getByText(/^Build version 1/).waitFor();
  assert.equal(await dialog.locator("form:not(.leaving *)").getByRole("button", { name: "Unlink" }).count(), 0);
  await dialog.getByText(folder, { exact: true }).last().waitFor();
  await button(page, "Hand over").click();
  await dialog.getByText("Its map is there").waitFor();
  await nomiss(folder);
  // Without a nomiss it is put here first, by one press.
  await without(page, "open");
  await toBuild(page);
  await button(page, "Open in nomiss").click();
  await button(page, "Install it").click();
  await button(page, "Installing it").waitFor();
  await button(page, "Open in nomiss").waitFor();
  await page.unroute("**/api/projects");
  await nomiss(folder);
}

/** What the AI does shows as it does it, and nothing else: its searches with their pages, and the words as they come. */
async function watching() {
  const page = await open("watching"), above = page.locator(".node [role=group][aria-label='Looking for what is new']"), strip = page.locator("#above"), chips = above.locator(".chip");
  await slowly(page, "watching");
  await more(page, "Why now");
  await button(page, "2 more").waitFor(); // the last thing it says
  assert.deepEqual((await chips.allInnerTexts()).map((says) => says.replace(/^\d{4}-\d\d-\d\d/, "")), [".example", ".example", ".example", "2 more"]);
  assert.ok(await above.locator(".bone").count(), "a search that is still on has no room for its pages");
  assert.equal(await above.getByRole("status").innerText(), "Looking for what is new");
  // Searches go on beside each other: what is answered has its tick, whichever it is, and the time it took stands still.
  const signs = () => above.locator(".step").evaluateAll((all) => all.map((e) => [e.querySelector("[dir]").innerText, "on" in e.dataset, [...e.querySelectorAll(".signs > *")].findIndex((s) => "seen" in s.dataset)]));
  assert.deepEqual(await signs(), [["Thinking of what to look for", false, 1], ["tools lent between neighbours", false, 2], ["why lending apps failed", true, 0], ["what a shared shed costs", true, 0]]);
  const times = above.locator(".step .tabular-nums"), [took, ...since] = await times.allInnerTexts();
  await page.waitForFunction((since) => [...document.querySelectorAll(".node .step[data-on] .tabular-nums")].every((e, i) => e.innerText !== since[i]), since).catch(() => assert.fail("the time of a search that is still on stands still"));
  assert.equal((await times.allInnerTexts())[0], took, "the time of a search that is done goes on");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.deepEqual(await page.evaluate(() => [...new Set(document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running" && a.effect.target.closest(".signs")).map((a) => "seen" in a.effect.target.closest(".signs > *").dataset))]), [true], "a sign that is not seen moves, or none does");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await still(page); // what is pressed in a card that still grows is scrolled to first, and the map goes along
  await button(page, "2 more").click();
  assert.equal(await chips.count(), 5);
  await still(page);
  // It goes on above the toolbar for who is at something else, and one press leads back to it.
  await page.keyboard.press("Escape"); await button(page, "The problem").click();
  await strip.getByRole("status").filter({ hasText: "Looking for what is new: what a shared shed costs" }).waitFor();
  await strip.getByRole("button").click();
  await above.getByText("what a shared shed costs").first().waitFor();
  assert.equal(await strip.getByRole("button").count(), 0, "it is said twice");
  await button(page, "Stop").click();
  await button(page, "Change it").click();
  await page.getByLabel("In your own words").fill("only tools");
  await page.keyboard.press("Enter");
  const card = page.locator("[data-making]");
  await card.getByText("Writing it again").waitFor();
  assert.match(await card.locator(".goes-on").innerText(), /^Neighbours in one building/);
  assert.doesNotMatch(await card.innerText(), /known|a guess/i, "it says what is known before it is looked at");
  await button(page, "Stop").click();
  await card.waitFor({ state: "detached" });
  // While the guesses are found, the flower shows which part it is at.
  await rewrite(page, "watching", (v) => { delete v.sheet; });
  await button(page, /^Score it/).click();
  await page.locator(".node .flower [data-lit]").waitFor();
  assert.equal(await page.locator(".node .flower [data-lit]").count(), 1);
}

/** A guess is put right where it stands: its words stay in their place, there is something to send once they are other words, and they are there again after a new page. */
async function editing() {
  const page = await open("editing"), line = "Asking is quicker, and less awkward.", part = "Why they would switch", field = page.getByLabel("What is it then?"), send = button(page, "Send");
  const at = () => page.evaluate((line) => {
    const card = document.querySelector("[data-size=open1]"), e = [...card.querySelectorAll("li p, li textarea")].find((e) => (e.value ?? e.innerText).startsWith(line)), { x, y } = e.getBoundingClientRect(), { fontSize, lineHeight } = getComputedStyle(e);
    return [x, y - card.querySelector("h2").getBoundingClientRect().y].map(Math.round).concat(fontSize, lineHeight);
  }, line);
  await button(page, part).click();
  await still(page);
  const stood = await at(), focus = () => page.evaluate(() => document.activeElement.innerText);
  await button(page, "Not quite").click();
  await still(page);
  assert.deepEqual(await at(), stood, "the words move as one begins to write");
  assert.ok(await send.isDisabled(), "what is not changed can be sent");
  // What is written has its room at once: a card that comes after it would cut it off.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const room = await field.evaluate(async (e) => {
    const card = e.closest(".node"), at = (e) => e.getBoundingClientRect(), left = () => Math.round((at(card).bottom - at([...card.querySelectorAll("li")].at(-1)).bottom) * card.offsetWidth / at(card).width), write = async (times) => { document.execCommand("insertText", false, " And everyone in the building knows where to go for it.".repeat(times)); for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame); return left(); };
    return [await write(16), await write(4), await write(4)]; // the first is already more than fits beside the flower
  });
  assert.ok(Math.max(...room) - Math.min(...room) <= 2, `the card is behind what is written in it: ${room}`);
  await page.keyboard.press("Escape");
  await field.waitFor({ state: "detached" });
  assert.equal(await focus(), "Not quite", "it does not give the focus back");
  await page.keyboard.press("Enter");
  assert.equal(await field.inputValue(), line, "what was put away is still there");
  await page.keyboard.type(" But only downstairs.");
  await page.reload();
  await button(page, part).click(); await still(page);
  await button(page, "Not quite").click();
  assert.equal(await field.inputValue(), `${line} But only downstairs.`);
  await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 5, Only tools" }).waitFor();
  assert.deepEqual(saved("editing").versions.at(-1).words.at(-1), { asked: `Is this right? ${line}`, said: `${line} But only downstairs.` });
}

/** Others see one idea by its link, under the name they give themselves: what they say waits for the person, goes in under that name, and they are out when the person says so. */
async function sharing() {
  const page = await open("sharing"), line = "Asking is quicker, and less awkward.", part = "Why they would switch", version = (on, name) => on.getByRole("group", { name }).waitFor();
  await page.evaluate(() => { navigator.clipboard.writeText = async (text) => { window.copied = text; }; });
  const copied = async () => { const got = await page.waitForFunction(() => window.copied); await page.evaluate(() => { window.copied = ""; }); return got.jsonValue(); };
  const says = async (on, words) => { await on.keyboard.type(words); await on.keyboard.press("Enter"); }, right = (on) => on.getByRole("button", { name: "That’s right", pressed: true });
  await button(page, "Share").click();
  assert.equal(await page.getByRole("dialog").locator("input").count(), 0, "the person has to write down who they let in");
  // The first link takes its time: the ticket says so, and it is not given up when the panel closes.
  const made = Promise.withResolvers(), asked = [];
  await page.route("**/api/share", async (route) => { asked.push(route); await made.promise; await route.continue(); });
  await button(page, /Copy link$/).click();
  await page.getByText("About two minutes").waitFor();
  await still(page);
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "sharing-long.png") });
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await button(page, "Share").click();
  await button(page, /Making the link$/).waitFor();
  made.resolve();
  const sara = await guest(await copied());
  assert.equal(asked.length, 1, "the panel that opens again asks for another one");
  await page.unroute("**/api/share");
  assert.doesNotMatch(await sara.evaluate(() => document.body.innerText), /drill/, "the idea is there before they are");
  await says(sara, "Sara");
  await version(sara, "Version 1, First thought");
  // One version, and nothing to do but to say something.
  assert.deepEqual(await sara.locator("main [id^='n:']").count(), 1);
  assert.doesNotMatch(await sara.evaluate(() => document.body.innerText), /With a deposit|Change it|Build it|Export/);
  await page.getByRole("list", { name: "Who has access" }).getByText("Here").waitFor();
  await button(page, /Copy link$/).click();
  await page.getByText(/^Until \d/).waitFor();
  const omar = await guest((await copied()).replace("?", "#"));
  await says(omar, "sara");
  await omar.locator(WRONG).getByText("Someone here has that name").waitFor();
  await omar.getByLabel("Your name").fill("Omar");
  await omar.setViewportSize({ width: 844, height: 390 });
  await omar.waitForFunction(() => document.querySelector("form button").getBoundingClientRect().bottom < innerHeight); // a phone held sideways has room for the way in
  if (process.env.SHOTS) await omar.screenshot({ path: join(process.env.SHOTS, "door-sideways.png") });
  await omar.setViewportSize({ width: 390, height: 800 });
  await omar.keyboard.press("Enter");
  await version(omar, "Version 1, First thought");
  // A yes, a no with words of their own, something about what nobody spoke of, and a thought about all of it.
  await button(sara, part).click();
  await button(sara, "That’s right").click();
  await right(sara).waitFor();
  await button(omar, part).click();
  await button(omar, "Not quite").click();
  await says(omar, " But only downstairs.");
  await omar.getByText("You said").first().waitFor();
  await button(omar, "What must be true").click();
  await omar.getByLabel("What must be true, in your own words").fill("Someone keeps the key.");
  await omar.keyboard.press("Enter");
  await omar.getByText("Someone keeps the key.").first().waitFor();
  for (const thought of ["I would pay for it.", "Take that back."]) { await button(omar, "Say what you think").click(); await says(omar, thought); await button(omar, "Sent").waitFor(); await button(omar, "Say what you think").waitFor(); }
  // It is all with the person, under each guess it is about, which stays a guess.
  await page.keyboard.press("Escape");
  await button(page, part).click();
  await button(page, "Sara: that’s right").waitFor();
  const told = page.locator("[data-size=open1] li").filter({ hasText: line });
  await told.getByText(`${line} But only downstairs.`).waitFor();
  assert.equal(await told.getByRole("button", { name: "That’s right", pressed: false, exact: true }).count(), 1, "what a guest calls right is known at once");
  await button(page, "Sara: that’s right").click();
  await page.getByRole("tabpanel").getByText("Take that back.").waitFor();
  await page.getByRole("tabpanel").locator("section").filter({ hasText: "Take that back." }).getByRole("button", { name: "Let it go" }).click();
  await page.getByRole("tab", { name: "Answers 4" }).waitFor();
  // A new version waits for a guest who is writing, and comes by itself to who is not.
  await right(sara).click(); // and she says more
  await button(sara, "Not quite").click();
  await sara.keyboard.type(" At night too.");
  await page.getByRole("tab", { name: "Answers 3" }).waitFor();
  await button(page, "Work them in").click();
  await version(page, "Version 5, Only tools");
  await page.getByRole("group", { name: /^Score \d+ of 100$/ }).waitFor(); await still(page); await page.keyboard.press("Escape"); // with what they said it is another one
  await version(omar, "Version 5, Only tools");
  assert.equal(await sara.getByLabel("What is it then?").inputValue(), `${line} At night too.`, "a new version takes away what a guest was writing");
  await sara.keyboard.press("Escape");
  await version(sara, "Version 5, Only tools");
  const { heard, versions } = saved("sharing");
  assert.deepEqual([heard, versions.at(-1).words.slice(2)], [[], [{ asked: line, said: `${line} But only downstairs.`, by: "Omar" }, { asked: "What must be true", said: "Someone keeps the key.", by: "Omar" }, { said: "I would pay for it.", by: "Omar" }]]);
  // From answering to looking, and out.
  await button(page, "Share").click();
  await button(page, "Omar: Can answer").click();
  await button(page, "Can view").click();
  await button(omar, "Say what you think").waitFor({ state: "detached" });
  await omar.getByText("Can view").waitFor();
  await button(page, "Sara: Can answer").click();
  await button(page, "Remove").click();
  await sara.getByText("This link is over").waitFor();
  assert.equal(await sara.locator("main [id^='n:']").count(), 0, "who is out still sees it");
  // The link they had ended with that, for whoever else has it too. Those who are in stay.
  await button(page, /Copy new link$/).click();
  const lena = await guest(await copied());
  await says(lena, "Lena");
  await version(lena, "Version 5, Only tools");
  assert.equal(await lena.getByText("Can answer").count(), 1);
  await sara.reload();
  await sara.getByText("This link is over").waitFor();
  assert.equal(await omar.getByRole("group", { name: "Version 5, Only tools" }).count(), 1);
  // All they said goes at once, by a second press.
  for (const thought of ["One.", "Two."]) { await button(lena, "Say what you think").click(); await says(lena, thought); await button(lena, "Sent").waitFor(); await button(lena, "Say what you think").waitFor(); }
  await button(page, "Answers 2").click();
  await still(page); // a dialog that grows from under the pointer takes the question back
  await button(page, "Let them go").click();
  await button(page, "Let all 2 go?").click();
  await page.getByRole("tab", { name: /^Answers/ }).waitFor({ state: "detached" });
  assert.deepEqual(saved("sharing").heard, []);
  await page.keyboard.press("Escape");
  await button(page, "Share").click();
  await button(page, "Anyone with the link: Can answer").click();
  await button(page, "Remove").click();
  for (const one of [omar, lena]) await one.getByText("This link is over").waitFor();
  await button(page, /Copy link$/).waitFor();
  // Whoever called a guess right stays beside it as it is taken in, each of them once.
  await page.keyboard.press("Escape");
  await has(page, "sharing", { heard: ["Sara", "Omar", "Sara"].map((by, i) => ({ by, v: 5, at: `2026-01-02T03:04:0${i}.000Z`, about: "One list of tools for a building." })) });
  await button(page, "What it is").click();
  await button(page, "Sara, Omar: that’s right").click();
  await button(page, "Work them in").click();
  await until(() => !saved("sharing").heard.length, "they are not taken in"); await still(page);
  assert.deepEqual([saved("sharing").versions.length, saved("sharing").versions.at(-1).sheet.points.find((p) => p.text === "One list of tools for a building.").by], [5, "Sara"]);
  if (!await button(page, "Sara, Omar: that’s right").count()) await button(page, "What it is").click();
  await button(page, "Sara, Omar: that’s right").waitFor();
}

/** What the hand does is heard: one sound for each press, the same backwards for what closes, a note of its own for each petal and notch, and none before a hand was there or where the person wants none. */
async function sounding() {
  const page = await open("sounding");
  // Each sound with the height of everything in it, in half tones from its C. What is played together was called for together.
  await page.addInitScript(() => {
    window.heard = [];
    // Looking at the page from here counts as a hand for Chrome.
    let hasBeenActive = false;
    addEventListener("pointerdown", () => { hasBeenActive = true; }, true);
    Object.defineProperty(navigator, "userActivation", { get: () => ({ hasBeenActive }) });
    for (const how of ["setValueAtTime", "exponentialRampToValueAtTime"]) {
      const does = AudioParam.prototype[how];
      AudioParam.prototype[how] = function (value, at) {
        // What is asked for in one go is one sound, however long that takes.
        if (value > 20) { if (!window.one) { window.heard.push({ notes: window.one = [] }); queueMicrotask(() => { window.one = undefined; }); } window.one.push(Math.round(12 * Math.log2(value / 523.25))); }
        return does.call(this, value, at);
      };
    }
  });
  await page.reload();
  await page.locator("aside").waitFor();
  await still(page);
  // So many have to come, however slow the computer is; then none may follow.
  const heard = async (what, many = 0) => { await page.evaluate(() => { window.heard = []; }); await what(); await page.waitForFunction((n) => window.heard.length >= n, many).catch(() => {}); await sleep(150); return page.evaluate(() => window.heard.map((h) => h.notes)); };
  const once = async (says, what) => { const all = await heard(what, 1); assert.equal(all.length, 1, `${says}: ${JSON.stringify(all)}`); return all[0]; };
  const petals = page.locator(".flower[data-open] .petal.cursor-pointer"), over = async (loud) => { for (let i = 0; i < 6; i++) { const { x, y, width, height } = await petals.nth(i).boundingBox(); await page.mouse.move(x + width / 2, y + height / 2); await (loud ? page.waitForFunction((n) => window.heard.length > n, i).catch(() => {}) : sleep(40)); } await page.mouse.move(5, 895); };
  assert.deepEqual(await heard(() => over()), [], "it sounds before anything was pressed");
  // A card, a menu, a panel and a dialog: up, and the same way down.
  for (const [name, opens, closes] of [
    ["a card", () => button(page, "Change it").click(), () => page.keyboard.press("Escape")],
    ["a menu", () => button(page, "Export").click(), () => page.keyboard.press("Escape")], ["a panel", () => button(page, "Settings").click(), () => button(page, "Settings").click()],
    ["a dialog", () => button(page, "To find out 3").click(), () => page.getByRole("dialog").getByRole("button", { name: "Close" }).click()],
  ]) {
    const up = await once(`${name} opens`, opens);
    await sleep(200);
    assert.deepEqual([(await once(`${name} closes`, closes)).toReversed(), up[0] < up.at(-1)], [up, true], `${name} does not close as it opens`);
    await sleep(200);
  }
  await page.locator(DIALOG).waitFor({ state: "detached" });
  const notes = (await heard(() => over(true))).map(([one]) => one);
  assert.ok(notes.length === 6 && notes.every((n, i) => !i || n > notes[i - 1]), `the petals are not a scale: ${notes}`);
  // The handle: a notch at a time, home again when it is let go, and all the way with a click.
  const handle = button(page, "Go this way"), { x, y, height } = await handle.boundingBox(), from = [x + height / 2, y + height / 2];
  const pull = await heard(async () => { await page.mouse.move(...from); await page.mouse.down(); for (let i = 1; i <= 10; i++) { await page.mouse.move(from[0] + i * 12, from[1]); await page.evaluate(() => new Promise((then) => setTimeout(then, 20))); } await sleep(120); });
  assert.ok(pull.length > 3 && pull.every((one, i) => !i || one[0] > pull[i - 1][0]), `its notches do not climb: ${JSON.stringify(pull)}`);
  await once("it goes home", () => page.mouse.up());
  await still(page); // its tag swings for longer than the handle does
  const [run, goes] = await heard(() => handle.click(), 2);
  assert.ok(run.length > 20 && goes?.length, "a click does not pull it");
  await page.getByRole("group", { name: /^Version 5/ }).waitFor();
  // He holds up a paw: who hits it hears that, and he is glad. Another press on him is a note.
  const does = (what) => page.locator(`.mascot[data-does="${what}"]`).waitFor(), pressed = async (part) => { const { x, y, width, height } = await page.locator(`.mascot ${part} >> visible=true`).last().boundingBox(); await page.mouse.click(x + width / 2, y + height / 2); };
  await page.evaluate(() => dispatchEvent(new CustomEvent("mascot", { detail: ["five"] })));
  await does("five"); await sleep(400);
  const slap = await once("a high five", () => pressed("[data-skin=leg]"));
  await does("glad");
  const poke = await once("a poke", () => pressed("[data-skin=body]"));
  assert.ok(slap.length > 6 && poke.length < 3, `a high five sounds like any press: ${slap} and ${poke}`);
  // Which sounds, and none.
  await once("the settings open", () => button(page, "Settings").click());
  const dialog = page.getByRole("dialog"), listen = async () => { const all = []; for (const name of ["Done", "Asks you", "Error"]) all.push(await once(name, () => dialog.getByRole("button", { name }).click())); return all; };
  const [off, on] = [await once("a switch goes off", () => dialog.getByRole("switch", { name: "Glass" }).click()), await once("a switch goes on", () => dialog.getByRole("switch", { name: "Glass" }).click())];
  assert.ok(off[0] > Math.min(...off) && on[0] === Math.min(...on), "a switch sounds the same both ways");
  // Many at once do not get louder: each is softer than the one before.
  const loud = await page.evaluate(async () => {
    const all = [], own = AudioContext.prototype.createGain, seen = [], clock = Date.now;
    // A tenth of a second apart, however busy this computer is.
    let now = clock();
    Date.now = () => now;
    AudioContext.prototype.createGain = function () { const g = own.call(this); seen.push(g); return g; };
    for (let i = 0; i < 6; i++) { seen.length = 0; document.querySelector("[role=dialog] [role=switch][aria-label=Glass]").click(); for (let i = 0; i < 100 && !seen.length; i++) await new Promise((ok) => setTimeout(ok, 20)); all.push(seen[0]?.gain.value); now += 100; }
    AudioContext.prototype.createGain = own;
    Date.now = clock;
    return all;
  });
  assert.ok(loud.every((l, i) => l > 0 && (!i || l < loud[i - 1])) && loud.at(-1) < 0.5, `quick ones pile up: ${loud}`);
  await sleep(2500);
  const kits = new Set();
  for (const kit of ["Classic", "Soft", "Retro", "Wood"]) { await once(kit, () => dialog.getByRole("radio", { name: kit }).click()); kits.add(JSON.stringify(await listen())); }
  assert.equal(kits.size, 4, "two of them sound the same");
  await once("the last one", () => dialog.getByRole("switch", { name: "Sounds" }).click());
  assert.deepEqual(await heard(async () => { await dialog.getByRole("switch", { name: "Glass" }).click(); await page.keyboard.press("Escape"); await over(); await button(page, "Change it").click(); }), [], "it sounds where the person wants none");
}

/** On half a laptop's screen nothing lies over the last row of the sidebar. What opens from that row stands beside it or above it, wholly on the screen: pressed while the sidebar still grows, and as the window gets narrow or a phone is turned. */
async function panels() {
  const page = await open("panels"), chrome = await page.context().newCDPSession(page);
  await chrome.send("Page.enable");
  const names = ["Settings", "Help", /what is new|^Update to/];
  // Twice the text makes a phone's layout of a small laptop's.
  for (const [standard, windows] of [[32, [[1024, 600], [390, 844], [320, 640]]], [16, [[683, 700], [844, 390], [390, 844]]]]) {
    await chrome.send("Page.setFontSizes", { fontSizes: { standard, fixed: 13 } });
    for (const name of names) {
      await page.setViewportSize({ width: windows[0][0], height: windows[0][1] });
      if (await button(page, "Show the sidebar").count()) await button(page, "Show the sidebar").click();
      await button(page, name).dispatchEvent("click"); // at once
      for (const [width, height] of windows) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => { const e = document.querySelector("[role=dialog]"), [b, row] = [e, document.querySelector("aside footer")].map((e) => e.getBoundingClientRect()); return b.x >= 0 && b.y >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && b.height > 100 && (b.x >= row.right || b.bottom <= row.top) && ![...e.querySelectorAll(":not(svg *)")].some((x) => x.getBoundingClientRect().right > b.right + 1); });
      }
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "detached" });
    }
    // The bar has all its buttons on the screen, those of the list above it too, and the card begins below the bars at the top.
    if (await button(page, "Hide the sidebar").count()) await button(page, "Hide the sidebar").click();
    for (const [width, height] of windows.slice(1).filter(([w]) => w < 640)) {
      await page.setViewportSize({ width, height }); await still(page);
      const out = () => page.locator(TOOLS).evaluate((e) => [e, ...e.querySelectorAll("button")].filter((e) => e.checkVisibility({ visibilityProperty: true })).filter((e) => { const b = e.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth; }).map((e) => e.ariaLabel ?? e.innerText));
      assert.deepEqual(await out(), [], `off the screen at ${width} with text of ${standard}`);
      assert.ok(await page.evaluate(() => document.querySelector("[data-size=open1]").getBoundingClientRect().top >= document.querySelector("header").getBoundingClientRect().bottom - 1), `the card lies under the bars at ${width} with text of ${standard}`);
      await button(page, "More").click(); await still(page); assert.deepEqual(await out(), [], `off the screen at ${width} with text of ${standard}`);
      await button(page, "Build it").click({ trial: true }); await button(page, "More").click();
    }
  }
  // On a phone the sidebar covers his bar. The words of a button over both do not call him out onto them.
  await button(page, "Show the sidebar").click(); await still(page);
  await button(page, "Help").hover();
  await page.locator("[data-slot=tooltip-content][data-open]", { hasText: "What the marks mean" }).waitFor();
  await sleep(700);
  assert.equal(await page.locator(".over .mascot").count(), 0, "Nod lies on the words of a button");
  await page.setViewportSize({ width: 683, height: 700 });
  for (const name of names) await button(page, name).click({ trial: true }); // nothing lies over it
  await page.keyboard.press("c");
  await page.locator("#above > section").getByRole("button", { name: "The problem" }).click({ trial: true }); // nor the sidebar over a card
}

/** The numbers: what they come to is worked out from what one sees, as one pulls them, and what someone knows is theirs and stays. */
async function counting() {
  const page = await open("counting", { viewport: { width: 1920, height: 1200 } }), sent = [], fees = page.getByRole("group", { name: "Fees" }), row = (name) => page.getByRole("listitem").filter({ has: page.getByRole("button", { name }) }), pane = page.locator(".panes > section:not([inert])"), out = pane.locator("output"), now = () => saved("counting").versions[0], number = (name) => now().numbers.lines.flatMap((l) => l.of).filter((n) => n.name === name);
  await rewrite(page, "counting", (v) => { if (v.id === 1) v.numbers = NUMBERS; });
  page.on("request", (r) => { if (r.method() === "POST") sent.push(JSON.parse(r.postData())); });
  await more(page, "Numbers");
  await out.waitFor(); await still(page);
  assert.deepEqual(sent, [], "what is counted is counted again");
  /** What each line comes to, from its least to its most, and how often something is left and has paid for the start by the end of a year: worked out here once more, in thousands of ways picked at random, against what the page says in words and in its seeds. */
  const right = async (what) => {
    const { lines, once } = now().numbers, all = [...lines.flatMap((l) => l.of), ...once], times = (l, as) => l.of.reduce((x, n) => x * as(n) / (n.percent ? 100 : 1), 1);
    const ways = Array.from({ length: 5000 }, () => { const at = Object.fromEntries(all.map((n) => [n.name, n.low + Math.random() * (n.high - n.low)])), as = (n) => at[n.name], left = lines.reduce((sum, l) => sum + (l.out ? -1 : 1) * times(l, as), 0); return [left > 0, left > 0 && once.reduce((sum, n) => sum + as(n), 0) / left <= 12]; });
    const is = { lines: lines.map((l) => [times(l, (n) => n.low), times(l, (n) => n.high)]), often: [0, 1].map((i) => ways.filter((way) => way[i]).length / ways.length) }, near = (a, b, by) => Math.abs(a - b) <= by;
    const says = () => page.locator(".panes").evaluate((e) => { const [sum, start] = e.children; return { lines: [...sum.querySelectorAll("[role=group] > button bdi")].map((ends) => ends.textContent.replaceAll(",", "").match(/[\d.]+/g).map(Number)), often: [sum, start].map((part) => [+/ (\d) of 10 times$/.exec(part.querySelector("output").textContent)?.[1] / 10, part.querySelectorAll(".seeds > circle:not(.not)").length / 50]) }; });
    await until(async () => { const said = await says(); return is.lines.every((ends, l) => ends.every((n, i) => near(said.lines[l][i] ?? said.lines[l][0], n, Math.max(0.5, n / 200)))) && is.often.every((n, i) => near(said.often[i][0], Math.min(0.9, Math.max(0.1, n)), 0.09) && near(said.often[i][1], n, 0.05)); }, `${what}: it does not say ${JSON.stringify(is)}`);
  };
  await right("at first");
  // Of the lines of the sum the one with what matters most is open, and one at a time. That number says from how much on it is worth it.
  const folded = () => pane.locator("[role=group]").evaluateAll((all) => all.map((line) => line.lastElementChild.inert));
  assert.deepEqual(await folded(), [false, true]); assert.equal(await fees.getByText("Matters most").count(), 1);
  await button(page, /of them borrow something Matters most$/).click(); await fees.getByText("Worth it from about 38%").waitFor();
  await button(page, /^Repairs/).click(); assert.deepEqual(await folded(), [true, false]);
  // The three parts of it are there one at a time, each with its line in plain words. What one starts with and how many there are is theirs to know, as the rest is.
  const go = async (part) => { await page.getByRole("radio", { name: part }).click(); await still(page); };
  const known = async (part, name, words) => { await go(part); await button(page, new RegExp(name)).click(); await page.getByLabel(`How much, ${name}`).fill(words); await page.keyboard.press("Enter"); const all = () => ["once", "people"].flatMap((of) => now().numbers[of]).find((n) => n.name === name); await until(() => all().basis === "said" && all().high === +words, `not kept: ${name}`); };
  await go("The market"); assert.equal(await out.innerText(), "1 in 385 of them is yours after a year");
  assert.deepEqual(await pane.getByRole("listitem").evaluateAll((all) => all.map((li) => li.querySelector("button").innerText.replace(/\s+/g, " "))), ["A guess: 40,000 to 60,000 people in shared houses in the city TAM", "A guess: 4,000 to 9,000 of them with a chat of the building SAM", "A guess: 60 to 200 who lend after a year SOM"]);
  assert.deepEqual(await pane.locator("figure circle").evaluateAll((all) => ["yours", "near", "all"].map((as) => all.filter((e) => e.matches(`.${as}`)).length)), [1, 12, 83], "they are not as many as the numbers say");
  assert.equal(new Set(await pane.getByRole("listitem").evaluateAll((all) => all.map((li) => Math.round(li.querySelector("button > span:last-of-type > span:last-of-type").getBoundingClientRect().right)))).size, 1, "TAM, SAM and SOM do not stand under each other");
  await known("The market", "who lend after a year", "100"); await until(async () => await out.innerText() === "1 in 500 of them is yours after a year", "it does not go along");
  await known("To start", "euros for a cupboard", "60"); assert.match(await out.innerText(), /^Earned back in a year \d of 10 times$/); await right("with a start that is known"); sent.length = 0;
  await go("The sum"); await button(page, /^Fees/).click(); assert.deepEqual(await folded(), [false, true]); await still(page);
  // Pulled, everything goes along at once, in both lines it stands in. It is kept as the hand lets go, and not before.
  await button(page, /homes in the building/).click(); await still(page);
  const pull = async (from, to, look) => {
    const end = fees.getByLabel("At most, homes in the building"), { x, y, width, height } = await end.boundingBox(), top = +await end.getAttribute("max"), knob = height * 14 / 24, middle = y + height / 2, at = (n) => x + knob / 2 + (width - knob) * n / top;
    /** How far from there the knob in the hand is. */
    const off = (n) => fees.getByRole("slider", { name: /homes in the building$/ }).evaluateAll((all, n) => Math.min(...all.map((e) => Math.abs(e.value - n))), n);
    await page.mouse.move(at(from), middle); await page.mouse.down();
    for (let i = 1; i < 12; i++) { const n = from + (to - from) * i / 12; await page.mouse.move(at(n), middle); await sleep(30); await until(async () => await off(n) < 1.6, `the knob is not at the hand: ${n}`); }
    // A step is hardly wider than a pixel, and one too far takes the other end along.
    for (let short = 2; short > -3 && await off(to); short -= 0.5) { await page.mouse.move(at(to) - Math.sign(to - from) * short, middle); await sleep(40); }
    await look?.(); await page.mouse.up();
  };
  await pull(60, 80, async () => {
    assert.match(await button(page, /^Fees/).innerText(), /^Fees\s€12 to €80$/, "what it comes to does not go along");
    assert.equal(await page.getByRole("button", { name: /30 to 80 homes in the building/ }).count(), 2, "the same number is another one in the other line");
    assert.deepEqual(sent, [], "it is kept while one pulls it still");
  });
  await until(() => number("homes in the building").every((n) => n.high === 80 && n.low === 30 && n.basis === "guess"), "what was pulled is not kept");
  await until(() => sent.length === 1, "it is not kept once"); await right("pulled");
  // Where one end runs into the other it takes it along, and then it is one number, which they know.
  await pull(30, 90);
  await until(() => number("homes in the building").every((n) => n.high === 90 && n.low === 90 && n.basis === "said"), "both ends in one place are not one number");
  await row(/homes in the building/).first().getByText("Known: ").waitFor({ state: "attached" });
  assert.deepEqual(now().words.at(-1), { asked: "homes in the building", said: "90", counted: true }); await right("known");
  // From there both ways lead apart again, whatever key is pressed on the way. Firefox sets what was pulled once more right after the hand let go of it.
  await page.evaluate(() => { window.sets = (e, to) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, to); e.dispatchEvent(new Event("input", { bubbles: true })); }; addEventListener("pointerup", ({ target }) => { sets(target, 70); setTimeout(() => window.free = true); }, { once: true }); });
  await pull(90, 70, () => page.keyboard.press("Shift")); await until(() => sent.length > 2 && number("homes in the building").every((n) => n.low === 70 && n.high === 90 && n.basis === "guess"), "it cannot be pulled apart");
  assert.deepEqual(now().words.filter((w) => w.counted).map((w) => w.said), ["100", "60", "70 to 90"], "it is known still"); await right("apart"); await page.waitForFunction(() => window.free);
  // Who hears the page changes the end they are at, with no hand and no key.
  await fees.getByLabel("At most, homes in the building").evaluate((e) => sets(e, 95)); await button(page, /70 to 95 homes in the building/).waitFor();
  await fees.getByLabel("At most, homes in the building").evaluate((e) => sets(e, 90));
  // With the keys it goes in small steps, and what is written is taken as someone writes it. What is no number changes nothing.
  await fees.getByLabel("At most, homes in the building").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  const step = +await fees.getByLabel("At most, homes in the building").getAttribute("step");
  await until(() => number("homes in the building").every((n) => n.high === 90 + 3 * step), "the keys do not pull it");
  const field = fees.getByLabel("How much, homes in the building"), write = async (words, key = "Enter") => { await field.fill(words); await page.keyboard.press(key); };
  for (const [words, low, high] of [["40-50", 40, 50], ["55 to 45", 45, 55], ["1.200", 1200, 1200], ["12 thousand", 12000, 12000], ["\u0664\u0665", 45, 45]]) { await write(words); await until(() => number("homes in the building").every((n) => n.low === low && n.high === high), `not read: ${words}`); }
  await right("written");
  // Written faster than it is kept, the last one counts.
  const slow = /\/api\/ideas\/./, was = sent.length;
  await page.route(slow, async (route) => { await sleep(300); await route.continue(); });
  await write("70"); await write("80"); await write("45");
  await until(() => sent.length === was + 3 && number("homes in the building")[0].high === 45, "the last one is not kept");
  await sleep(900); await page.unroute(slow);
  assert.deepEqual([sent.length - was, number("homes in the building")[0].high], [3, 45], "one that was written before comes after it");
  const had = sent.length;
  for (const [words, key] of [["lots", "Enter"], ["", "Enter"], ["7 to 8", "Escape"]]) { await write(words, key); assert.equal(await field.inputValue(), "45", `${words} is taken for a number`); }
  await button(page, /of them borrow something/).click(); await still(page);
  await page.getByLabel("How much, of them borrow something").fill("120"); await page.keyboard.press("Enter"); await sleep(200);
  assert.deepEqual([sent.length, number("of them borrow something")[0].high], [had, 50], "more than all of them do it");
  // Another version has none of its own, and shows those it grew from. Counted again, what they know stays.
  await page.keyboard.press("Escape");
  await more(page, "Numbers"); await button(page, "Count it again").click();
  await until(() => now().numbers.at !== NUMBERS.at, "it is not counted again");
  await until(() => number("homes in the building").every((n) => n.low === 45 && n.high === 45 && n.basis === "said"), "what they know is gone");
  assert.deepEqual([now().numbers.people.at(-1).high, now().numbers.once.map((n) => [n.name, n.basis])], [100, [["euros for twenty tools", "guess"], ["euros for a cupboard", "said"]]], "what they know is gone");
  await right("counted again");
  // Whatever they come to, no word of a name is broken beside it, and nothing is wider than its card.
  for (const by of [1, 20, 900]) {
    await rewrite(page, "counting", (v) => { if (v.numbers) { v.numbers.unit = "conversations"; v.numbers.lines[1].name = "Replacements"; v.numbers.lines[1].of[1].high = by; } }); await more(page, "Numbers"); await still(page);
    assert.deepEqual(await pane.locator("[role=group] > button").evaluateAll((all) => all.filter((row) => row.firstElementChild.offsetHeight > 1.5 * parseFloat(getComputedStyle(row).lineHeight) || row.lastElementChild.getBoundingClientRect().right > row.closest(".numbers").getBoundingClientRect().right + 1).map((row) => row.innerText)), [], "it does not fit");
    // Under the seeds nothing runs into what stands beside it, and the zero is under its line or not there at all.
    assert.deepEqual(await pane.locator("figure").first().evaluate((e) => {
      const at = e.querySelectorAll("path")[1]?.getBoundingClientRect().left, all = [...e.querySelectorAll("figcaption > *")].map((of) => [of.getBoundingClientRect(), of.matches(".absolute")]).filter(([box]) => box.width).sort(([a], [b]) => a.left - b.left);
      return all.filter(([box, zero], i) => i && box.left < all[i - 1][0].right || zero && Math.abs((box.left + box.right) / 2 - at) > 2).length;
    }), 0, `the numbers under the seeds are not in their places: ${await pane.locator("figcaption").first().innerText()}`);
  }
  // Text twice as large keeps its small words whole.
  await page.addStyleTag({ content: "html { font-size: 32px !important }" }); await still(page);
  assert.ok(await page.getByText("Matters most").first().evaluate((e) => e.offsetHeight < 1.8 * parseFloat(getComputedStyle(e).lineHeight)), "Matters most stands on two lines");
  await rewrite(page, "counting", (v) => { if (v.numbers) v.numbers.title = "شهر في عمارة واحدة"; }); await more(page, "Numbers"); await still(page);
  const [first, second] = await pane.locator("[role=group] > button bdi").evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().left)));
  assert.ok(Math.abs(first - second) < 2, `what they come to does not stand under each other: ${[first, second]}`);
}

/** Somebody copies the idea in one night. One sees them type and what they have by the morning, and then what they lack, which is a guess for the person to settle. Another night keeps what was settled, and to lack nothing is an answer too. */
async function copying() {
  const page = await open("copying", { permissions: ["clipboard-read", "clipboard-write"] }), cdp = await page.context().newCDPSession(page), sent = [], now = () => saved("copying").versions[0], card = page.getByRole("group", { name: "Copycat" });
  const hard = () => now().sheet.points.filter((p) => p.part === "hard").map((p) => `${p.text}: ${p.basis}`), lacks = async (what) => { await card.getByRole("heading", { name: `A copy lacks ${what}`, exact: true }).waitFor(); await still(page); };
  const typed = card.locator(".typed"), high = () => typed.evaluate((e) => [e.offsetHeight, e.firstElementChild.offsetHeight, e.inert]), moon = button(page, "That night"), tile = page.getByRole("navigation", { name: "What you can do with it" }).getByRole("button", { name: /^Copycat/ });
  page.on("request", (r) => { if (r.method() === "POST") sent.push(JSON.parse(r.postData())); });
  await cdp.send("Animation.enable");
  assert.match(await tile.innerText(), /^Copycat\s+Can it be copied\?$/);
  // What there is of it so far shows as it comes, and is gone once it is stopped.
  await rewrite(page, "copying", (v) => { v.text += " SLOWLY"; }); await tile.click();
  for (const what of ["An app where the people of one building lend each other tools.", "The app", "A name and a logo"]) await typed.getByText(what, { exact: true }).waitFor();
  assert.ok(await moon.isDisabled(), "one looks back at a night that is not over");
  await button(page, "Stop").click(); await card.waitFor({ state: "detached" }); assert.equal(now().copy, undefined);
  // In the morning one sees what they lack, line by line, and none of it open: the night is folded away.
  await rewrite(page, "copying", (v) => { v.text = v.text.replace(" SLOWLY", ""); }); sent.length = 0; await tile.click(); await lacks("two things");
  assert.deepEqual([sent, hard()], [[{ do: "copy", v: 1 }], ["Forty flats that trust the list: guess", "The word of the landlord: guess"]]);
  assert.deepEqual([await card.locator("li [aria-expanded=true]").count(), (await high())[0], (await high())[2]], [0, 0, true], "more of it is open than one asked for");
  // One of them is open at a time, with how long it takes and what to do first.
  const line = (name) => card.getByRole("button", { name, exact: true }), open_ = () => card.locator("li:has([aria-expanded=true])").evaluateAll((all) => all.map((li) => [...li.querySelectorAll("dd")].map((e) => e.innerText)));
  await line("Forty flats that trust the list").click(); await still(page); assert.deepEqual(await open_(), [["a year", "Ask the caretaker to sign it"]]);
  await line("The word of the landlord").click(); await still(page); assert.deepEqual(await open_(), [["months", "Write to the landlord"]]);
  await card.locator("li:has([aria-expanded=true])").getByRole("button", { name: "That’s right" }).click(); await until(() => hard()[1] === "The word of the landlord: said", "what they say is right is a guess still");
  // The moon brings the night back, and takes it away again: it opens before one's eyes, and what was typed can be had.
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 }); await moon.click();
  const [soon, all] = await high(); assert.ok(soon < all / 2, `the night is there at once: ${[soon, all]}`);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 }); await page.evaluate(() => document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime === Infinity || a.finish())); await still(page);
  { const [now, words, folded] = await high(); assert.ok(now >= words && !folded, "it does not come back whole"); } assert.equal(await moon.getAttribute("aria-expanded"), "true");
  await typed.getByRole("button", { name: "Copy" }).click(); await until(async () => await page.evaluate(() => navigator.clipboard.readText()) === now().copy.prompt, "it is not what they typed");
  await moon.click(); await still(page); assert.deepEqual([(await high())[0], await moon.getAttribute("aria-expanded")], [0, "false"]);
  // Another night: what they settled stays, and nothing is there twice.
  assert.equal(await button(page, "Try it again").count(), 0, "it is tried again the same day, for the same idea");
  await page.keyboard.press("Escape"); await rewrite(page, "copying", (v) => { if (v.copy) v.copy.at = "2026-01-02T03:04:05.000Z"; }); await tile.click(); await lacks("two things");
  await button(page, "Try it again").click(); await until(() => sent.filter((it) => it.do === "copy").length === 2 && hard().length === 2, "there is no other night"); await lacks("two things");
  assert.deepEqual(hard().sort(), ["Forty flats that trust the list: guess", "The word of the landlord: said"]);
  await page.keyboard.press("Escape"); assert.match(await tile.innerText(), /Lacks two things$/);
  // It leads to other ways for that part alone.
  await tile.click(); await lacks("two things"); await button(page, "Make it harder to copy").click();
  await until(() => JSON.stringify(sent.at(-1)) === JSON.stringify({ do: "turn", v: 1, part: "hard" }), "it does not ask for that part"); await button(page, "More about Way 4").waitFor();
  // Where they have all of it that is said, and one can say what they do not have. In a new version it is known.
  await rewrite(page, "copying", (v) => { v.text += " NOTHING OF OURS"; v.sheet.points = v.sheet.points.filter((p) => p.part !== "hard"); delete v.copy; delete v.directions; }); await tile.click(); await lacks("nothing");
  assert.deepEqual([hard(), now().copy.lacks], [[], []]);
  await page.getByLabel("What is hard to copy, in your own words").fill("We know every caretaker"); await page.keyboard.press("Enter");
  await page.getByRole("group", { name: "Version 5, Only tools" }).waitFor(); assert.deepEqual(saved("copying").versions.at(-1).words.at(-1), { asked: "What is hard to copy", said: "We know every caretaker" });
}

/** What is new about it lies in a sea, each where its day is: it lifts the idea or lets it down, and one of them is read at a time. Where nobody could read its page it is a guess, which only floats there. */
async function timing() {
  const page = await open("timing", { reducedMotion: "reduce" }), sent = [], now = () => saved("timing").versions[0], card = page.getByRole("group", { name: "Why now" }), seeds = card.locator(".sea > button"), tile = page.getByRole("navigation", { name: "What you can do with it" }).getByRole("button", { name: /^Why now/ });
  const CITY = "The city pays for tools that neighbours share.", SHOP = "A big shop lends drills for a euro.", CELLARS = "Cellars in new houses are half as big.", signs = () => now().sheet.points.filter((p) => p.now).map((p) => `${p.text} ${p.basis}`), read = async () => (await card.locator("ul:not([inert]) > li").allInnerTexts()).map((line) => line.split("\n")[0]);
  /** How far down the idea swims, and that where it says something of them all: nothing moves here, so the water lies still at once. */
  const deep = () => card.locator(".sea > .flower").evaluate((e) => parseFloat(e.style.getPropertyValue("--y"))), says = async (what) => { await card.getByRole("heading", { name: what, exact: true }).waitFor(); await still(page); return deep(); };
  page.on("request", (r) => { if (r.method() === "POST") sent.push(JSON.parse(r.postData())); });
  assert.match(await tile.innerText(), /^Why now\s+What is new$/);
  // Stopped half way there is nothing of it.
  await rewrite(page, "timing", (v) => { v.text += " SLOWLY"; }); await tile.click(); await page.getByText("why lending apps failed").waitFor(); await button(page, "Stop").click(); await tile.waitFor(); assert.deepEqual([now().now, signs()], [undefined, []]);
  // They lie in the order of their days, apart from each other as a finger needs it, and the newest is read first.
  await rewrite(page, "timing", (v) => { v.text = v.text.replace(" SLOWLY", ""); }); sent.length = 0; await tile.click(); const calm = await says("3 new things to check");
  assert.deepEqual([sent, signs()], [[{ do: "now", v: 1 }], [`${CITY} guess`, `${SHOP} guess`, `${CELLARS} guess`]]);
  const lie = await seeds.evaluateAll((all) => all.map((e) => { const { x, width } = e.getBoundingClientRect(); return { is: e.ariaLabel, on: e.ariaPressed, x, wide: width }; }));
  assert.deepEqual([lie.map((e) => [e.is, e.on]), await read()], [[[CITY, "false"], [CELLARS, "false"], [SHOP, "true"]], [SHOP]]); assert.ok(lie.every((e, i) => e.wide >= 24 && (!i || e.x - lie[i - 1].x > e.wide - 1)), `they lie on each other: ${JSON.stringify(lie)}`);
  assert.equal(await card.getByRole("link", { name: /Trends$/ }).getAttribute("href"), "https://trends.google.com/trends/explore?date=today%205-y&geo=GB&q=borrow%20a%20drill,tool%20library");
  const link = async () => (await card.locator("ul:not([inert])").getByRole("link").innerText()).replace(/\d/g, ""); assert.equal(await link(), "Check it on --.example");
  // A press reads another. What they call right lifts the idea, and what speaks against it lets it down again.
  await seeds.first().click(); await still(page); assert.deepEqual([await read(), await seeds.evaluateAll((all) => all.map((e) => e.ariaPressed))], [[CITY], ["true", "false", "false"]]);
  await card.locator("ul:not([inert])").getByRole("button", { name: "That’s right" }).click(); const up = await says("1 new thing for it"); assert.ok(up < calm - 5, `it does not lift it: ${[calm, up]}`); assert.equal(signs()[0], `${CITY} said`);
  // Where things may move they fall in one after the other, and in the end it swims as high.
  await page.keyboard.press("Escape"); await tile.waitFor(); await page.emulateMedia({ reducedMotion: "no-preference" });
  const high = await tile.evaluate(async (e) => { e.click(); while (!document.querySelector(".sea > button")) await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); return [...document.querySelectorAll(".sea > *")].map((e) => parseFloat(e.style.getPropertyValue("--y"))); });
  assert.ok(Math.abs(high[0] - calm) < 1 && high[3] < 0, `all of it is there at once: ${high}`); await until(async () => Math.abs(await deep() - up) < 0.5, "it does not come up"); await page.emulateMedia({ reducedMotion: "reduce" });
  await rewrite(page, "timing", (v) => { const shop = v.sheet.points.find((p) => p.text === "A big shop lends drills for a euro."); if (shop) Object.assign(shop, { basis: "found", quote: "a drill for a euro" }); });
  assert.match(await tile.innerText(), /1 for, 1 against$/); await tile.click(); const down = await says("1 new thing for it, 1 against"); assert.ok(Math.abs(down - calm) < 1, `it does not let it down: ${[calm, up, down]}`); assert.deepEqual([await link(), await card.locator("ul:not([inert])").getByRole("button", { name: "That’s right" }).count()], ["--.example", 0], "what a page says is theirs to call right");
  // Another look puts nothing there twice, and what they said stays.
  assert.equal(await button(page, "Look again").count(), 0, "it looks again the same day, for the same idea");
  const later = (v) => { if (v.now) v.now.at = "2026-01-02T03:04:05.000Z"; }; await page.keyboard.press("Escape"); await rewrite(page, "timing", later); await tile.click(); await says("1 new thing for it, 1 against");
  await button(page, "Look again").click(); await until(() => sent.filter((it) => it.do === "now").length === 2, "it does not look again"); await says("1 new thing for it, 1 against"); assert.deepEqual(signs(), [`${CITY} said`, `${SHOP} found`, `${CELLARS} guess`]);
  // It leads to ways that go along with that.
  await button(page, "Follow what is new").click(); await until(() => JSON.stringify(sent.at(-1)) === JSON.stringify({ do: "turn", v: 1, part: "now" }), "it asks for any way"); await button(page, "More about Way 4").waitFor();
  // After a year it is not new any more, and there may be nothing.
  await rewrite(page, "timing", (v) => { for (const p of v.sheet.points) if (p.now) p.date = "2020-02-16"; v.text += " NOTHING NEW"; later(v); }); assert.match(await tile.innerText(), /Nothing new yet$/);
  await tile.click(); await says("Nothing new speaks for it yet"); await button(page, "Look again").click(); await until(() => sent.filter((it) => it.do === "now").length === 3, "it does not look again"); await says("Nothing new speaks for it yet");
  assert.deepEqual([await seeds.count(), await card.locator("li").count(), await button(page, "Follow what is new").count()], [0, 0, 0]);
}

/** Something to try out in the real world: only the person begins it, says what came of it, and drops it. What they write about it is not lost. */
async function trying() {
  const page = await open("trying"), next = onTo(page), now = () => saved("trying"), begun = (daysAgo) => has(page, "trying", { try: trial(daysAgo) });
  await rewrite(page, "trying", (v) => { v.used = true; if (v.id === 1) { delete v.questions; v.research = { at: v.at, others: [], support: [], against: [], answers: [] }; } }); // so that nothing else comes first
  await begun();
  // Put off, it does not come up by itself again, and it is still there for who wants it.
  await more(page, "Try it for real"); await page.getByText("Under 5 euros").or(page.getByText("under 5 euros")).first().waitFor(); await still(page);
  await button(page, /Not now$/).click();
  await page.getByRole("group", { name: "Try it" }).waitFor({ state: "detached" });
  assert.ok(now().try && !now().try.since, "what is put off is gone, or has begun");
  await page.reload(); await page.locator("aside").waitFor(); await still(page);
  // They begin it all the same, in a version that came after. From then on it asks what happened.
  const { versions: [...all] } = now(), last = all.at(-1);
  await has(page, "trying", { versions: [...all, { ...last, id: last.id + 1, parent: last.id }], current: last.id + 1 });
  // What counts as yes is theirs, up to the moment it begins.
  await more(page, "Try it for real"); await button(page, "Right if: change it").click(); await page.keyboard.type(" Or two."); await page.keyboard.press("Enter");
  await page.getByText(`${TRIES.yes} Or two.`).waitFor(); await still(page);
  assert.equal(now().try.yes, TRIES.yes, "it is another one before it begins");
  await button(page, "Wrong if: change it").click(); await page.keyboard.type(" Or no time."); // and what is written still as they begin
  await button(page, /^(1 )?I’ll try it/).click();
  await page.getByText("Day 1 of 7").first().waitFor();
  await until(() => now().try.since && now().try.yes === `${TRIES.yes} Or two.` && now().try.no === `${TRIES.no} Or no time.`, "what counts as yes is not what they wrote");
  assert.equal(await page.locator(".strips > :not([data-gone])").count(), 7);
  // The days go by. When they are over, what comes next is to say what happened.
  await page.keyboard.press("Escape");
  await begun(3); await more(page, "Try it for real"); await page.getByText("Day 4 of 7").first().waitFor();
  assert.deepEqual([await page.locator(".strips > [data-gone]").count(), await page.locator(".strips > *").count()], [3, 7], "the strips do not go with the days");
  // They may know before its days are over: the card says so, and Space does it.
  await still(page); await sleep(300); await page.keyboard.press("Space"); await page.getByRole("heading", { name: "What happened?" }).waitFor(); await button(page, "What it was").click(); await page.getByText("Day 4 of 7").first().waitFor();
  await page.keyboard.press("Escape"); await still(page); assert.doesNotMatch(await next.innerText(), /^What happened/); await begun(8);
  await until(async () => /^What happened\?/.test(await next.innerText()), "its days are over, and nothing asks what happened");
  await next.click(); await page.getByRole("heading", { name: "What happened?" }).waitFor();
  await page.getByText("Its days are over").first().waitFor();
  assert.deepEqual((await page.getByRole("group", { name: "Try it" }).getByRole("button", { name: /borrowed one|bought one|Something else|did not do it/ }).allInnerTexts()).map((t) => t.replace(/^\d\s+/, "").trim()), [TRIES.yes, TRIES.no, "Something else", "I did not do it"]);
  // What they wrote about it is there still when the AI fails, and when they come back.
  await rewrite(page, "trying", (v) => { v.text += " BREAK"; });
  await more(page, "Try it for real"); await still(page); await button(page, /Something else$/).click(); await page.getByLabel("In your own words").fill("Four of five."); await page.keyboard.press("Enter");
  await page.getByText("not logged in").waitFor(); await still(page);
  assert.equal(await page.getByLabel("In your own words").inputValue(), "Four of five.", "what they wrote is gone");
  await rewrite(page, "trying", (v) => { v.text = v.text.replace(" BREAK", ""); });
  await more(page, "Try it for real"); assert.equal(await page.getByLabel("In your own words").inputValue(), "Four of five.", "what they wrote is gone after a reload");
  // Said, it is a version, with what stood there before anyone knew. Not done, it goes, and nothing else does.
  const had = now().versions.length;
  await button(page, "Send").click();
  await until(() => now().versions.length === had + 1, "nothing came of it");
  assert.deepEqual([now().try, now().versions.at(-1).words.at(-1)], [undefined, { asked: TRIES.do, said: "Four of five.", tried: true, about: TRIES.about, yes: TRIES.yes, no: TRIES.no }]);
  await still(page);
  await begun(1);
  const { versions } = now();
  await more(page, "Try it for real"); await still(page); await button(page, /^What happened\?/).click(); await still(page); await button(page, /I did not do it$/).click();
  await until(() => !now().try, "it is there still");
  assert.deepEqual(now().versions, versions, "it leaves something behind");
  // A page that was left open shows one that is gone, or another one: what is pressed there is not taken for that, and it shows what there is now.
  await begun(1); await more(page, "Try it for real"); await still(page);
  for (const [left, gone] of [[{ ...trial(2), at: "2026-01-03T03:04:05.000Z", do: "Ring at five doors." }, "Ring at five doors."], [undefined, null]]) {
    writeFileSync(join(temp, "trying.json"), JSON.stringify({ ...now(), try: left }));
    await button(page, /Find (real places|others)$/).click();
    await page.getByText("That try is gone").waitFor(); assert.deepEqual(now().try, left && JSON.parse(JSON.stringify(left)));
    await button(page, "Close").click(); await still(page);
    if (gone) { await more(page, "Try it for real"); await page.getByRole("heading", { name: gone }).waitFor(); await still(page); }
  }
  await page.locator("aside").waitFor(); assert.equal(await page.getByRole("group", { name: "Try it" }).count(), 0, "it shows one that is gone");
}

/** What is built first is written once, on the way to building it. Each line of it is a guess until the person says something of it, and nothing about it stands in the way. */
async function planning() {
  idea("planned", "It has a brief"); idea("unplanned", "It has none");
  writeFileSync(join(temp, "planned.json"), JSON.stringify({ ...saved("planned"), versions: saved("planned").versions.map((v) => ({ ...v, brief: PLAN })) }));
  const page = await open("planning"), dialog = page.getByRole("dialog"), brief = page.getByRole("group", { name: /^The brief/ }), box = brief.getByRole("list", { name: "In it too" }), sent = [], now = (v = 1) => saved("planning").versions.find((x) => x.id === v).brief, line = (of, v) => now(v).find((it) => it.of === of), works = "Ten things are lent in four weeks.";
  page.on("request", (r) => { if (r.method() === "POST") sent.push(JSON.parse(r.postData()).do); });
  const shut = async () => { await page.keyboard.press("Escape"); await dialog.waitFor({ state: "detached" }); };
  await button(page, "Build it").click(); await brief.waitFor(); await still(page);
  assert.deepEqual([now().map(({ of, basis }) => `${of} ${basis}`), await dialog.count()], [["first guess", "not guess", "not guess", "not guess", "works guess"], 0]);
  // Right, and not any more.
  const right = button(page, `That’s right: ${works}`), pressed = (on) => page.getByRole("button", { name: `That’s right: ${works}`, pressed: on }).waitFor();
  await right.click(); await until(() => line("works").basis === "said", "it is a guess still"); await pressed(true);
  await right.click(); await until(() => line("works").basis === "guess", "it cannot be taken back"); await pressed(false);
  // Into the box and out again: it goes there from where it was.
  assert.equal(await box.count(), 0);
  const from = await brief.getByText("Ratings", { exact: true }).boundingBox();
  await page.evaluate(() => { new MutationObserver(() => { window.went ||= !!document.querySelector(".crate [data-line=Ratings]")?.getAnimations().length; }).observe(document.body, { subtree: true, childList: true }); });
  await button(page, "Put it in: Ratings").click(); await box.getByText("Ratings").waitFor();
  assert.ok((await box.boundingBox()).y < from.y && await page.evaluate(() => window.went), "it is there at once");
  await until(() => line("in")?.text === "Ratings" && line("in").basis === "said", "it is not in it"); await still(page);
  await button(page, "Leave it out: Ratings").click(); await box.waitFor({ state: "detached" }); await until(() => !line("in"), "it does not come out");
  // In their own words. Nothing written changes nothing, and what stands there already is not said twice.
  const says = async (words, key = "Enter") => { await button(page, "It works when: change it").click(); await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.type(words); await page.keyboard.press(key); };
  await says("Twenty things.", "Escape"); await says(" "); await page.keyboard.press("Escape"); assert.deepEqual([line("works"), await brief.count()], [{ of: "works", text: works, basis: "guess" }, 1]);
  await says("Fifteen things are lent."); await until(() => line("works").text === "Fifteen things are lent." && line("works").basis === "said", "what they wrote is not kept"); await still(page);
  assert.equal(await button(page, "That’s right: Fifteen things are lent.").count(), 0, "their own words can be taken back, and written over");
  // Written again, what they said stays.
  await Promise.all([page.getByRole("group", { name: "Writing the brief" }).waitFor(), button(page, /Write it again$/).click()]); await brief.waitFor(); await still(page);
  assert.deepEqual(now().filter((it) => it.basis === "said").map((it) => it.text), ["Ratings", "Fifteen things are lent."]);
  // The box is shut as it goes on its way, and stands open for whoever comes back. It is written once.
  const asked = sent.filter((what) => what === "brief").length;
  await page.evaluate(() => { window.shut = false; new MutationObserver(() => { window.shut ||= !!document.querySelector(".crate[data-shut]"); }).observe(document.body, { subtree: true, attributes: true }); });
  await sleep(900); // what was pressed as it came up would mean something else
  await page.keyboard.press("Space"); await dialog.getByText(/^Build version 1/).waitFor(); assert.ok(await page.evaluate(() => window.shut), "the box stays open"); await shut();
  await page.locator(".crate:not([data-shut])").waitFor(); await page.keyboard.press("Escape"); await button(page, "Build it").click(); await brief.waitFor();
  // Built, what they change of it is told there.
  await toBuild(page); await button(page, /Choose…$/).click(); await dialog.getByText(/^picked-/).waitFor(); await button(page, "Hand over").click(); await dialog.getByText("Its map is there").waitFor(); await shut();
  await toBuild(page); await dialog.getByText("Version 1 is in its map").waitFor(); await shut();
  await says("Thirty things are lent."); await until(() => line("works").text === "Thirty things are lent.", "what they wrote is not kept"); await still(page);
  await toBuild(page); await dialog.getByText("Hand version 1 back").waitFor(); await dialog.getByText("Adds to 1 step").waitFor(); await button(page, "Hand over").click(); await dialog.getByText("Now a task there").waitFor(); await shut();
  // A version that grew from it has that one until something else is said there.
  await page.keyboard.press("Escape"); await button(page, "Version 2, Only tools").or(button(page, /^Version 2 Only tools/)).first().click(); await page.locator("[id='n:2'][role=group]").waitFor(); await still(page);
  await button(page, "Build it").click(); await page.getByText("The brief of version 1").waitFor(); await still(page);
  await button(page, `That’s right: ${line("first").text}`).click(); await until(() => line("first", 2)?.basis === "said", "it is not said there"); await page.getByText("The brief", { exact: true }).waitFor();
  assert.deepEqual([line("first").basis, sent.filter((what) => what === "brief").length], ["guess", asked]);
  // Where none comes of it, it can be built all the same.
  for (const [word, stops] of [["BREAK", false], ["SLOWLY", true]]) {
    await page.keyboard.press("Escape");
    await rewrite(page, "planning", (v) => { delete v.brief; v.text = `${said} ${word}`; }); await has(page, "planning", { map: undefined });
    await button(page, "Build it").click(); if (stops) await button(page, "Stop").click();
    await dialog.getByText(/^Build version 2/).waitFor(); await shut(); assert.equal(await brief.count(), 0); if (await button(page, "Close").count()) await button(page, "Close").click();
  }
  // While one is written for this idea, another that has its own goes on to be built, and one that has none waits.
  await button(page, "Build it").click(); await button(page, "Stop").waitFor();
  const other = async (id, name) => { await page.evaluate((id) => { location.hash = id; }, id); await until(async () => (await page.locator("aside nav[aria-label=Ideas] > :first-child").innerText()).includes(name), `not at ${name}`); await still(page); };
  await other("unplanned", "It has none"); assert.ok(await button(page, "Build it").isDisabled(), "it is built without a brief, and nothing says so");
  await other("planned", "It has a brief"); await button(page, "Build it").click(); await brief.waitFor(); await still(page); await page.keyboard.press("Space"); await dialog.getByText(/^Build version 1/).waitFor(); await shut();
}

/** The score is how full the flower is, from 0 to 100, and one sees how: their own word fills a part to its half, a page, someone else or a try fill it further, and what speaks against it empties it. A guess does nothing. */
async function scoring() {
  const page = await open("scoring"), middle = page.locator(".middle"), card = page.getByRole("group", { name: /^Score \d+ of 100$/ }), row = page.locator("aside [aria-current=true]");
  const is = async (n, parts, what) => {
    await until(async () => await middle.getAttribute("aria-label") === `Score ${n} of 100` && await middle.locator("b").innerText() === `${n}`, what);
    await until(async () => new RegExp(`\\D${n}$`).test((await row.innerText()).trim()), `${what}: the list says something else`);
    assert.deepEqual(await Promise.all(PARTS.map(async (part) => +/\d+$/.exec((await button(page, part).innerText()).trim())[0])), parts, what);
  };
  await is(31, [50, 0, 50, 67, 50, 0, 0], "at first");
  // Near the hand it is made of seeds, one for each line, and those of guesses are pale.
  const seeds = () => middle.locator("svg > g").evaluateAll((all) => all.map((e) => +getComputedStyle(e).scale * +e.firstElementChild.getAttribute("opacity")).sort());
  assert.deepEqual(await seeds(), [0, 0, 0, 0, 0]); await middle.hover(); await still(page); assert.deepEqual(await seeds(), [0.22, 1, 1, 1, 1], "the seeds are not there under the hand");
  await page.getByText("The average of its seven parts").waitFor(); await page.mouse.move(5, 895);
  // A guess they call right is their own word from then on.
  await rewrite(page, "scoring", (v) => { v.sheet.points = v.sheet.points.filter((p) => p.text !== "It is free."); }); await is(24, [50, 0, 50, 67, 0, 0, 0], "with a guess and nothing else");
  await button(page, "Why they would switch").click(); await still(page); await button(page, "That’s right").click(); await page.keyboard.press("Escape"); await is(31, [50, 0, 50, 67, 50, 0, 0], "a guess that is right");
  /** Its lines say this: how many pages speak for each part, and how many against it. */
  const says = (yes, no = []) => rewrite(page, "scoring", (v) => { v.sheet.points = ["problem", "who", "what", "instead", "why", "risk", "hard"].flatMap((part, i) => [...Array(yes[i]).fill(false), ...Array(no[i] ?? 0).fill(true)].map((against, k) => ({ part, basis: "found", url: `https://${k}.example/a`, quote: "it says so", text: `${part} ${k}`, ...(against && { against }) }))); });
  // Pressed, it says what that means and where to go from there. Of the three ends the one that fits is what Space does, and each of them is open.
  const ends = async (heading, fits) => {
    await middle.focus(); await page.keyboard.press("Enter"); await card.waitFor(); await still(page);
    assert.deepEqual([await card.getByRole("heading").innerText(), await card.locator(".tiles > button").evaluateAll((all) => all.map((e) => `${e.innerText.split(/\n+/).slice(0, 2).join(", ")}${e.ariaCurrent ? " *" : ""}${e.disabled ? " off" : ""}`)), (await onTo(page).innerText()).replace(/\s*Space$/, "")], [heading, ["Other ways, Under 40", "Try it for real, 40 to 59", "Build it, 60 and up"].map((name) => name + (name.startsWith(fits) ? " *" : "")), fits]);
  };
  const guess = (part) => rewrite(page, "scoring", (v) => { v.sheet.points.push({ part, basis: "guess", text: "Nobody knows it yet" }); v.used = true; delete v.research; if (v.id === 1) v.research = { at: v.at, others: [], support: [], against: [], answers: [] }; });
  await says([2, 2, 1, 0, 0, 0, 0]); await guess("hard"); await is(32, [80, 80, 67, 0, 0, 0, 0], "with pages"); await ends("Still shaky", "Other ways"); await page.mouse.move(5, 895); await page.keyboard.press("Escape");
  await card.waitFor({ state: "detached" }); await still(page); assert.deepEqual([await middle.evaluate((e) => e === document.activeElement), (await seeds()).some(Boolean)], [true, false], "whoever closes it with a key sees no score");
  await says([2, 2, 2, 2, 0, 0, 0]); await guess("hard"); await is(46, [80, 80, 80, 80, 0, 0, 0], "with more pages"); await ends("Worth a real try", "Try it for real"); await page.keyboard.press("Escape");
  await says([2, 2, 2, 2, 2, 2, 0]); await guess("hard"); await is(69, [80, 80, 80, 80, 80, 80, 0], "with nearly all"); await ends("Ready to build", "Build it"); await page.keyboard.press("Escape");
  // What speaks against a part empties it, and two of those no more than one.
  await says([2, 2, 2, 2, 2, 2, 0], [0, 0, 2, 0, 0, 0, 1]); await is(65, [80, 80, 57, 80, 80, 80, 0], "with some against it");
  await says([0, 0, 0, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1, 1]); await is(0, [0, 0, 0, 0, 0, 0, 0], "with nothing for it");
  assert.equal(await page.evaluate(async () => (await (await fetch("/api/ideas", { headers: { Authorization: `Bearer ${localStorage.getItem("noguess-key")}` } })).json()).data.find((i) => i.id === "scoring").score), 0);
  // What the web says is a row each, which opens at those.
  idea("scoring"); await page.reload(); await page.locator("aside").waitFor(); await still(page); await is(31, [50, 0, 50, 67, 50, 0, 0], "as it was"); await middle.click(); await card.waitFor(); await still(page);
  assert.deepEqual((await card.locator("li button").allInnerTexts()).map((says) => says.replaceAll("\n", " ")), ["2 speak for it They ask in the chat of the building.", "1 speaks against it Few come back clean.", "1 close to it already Lendly"]);
  await card.getByRole("button", { name: /speaks against it/ }).click(); await page.getByRole("dialog").getByRole("tab", { name: /^Web/, selected: true }).waitFor(); await page.getByRole("dialog").getByText("few of them come back clean").waitFor(); await page.keyboard.press("Escape"); await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.ok(await card.count(), "the score is gone with the window");
  // With twice as large a letter all of its words are there still.
  for (const width of [1440, 390]) { await page.setViewportSize({ width, height: 900 }); await page.evaluate(() => { document.documentElement.style.fontSize = "32px"; }); await still(page); 
    assert.deepEqual(await page.locator(".tiles b, .tiles .truncate").evaluateAll((all) => all.filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText)), [], `words are cut at ${width}`);
    assert.deepEqual(await page.locator(".node button").filter({ hasText: new RegExp(`^(${PARTS.join("|").replaceAll(" ", "\\s")})`) }).evaluateAll((all) => all.filter((e) => { const at = e.getBoundingClientRect(), card = e.closest(".node").getBoundingClientRect(); return at.left < card.left || at.right > card.right || at.top < card.top; }).map((e) => e.innerText)), [], `a name goes over the card at ${width}`); }
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; }); await page.setViewportSize({ width: 1440, height: 900 }); await still(page);
  // While something waits to be weighed up none of the ends comes next, and Space does what the button says.
  const sent = []; page.on("request", (r) => { if (r.method() === "POST" && /api\/ideas\/./.test(r.url())) sent.push(JSON.parse(r.postData()).do); });
  assert.deepEqual([(await onTo(page).innerText()).replace(/\s*Space$/, ""), await card.locator(".tiles > [aria-current]").count()], ["Work it in", 0], "one of the ends is filled, and the button says another thing");
  await page.keyboard.press("Space"); await until(() => sent.length, "Space does nothing"); await card.waitFor(); await still(page); assert.deepEqual(sent, ["use"]);
  // Whoever is asked about it says what they think, and does not see how it stands.
  const sara = await guest(await link(page, "scoring")); await sara.keyboard.type("Sara"); await sara.keyboard.press("Enter"); await sara.getByRole("main", { name: "Canvas" }).waitFor(); await still(sara);
  assert.doesNotMatch(await sara.evaluate(() => document.body.innerText), /score|of 100/i); assert.equal(await sara.locator(".middle").count(), 0);
}

/** Where no page of a search could be checked, none of it counts. The score says so first, and one press looks at the same pages once more, which costs no other search. */
async function checking() {
  const page = await open("checking"), card = page.getByRole("group", { name: /^Score \d+ of 100$/ }), again = card.getByRole("button", { name: /^None of these counts yet/ }), rows = () => card.locator("li button").allInnerTexts(), wrong = page.getByRole("region", { name: "It did not work" }), sent = [];
  page.on("request", (r) => { if (r.method() === "POST" && /api\/ideas\/./.test(r.url())) sent.push(JSON.parse(r.postData())); });
  await rewrite(page, "checking", (v) => { v.used = true; for (const what of ["questions", "directions"]) delete v[what]; for (const f of ["others", "support", "against"].flatMap((kind) => v.research?.[kind] ?? [])) { delete f.quote; f.url = "https://9.9.9.9/a"; } });
  await page.locator(".middle").click(); await still(page);
  assert.deepEqual([(await rows()).length, (await rows())[0].replaceAll("\n", " ")], [4, "None of these counts yet Check their pages again"]);
  for (const [name, options] of Object.entries(process.env.SHOTS ? LOOKS : {})) { const hand = await open("checking-" + name, options); await rewrite(hand, "checking-" + name, (v) => { for (const f of ["others", "support", "against"].flatMap((kind) => v.research?.[kind] ?? [])) delete f.quote; }); await hand.locator(".middle").click(); await still(hand); await hand.screenshot({ path: join(process.env.SHOTS, `${name}-checking.png`) }); }
  // It is as it was where they still do not open, and tried once more it goes on to the score.
  await again.click(); await wrong.getByText("No page could be checked").waitFor(); assert.equal(saved("checking").versions.length, 4);
  writeFileSync(join(home, ".opens"), ""); await wrong.getByRole("button", { name: "Try again" }).click();
  await until(() => saved("checking").versions.length === 5, "what the pages say is not worked in"); await card.waitFor(); await still(page);
  assert.deepEqual([sent.map(({ do: does, again }) => [does, again]), (await rows()).length], [[["look", true], ["look", true], ["use", undefined]], 3]);
}

/** From the first words it is one straight way to the score: they are read, two or three things are asked while the web is searched, and all of it is weighed up once. Then it is over, and what comes next is theirs. */
async function direct() {
  const page = await open(null), sent = [], there = page.getByRole("group", { name: /^Score \d+ of 100$/ }), running = page.getByRole("group", { name: "Getting your score" }), ask = page.getByRole("group", { name: "A question" });
  page.on("request", (r) => { if (r.method() === "POST" && /api\/ideas\/./.test(r.url())) sent.push(JSON.parse(r.postData()).do); });
  let found; const finds = new Promise((ok) => { found = ok; }); await page.route("**/api/ideas/*", async (route) => { if (route.request().postDataJSON()?.do === "look") await finds; await route.continue(); });
  await page.getByRole("textbox", { name: "Your idea" }).fill("A rack where a street leaves what others may take."); await page.keyboard.press("Enter");
  await titled(page, "Who holds the list?").waitFor(); await ask.getByText("1 of 2, then your score").waitFor();
  await until(() => sent.includes("look"), "it does not search while they answer");
  // What goes on meanwhile is said beside the question, and lies over none of its answers, on a small screen neither.
  await ask.getByRole("status").getByText("Searching the web").waitFor(); assert.equal(await button(page, /show how far it is$/).count(), 0, "it is said twice");
  const list = async (does) => { if (await button(page, `${does} the sidebar`).count()) await button(page, `${does} the sidebar`).click(); };
  for (const [width, height] of [[1024, 600], [390, 667], [1440, 900]]) { await page.setViewportSize({ width, height }); await list(width < 640 ? "Hide" : "Show"); await still(page); assert.deepEqual(await page.locator(".node li > button").evaluateAll((all) => all.filter((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return !e.contains(document.elementFromPoint(x + width / 2, y + height / 2)); }).map((e) => e.innerText)), [], `something lies over an answer at ${width} by ${height}`); }
  found(); await asks(page, "Who holds the list?"); await page.keyboard.press("1");
  await asks(page, "What may it cost?"); await ask.getByText("2 of 2, then your score").waitFor();
  // How far it is only grows, and each thing it does is said once.
  await page.evaluate(() => { window.far = []; window.rows = new Set(); (function each() { const way = document.querySelector("[aria-label='Getting your score'] .way-to .long > i"); if (way) { window.far.push(parseFloat(way.style.width)); for (const li of document.querySelectorAll("[aria-label='Getting your score'] li")) window.rows.add(li.innerText.split("\n")[0]); }
    // A press that was on its way as the score comes up means none of what stands there, however long the page takes to show it.
    const tile = document.querySelector(".tiles > button[data-next]"), stands = (ms) => { for (const end = performance.now() + ms; performance.now() < end;); };
    if (!tile) return void requestAnimationFrame(each);
    stands(1000); tile.click();
    setTimeout(() => requestAnimationFrame(() => { stands(270); for (const type of ["keydown", "keyup"]) document.body.dispatchEvent(new KeyboardEvent(type, { code: "Space", bubbles: true })); window.early = true; })); })(); });
  await page.keyboard.press("2"); await there.waitFor(); await until(() => page.evaluate(() => window.early), "nothing was pressed"); await still(page);
  const { far, rows } = await page.evaluate(() => ({ far: window.far, rows: [...window.rows] }));
  assert.ok(far.length && far.every((n, i) => !i || n >= far[i - 1]), `it goes back: ${far}`);
  for (const what of ["Read your idea", "Took in your 2 answers", "Searched the web", "Weighing it up"]) assert.ok(rows.some((says) => says.startsWith(what)), `it does not say: ${what}: ${rows}`);
  assert.equal(await running.count(), 0);
  // There it ends, however long one waits, and with Auto on too.
  await page.getByRole("switch", { name: "Auto" }).click(); await sleep(3000);
  const id = new URL(page.url()).hash.slice(1), now = () => saved(id);
  assert.deepEqual([sent, now().versions.length], [["read", "look", "use"], 2], "it goes on after the score");
  // What was asked is over, in either version, and closed it does not come up again.
  assert.ok(now().versions[0].questions.every((q) => q.done) && !now().versions[1].questions);
  await page.keyboard.press("Escape"); await sleep(2000); assert.deepEqual([await ask.count(), await there.count(), sent.length], [0, 0, 3], "it comes up by itself again");
}

/** Whoever presses the same thing over and over burns nothing, and gets lost nowhere: the first press does it, the next ones show it, and there is an end to all that can be had once more. */
async function pressing() {
  const AI = ["read", "say", "ask", "answer", "turn", "take", "look", "use", "try", "places", "count", "dig", "brief", "copy", "now"], most = { "Ask me": { ask: 1 }, "Other ways": { turn: 1 }, Web: { look: 1, use: 1 }, "Why now": { now: 1 }, Copycat: { copy: 1 }, Numbers: { count: 1 }, "Try it for real": { try: 1 }, "Build it": { brief: 1 } };
  const starts = async (what, change) => {
    const id = `pressing-${what.toLowerCase().replaceAll(" ", "-")}`, page = await open(id), runs = {};
    page.on("request", (r) => { const { do: does } = r.method() === "POST" && /api\/ideas\/./.test(r.url()) ? JSON.parse(r.postData()) : {}; if (AI.includes(does)) runs[does] = (runs[does] ?? 0) + 1; });
    await rewrite(page, id, (v) => { delete v.questions; delete v.directions; if (what === "Web") delete v.research; change?.(v); });
    const done = async () => { await until(async () => !await button(page, "Stop").count(), `${what} does not come to an end`); await sleep(300); await still(page); };
    /** Closes whatever it opened. */
    const shut = async () => { for (let i = 0; i < 4 && !await button(page, "Change it").count(); i++) { await page.keyboard.press("Escape"); await still(page); } await page.keyboard.press("Escape"); await still(page); };
    return { id, page, runs, done, shut };
  };
  await Promise.all(Object.entries(most).map(async ([what, allowed]) => {
    const { page, runs, done, shut } = await starts(what), one = () => button(page, what);
    // As quick as it can be pressed, and then slowly, each time after it is there.
    await one().evaluate((e) => { for (let i = 0; i < 10; i++) e.click(); }); await done(); await shut();
    for (let i = 0; i < 4; i++) { if (await one().count() && await one().isEnabled()) await one().click(); await done(); await shut(); }
    for (const [does, n] of Object.entries(runs)) assert.ok(n <= (allowed[does] ?? 0), `${what} runs the AI for ${does} ${n} times`);
    assert.ok(Object.keys(runs).length, `${what} does nothing`);
  }));
  // Asked for once more there is an end to it: nine other ways, and those they saw before stay.
  { const { id, page, runs, done } = await starts("Other ways"); await button(page, "Other ways").click(); await done();
    for (let i = 0; i < 6; i++) { const again = button(page, /^Three others/); if (await again.count() && await again.isEnabled()) await again.evaluate((e) => { e.click(); e.click(); }); await done(); }
    assert.deepEqual([runs, saved(id).versions[0].directions.length], [{ turn: 3 }, 9], "other ways have no end"); await button(page, "The three before").click(); await button(page, "More about Way 4").waitFor(); }
  // Another one of the tries is there at once, and they come round again.
  { const { id, page, runs, done } = await starts("Try it for real", (v) => { v.sheet.points.at(-1).basis = "guess"; }), first = () => page.getByRole("group", { name: "Try it" }).getByRole("heading").innerText(), seen = []; await button(page, "Try it for real").click(); await done();
    for (let i = 0; i < 4; i++) { seen.push(await first()); const was = seen.at(-1); await button(page, /Another one$/).click(); await until(async () => await first() !== was, "it is the same one"); await still(page); await sleep(300); }
    assert.deepEqual([runs, new Set(seen).size, seen[3] === seen[0], saved(id).try.more.length], [{ try: 1 }, 3, true, 2], `another one costs a run: ${seen}`); }
  // Where they answered all that there is to ask, it says so and asks nobody.
  { const { id, page, runs, done } = await starts("Ask me"), wrong = page.getByRole("region", { name: "It did not work" }); await button(page, "Ask me").click(); await answers(page);
    await until(() => saved(id).versions.length === 5, "what they answered is not worked in"); await done(); await page.keyboard.press("Escape"); await still(page);
    await button(page, "Ask me").click(); await wrong.getByText("There is nothing left to ask").waitFor(); assert.equal(await button(page, "Try again").count(), 0, "it offers to try what has no end"); await wrong.getByRole("button", { name: "Close" }).click(); await still(page);
    for (let i = 0; i < 3; i++) { await button(page, "Ask me").click(); await page.getByRole("dialog").getByRole("tab", { name: "Your words", selected: true }).waitFor(); await page.keyboard.press("Escape"); await page.getByRole("dialog").waitFor({ state: "detached" }); await still(page); }
    assert.equal(runs.ask, 2, "it asks the AI for questions there are none of"); assert.ok(await button(page, "Change it").isEnabled(), "there is no way on"); }
  // Where the web had nothing, it is searched again once the idea is another one or the day is.
  { const { id, page } = await starts("Web", (v) => { v.used = v.id > 1; if (v.id === 1) v.research = { at: new Date().toISOString(), others: [], support: [], against: [], answers: [] }; }), off = () => button(page, "Web").isDisabled();
    await button(page, "Web").getByText("Nothing found").waitFor(); assert.ok(await off(), "it searches for the same at every press");
    await rewrite(page, id, (v) => { if (v.research) v.research.at = "2026-01-02T03:04:05.000Z"; }); assert.ok(!await off(), "it can never be searched again"); }
}

/** Two ideas on their way to a score go one after the other, and what is done to one leaves the other as it is. Another page that shows the same idea asks nothing they answered here. */
async function both() {
  const page = await open(null), card = page.getByRole("group", { name: "Getting your score" }), there = page.getByRole("group", { name: /^Score \d+ of 100$/ }), now = () => new URL(page.url()).hash.slice(1), sent = [];
  let lets; const free = new Promise((ok) => { lets = ok; });
  await page.route("**/api/ideas/*", async (route) => { const does = route.request().postDataJSON()?.do; if (does) sent.push([route.request().url().split("/").at(-1), does]); if (does && sent.length === 1) await free; await route.continue().catch(() => {}); });
  const begin = async (says) => { await page.getByRole("textbox", { name: "Your idea" }).fill(says); await page.keyboard.press("Enter"); await until(now, "it does not begin"); await card.waitFor(); await sleep(600); return now(); };
  const another = async (says) => { if (await button(page, "Show the sidebar").count()) await button(page, "Show the sidebar").click(); await button(page, "New idea").click(); const id = await begin(says); await card.getByText("Waits for A kite for the roof").first().waitFor(); return id; };
  const one = await begin("A kite for the roof. NOTHING TO ASK"); await another("A lamp for the stairs. NOTHING TO ASK"); assert.deepEqual(sent, [[one, "read"]], "the AI is at two things");
  // One that is stopped waits no more, and that is all: a second click ends nothing of the other one.
  await button(page, "Stop").dblclick(); await card.waitFor({ state: "detached" }); await sleep(600); assert.equal(await button(page, "Stop").count(), 1, "the other one is stopped with it");
  const three = await another("A drum for the band. NOTHING TO ASK");
  lets(); await there.waitFor(); await still(page);
  assert.deepEqual([now(), sent], [three, [one, three].flatMap((id) => ["read", "look", "use"].map((does) => [id, does]))], "they do not go one after the other, each to its end");
  const rows = await page.evaluate(async () => (await (await fetch("/api/ideas", { headers: { Authorization: `Bearer ${localStorage.getItem("noguess-key")}` } })).json()).data);
  for (const id of [one, three]) assert.equal(typeof rows.find((r) => r.id === id).score, "number", "one of them has no score");
  // The same idea on two pages: what is answered on one is no question on the other as they come back to it.
  const here = await open("both"), other = await fresh("the same idea"); await other.addInitScript((key) => localStorage.setItem("noguess-key", key), key); await other.goto(`${address}#both`); await other.locator("aside").waitFor(); await still(other);
  for (const at of [here, other]) { await button(at, "Ask me").click(); await titled(at, "Who holds the list?").waitFor(); }
  await answers(here); await until(() => saved("both").versions.length === 5, "it is not worked in"); await until(async () => !await button(here, "Stop").count(), "it does not come to an end");
  await other.evaluate(() => dispatchEvent(new Event("focus"))); await other.getByRole("group", { name: "A question" }).waitFor({ state: "detached" });
  assert.equal(saved("both").versions.length, 5);
}

/** The program itself: what it says in a terminal, and that its page needs the whole link once. */
async function starting() {
  const page = await fresh("without the key");
  await page.goto(address);
  await page.getByText("Not the whole link").waitFor();
  await page.goto(given);
  await page.locator("aside").waitFor();
  assert.ok(!page.url().includes(key), "the key stays in the address, where it is seen and copied");
  // From then on the address alone is enough, and a link with another key, which anyone can make, takes nothing from it.
  for (const link of [address, `${address}#k=${"0".repeat(32)}`]) {
    await page.goto("about:blank");
    await page.goto(link);
    await page.locator("aside").waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("noguess-key")), key);
  }
}

/** It begins with the ideas there are and opens none of them by itself, and a button ends it where it is seen: once it runs again, the page goes on. */
async function stopping() {
  for (const id of ["stopping", "stopping-2"]) idea(id, id === "stopping" ? "A shelf in the hall" : "Neighbours who lend each other tools and ladders in one building");
  const page = await fresh("a start", { reducedMotion: "reduce" }), aside = page.locator("aside"), title = () => page.locator("h1").innerText(), top = page.locator("main ~ header");
  await page.goto(given); await aside.waitFor(); await still(page);
  assert.deepEqual([await title(), new URL(page.url()).hash, await button(page, "Close").count(), await top.locator("button:visible").count()], ["noguess", "", 0, 1], "an idea is open that nobody picked");
  const pick = async (name) => { await aside.getByRole("button", { name: new RegExp(`^${name}`) }).click(); await page.waitForFunction((name) => document.querySelector("h1").innerText.startsWith(name), name); await still(page); };
  await pick("A shelf"); await page.reload(); await aside.waitFor(); assert.equal(await title(), "A shelf in the hall", "it is not where they were");
  // A new one closes back to the one they were at, whichever is first in the list.
  await button(page, "New idea").click(); await button(page, "Close").click(); await page.waitForFunction(() => document.querySelector("h1").innerText.startsWith("A shelf"));
  // In a small window a press shows which there are, and the longest name leaves the other bar its room.
  await page.setViewportSize({ width: 640, height: 700 }); await button(page, "New idea").click(); await button(page, "Hide the sidebar").click(); await still(page);
  await button(page, /^\d+ ideas, show them$/).click(); await pick("Neighbours who"); await button(page, "Hide the sidebar").click(); await still(page);
  assert.ok(await page.evaluate(() => document.querySelector("aside").getBoundingClientRect().right < document.querySelector("main ~ header").getBoundingClientRect().left), "the two bars lie over each other");
  // What it was at for one idea leaves another as it is.
  await page.setViewportSize({ width: 1440, height: 900 }); await rewrite(page, "stopping", (v) => { v.numbers = NUMBERS; v.text += " SLOWLY"; }); const comes = async () => (await onTo(page).innerText()).trim(), first = await comes();
  await button(page, "Show the sidebar").click(); await button(page, /^Neighbours who/).click(); await pick("A shelf"); await more(page, "Numbers"); await button(page, "Look them up").click(); await button(page, "Stop").waitFor();
  await button(page, /^A shelf/).click(); await pick("Neighbours who"); await button(page, "Stop").click(); await button(page, "Stop").waitFor({ state: "detached" }); await still(page); assert.equal(await comes(), first);
  // What the AI is at ends with it, and does not begin again by itself.
  await slowly(page, "stopping-2"); await stops(page);
  await page.getByRole("switch", { name: "Auto" }).click(); await button(page, "Ask me").click(); await button(page, "Stop").waitFor();
  const panel = page.getByRole("dialog", { name: "Stop noguess" }), quit = button(page, "Stop noguess");
  await quit.click(); await panel.getByRole("button", { name: "Cancel" }).click(); await panel.waitFor({ state: "detached" }); assert.equal(await button(page, "Stop").count(), 1, "it ends without a yes");
  await quit.click(); await panel.getByText("The AI stops too").waitFor(); await panel.getByRole("button", { name: "Stop" }).click();
  await page.getByText("It is stopped").waitFor(); await sleep(1500); assert.ok(await page.getByText("It is stopped").isVisible(), "it goes on with nothing there");
  await page.unroute(address); await aside.waitFor(); await still(page); await sleep(300);
  assert.deepEqual([await title(), await button(page, "Stop").count(), await page.getByRole("switch", { name: "Auto" }).getAttribute("aria-checked")], ["Neighbours who lend each other tools and ladders in one building", 0, "false"]);
}

/** An idea goes for good once the person said so twice: one of the list, and the one that is open with all that goes on in it. */
async function deleting() {
  for (const [id, name] of [["deleting", "A boat for the street"], ["deleting-2", "A piano in the hall"], ["deleting-3", "A swing in the yard"]]) idea(id, name);
  const page = await fresh("a bin", { reducedMotion: "reduce" }), aside = page.locator("aside"), row = (name) => aside.locator(".entry", { hasText: name }), bin = (name) => button(page, `Delete ${name}`), panel = page.getByRole("dialog", { name: /^Delete / });
  const shows = (name) => row(name).evaluate((e) => [".bin", ".state"].map((at) => getComputedStyle(e.querySelector(at)).opacity)), there = () => readdirSync(temp).filter((f) => /^deleting/.test(f)), gone = async (name) => { await until(async () => !await row(name).count(), `${name} is still in the list`); await still(page); };
  await page.goto(given); await aside.waitFor(); await still(page);
  // It takes the place of the sign of the state while one is at the row, and asks beside that: nothing covers what it is about.
  assert.deepEqual(await shows("A piano"), ["0", "1"], "a bin on every idea is a lot to look at");
  await row("A piano").hover(); await until(async () => String(await shows("A piano")) === "1,0", "there is no bin at the idea they point at");
  const asks = () => until(() => page.evaluate(() => document.activeElement.innerText === "Cancel"), "Enter deletes it at once");
  await bin("A piano in the hall").click(); await panel.getByText("Delete A piano in the hall?").waitFor(); await asks(); await still(page);
  assert.ok(await page.evaluate(() => document.querySelector("[role=dialog]").getBoundingClientRect().left > document.querySelector("aside").getBoundingClientRect().right), "the panel lies over the list");
  await page.keyboard.press("Enter"); await panel.waitFor({ state: "detached" }); assert.equal(there().length, 3, "it is deleted without a yes");
  // By keys too. The others stay.
  await row("A piano").getByRole("button").first().focus(); await page.keyboard.press("Tab"); await until(async () => String(await shows("A piano")) === "1,0", "who has no mouse does not see the bin");
  await page.keyboard.press("Enter"); await asks(); await page.keyboard.press("Tab"); await page.keyboard.press("Enter"); await gone("A piano");
  assert.deepEqual(there(), ["deleting-3.json", "deleting.json"]);
  // One that cannot be deleted is still there, and the page says why.
  await page.route("**/api/ideas/deleting-3", (route) => route.fulfill({ body: '{"error":"deleting-3.json cannot be deleted: it is locked"}' }));
  const sure = async (name) => { await row(name).hover(); await bin(name).click(); await panel.getByRole("button", { name: "Delete" }).click(); await panel.waitFor({ state: "detached" }); };
  await sure("A swing in the yard"); await page.getByText("it is locked").waitFor(); assert.equal(await row("A swing").count(), 1); await button(page, "Close").click();
  // The open one takes along what the AI is at and who was let in, and the page is where one starts.
  await row("A boat").getByRole("button").first().click(); await page.waitForFunction(() => document.querySelector("h1").innerText.startsWith("A boat")); await still(page);
  await slowly(page, "deleting"); await link(page, "deleting"); await page.reload(); await aside.waitFor(); await still(page); await page.evaluate(() => localStorage.setItem("noguess-ties-deleting", "{}"));
  await button(page, "Ask me").click(); await button(page, "Stop").waitFor(); await button(page, /^A boat for the street/).hover(); await bin("A boat for the street").click();
  await panel.getByText("The AI stops too").waitFor(); await panel.getByText("The link you shared ends").waitFor(); await panel.getByRole("button", { name: "Delete" }).click();
  await page.waitForFunction(() => document.querySelector("h1").innerText === "noguess"); await gone("A boat");
  assert.deepEqual([there(), await button(page, "Stop").count(), await button(page, "Close").count(), new URL(page.url()).hash, await page.evaluate(() => localStorage.getItem("noguess-ties-deleting")), await page.locator(WRONG).count()], [["deleting-3.json"], 0, 0, "", null, 0]);
  // Where nothing can be held over it, it is there beside the sign.
  const hand = await fresh("a bin under a finger", { ...small(390), reducedMotion: "reduce" }); await hand.goto(given); await hand.locator("aside").waitFor(); if (await button(hand, "Show the sidebar").count()) await button(hand, "Show the sidebar").click(); await still(hand);
  const [first, second] = await hand.locator("aside .entry", { hasText: "A swing" }).evaluate((e) => [".state", ".bin"].map((at) => { const it = e.querySelector(at); return { light: getComputedStyle(it).opacity, ...it.getBoundingClientRect().toJSON() }; }));
  assert.ok(first.light === "1" && second.light === "1" && first.right <= second.left + 6, "no bin, or it lies over the sign");
}

const small = (width) => ({ viewport: { width, height: 700 }, hasTouch: true });
const LOOKS = { light: {}, dark: { colorScheme: "dark" }, phone: small(390), narrow: { ...small(320), colorScheme: "dark" } };
const CHECKS = {
  ...Object.fromEntries(Object.entries(LOOKS).flatMap(([name, options]) => ["idea", "real", "work", "watch", "score", "share", "read", "bars", "sends", "moves"].map((which) => [`${name} ${which}`, () => screens(name, options, which)]))),
  keyboard, stepping, "going on": going_on, fading, kept, going, halves, wiring, quiet, proving, saving, naming, turning, pulling, tying, pinching, filling, placed, mirrored, exporting, speaking, beginning, living, helping, showing, choosing, panels, printing, updating, moving, folder, opening, watching, editing, sharing, sounding, counting, copying, timing, planning, scoring, checking, direct, pressing, both, trying, starting, stopping, deleting,
};
const asked = process.argv.slice(2), failed = [], left = Object.entries(CHECKS).filter(([name]) => !asked.length || asked.includes(name) || asked.includes(name.split(" ")[0]));
// As many at once as this computer has cores: more of them only wait for each other, until one takes too long.
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let next; (next = left.pop());) {
    const [name, check] = next, since = Date.now(), pages = [];
    try { await opened.run(pages, check); console.log(`ok      ${name} (${((Date.now() - since) / 1000).toFixed(1)}s)`); }
    catch (e) { failed.push(name); console.log(`FAILED  ${name}: ${e.stack}`); }
    await Promise.all(pages.map((p) => p.close())); // what still moves in them would slow the next ones down
  }
}));
await browser.close();
end(failed.length ? 1 : 0);
