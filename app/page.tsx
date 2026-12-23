"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { STATES, compare, research, type Idea, type Part, type State } from "@/lib/idea.ts";
import { Become } from "./become.tsx";
import { Flower, Logo } from "./logo.tsx";
import { Directions, Known, Questions, Web, type Answer } from "./panel.tsx";
import { Tree } from "./tree.tsx";

type Row = Pick<Idea, "id" | "name" | "state">;
type Tab = "known" | "questions" | "directions" | "web";

const DOING: Record<string, string> = {
  read: "Sorting what is known from what is a guess", say: "Working it in", ask: "Finding the questions that matter",
  answer: "Working your answers in", turn: "Looking for other directions", take: "Turning that way",
  look: "Searching the web, a few minutes", use: "Working in what was found", hand: "Writing the map",
};
/** Where the result of each action is to be seen. */
const SHOWS: Record<string, Tab> = { ask: "questions", turn: "directions", look: "web", read: "known", say: "known", answer: "known", take: "known", use: "known" };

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
  const [said, setSaid] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [against, setAgainst] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("known");
  const [part, setPart] = useState<Part | null>(null);
  const [menu, setMenu] = useState(false);
  const [folder, setFolder] = useState("");
  const [handed, setHanded] = useState("");
  const [busy, setBusy] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);
  const build = useRef<HTMLDialogElement>(null);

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
    setIdea(next); setAgainst(null); setAnswers({}); setSaid(""); setHanded(""); setError(""); setTab("known"); setPart(null); setMenu(false);
  }

  async function act(what: string, more: object = {}, on = idea): Promise<boolean> {
    if (!on || job.current) return false;
    const mine = (job.current = new AbortController());
    setBusy(what); setError("");
    try {
      setIdea(await send(on.id, { do: what, v: on.current, ...more }, mine.signal));
      if (SHOWS[what]) { setTab(SHOWS[what]); setPart(null); }
      refresh();
      return true;
    } catch (e: any) {
      if (!mine.signal.aborted) setError(e instanceof TypeError ? GONE : e.message);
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
      const res = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ said }) });
      const made = await res.json();
      if (!res.ok) return setError(made.error);
      show(made); refresh();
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
  const tabs = ([["known", "Parts", true], ["questions", "Questions", v?.questions?.length || idea?.open.length], ["directions", "Directions", v?.directions?.length], ["web", "Web", seen]] as const).filter(([, , has]) => has);
  // Another version may not have what the last one was showing.
  const on = tabs.some(([k]) => k === tab) ? tab : "known";

  const go = async () => { if (!idea) return start(); if (await act("say", { said })) setSaid(""); };

  return (
    <div className={`shell ${idea ? "" : "new"}`}>
      <nav className="panel" aria-label="Ideas and versions" data-open={menu}>
        <div className="top"><h1><Logo size={22} /> noguess</h1><button className="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>Ideas</button></div>
        <div className="lists">
          <section>
            <div className="head"><h2>Ideas</h2><button disabled={off} onClick={() => show(null)}>New idea</button></div>
            <ul>{rows.map((r) => (
              <li key={r.id}><button className="row" disabled={off} aria-current={r.id === idea?.id} onClick={() => open(r.id)}>
                <span dir="auto">{r.name}</span>{r.state !== "shaping" && <small>{STATES[r.state]}</small>}
              </button></li>
            ))}</ul>
          </section>
          {idea && v && (
            <section>
              <div className="head"><h2>Versions</h2>
                {idea.versions.length > 1 && <select aria-label="Compare with another version" value={against ?? ""} onChange={(e) => setAgainst(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">Compare</option>
                  {idea.versions.filter((x) => x.id !== v.id).map((x) => <option key={x.id} value={x.id}>with {x.id}: {x.change.slice(0, 40)}</option>)}
                </select>}</div>
              <Tree versions={idea.versions} current={v.id} off={off} go={(id) => { setAgainst(null); setAnswers({}); setPart(null); act("go", { v: id }); }} />
            </section>
          )}
        </div>
      </nav>

      <main>
        <div className="stage">
          <Flower points={v?.sheet?.points} part={part} working={off} pick={(p) => { setPart(p); setTab("known"); }} />
          {idea && v ? (
            <article>
              <h2 dir="auto">{idea.name}</h2>
              {other ? (
                <><p className="soft">Compared with version {other.id}. <button className="link" onClick={() => setAgainst(null)}>Stop comparing</button></p>
                  <p className="text" dir="auto">{pieces.map((p, i) =>
                    p.kind === "gone" ? <del key={i}>{p.text}</del> : p.kind === "new" ? <ins key={i}>{p.text}</ins> : <span key={i}>{p.text}</span>)}</p></>
              ) : <p className="text" dir="auto">{v.text}</p>}
            </article>
          ) : (
            <article className="hello"><h2>What is the idea?</h2><p className="soft">As rough as it is in your head, in any language. You do not need answers yet.</p></article>
          )}
        </div>

        {error && <p className="error panel" role="alert">{error}</p>}
        <form className="say panel" onSubmit={(e) => { e.preventDefault(); if (!off && said.trim()) go(); }}>
          <textarea aria-label={idea ? "What would you change?" : "Your idea"} dir="auto" rows={idea ? 1 : 4} value={said} onChange={(e) => setSaid(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.repeat) e.currentTarget.form!.requestSubmit(); }}
            placeholder={idea ? "What would you change? What bothers you, what is missing, what if…" : "I keep thinking about…"} />
          <div className="bar">
            <div className="doing" role="status">{busy && <span>{DOING[busy] ?? "Saving"}… <time aria-hidden="true">{seconds}s</time></span>}</div>
            {busy ? <button type="button" className="line" onClick={() => job.current?.abort()}>Stop</button> : (
              <>
                {idea && <div className="ways">
                  <button type="button" onClick={() => act("ask")}>Ask me</button>
                  <button type="button" onClick={() => act("turn", { said })}>Other directions</button>
                  <button type="button" onClick={() => act("look")}>Look on the web</button>
                </div>}
                <button className="main" disabled={!said.trim()}>{idea ? "Change it" : "Start"}</button>
              </>
            )}
          </div>
        </form>
      </main>

      {idea && v && (
        <aside aria-label="About this version">
          <div className="panel tools">
            <select aria-label="Where this idea stands" value={idea.state} disabled={off} onChange={(e) => act("state", { state: e.target.value as State })}>
              {Object.entries(STATES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
            <button className="main" disabled={off || !v.sheet} onClick={() => { setHanded(""); setError(""); build.current?.showModal(); }}>Build it</button>
          </div>
          <div className="panel details">
            <div className="tabs">{tabs.map(([k, label]) => <button key={k} aria-pressed={on === k} onClick={() => setTab(k)}>{label}</button>)}</div>
            <div className="scroll" key={`${on}${part}${v.id}`} tabIndex={0} role="region" aria-label={tabs.find(([k]) => k === on)![1]}>
              {on === "known" && <Known v={v} part={part} off={off} act={act} all={() => setPart(null)} />}
              {on === "questions" && <Questions idea={idea} v={v} answers={answers} put={(q, a) => setAnswers((all) => ({ ...all, [q]: a }))} off={off} act={act} ready={given.length}
                use={async () => { if (await act("answer", { answers: given })) setAnswers({}); }} />}
              {on === "directions" && <Directions v={v} off={off} act={act} />}
              {on === "web" && seen && <Web seen={seen} own={seen === v.research} off={off} act={act} />}
            </div>
          </div>
        </aside>
      )}

      <dialog ref={build} className="panel" aria-label="Build it">
        {handed ? (
          <>
            <Become />
            <div className="done" role="status"><p>The map is in <code>{handed}/map</code>, guesses still marked as guesses.</p>
              <p>In that folder, run <code>nomiss init</code>, then <code>nomiss serve</code>.</p>
              <button className="main" onClick={() => build.current?.close()}>Done</button></div>
          </>
        ) : (
          <form onSubmit={async (e) => { e.preventDefault(); if (await act("hand", { folder })) setHanded(folder.trim()); }}>
            <h2>Build it</h2>
            <p className="soft">This version becomes a nomiss map in the project’s folder. Guesses go in as guesses, to be confirmed there.</p>
            <label>The project’s folder<input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="~/projects/my-idea" /></label>
            {error && <p className="error">{error}</p>}
            <div className="end"><button type="button" onClick={() => build.current?.close()}>Not yet</button><button className="main" disabled={off || !folder.trim()}>Hand it over</button></div>
          </form>
        )}
      </dialog>
    </div>
  );
}
