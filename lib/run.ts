import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

/** The line of a failed CLI's output that says what went wrong, not its banner. */
export function reason(err: string, out: string, cmd: string, code: number | null): string {
  const lines = `${err}\n${out}`.split("\n").map((l) => l.trim()).filter(Boolean);
  const errors = lines.filter((l) => /^(error|fatal)\b/i.test(l));
  const pick = errors.at(-1) ?? lines.filter((l) => !/^-+$/.test(l)).at(-1);
  const clean = (pick ?? "").replace(/^(error|fatal):?\s*/i, "");
  return clean ? `${cmd}: ${clean.slice(0, 220)}` : `${cmd} exited ${code}`;
}

function run(cmd: string, args: string[], input: string, timeoutMs: number, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    // Its own process group, so that stopping it takes what it started with it.
    const p = spawn(cmd, args, { cwd: tmpdir(), stdio: ["pipe", "pipe", "pipe"], detached: true });
    const stop = (why: string) => {
      try { process.kill(-p.pid!, "SIGKILL"); } catch { /* already gone */ }
      reject(new Error(why));
    };
    const onAbort = () => stop("cancelled");
    const timer = setTimeout(() => stop(`${cmd} took longer than ${Math.round(timeoutMs / 1000)}s`), timeoutMs);
    const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); };
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.stdin.on("error", () => { /* it ended before reading; its exit says why */ });
    p.on("error", (e: NodeJS.ErrnoException) => {
      done();
      reject(e.code === "ENOENT" ? new Error(`\`${cmd}\` is not installed, or not on PATH. Set CLAUDE_BIN to where it is.`) : e);
    });
    p.on("close", (code) => {
      done();
      if (code === 0) resolve(out);
      else reject(new Error(reason(err, out, cmd, code)));
    });
    if (signal?.aborted) onAbort();
    else signal?.addEventListener("abort", onAbort, { once: true });
    p.stdin.end(input);
  });
}

/** Asks the Claude Code CLI you are logged into. It gets web search or no tools at all, and none of your own settings:
 *  what it reads on the web must not reach your files. */
export async function ask(system: string, prompt: string, signal?: AbortSignal, web = false): Promise<any> {
  const out = await run(
    process.env.CLAUDE_BIN || "claude",
    ["-p", "--output-format", "json", "--model", "sonnet", "--system-prompt", system,
      "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence",
      "--tools", web ? "WebSearch" : "", ...(web ? ["--allowed-tools", "WebSearch"] : [])],
    prompt, web ? 420_000 : 180_000, signal,
  );
  const envelope = JSON.parse(out);
  if (envelope.is_error) throw new Error(envelope.result || "claude reported an error");
  return extractJson(envelope.result ?? "");
}

/** The JSON object in a reply, with or without a fence or a sentence around it. */
export function extractJson(text: string): any {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  try {
    if (start < 0) throw new Error("no object");
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    console.error("[extractJson] unreadable reply, its end:", text.slice(-400));
    throw new Error("The answer came back unreadable. Nothing was changed, try again.");
  }
}

/** Runs work whose answer takes minutes, and stops it when the page goes away. */
export function stream(work: (signal: AbortSignal) => Promise<unknown>): Response {
  const abort = new AbortController();
  const encode = (o: unknown) => new TextEncoder().encode(JSON.stringify(o) + "\n");
  return new Response(new ReadableStream({
    cancel() { abort.abort(); },
    async start(controller) {
      let last: unknown;
      try { last = { data: await work(abort.signal) }; }
      catch (e) { last = { error: e instanceof Error ? e.message : String(e) }; }
      try { controller.enqueue(encode(last)); controller.close(); } catch { /* the page is gone */ }
    },
  }), { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
