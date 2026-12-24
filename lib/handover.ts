import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { link, research, roots, since, version, type Idea, type Open, type Part, type Point, type Research, type Version } from "./idea.ts";
import { is, place, short } from "./local.ts";

// The step of a nomiss map each part of an idea belongs to.
const STEPS: Record<Part, string> = {
  problem: "01-idea/problem",
  who: "01-idea/target-audience",
  what: "01-idea/initial-concept",
  instead: "01-idea/existing-alternatives",
  why: "01-idea/value-proposition",
  risk: "01-idea/assumptions",
};
const UNKNOWN = "02-discovery/unknowns", MARKET = "02-discovery/market-research";
// shortcut: nomiss's step versions as of 0.3.1; when it raises one, its check only asks to read that step again.
const GUIDANCE: Partial<Record<Part, number>> = { instead: 2 };

// What is written here is what `bring` reads again: a line and its pattern belong together.
const ONLY = "Only an idea so far: nothing is built, and ==what is marked to confirm is a guess==.";
const SURE = "Confirm with the user: ", FOUND = "Found on the web, not checked: ", ASK = "Ask the user: ", FIND = "Find out: ", GAP = "What nobody seems to do yet, by a web search on";
const NOW = "Write in the Decision what the idea says now: ", MAYBE = "Confirm with the user, then write in the Decision, what the idea says now: ", GONE = "Take out of the Decision what the idea no longer says: ", TEXT = "Say in MAP.md what the project is now: ";

// One line each: a heading, a comment or a `---` in someone's text must not become the file's own.
const line = (s: string) => s.replace(/\s+/g, " ").replaceAll("<!--", "<! --").trim();
const items = (lines: string[]) => lines.map((l) => `- ${line(l)}`).join("\n");
const step = (decision: string[], tasks: string[], notes: string[] = [], guidance = 1) => `---
status: in-progress
by: noguess
guidance: ${guidance}
---
${decision.length ? `\n## Decision\n\n${items(decision)}\n` : ""}${tasks.length ? `\n## Tasks\n\n${items(tasks)}\n` : ""}${notes.length ? `\n## Notes\n\n${items(notes)}\n` : ""}`;

const unknowns = (idea: Idea, v: Version) => [...idea.open.map((o) => ASK + o.q), ...(v.sheet?.next ?? []).map((n) => FIND + n)];
const finds = (r: Research) => [
  ...r.others.map((f) => `Does this already, "${f.name}": ${f.text} (${f.url})`), ...r.support.map((f) => `For it: ${f.text} (${f.url})`),
  ...r.against.map((f) => `Against it: ${f.text} (${f.url})`), ...r.answers.map((f) => `Looked up, "${f.q}": ${f.text} (${f.url})`)];
const shown = (p: Point) => p.url ? `${FOUND}${p.text} (${p.url})` : `${p.by} said so: ${p.text}`;
const LINK = / \((\S+)\)$/;

/** The nomiss map an idea starts with. Every step stays open: a guess goes in as something to confirm, never as decided. */
export function map(idea: Idea, v: Version): Record<string, string> {
  if (!v.sheet) throw new Error("This version was not read yet");
  const files: Record<string, string> = {
    "MAP.md": `---
stage: 1   # the furthest phase reached; raise it as the project moves
steps: all   # every step counts; fit: only those that fit the lines below, and the others join as the project grows
types: []   # what it ships; nomiss scan has the list
situation: ask   # who uses it and what hangs on it: nomiss scan has the questions for the user
review: all   # every done step counts once someone who did not do the work checks it; key or none to relax
auto: true   # agents decide in place of asking and list what they decided for you to go over; false: they ask you
---

# ${line(idea.name)}

${v.text.split(/\n+/).map((p) => line(p).replace(/^(?=#|```|~~~)/, "\\")).filter(Boolean).join("\n\n")}

${ONLY}
`,
  };
  for (const [part, path] of Object.entries(STEPS)) {
    const points = v.sheet.points.filter((p) => p.part === part);
    if (!points.length) continue;
    files[`${path}.md`] = step(
      points.map((p) => p.text),
      [...points.filter((p) => p.basis === "guess").map((p) => SURE + p.text), "Go over the step's Done when lines: nobody has checked them yet."],
      points.filter((p) => p.url || p.by).map(shown),
      GUIDANCE[part as Part],
    );
  }
  const open = unknowns(idea, v), found = research(idea, v);
  if (open.length) files[`${UNKNOWN}.md`] = step([], open);
  if (found) files[`${MARKET}.md`] = step(
    [found.gap ? `${GAP} ${found.at.slice(0, 10)}: ${found.gap}` : `A web search was made on ${found.at.slice(0, 10)}; what it found is under Notes.`],
    ["Confirm with the user: they agree with what the search found.", "Use the closest of these by hand: nobody has yet."], finds(found));
  return files;
}

/** A file of the project's own map, or null where there is none. One that a link leads elsewhere is not the project's. */
async function own(at: string, path: string): Promise<string | null> {
  const file = join(at, "map", path), real = await realpath(file).catch(() => null);
  if (real && !real.startsWith(join(at, "map") + sep)) throw new Error(`${file} leads out of the project. Nothing was changed.`);
  return real && readFile(real, "utf8");
}

/** Which lines begin a section: none in a code sample. */
function heads(rows: string[]): number[] {
  let code = false;
  return rows.flatMap((row, i) => { if (/^\s*(```|~~~)/.test(row)) code = !code; return !code && row.startsWith("## ") ? [i] : []; });
}
/** Where a section's lines start and end. */
function section(rows: string[], name: string): { from: number; to: number } | null {
  const all = heads(rows), i = all.findLastIndex((at) => rows[at].slice(3).trim() === name);
  return i < 0 ? null : { from: all[i] + 1, to: all[i + 1] ?? rows.length };
}

/** A text without the marks a map writes it with. */
export const bare = (s: string) => s.replace(/!?\[([^\]]*)\]\([^)\s]*\)/g, "$1").replace(/==|\*\*|`/g, "").replace(/\s+/g, " ").replace(/^\\/, "").trim();
type Said = { text: string; done: boolean; at: number };

/** What the lines of a file say, one by one: each item of a list, each paragraph, and what each row of a table is about. */
function statements(rows: string[], { from, to } = { from: 0, to: rows.length }): Said[] {
  const out: Said[] = [];
  let open = false, code = false, hidden = false;
  for (let at = from; at < to; at++) {
    // A comment is no part of what it says, on one line or on many.
    let row = rows[at].replace(/<!--.*?-->/g, "");
    if (hidden) { if (!row.includes("-->")) continue; row = row.slice(row.indexOf("-->") + 3); hidden = false; }
    if (row.includes("<!--")) { row = row.slice(0, row.indexOf("<!--")); hidden = true; }
    if (/^\s*(```|~~~)/.test(row)) { code = !code; open = false; continue; }
    if (code) continue;
    const item = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?/.exec(row);
    if (item) { out.push({ text: row.slice(item[0].length), done: /x/i.test(item[1] ?? ""), at }); open = true; }
    else if (!row.trim() || /^#/.test(row)) open = false;
    else if (/^\s*\|/.test(row)) { open = false; if (/^[\s|:-]+$/.test(row)) out.pop(); else out.push({ text: row.split("|")[1], done: false, at }); }
    else if (open) out.at(-1)!.text += " " + row;
    else { out.push({ text: row, done: false, at }); open = true; }
  }
  // What only leads into a list says nothing by itself.
  return out.map((s) => ({ ...s, text: bare(s.text) })).filter((s) => s.text && !s.text.endsWith(":"));
}

/** A file of a map, read the way nomiss reads it. */
function parse(raw: string) {
  const [, head = "", body = ""] = /^\uFEFF?---\n(.*?)\n---(?:\n(.*))?$/s.exec(raw.replace(/\r\n?/g, "\n")) ?? [];
  const rows = body.split("\n"), first = heads(rows)[0] ?? rows.length;
  return {
    has: (key: string) => new RegExp(`^${key}:[ \\t]*([^#\\n]*)`, "m").exec(head)?.[1].trim(),
    says: (name: string) => { const at = section(rows, name); return at ? statements(rows, at) : []; },
    title: bare(rows.slice(0, first).find((row) => /^#\s/.test(row))?.slice(2) ?? ""),
    about: statements(rows, { from: 0, to: first }).map((s) => s.text),
  };
}

export type Brought = Pick<Idea, "name" | "open"> & { folder: string; text: string; points: Point[]; next: string[]; research?: Research };

/** What the nomiss map in a project's folder says of the idea behind it. It reads, and asks no AI. */
export async function bring(folder: string): Promise<Brought> {
  let at = await place(folder);
  if (basename(at) === "map" && await is(join(at, "MAP.md"))) at = dirname(at);
  const main = await own(at, "MAP.md");
  if (main === null) throw new Error(`No nomiss map in ${short(at)}`);
  const head = parse(main), product = head.has("product");
  if (product) throw new Error(`Bring in ${short(resolve(at, product))}, which has its main map`);

  const points: Point[] = [], open: Open[] = [], asks = (tasks: Said[]) => {
    // "Ask the user: Who pays?", "Question for the owner: …" and "Ask the user whether …" are all what nobody could answer yet.
    for (const { text } of tasks) {
      const q = /^(?:ask|questions? for) the (?:user|owner|person)\b[:,]?\s*(.+)$/i.exec(text)?.[1];
      if (q && !open.some((o) => o.q.toLowerCase() === q.toLowerCase())) open.push({ q: q[0].toUpperCase() + q.slice(1), how: "later" });
    }
  };
  let text = head.about.filter((t) => t !== bare(ONLY) && t !== "What this project is, in two or three sentences.").join("\n\n");
  for (const [part, path] of Object.entries(STEPS) as [Part, string][]) {
    const raw = await own(at, `${path}.md`);
    if (raw === null) continue;
    const file = parse(raw), tasks = file.says("Tasks").filter((t) => !t.done), notes = file.says("Notes");
    asks(tasks);
    // What was put off or does not apply has a reason for a decision, not a part of the idea.
    if (/^(not-started|deferred|n\/a)/.test(file.has("status") ?? "")) continue;
    // What the idea said last that nobody has worked into the map yet.
    const after = (start: string) => tasks.flatMap((t) => t.text.startsWith(start) ? [t.text.slice(start.length)] : []);
    const sure = after(NOW), maybe = after(MAYBE), now = [...sure, ...maybe], went = [...after(GONE), ...now];
    text = after(TEXT)[0] ?? text;
    const says = [...file.says("Decision").map((s) => s.text).filter((t) => !went.includes(t)), ...now];
    const confirms = tasks.map((t) => t.text).filter((t) => !t.startsWith(MAYBE) && /\bconfirm\b.{0,30}\bwith the (user|owner|person)\b/i.test(t));
    // Where something is still to be confirmed and nothing says which line it is, none of them passes for known. Nor does what a
    // map assumes: only what was written here says of each line whether someone knows it.
    const all = file.says("For now").length > 0 || confirms.some((t) => !says.some((s) => t === SURE + s)) || part === "risk" && file.has("by") !== "noguess";
    for (const said of says) {
      const url = link(notes.find((n) => n.text.startsWith(`${FOUND}${said} (`))?.text.slice(FOUND.length + said.length + 2, -1));
      const guess = maybe.includes(said) || !sure.includes(said) && (all || confirms.includes(SURE + said));
      points.push(guess ? { part, text: said, basis: "guess" } : url ? { part, text: said, basis: "found", url } : { part, text: said, basis: "said", from: "map" });
    }
  }
  text ||= (["what", "problem"] as Part[]).map((part) => points.filter((p) => p.part === part).map((p) => p.text).join(" ")).find(Boolean) ?? "";
  if (!text) throw new Error(`The map in ${short(at)} is still empty`);

  const left = parse(await own(at, `${UNKNOWN}.md`) ?? "").says("Tasks").filter((t) => !t.done);
  asks(left);
  const next = left.filter((t) => !/^(ask|questions? for) the /i.test(t.text)).map((t) => t.text.replace(FIND, "")).slice(0, 3);
  return { folder: short(at), name: head.title || basename(at), text, points, open, next, research: seen(parse(await own(at, `${MARKET}.md`) ?? "")) };
}

/** What an earlier search found, where it is written the way it is written here. */
function seen(file: ReturnType<typeof parse>): Research | undefined {
  const out: Research = { at: "", others: [], support: [], against: [], gap: "", answers: [] };
  for (const { text } of file.says("Notes")) {
    const [, kind, name, says] = /^(Does this already|For it|Against it|Looked up)(?:, "(.+?)")?: (.+) \(\S+\)$/.exec(text) ?? [], url = link(LINK.exec(text)?.[1]);
    if (!kind || !url) continue;
    if (kind === "For it") out.support.push({ text: says, url });
    else if (kind === "Against it") out.against.push({ text: says, url });
    else if (kind === "Looked up") out.answers.push({ q: name, text: says, url });
    else out.others.push({ name, text: says, url });
  }
  const said = file.says("Decision")[0]?.text ?? "", day = /by a web search on (\d{4}-\d\d-\d\d): (.+)$/.exec(said) ?? /was made on (\d{4}-\d\d-\d\d)/.exec(said);
  if (!day || !(out.others.length + out.support.length + out.against.length + out.answers.length)) return;
  return { ...out, at: `${day[1]}T12:00:00.000Z`, gap: day[2] ?? "" };
}

/** Lines at the end of a section, which is made where there is none: before the first of `later`, or last. Each line there is stays as it is. */
function add(raw: string, name: string, later: string[], says: string[]): string {
  const cr = raw.includes("\r\n") ? "\r" : "", rows = raw.replace(/\n+$/, "").split("\n"), text = (row: string) => row.trim().replace(/^[-*+]\s+(?:\[[ xX]\]\s+)?/, "");
  const have = new Set(rows.map(text)), lines = says.map((s) => `- ${line(s)}`).filter((s) => !have.has(text(s))).map((s) => s + cr);
  if (!lines.length) return raw;
  if (cr && !rows.at(-1)!.endsWith(cr)) rows[rows.length - 1] += cr;
  const at = section(rows, name), next = heads(rows).find((i) => later.includes(rows[i].slice(3).trim()));
  if (at) {
    let end = at.to;
    while (end > at.from && !rows[end - 1].trim()) end--;
    rows.splice(end, 0, ...(end === at.from ? [cr] : []), ...lines);
  } else if (next !== undefined) rows.splice(next, 0, `## ${name}${cr}`, cr, ...lines, cr);
  else rows.push(cr, `## ${name}${cr}`, cr, ...lines);
  return rows.join("\n") + "\n";
}

/** Tells a map that is there what the idea says by now, as work for the step it belongs to. Nothing in it is written over: an agent
 *  works each line in, next to all that was decided since. */
async function tell(idea: Idea, v: Version, at: string, files: Record<string, string>): Promise<void> {
  const was = version(idea, idea.map!.v), { fresh, sure, gone } = since(was, v), found = research(idea, v), old = new Set(roots(idea, was)), out: Record<string, string> = {};
  const why = roots(idea, v).filter((x) => !old.has(x)).reverse().map((x) => x.change).join(" ") || "It went back to an earlier version.", other = line(was.text) !== line(v.text);
  // A question may stand in any of its steps already.
  const has = await bring(at), asked = [...has.open.map((o) => ASK + o.q), ...has.next.map((n) => FIND + n)];
  for (const path of [...Object.values(STEPS), UNKNOWN, MARKET].map((p) => `${p}.md`)) {
    const there = await own(at, path), mine = (p: Point) => `${STEPS[p.part]}.md` === path;
    let text = there ?? files[path] ?? "", tasks: string[] = [], notes: string[] = [];
    if (there !== null) {
      tasks = path === `${UNKNOWN}.md` ? unknowns(idea, v).filter((s) => !asked.includes(bare(s)))
        : [...fresh.filter(mine).map((p) => (p.basis === "guess" ? MAYBE : NOW) + p.text), ...gone.filter(mine).map((p) => GONE + p.text)];
      notes = path === `${MARKET}.md` ? found ? finds(found).filter((f) => !there.includes(LINK.exec(f)![1])) : [] : [...fresh, ...sure].filter((p) => mine(p) && (p.url || p.by)).map(shown);
      if (path === `${MARKET}.md` && notes.length) tasks.push("Go over what the last web search found, under Notes.");
    }
    if (other && path === `${STEPS.what}.md`) { tasks.unshift(TEXT + v.text); notes.push(`The idea changed on ${v.at.slice(0, 10)}: ${why}`); }
    if (!text && tasks.length) text = step([], []);
    const before = text;
    text = add(text, "Tasks", ["Evidence", "Notes", "For the blueprint"], tasks.map((t) => `[ ] ${t}`));
    // Work reopens a step, as nomiss does it. One that waits for something goes on waiting.
    if (text !== before) text = text.replace(/^(\uFEFF?---\r?\n(?:(?!---).*\n)*?status:[ \t]*)(?:done|deferred|n\/a|not-started)(?=\s)/, "$1in-progress");
    text = add(text, "Notes", ["Evidence", "For the blueprint"], notes);
    // What the person said is right by now is nothing to ask them again.
    const rows = text.split("\n"), list = section(rows, "Tasks");
    if (list) for (const t of statements(rows, list)) if (!t.done && sure.some((p) => mine(p) && t.text === bare(SURE + p.text))) rows[t.at] = rows[t.at].replace(/^(\s*[-*+]\s+)(?:\[ \]\s+)?/, "$1[x] ");
    text = rows.join("\n");
    if (text !== (there ?? "")) out[path] = text;
  }
  for (const [path, text] of Object.entries(out)) {
    const file = join(at, "map", path), half = `${file}.${randomUUID()}.half`;
    await mkdir(dirname(file), { recursive: true });
    await writeFile(half, text);
    await rename(half, file);
  }
}

/** Writes the map into a project's folder, whole or not at all. One that is there is only added to, and only when it is this idea's. */
export async function hand(idea: Idea, v: Version, folder: string): Promise<string> {
  const at = await place(folder), files = map(idea, v), to = join(at, "map");
  if (await is(to)) {
    // A project that was moved is where they say, once there is no map any more where it was.
    const was = idea.map && await place(idea.map.folder);
    if (!was || was !== at && await is(join(was, "map"))) throw new Error(`${short(to)} is there already`);
    await tell(idea, v, at, files);
    return short(at);
  }
  await mkdir(at, { recursive: true });
  const half = await mkdtemp(join(at, ".map-"));
  try {
    for (const [path, body] of Object.entries(files)) {
      await mkdir(dirname(join(half, path)), { recursive: true });
      await writeFile(join(half, path), body);
    }
    await rename(half, to);
  } catch (e) {
    await rm(half, { recursive: true, force: true });
    throw e;
  }
  return short(await realpath(at));
}

/** A project on this computer that has a nomiss map of its own. */
export type Project = { folder: string; name: string };
// Where no project is, and on a Mac where it asks the person before a program may look.
const NOT = /^(\.|node_modules$|(Library|AppData|Applications|Desktop|Documents|Downloads|Pictures|Movies|Music|Public)$)/;

/** The projects with a map, the one that was worked on last first: a few folders deep in the person's own, and beside those that are known. */
export async function projects(known: string[] = []): Promise<Project[]> {
  const found = new Set<string>(), until = Date.now() + 1000;
  const look = async (at: string, deep: number, top = true): Promise<void> => {
    const all = await readdir(at, { withFileTypes: true }).catch(() => []), has = (name: string) => all.some((e) => e.name === name);
    if (has("map") && await is(join(at, "map/MAP.md"))) return void found.add(at);
    // A project without one holds no other.
    if (!deep || Date.now() > until || !top && (has(".git") || has("package.json"))) return;
    await Promise.all(all.filter((e) => e.isDirectory() && !NOT.test(e.name)).map((e) => look(join(at, e.name), deep - 1, false)));
  };
  const near = await Promise.all(known.map(async (folder) => dirname(await place(folder))));
  await Promise.all([look(await realpath(homedir()), 4), ...[...new Set(near)].map((at) => look(at, 1))]);
  const all = await Promise.all([...found].map(async (at) => {
    const map = parse(await own(at, "MAP.md").catch(() => null) ?? ""), when = await Promise.all([".git/index", "map/MAP.md"].map((file) => stat(join(at, file)).then((s) => s.mtimeMs, () => 0)));
    // What says that its product has another map is no idea of its own.
    return map.has("product") ? [] : [{ folder: short(at), name: map.title || basename(at), when: Math.max(...when) }];
  }));
  return all.flat().sort((a, b) => b.when - a.when).map(({ folder, name }) => ({ folder, name }));
}

/** Where an idea is built, or would be, and whether that is there. */
export type Spot = { folder: string; there: boolean };
const slug = (name: string) => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-idea";

/** Its own project; or what they picked, which is the project itself unless it only holds others; or a new folder beside the project that was worked on last. */
export async function spot(idea: Idea, picked = "", known: string[] = []): Promise<Spot> {
  if (idea.map && !picked) return { folder: idea.map.folder, there: await is(join(await place(idea.map.folder), "map/MAP.md")) };
  const home = await realpath(homedir()), last = picked ? "" : (await projects(known))[0]?.folder, at = picked ? await place(picked) : last ? dirname(await place(last)) : home;
  const all = await readdir(at, { withFileTypes: true }).catch(() => []), seen = all.filter((e) => !e.name.startsWith("."));
  const holds = !picked || at === home || seen.length > 0 && seen.every((e) => e.isDirectory() && e.name !== "map") && !all.some((e) => e.name === ".git");
  if (!holds) return { folder: short(at), there: true };
  for (let n = 1; ; n++) {
    const folder = join(at, slug(idea.name) + (n > 1 ? `-${n}` : ""));
    if (!await is(folder)) return { folder: short(folder), there: false };
  }
}
