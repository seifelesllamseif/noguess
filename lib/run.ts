import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { basename } from "node:path";
import { NO_CLAUDE } from "./idea.ts";

/** What Claude Code says, one event to a line. */
const events = (out: string): any[] => out.split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });

/** The line of a failed CLI's output that says what went wrong, not its banner. */
export function reason(err: string, out: string, cmd: string, code: number | null): string {
  // Claude's own words for it are in its last event: no login, or no more of the plan for now.
  const own = events(out).find((e) => e?.type === "result")?.result;
  if (own && typeof own === "string") return /\/login\b/.test(own) ? "Run claude in a terminal to log in" : own.replace(/\s+·\s+/g, ", ").slice(0, 220);
  const lines = `${err}\n${out}`.split("\n").map((l) => l.trim()).filter(Boolean);
  const errors = lines.filter((l) => /^(error|fatal)\b/i.test(l));
  // npm says it in the middle, with the system's name for it: EACCES, ENOTFOUND.
  const pick = errors.at(-1) ?? lines.find((l) => /^npm .+\bE[A-Z]{3,}\b\S*\s\S/.test(l)) ?? lines.filter((l) => !/^-+$/.test(l)).at(-1);
  const clean = (pick ?? "").replace(/^(npm (error|ERR!) (network )?)?((error|fatal):?\s*)?/i, "");
  return clean ? `${cmd}: ${clean.slice(0, 220)}` : `${cmd} exited ${code}`;
}

const claude = () => process.env.CLAUDE_BIN || "claude";

/** What a program printed by its end. `heard` gets each line as it comes. */
export function run(cmd: string, args: string[], input: string, timeoutMs: number, signal?: AbortSignal, heard?: (line: string) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    // Its own process group, so that stopping it takes what it started with it.
    const p = spawn(cmd, args, { cwd: tmpdir(), stdio: ["pipe", "pipe", "pipe"], detached: true });
    const stop = (why: string) => {
      try { process.kill(-p.pid!, "SIGKILL"); } catch { /* already gone */ }
      reject(new Error(why));
    };
    const onAbort = () => stop("cancelled");
    const timer = setTimeout(() => stop(`${basename(cmd)} took longer than ${Math.round(timeoutMs / 1000)}s`), timeoutMs);
    const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); };
    let out = "", err = "", told = 0;
    // A letter can arrive in two halves: without this, both are lost.
    p.stdout.setEncoding("utf8");
    p.stderr.setEncoding("utf8");
    p.stdout.on("data", (d) => {
      out += d;
      for (let end; heard && (end = out.indexOf("\n", told)) >= 0; told = end + 1) heard(out.slice(told, end));
    });
    p.stderr.on("data", (d) => (err += d));
    p.stdin.on("error", () => { /* it ended before reading; its exit says why */ });
    p.on("error", (e: NodeJS.ErrnoException) => {
      done();
      reject(e.code === "ENOENT" ? new Error(cmd === claude() ? NO_CLAUDE : `\`${cmd}\` is not installed, or not on PATH.`) : e);
    });
    p.on("close", (code) => {
      done();
      if (code === 0) resolve(out);
      else reject(new Error(reason(err, out, basename(cmd), code)));
    });
    if (signal?.aborted) onAbort();
    else signal?.addEventListener("abort", onAbort, { once: true });
    p.stdin.end(input);
  });
}

/** What can be seen of an answer while it is made: each search with the pages it brought back, null until then, and what is written so far. */
export type Seen = { searched: { words: string; pages: { name: string; url: string }[] | null }[]; wrote: any };
/** What stops it, and who is told how far it is. */
export type On = { signal?: AbortSignal; seen?: (now: Seen) => void };

/** Asks the Claude Code CLI you are logged into. It gets web search or no tools at all, and none of your own settings:
 *  what it reads on the web must not reach your files. `pages` are the links its searches really brought back. */
export async function ask(system: string, prompt: string, { signal, seen }: On = {}, web = false): Promise<{ raw: any; pages: Set<string> }> {
  const out = await run(
    claude(),
    ["-p", "--output-format", "stream-json", "--verbose", ...(seen ? ["--include-partial-messages"] : []), "--model", "sonnet", "--system-prompt", system,
      "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence",
      "--tools", web ? "WebSearch" : "", ...(web ? ["--allowed-tools", "WebSearch"] : [])],
    prompt, web ? 420_000 : 180_000, signal, seen && watch(seen),
  );
  const said = events(out), end = said.find((e) => e?.type === "result");
  if (!end || end.is_error) throw new Error(end ? reason("", out, "claude", 1) : "claude ended without an answer");
  // What a tool gave back comes as the user's turn; the model's own words do not count.
  const found = JSON.stringify(said.filter((e) => e?.type === "user").map((e) => e.message?.content));
  return { raw: extractJson(end.result ?? ""), pages: new Set((found.match(/https?:\/\/[^\s"\\<>]+/g) ?? []).map(bare)) };
}

/** Reads along, line by line, and says what there is to see. */
function watch(seen: (now: Seen) => void): (line: string) => void {
  const asked = new Map<string, Seen["searched"][number]>();
  let wrote = "", read: any = {};
  return (line) => {
    let e: any;
    try { e = JSON.parse(line); } catch { return; }
    if (e?.type === "stream_event") {
      if (e.event?.type === "message_start") { wrote = ""; read = {}; } // what it says between two searches is no answer yet
      if (e.event?.delta?.type !== "text_delta") return;
      wrote += e.event.delta.text;
      read = sofar(wrote) ?? read;
    } else for (const c of [e?.message?.content].flat()) {
      if (c?.type === "tool_use" && c.input?.query) asked.set(c.id, { words: String(c.input.query), pages: null });
      const search = c?.type === "tool_result" && asked.get(c.tool_use_id);
      if (search) search.pages = results(JSON.stringify(c.content));
    }
    seen({ searched: [...asked.values()], wrote: read });
  };
}

/** The pages a search brought back, by the site they are on: each site once. */
function results(said: string): { name: string; url: string }[] {
  const sites = new Map<string, string>();
  for (const url of said.match(/https?:\/\/[^\s"\\<>]+/g) ?? []) try { const name = new URL(url).host.replace(/^www\./, ""); if (!sites.has(name)) sites.set(name, bare(url)); } catch { /* no address */ }
  return [...sites].map(([name, url]) => ({ name, url }));
}

/** An object as far as it is written: what is cut off ends there. Null where that is in the middle of a name or a number. */
export function sofar(text: string): any {
  const ends: string[] = [];
  let quoted = false, said = text.slice(Math.max(0, text.indexOf("{")));
  for (let i = 0; i < said.length; i++) {
    const c = said[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === "{") ends.unshift("}");
    else if (c === "[") ends.unshift("]");
    else if (c === "}" || c === "]") ends.shift();
  }
  if (quoted) said = said.replace(/\\(u[0-9a-f]{0,3})?$/i, "") + '"';
  try { return JSON.parse(said.replace(/,\s*$/, "") + ends.join("")); } catch { return null; }
}

/** A link without what may trail it, so that the same page compares equal. */
export const bare = (url: string) => url.replace(/[).,;/]+$/, "");

/** The JSON object in a reply, with or without a fence or a sentence around it. */
export function extractJson(text: string): any {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  try {
    if (start < 0) throw new Error("no object");
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    console.error("[extractJson] unreadable reply, its end:", text.slice(-400));
    throw new Error("The answer was not readable");
  }
}

/** Runs work whose answer takes minutes, and stops it when the page goes away. What it says of itself meanwhile goes ahead, a line each time; the last line is the answer. */
export function stream(work: (signal: AbortSignal, live: (now: unknown) => void) => Promise<unknown>): Response {
  const abort = new AbortController();
  const encode = (o: unknown) => new TextEncoder().encode(JSON.stringify(o) + "\n");
  return new Response(new ReadableStream({
    cancel() { abort.abort(); },
    async start(controller) {
      let last: unknown;
      const live = (now: unknown) => { try { controller.enqueue(encode({ live: now })); } catch { /* the page is gone */ } };
      try { last = { data: await work(abort.signal, live) }; }
      catch (e) { last = { error: e instanceof Error ? e.message : String(e) }; }
      try { controller.enqueue(encode(last)); controller.close(); } catch { /* the page is gone */ }
    },
  }), { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
