import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rename, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { hand, projects, spot } from "../lib/handover.ts";
import type { Idea, Version } from "../lib/idea.ts";
import { choose, nomiss, place, short } from "../lib/local.ts";

// A home of its own, and stand-ins for the window that picks a folder and for nomiss: they say what a file holds, and write down what they were asked.
const temp = await realpath(await mkdtemp(join(tmpdir(), "local-"))), home = join(temp, "home"), bin = join(temp, "bin"), log = join(temp, "log");
await mkdir(home); await mkdir(bin);
Object.assign(process.env, { HOME: home, PATH: bin }); // nothing but the stand-ins: a check opens no window on anyone's screen
const stand = (name: string, does: string) => writeFile(join(bin, name), `#!/bin/sh\necho "$PWD ${name} $1" >> "${log}"\n${does}\n`, { mode: 0o755 });
const asked = async () => { const all = await readFile(log, "utf8").catch(() => ""); await writeFile(log, ""); return all.trim().split("\n").filter(Boolean); };

/** A folder with these files in it, last changed `ago` days ago. */
async function folder(at: string, files: string[], ago = 0, says = "---\nstage: 1\n---\n# {}\n") {
  await mkdir(at, { recursive: true });
  for (const f of files) {
    await mkdir(dirname(join(at, f)), { recursive: true });
    await writeFile(join(at, f), says.replace("{}", at.split("/").at(-1)!));
    const when = Date.now() / 1000 - ago * 86400;
    await utimes(join(at, f), when, when);
  }
  return at;
}
const MAP = "map/MAP.md", v = { id: 1, parent: null, at: "2026-12-20T09:00:00.000Z", title: "t", change: "", text: "Lend tools.", words: [], sheet: { points: [], next: [] } } as Version;
const idea = (name: string, more: Partial<Idea> = {}): Idea => ({ id: "x", name, state: "shaping", current: 1, versions: [v], open: [], ...more });

test("the projects with a map are found, the last one worked on first, and nowhere a Mac asks about", async () => {
  const work = join(home, "work");
  assert.deepEqual(await projects(), []);
  await folder(join(work, "socks"), [MAP], 9);
  await folder(join(work, "a/b/bread"), [MAP], 2);
  await folder(join(work, "socks/inside"), [MAP]);
  await folder(join(work, "site"), ["package.json", `docs/${MAP}`]);
  await folder(join(work, "api"), [MAP], 1, "---\nstage: 1\nproduct: ../socks\n---\n# api\n");
  for (const no of ["Documents/tax", ".cache/x", "work/node_modules/y", "work/a/b/c/deep"]) await folder(join(home, no), [MAP]);
  assert.deepEqual(await projects(), [{ folder: "~/work/a/b/bread", name: "bread" }, { folder: "~/work/socks", name: "socks" }]);
  await folder(join(work, "socks"), [".git/index"]);
  assert.equal((await projects())[0].name, "socks");
  // One that is known stands for where its neighbours are.
  await folder(join(temp, "elsewhere/one"), [MAP]); await folder(join(temp, "elsewhere/two"), [MAP]);
  assert.deepEqual((await projects([join(temp, "elsewhere/one")])).map((p) => p.name).sort(), ["bread", "one", "socks", "two"]);
});

test("a folder is the same one however it is written", async () => {
  await symlink(join(home, "work"), join(home, "link"));
  assert.deepEqual(await Promise.all(["~", "~/link/socks", ` ${home}/work/../work/socks/ `, "~/not/there"].map(place)), [home, join(home, "work/socks"), join(home, "work/socks"), join(home, "not/there")]);
  assert.deepEqual([home, join(home, "work"), `${home}2/work`].map(short), ["~", "~/work", `${home}2/work`]);
  await assert.rejects(place("work"), /whole path/);
});

test("an idea is built in a folder of its own, beside the last project or where they say", async () => {
  assert.deepEqual(await spot(idea("Lend it, again!")), { folder: "~/work/lend-it-again", there: false });
  await folder(join(home, "work/lend-it-again"), ["x"]);
  assert.equal((await spot(idea("Lend it, again!"))).folder, "~/work/lend-it-again-2");
  assert.equal((await spot(idea("أدوات الجيران"))).folder, "~/work/my-idea");
  assert.deepEqual(await spot(idea("Lend"), home), { folder: "~/lend", there: false }, "home is no project");
  assert.deepEqual(await spot(idea("Lend"), join(home, "work")), { folder: "~/work/lend", there: false }, "a folder of projects is none either");
  assert.deepEqual(await spot(idea("Lend"), join(home, "work/site")), { folder: "~/work/site", there: true });
  await mkdir(join(home, "empty")); await folder(join(home, "repo"), [".git/index", "src/a"]);
  for (const own of ["empty", "repo"]) assert.deepEqual(await spot(idea("Lend"), join(home, own)), { folder: `~/${own}`, there: true });
  assert.deepEqual(await spot(idea("Lend", { map: { folder: "~/work/socks", v: 1 } })), { folder: "~/work/socks", there: true });
  assert.deepEqual(await spot(idea("Lend", { map: { folder: "~/work/gone", v: 1 } })), { folder: "~/work/gone", there: false });
});

test("a project that was moved is still its idea's, and a copy of it is not", async () => {
  const was = join(home, "work/moves"), now = join(home, "work/moved"), one = idea("Lend");
  const map = { folder: await hand(one, v, was), v: 1 };
  assert.equal(map.folder, "~/work/moves");
  await rename(was, now);
  assert.equal(await hand({ ...one, map }, v, now), "~/work/moved");
  await folder(was, [MAP]);
  await assert.rejects(hand({ ...one, map }, v, now), /there already/);
});

test("the computer's own window says which folder, or that it was closed", async () => {
  assert.equal(await choose("Which one?", home), null, "there is no such window here");
  for (const window of ["osascript", "zenity"]) await stand(window, `[ -f "${temp}/closed" ] && exit 1; echo "${home}/with space"`);
  assert.equal(await choose("Which one?", home), join(home, "with space"));
  await writeFile(join(temp, "closed"), "");
  assert.equal(await choose("Which one?", home), "");
  for (const window of ["osascript", "zenity"]) await stand(window, "exec /bin/sleep 20");
  const gone = new AbortController(), waits = choose("Which one?", home, gone.signal);
  setTimeout(() => gone.abort(), 100);
  await assert.rejects(waits, { name: "AbortError" }, "the page went away, and the window stays");
});

test("nomiss opens on the project, at the address it gives, whether it is open already or not there", async () => {
  const at = join(home, "work/socks"), page = "http://127.0.0.1:6421/#k=0123456789abcdef";
  assert.equal(await nomiss(at, true), null);
  assert.equal(await nomiss(at, false), null);
  await asked();
  await stand("nomiss", `[ "$1" = init ] && exit 0\necho "port 6420 shows another map, trying the next one"\necho "nomiss map for socks: ${page}  (live)"\nexec /bin/sleep 2`);
  assert.equal(await nomiss(at, true), page);
  assert.deepEqual(await asked(), [`${at} nomiss init`, `${at} nomiss serve`]);
  await stand("nomiss", `echo "socks is already served: ${page}  (live)"`);
  assert.equal(await nomiss(at, false), page);
  assert.deepEqual(await asked(), [`${at} nomiss serve`], "what its agents know already is not told again");
  await stand("nomiss", `echo "reading" >&2; echo "map/MAP.md cannot be read" >&2; exit 1`);
  await assert.rejects(nomiss(at, false), /^Error: nomiss: map\/MAP\.md cannot be read$/);
});
