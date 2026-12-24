// The way in from the internet, as nomiss opens it: a program that carries what comes to its address to a port here.
import { spawn } from "node:child_process";
import { Resolver, resolve4 } from "node:dns/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";

export type Way = { url: string; close: () => void };
const PATIENCE = 20_000, NAMED_BY = 40_000;
const ADDRESS = /https:\/\/(?!api\.)[a-z0-9-]+(\.trycloudflare\.com|\.free\.pinggy\.net)/;

/** Ends the program and all it started once the pipe to it closes: when the way is shut, and when we end in any way, so that none stays open where nobody sees it. */
const LEASH = `read _; kill -TERM "-$0" || exit; for i in 1 2 3; do sleep 1; kill -0 "-$0" || exit; done; kill -9 "-$0"`;

/** Opens one to `port`. Which computers ssh knows by then stays in `ours`. `gone` is told when it ends by itself. */
export async function dig(port: number, ours: string, gone: (way: Way) => void): Promise<Way> {
  const to = `127.0.0.1:${port}`;
  // The best first. Neither needs an account, and neither is given anything of the person's: no settings, no keys, no name. ssh is on nearly every computer, but its way in closes after an hour.
  const ways: [string, string[]][] = [
    ["cloudflared", ["tunnel", "--no-autoupdate", "--config", "/dev/null", "--url", `http://${to}`]],
    ["ssh", [..."-T -F /dev/null -o BatchMode=yes -o IdentitiesOnly=yes -o IdentityFile=/dev/null -o StrictHostKeyChecking=accept-new -o ExitOnForwardFailure=yes -o ConnectTimeout=15 -o ServerAliveInterval=30 -o".split(" "),
      `UserKnownHostsFile="${join(ours, "known_hosts")}"`, ..."-p 443 -l noguess -R".split(" "), `0:${to}`, "a.pinggy.io"]],
  ];
  let said = "";
  for (const [program, args] of ways) {
    try { return await open(program, args, gone); }
    catch (e: any) { if (e?.code !== "ENOENT") said = `No link: ${program} said ${e?.message}`; }
  }
  if (said) console.error(said); // for the terminal: the page says what to do about it
  throw new Error("Check your connection, or install cloudflared");
}

const open = (program: string, args: string[], gone: (way: Way) => void) => new Promise<Way>((ok, no) => {
  // What it reads from stays open, or ssh takes the end of it for a goodbye.
  const p = spawn(program, args, { detached: true, stdio: ["pipe", "pipe", "pipe"] });
  p.once("error", no).once("spawn", () => {
    const leash = spawn("sh", ["-c", LEASH, String(p.pid)], { detached: true, stdio: ["pipe", "ignore", "ignore"] });
    const way: Way = { url: "", close: () => { leash.stdin.end(); } };
    let last = "it said nothing";
    const fail = () => { way.close(); no(new Error(last.slice(0, 200))); }, late = setTimeout(fail, PATIENCE);
    leash.once("error", () => { p.kill(); fail(); }).unref();
    p.once("exit", () => { clearTimeout(late); fail(); gone(way); }).unref();
    // To the end, so that the program never waits for room to write.
    for (const out of [p.stdout, p.stderr]) createInterface(out).on("line", (line) => {
      last = line.trim() || last;
      if (way.url) return;
      found ??= ADDRESS.exec(line)?.[0];
      // cloudflared has its address before anything answers there.
      const cloud = found?.endsWith("trycloudflare.com");
      if (!found || cloud && !line.includes("Registered tunnel connection")) return;
      way.url = found;
      clearTimeout(late);
      void (cloud ? named(new URL(found).host) : Promise.resolve()).then(() => ok(way));
    });
    let found: string | undefined;
  });
});

/** Until the new name is known. Whoever asks for it before that is told for a minute that there is no such place, so its own server is asked, which nobody else hears of. */
async function named(host: string) {
  for (const until = Date.now() + NAMED_BY; Date.now() < until; await sleep(500)) try {
    const own = new Resolver({ timeout: 1000, tries: 1 });
    own.setServers(await resolve4("kevin.ns.cloudflare.com"));
    if ((await own.resolve4(host)).length) return;
  } catch { /* not yet */ }
}
