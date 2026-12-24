// What this computer has: its folders, its own window to choose one, and nomiss.
import { execFile, spawn } from "node:child_process";
import { mkdtemp, open, readFile, realpath, rm, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { isAbsolute, join, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { run } from "./run.ts";

/** A folder as someone writes it, in full: through links, so that two ways to write it are the same one. */
export async function place(folder: string): Promise<string> {
  const at = folder.trim().replace(/^~(?=\/|$)/, homedir());
  if (!isAbsolute(at)) throw new Error("Write the whole path, from / or ~");
  return realpath(at).catch(() => resolve(at));
}
export const short = (at: string) => (at === homedir() ? "~" : at.startsWith(homedir() + sep) ? "~" + at.slice(homedir().length) : at);
export const is = (path: string) => stat(path).then(() => true, () => false);

/** What a program prints, or null where there is no such program. */
const says = (program: string, args: string[], more: { cwd?: string; signal?: AbortSignal } = {}) => new Promise<string | null>((ok, no) =>
  execFile(program, args, more, (e, out) => (e?.code === "ENOENT" ? ok(null) : e?.name === "AbortError" ? no(e) : ok(out.replace(/\n$/, "")))));

/** The Mac's own, in front of the browser and without an icon in the Dock. */
const PANEL = `ObjC.import("AppKit")
function run([title, from]) {
  const app = $.NSApplication.sharedApplication, panel = $.NSOpenPanel.openPanel
  app.setActivationPolicy(1)
  panel.canChooseFiles = false
  panel.canChooseDirectories = true
  panel.canCreateDirectories = true
  panel.message = title
  panel.prompt = "Choose"
  panel.directoryURL = $.NSURL.fileURLWithPath(from)
  app.activateIgnoringOtherApps(true)
  return Number(panel.runModal) === 1 ? ObjC.unwrap(panel.URL.path) : ""
}`;

/** The folder someone picks in the computer's own window: nothing when they close it, null where it has no such window. */
export async function choose(title: string, from: string, signal?: AbortSignal): Promise<string | null> {
  if (process.platform === "darwin") return says("osascript", ["-l", "JavaScript", "-e", PANEL, title, from], { signal });
  return await says("zenity", ["--file-selection", "--directory", `--title=${title}`, `--filename=${from}/`], { signal })
    ?? says("kdialog", ["--title", title, "--getexistingdirectory", from], { signal });
}

/** Puts nomiss on this computer, once the person pressed the button that says so. */
export const install = (signal?: AbortSignal) => run("npm", ["install", "--global", "nomiss"], "", 180_000, signal);

/** nomiss on the map in `cwd`, at the address it gives, or null where there is no nomiss. It goes on without us, and its own page stops it. `fresh`: the project's agents do not know of the map yet. */
export async function nomiss(cwd: string, fresh: boolean): Promise<string | null> {
  if (fresh && await says("nomiss", ["init"], { cwd }) === null) return null;
  const dir = await mkdtemp(join(tmpdir(), "noguess-")), file = join(dir, "said"), out = await open(file, "wx", 0o600);
  try {
    // Into a file: what it says once we are gone has to go somewhere too.
    const p = spawn("nomiss", ["serve"], { cwd, detached: true, stdio: ["ignore", out.fd, out.fd] });
    let over: "missing" | "ended" | undefined;
    p.once("error", () => { over = "missing"; }).once("exit", () => { over = "ended"; }).unref();
    for (let i = 0; i < 100; i++) {
      const ended = over, said = await readFile(file, "utf8"), url = /http:\/\/127\.0\.0\.1:\d+\/\S*/.exec(said)?.[0];
      if (url) return url;
      if (ended === "missing") return null;
      if (ended) throw new Error(`nomiss: ${said.trim().split("\n").at(-1) || "it ended without a word"}`);
      await sleep(100);
    }
    throw new Error("nomiss did not open its page");
  } finally { await out.close(); await rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
