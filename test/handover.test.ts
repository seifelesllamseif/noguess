import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, realpath, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { bring, hand } from "../lib/handover.ts";
import { change, create, get, receive } from "../lib/store.ts";
import { grow, version, type Idea, type Point } from "../lib/idea.ts";

process.env.NOGUESS_DIR = await mkdtemp(join(tmpdir(), "ideas-"));
const folder = async () => realpath(await mkdtemp(join(tmpdir(), "project-")));
const put = async (at: string, files: Record<string, string>) => { for (const [path, text] of Object.entries(files)) { await mkdir(dirname(join(at, "map", path)), { recursive: true }); await writeFile(join(at, "map", path), text); } };
const read = (at: string, path: string) => readFile(join(at, "map", path), "utf8");
/** Handed over the way the page does it. */
const give = async (idea: Idea, v: number, at: string) => { const to = await hand(idea, version(idea, v), at); return change(idea.id, (i) => { i.map = { folder: to, v }; i.current = v; }); };

const POINTS: Point[] = [
  { part: "problem", text: "Tools stand unused", basis: "said" }, { part: "who", text: "Neighbours in one building (up to 40 flats)", basis: "guess" },
  { part: "instead", text: "They ask in a group chat", basis: "found", url: "https://a.example/x_(y)" }, { part: "risk", text: "They trust each other with a drill", basis: "guess" }];
async function lending() {
  const { id } = await create("Lend tools");
  return change(id, (i) => {
    i.name = "Lend `it`"; i.open = [{ q: "Who pays?", how: "later" }];
    Object.assign(i.versions[0], { text: "Neighbours lend each other tools.\n\n## Not a heading: one building first.", sheet: { points: POINTS.map((p) => ({ ...p })), next: ["Ask five neighbours"] },
      research: { at: "2026-12-20T09:00:00.000Z", gap: "Nobody does one building", others: [{ name: "Peerby: near you", text: "Lends", url: "https://p.example" }], support: [{ text: "Many ask", url: "https://s.example" }], against: [{ text: "Few lend", url: "https://g.example" }], answers: [{ q: "What does it cost?", text: "Nothing", url: "https://c.example" }] } });
  });
}

test("there and back, nothing is lost and no guess becomes a fact", async () => {
  const at = await folder(), idea = await lending(), v = idea.versions[0];
  await hand(idea, v, at);
  const back = await bring(join(at, "map"));
  assert.equal(back.name, "Lend it");
  assert.equal(back.text, v.text);
  assert.deepEqual(back.points, POINTS.map((p) => p.basis === "said" ? { ...p, from: "map" } : p));
  assert.deepEqual([back.open, back.next], [idea.open, v.sheet!.next]);
  assert.deepEqual({ ...back.research, at: back.research!.at.slice(0, 10) }, { ...v.research, at: "2026-12-20" });
});

test("a map is the same idea again only when it is that idea's, and a new version only when it says something else", async () => {
  const at = await folder(), idea = await give(await lending(), 1, at);
  const same = await receive(await bring(at));
  assert.deepEqual([same.id, same.versions.length], [idea.id, 1]);
  await writeFile(join(at, "map/01-idea/problem.md"), (await read(at, "01-idea/problem.md")).replace("Tools stand unused", "Tools are dear"));
  const next = await receive(await bring(at)), v = next.versions[1];
  assert.deepEqual([next.id, next.versions.length, v.parent, next.map], [idea.id, 2, 1, { folder: at, v: 2 }]);
  assert.deepEqual(v.sheet!.points.filter((p) => p.part === "problem"), [{ part: "problem", text: "Tools are dear", basis: "said", from: "map" }]);
  assert.equal(v.sheet!.points.find((p) => p.part === "instead")!.basis, "found");
  assert.equal(v.words.at(-1)!.said, "Tools are dear");
  const other = await folder(); await put(other, { "MAP.md": "---\nstage: 1\n---\n# Other\n\nSomething else.\n" });
  assert.notEqual((await receive(await bring(other))).id, idea.id);
});

const MAP = `---\r
stage: 6\r
---\r
\r
# **Socks** & co\r
\r
<!-- not said\r
at all -->\r
It finds ==lost socks==, see [the page](https://socks.example).\r
\r
For whom:\r
\r
- people with pets\r
\r
## Rules\r
\r
- Never sell socks.\r
`, STEP = (status: string, body: string) => `---\nstatus: ${status}   # so far\nby: claude\n---\n\n${body}`;

test("a map someone else wrote is read as it is meant", async () => {
  const at = await folder();
  await put(at, {
    "MAP.md": MAP,
    "01-idea/problem.md": STEP("done", "## Decision\n\nSocks vanish in the wash,\nevery week.\n\nWhat that means:\n\n- One is left\n  over, alone.\n- [x] `Two` are bought\n\n```\n## Tasks\n- no task\n```\n\n## Rationale\n\n- not part of it\n"),
    "01-idea/target-audience.md": STEP("done", "## Decision\n\nPeople with pets.\n\n## For now\n\n- People with pets. Could be: everyone.\n"),
    "01-idea/initial-concept.md": STEP("in-progress", "## Decision\n\nA camera.\n\n## Tasks\n\n- Say how it works; confirm it with the user.\n- [ ] Question for the owner: which camera?\n- [x] Ask the user: done already?\n"),
    "01-idea/existing-alternatives.md": STEP("in-progress", "## Decision\n\nLooking twice.\n\n## Tasks\n\n- Ask the user whether they looked.\n- Compare them.\n"),
    "01-idea/value-proposition.md": STEP("deferred", "## Decision\n\nLater, once it runs.\n"),
    "01-idea/assumptions.md": STEP("in-progress", "## Decision\n\n| Assumption | Proof |\n| --- | :-: |\n| Socks can be seen | none |\n| Pets sit still | none |\n"),
    "02-discovery/market-research.md": STEP("done", "## Notes\n\n- Prices, read today: three plans (https://prices.example)\n- For it: click me (javascript:alert(1))\n"),
  });
  const got = await bring(at);
  assert.equal(got.name, "Socks & co");
  assert.equal(got.text, "It finds lost socks, see the page.\n\npeople with pets");
  assert.deepEqual(got.points.map((p) => [p.part, p.text, p.basis]), [
    ["problem", "Socks vanish in the wash, every week.", "said"], ["problem", "One is left over, alone.", "said"], ["problem", "Two are bought", "said"],
    ["who", "People with pets.", "guess"], ["what", "A camera.", "guess"], ["instead", "Looking twice.", "said"],
    ["risk", "Socks can be seen", "guess"], ["risk", "Pets sit still", "guess"]]);
  assert.deepEqual(got.open.map((o) => o.q), ["Which camera?", "Whether they looked."]);
  assert.equal(got.research, undefined, "a note with a link is no search of ours");
});

test("what cannot be brought in says why", async () => {
  const at = await folder();
  await assert.rejects(bring(at), /No nomiss map in/);
  await assert.rejects(bring("projects/x"), /whole path/);
  await put(at, { "MAP.md": "---\nstage: 1\n---\n\n# New\n\nWhat this project is, in two or three sentences.\n" });
  await assert.rejects(bring(at), /is still empty/);
  await put(at, { "MAP.md": "---\nproduct: ../front   # its product\n---\n\n# Back\n\nThe server.\n" });
  await assert.rejects(bring(at), /Bring in .*front, which has its main map/);
  const out = await folder(); await writeFile(join(out, "secret.md"), "---\nstage: 1\n---\n\n# Secret\n\nA key.\n");
  const linked = await folder(); await mkdir(join(linked, "map")); await symlink(join(out, "secret.md"), join(linked, "map/MAP.md"));
  await assert.rejects(bring(linked), /leads out of the project/);
});

test("a map that is there is only added to: every line in it stays, and twice is once", async () => {
  const at = await folder(), crlf = (s: string) => s.replaceAll("\n", "\r\n");
  let idea = await give(await lending(), 1, at);
  // Meanwhile an agent worked on it, on Windows too.
  await put(at, {
    "01-idea/problem.md": crlf(STEP("done", "## Decision\n\nTools stand unused\n\n## For now\n\n- Tools stand unused. Could be: they are dear.\n\n## Evidence\n\n- a talk\n\n## My own heading\n\nkept  as is\n\n\n")),
    "01-idea/target-audience.md": STEP("blocked", "## Decision\n\nNeighbours in one building (up to 40 flats)\n\n## Tasks\n\n- Confirm with the user: Neighbours in one building\n  (up to 40 flats)\n- Another task\n\n```\n## Notes\n```\n"),
  });
  const before: Record<string, string> = Object.fromEntries(await Promise.all((await readdir(join(at, "map"), { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map(async (f) => { const p = join(f.parentPath, f.name).slice(join(at, "map").length + 1); return [p, await read(at, p)]; })));
  idea = await change(idea.id, (i) => {
    const [, who, instead] = i.versions[0].sheet!.points;
    grow(i, i.versions[0], { title: "Drills only", change: "You said drills only.", text: "Neighbours lend each other drills.", words: [...i.versions[0].words, { said: "drills only" }],
      sheet: { points: [{ part: "problem", text: "Drills stand unused", basis: "said" }, { ...who, basis: "said" }, instead, { part: "why", text: "It is next door", basis: "guess" }], next: ["Count the drills"] } }, i.name);
  });
  idea = await give(idea, 2, at);
  const after = async (): Promise<Record<string, string>> => Object.fromEntries(await Promise.all(Object.keys(before).map(async (p) => [p, await read(at, p)])));
  const now = await after(), rows = (s: string) => s.trimEnd().split("\n").map((r) => r.replace(/^- \[x\] /, "- ").replace(/^status: .*?(?= |$)/, "status:"));
  for (const [path, text] of Object.entries(before)) {
    let i = 0; const all = rows(now[path]);
    for (const row of rows(text)) { while (i < all.length && all[i].trimEnd() !== row.trimEnd()) i++; assert.ok(i++ < all.length, `${path} lost: ${row}`); }
  }
  const problem = now["01-idea/problem.md"];
  assert.match(problem, /^---\r\nstatus: in-progress {3}# so far\r\n/);
  assert.match(problem, /## Tasks\r\n\r\n- \[ \] Write in the Decision what the idea says now: Drills stand unused\r\n- \[ \] Take out of the Decision what the idea no longer says: Tools stand unused\r\n\r\n## Evidence/);
  assert.equal(problem.match(/(?<!\r)\n/g), null, "its line endings stay");
  assert.match(now["01-idea/target-audience.md"], /^status: blocked {3}/m);
  assert.match(now["01-idea/target-audience.md"], /^- \[x\] Confirm with the user: Neighbours in one building\n {2}\(up to 40 flats\)$/m);
  assert.match(now["01-idea/assumptions.md"], /what the idea no longer says: They trust each other with a drill/);
  const concept = await read(at, "01-idea/initial-concept.md");
  assert.match(concept, /^- \[ \] Say in MAP\.md what the project is now: Neighbours lend each other drills\.$/m);
  assert.match(concept, /^- The idea changed on \d{4}-\d\d-\d\d: You said drills only\.$/m);
  assert.match(await read(at, "01-idea/value-proposition.md"), /^- Confirm with the user: It is next door$/m, "a step that was not there comes whole");
  assert.equal(now["01-idea/existing-alternatives.md"], before["01-idea/existing-alternatives.md"], "what is the same is not touched");
  assert.equal(now["MAP.md"], before["MAP.md"]);
  await give({ ...idea, map: { folder: at, v: 1 } }, 2, at);
  assert.deepEqual(await after(), now, "said twice is said once");
  assert.deepEqual((await readdir(join(at, "map/01-idea"))).filter((f) => !f.endsWith(".md")), []);

  // Brought in again before anyone worked on it, it is what it was handed over as.
  const back = await bring(at), key = (p: Point) => `${p.part} ${p.text} ${p.basis === "guess"}`;
  assert.deepEqual(back.points.map(key).sort(), version(idea, 2).sheet!.points.map(key).sort());
  assert.equal(back.text, "Neighbours lend each other drills.");
  assert.equal((await receive(back)).versions.length, (await get(idea.id)).versions.length);
});

test("another idea never writes into a map, and no link leads a write out", async () => {
  const at = await folder(), idea = await give(await lending(), 1, at), other = await lending();
  await assert.rejects(hand(other, other.versions[0], at), /there already/);
  const out = await folder(); await writeFile(join(out, "problem.md"), "mine");
  const linked = await folder(); await put(linked, { "MAP.md": MAP }); await mkdir(join(linked, "map/01-idea")); await symlink(join(out, "problem.md"), join(linked, "map/01-idea/problem.md"));
  await assert.rejects(hand({ ...idea, map: { folder: linked, v: 1 } }, { ...idea.versions[0], sheet: { points: [], next: [] } }, linked), /leads out of the project/);
  assert.equal(await readFile(join(out, "problem.md"), "utf8"), "mine");
  assert.deepEqual(await readdir(join(linked, "map/01-idea")), ["problem.md"]);
});
