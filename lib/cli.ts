#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { version } from "../package.json";
import { handle, link, open } from "./server.ts";
import { dir } from "./store.ts";

const HELP = `noguess: think an idea through, version by version

Usage: noguess [options]

It gives you a link to open in your browser, and runs until you press Ctrl-C.
Your ideas are files in ${dir()}.

Options:
  --port <n>     Port to try first [default: 6410, or NOGUESS_PORT]
  -V, --version  Print the version
  -h, --help     Print this`;

const answers = (port: number) => fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(1000) }).then((r) => r.headers.get("server") === "noguess", () => false);
const runs = (pid: number) => { try { return process.kill(pid, 0); } catch { return false; } };

async function main() {
  const { values } = parseArgs({ options: { port: { type: "string", default: process.env.NOGUESS_PORT || "6410" }, version: { type: "boolean", short: "V" }, help: { type: "boolean", short: "h" } } });
  if (values.help) return console.log(HELP);
  if (values.version) return console.log(`noguess ${version}`);
  const first = Number(values.port), key = await open(fileURLToPath(new URL("page", import.meta.url)));
  if (!Number.isInteger(first) || first < 1 || first > 65535) throw new Error(`${values.port} is no port`);

  // One for one folder of ideas: two would write over each other.
  const running = join(dir(), ".running"), [pid, at] = (await readFile(running, "utf8").catch(() => "")).split(" ").map(Number);
  if (pid && runs(pid) && await answers(at)) return console.log(`noguess is open already: ${link(at, key)}`);

  const server = createServer((req, res) => void handle(req, res, key).catch((e) => { console.error(e); if (res.headersSent) res.destroy(); else res.writeHead(500).end(); }));
  for (let port = first; ; port++) try {
    await new Promise<void>((ok, no) => { server.once("error", no).listen(port, "127.0.0.1", ok); });
    await writeFile(running, `${process.pid} ${port}`);
    return console.log(`noguess: ${link(port, key)}`);
  } catch (e: any) {
    if (e.code !== "EADDRINUSE" || port === 65535 || port === first + 20) throw e;
    console.log(`port ${port} is in use, trying the next one`);
  }
}

main().catch((e) => { console.error(`noguess: ${e.message}`); process.exitCode = 1; });
