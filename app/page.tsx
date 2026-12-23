"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { PARTS, STATES, compare, research, type Basis, type Idea, type Part, type Research, type State } from "@/lib/idea.ts";
import { Logo, Petal } from "./logo.tsx";

type Row = Pick<Idea, "id" | "name" | "state">;
type Answer = { said?: string; how?: "suggest" | "look up" | "later" };

const BASIS: Record<Basis, string> = { said: "You said", found: "Found", guess: "A guess" };
const UNSURE = { suggest: "Suggest one", "look up": "Look it up", later: "Ask me later" } as const;
const DOING: Record<string, string> = {
  read: "Sorting what is known from what is a guess", say: "Working it in", ask: "Finding the questions that matter",
  answer: "Working your answers in", turn: "Looking for other directions", take: "Turning that way",
  look: "Searching the web, a few minutes", use: "Working in what was found", hand: "Writing the map",
};

const GONE = "noguess does not answer. Is it still running in the terminal? What you wrote is still here.";

async function send(id: string, body: object, signal?: AbortSignal): Promise<Idea> {
  const res = await fetch(`/api/ideas/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const { data, error } = await res.json();
  if (error) throw new Error(error);
  return data;
}

export default function Page() {
  const [rows, setRows] = useState<Row[]>([]);
  const [idea, setIdea] = useState<Idea | null>(null);
  const [fresh, setFresh] = useState("");
  const [said, setSaid] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [against, setAgainst] = useState<number | null>(null);
  const [folder, setFolder] = useState("");
  const [handed, setHanded] = useState("");
  const [busy, setBusy] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);

  const refresh = () => fetch("/api/ideas").then((r) => r.json()).then(setRows).catch(() => setError("The list of ideas did not load."));
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    if (!busy) return;
    setSeconds(0);
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => { clearInterval(tick); window.removeEventListener("beforeunload", warn); };
  }, [busy]);

  function show(next: Idea | null) {
    setIdea(next); setAgainst(null); setAnswers({}); setSaid(""); setHanded(""); setError("");
  }

  async function act(what: string, more: object = {}, on = idea): Promise<boolean> {
    if (!on || job.current) return false;
    const mine = (job.current = new AbortController());
    setBusy(what); setError("");
    try {
      setIdea(await send(on.id, { do: what, v: on.current, ...more }, mine.signal));
      refresh();
      return true;
    } catch (e: any) {
      if (!mine.signal.aborted) setError(e.message);
      return false;
    } finally { job.current = null; setBusy(""); }
  }

  async function open(id: string) {
    try {
      const res = await fetch(`/api/ideas/${id}`), got = await res.json();
      if (res.ok) show(got); else setError(got.error);
    } catch { setError(GONE); }
  }

  async function start() {
    try {
      const res = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ said: fresh }) });
      const made = await res.json();
      if (!res.ok) return setError(made.error);
      setFresh(""); show(made); refresh();
      act("read", {}, made);
    } catch { setError(GONE); }
  }

  const v = idea?.versions.find((x) => x.id === idea.current);
  const seen = idea && v ? research(idea, v) : undefined;
  const other = idea?.versions.find((x) => x.id === against);
  const pieces = useMemo(() => (other && v ? compare(other.text, v.text) : []), [other?.text, v?.text]);
  // Only what is on the screen: an answer to a question that was replaced since stays behind.
  const given = (v?.questions ?? []).map((q) => ({ q: q.q, ...answers[q.q] })).filter((a) => a.said?.trim() || a.how);
  const off = !!busy;

  return (
    <div className="shell">
      <nav aria-label="Ideas">
        <h1><Logo size={24} /> noguess</h1>
        <button className="wide" disabled={off} aria-current={!idea} onClick={() => show(null)}>New idea</button>
        <ul>{rows.map((r) => (
          <li key={r.id}><button disabled={off} aria-current={r.id === idea?.id} onClick={() => open(r.id)}>
            <span dir="auto">{r.name}</span>{r.state !== "shaping" && <small>{STATES[r.state]}</small>}
          </button></li>
        ))}</ul>
      </nav>

      <main>
        <div className="status" role="status">
          {busy && <p>{DOING[busy] ?? "Saving"}… {seconds}s <button onClick={() => job.current?.abort()}>Stop</button></p>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}

        {!idea || !v ? (
          <section className="fresh">
            <Logo size={72} />
            <h2>What is the idea?</h2>
            <p className="soft">As rough as it is in your head, in any language. You do not need answers yet.</p>
            <textarea aria-label="Your idea" dir="auto" rows={8} value={fresh} onChange={(e) => setFresh(e.target.value)} />
            <button className="main" disabled={off || !fresh.trim()} onClick={start}>Start</button>
          </section>
        ) : (
          <>
            <header>
              <h2 dir="auto">{idea.name}</h2>
              <select aria-label="Where this idea stands" value={idea.state} disabled={off} onChange={(e) => act("state", { state: e.target.value as State })}>
                {Object.entries(STATES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </header>
            <section>
              <p className="soft">Version {v.id}: <span dir="auto">{v.change}</span></p>
              {other ? (
                <p className="text" dir="auto">{pieces.map((p, i) =>
                  p.kind === "gone" ? <del key={i}>{p.text}</del> : p.kind === "new" ? <ins key={i}>{p.text}</ins> : <span key={i}>{p.text}</span>)}</p>
              ) : <p className="text" dir="auto">{v.text}</p>}
            </section>

            <section>
              <label htmlFor="say"><h3>What would you change?</h3></label>
              <textarea id="say" dir="auto" rows={3} value={said} onChange={(e) => setSaid(e.target.value)} placeholder="Say it as you would to a friend: what bothers you, what is missing, what if…" />
              <div className="row">
                <button className="main" disabled={off || !said.trim()} onClick={async () => { if (await act("say", { said })) setSaid(""); }}>Change it</button>
                <button disabled={off} onClick={() => act("ask")}>Ask me questions</button>
                <button disabled={off} onClick={() => act("turn", { said })}>Show other directions</button>
                <button disabled={off} onClick={() => act("look")}>Look on the web</button>
              </div>
            </section>

            {!!v.questions?.length && (
              <section>
                <h3>Questions</h3>
                {v.questions.map((q) => {
                  const a = answers[q.q] ?? {};
                  const put = (next: Answer) => setAnswers((all) => ({ ...all, [q.q]: next }));
                  return (
                    <fieldset key={q.q}>
                      <legend dir="auto">{q.q}</legend>
                      <div className="row">{q.options.map((o) => <button key={o} dir="auto" aria-pressed={a.said === o} onClick={() => put(a.said === o ? {} : { said: o })}>{o}</button>)}</div>
                      <input dir="auto" aria-label={`Your own answer: ${q.q}`} placeholder="Or in your own words" value={q.options.includes(a.said ?? "") ? "" : a.said ?? ""} onChange={(e) => put({ said: e.target.value })} />
                      <div className="row unsure"><span>I don’t know:</span>{Object.entries(UNSURE).map(([how, label]) => <button key={how} aria-pressed={a.how === how} onClick={() => put(a.how === how ? {} : { how: how as Answer["how"] })}>{label}</button>)}</div>
                    </fieldset>
                  );
                })}
                <button className="main" disabled={off || !given.length}
                  onClick={async () => { if (await act("answer", { answers: given })) setAnswers({}); }}>Use my answers</button>
              </section>
            )}

            {!!v.directions?.length && (
              <section>
                <h3>Other directions</h3>
                <p className="soft">Taking one makes a new version. This one stays, so you can take another later.</p>
                {v.directions.map((d, n) => (
                  <article key={n}><h4 dir="auto">{d.change}</h4><p dir="auto">{d.text}</p><p className="soft" dir="auto">{d.cost}</p>
                    <button disabled={off} onClick={() => act("take", { n })}>Go this way</button></article>
                ))}
              </section>
            )}

            {v.sheet ? (
              <section>
                <h3>What is known, and what is a guess</h3>
                {(Object.keys(PARTS) as Part[]).map((part) => {
                  const points = v.sheet!.points.map((p, n) => ({ ...p, n })).filter((p) => p.part === part);
                  return (
                    <div className="part" key={part}><h4>{PARTS[part]}</h4>
                      {points.length ? <ul>{points.map((p) => (
                        <li key={p.n}><span className={`basis ${p.basis}`}><Petal full={p.basis !== "guess"} />{BASIS[p.basis]}</span> <span dir="auto">{p.text}</span>{" "}
                          {p.url && <a href={p.url} target="_blank" rel="noreferrer">source</a>}
                          {p.basis === "guess" && <button className="small" disabled={off} aria-label={`That’s right: ${p.text}`} onClick={() => act("confirm", { n: p.n, text: p.text })}>That’s right</button>}</li>
                      ))}</ul> : <p className="soft">Nothing yet</p>}
                    </div>
                  );
                })}
                {!!v.sheet.next.length && <><h4>Worth finding out next</h4><ol>{v.sheet.next.map((n) => <li key={n} dir="auto">{n}</li>)}</ol></>}
              </section>
            ) : !busy && <section><p>This version has not been read yet.</p><button onClick={() => act("read")}>Read it</button></section>}

            {!!idea.open.length && (
              <section><h3>Left open</h3><ul>{idea.open.map((o) => (
                <li key={o.q}><span dir="auto">{o.q}</span> <span className="soft">{o.how === "look up" ? "looked up with the next search" : "for later"}</span>
                  <button className="small" disabled={off} aria-label={`Remove: ${o.q}`} onClick={() => act("close", { q: o.q })}>Remove</button></li>
              ))}</ul></section>
            )}

            {seen && <Seen seen={seen} own={seen === v.research} off={off} use={() => act("use")} />}

            <section>
              <h3>Start building it</h3>
              <p className="soft">Writes this version as a nomiss map in the project’s folder. Guesses go in as guesses, to be confirmed.</p>
              <div className="row">
                <input aria-label="The project’s folder" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="~/projects/my-idea" />
                <button disabled={off || !folder.trim() || !v.sheet} onClick={async () => { if (await act("hand", { folder })) setHanded(folder.trim()); }}>Hand it over</button>
              </div>
              {handed && <p role="status">The map is in <code>{handed}/map</code>. Next, in that folder: <code>nomiss init</code>, then <code>nomiss serve</code>.</p>}
            </section>
          </>
        )}
      </main>

      {idea && v && (
        <aside aria-label="Versions">
          <h3>Versions</h3>
          <ol>{idea.versions.map((x) => (
            <li key={x.id} value={x.id}>
              <button disabled={off} aria-current={x.id === v.id} onClick={() => { setAgainst(null); setAnswers({}); act("go", { v: x.id }); }}>
                <b>{x.id}</b> <span dir="auto">{x.change}</span>{x.parent !== null && x.parent !== x.id - 1 && <small>from version {x.parent}</small>}
              </button>
            </li>
          ))}</ol>
          {idea.versions.length > 1 && (
            <label>Compare with <select value={against ?? ""} onChange={(e) => setAgainst(e.target.value ? Number(e.target.value) : null)}>
              <option value="">nothing</option>
              {idea.versions.filter((x) => x.id !== v.id).map((x) => <option key={x.id} value={x.id}>version {x.id}</option>)}
            </select></label>
          )}
        </aside>
      )}
    </div>
  );
}

function Seen({ seen, own, off, use }: { seen: Research; own: boolean; off: boolean; use: () => void }) {
  const finds = (title: string, all: { text: string; url: string; name?: string; q?: string }[]) => (
    <><h4>{title}</h4>{all.length ? <ul>{all.map((f, i) => (
      <li key={i} dir="auto">{(f.name || f.q) && <b>{f.name ?? f.q}: </b>}{f.text} <a href={f.url} target="_blank" rel="noreferrer">source</a></li>
    ))}</ul> : <p className="soft">Nothing found</p>}</>
  );
  return (
    <section>
      <h3>From the web</h3>
      <p className="soft">{own ? "" : "Searched for an earlier version. "}Open a source before you lean on it: nobody has checked them.</p>
      {finds("What else does this job", seen.others)}
      {finds("Signs that people need it", seen.support)}
      {finds("Signs against it", seen.against)}
      {!!seen.answers.length && finds("What you wanted looked up", seen.answers)}
      {seen.gap && <><h4>What nobody seems to do yet</h4><p dir="auto">{seen.gap}</p></>}
      <button disabled={off} onClick={use}>Work this into the idea</button>
    </section>
  );
}
