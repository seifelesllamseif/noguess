import { mkdir, mkdtemp, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { research, type Idea, type Part, type Version } from "./idea.ts";

// The step of a nomiss map each part of an idea belongs to.
const STEPS: Record<Part, string> = {
  problem: "01-idea/problem",
  who: "01-idea/target-audience",
  what: "01-idea/initial-concept",
  instead: "01-idea/existing-alternatives",
  why: "01-idea/value-proposition",
  risk: "01-idea/assumptions",
};
// shortcut: nomiss's step versions as of 0.3.1; when it raises one, its check only asks to read that step again.
const GUIDANCE: Partial<Record<Part, number>> = { instead: 2 };

// One line each: a heading or a `---` in someone's text must not become the file's own.
const line = (s: string) => s.replace(/\s+/g, " ").trim();
const items = (lines: string[]) => lines.map((l) => `- ${line(l)}`).join("\n");
const step = (decision: string[], tasks: string[], notes: string[] = [], guidance = 1) => `---
status: in-progress
by: touchstone
guidance: ${guidance}
---
${decision.length ? `\n## Decision\n\n${items(decision)}\n` : ""}${tasks.length ? `\n## Tasks\n\n${items(tasks)}\n` : ""}${notes.length ? `\n## Notes\n\n${items(notes)}\n` : ""}`;

/** The nomiss map an idea starts with. Every step stays open: a guess goes in as something to confirm, never as decided. */
export function map(idea: Idea, v: Version): Record<string, string> {
  if (!v.sheet) throw new Error("This version has not been read yet, so nothing says what is a guess.");
  const files: Record<string, string> = {
    "MAP.md": `---
stage: 1   # the furthest phase reached; raise it as the project moves
steps: all   # every step counts; fit: only those that fit the lines below, and the others join as the project grows
types: []   # what it ships; nomiss scan has the list
situation: ask   # who uses it and what hangs on it: nomiss scan has the questions for the user
review: all   # every done step counts once someone who did not do the work checks it; key or none to relax
---

# ${line(idea.name)}

${line(v.text)} Only an idea so far: nothing is built, and ==what is marked to confirm is a guess==.
`,
  };
  for (const [part, path] of Object.entries(STEPS)) {
    const points = v.sheet.points.filter((p) => p.part === part);
    if (!points.length) continue;
    files[`${path}.md`] = step(
      points.map((p) => p.text),
      [...points.filter((p) => p.basis === "guess").map((p) => `Confirm with the user: ${p.text}`), "Go over the step's Done when lines: nobody has checked them yet."],
      points.filter((p) => p.url).map((p) => `Found on the web, not checked: ${p.text} (${p.url})`),
      GUIDANCE[part as Part],
    );
  }
  const open = [...idea.open.map((o) => `Ask the user: ${o.q}`), ...v.sheet.next.map((n) => `Find out: ${n}`)];
  if (open.length) files["02-discovery/unknowns.md"] = step([], open);
  const found = research(idea, v);
  if (found) files["02-discovery/market-research.md"] = step(
    [found.gap ? `What nobody seems to do yet, by a web search: ${found.gap}` : "A web search was made; what it found is under Notes."],
    ["Confirm with the user: they agree with what the search found.", "Use the closest of these by hand: nobody has yet."],
    [...found.others.map((f) => `${f.name}: ${f.text} (${f.url})`), ...found.support.map((f) => `For it: ${f.text} (${f.url})`), ...found.against.map((f) => `Against it: ${f.text} (${f.url})`)],
  );
  return files;
}

/** Writes the map into a project's folder, whole or not at all, and never over one that is there. */
export async function hand(idea: Idea, v: Version, folder: string): Promise<string> {
  const at = folder.trim().replace(/^~(?=\/|$)/, homedir());
  if (!isAbsolute(at)) throw new Error("Give the folder's whole path, such as ~/projects/my-idea.");
  const files = map(idea, v), to = join(at, "map");
  await mkdir(at, { recursive: true });
  if (await stat(to).then(() => true, () => false)) throw new Error(`${to} is there already. Nothing was written: pick another folder.`);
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
  return at;
}
