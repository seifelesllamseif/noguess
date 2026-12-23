import { PARTS, type Basis, type Find, type Idea, type Part, type Research, type Version } from "@/lib/idea.ts";
import { Petal } from "./logo.tsx";

export type Answer = { said?: string; how?: "suggest" | "look up" | "later" };
export type Act = (what: string, more?: object) => Promise<boolean>;

const BASIS: Record<Basis, string> = { said: "You said", found: "Found", guess: "A guess" };
const UNSURE = { suggest: "Suggest one", "look up": "Look it up", later: "Later" } as const;

export function Known({ v, part, off, act, all }: { v: Version; part: Part | null; off: boolean; act: Act; all: () => void }) {
  if (!v.sheet) return off ? <p className="soft">Reading it…</p> : <><p>This version has not been read yet.</p><button className="line" onClick={() => act("read")}>Read it</button></>;
  const points = v.sheet.points.map((p, n) => ({ ...p, n }));
  return (
    <>
      {!part && !!v.sheet.next.length && <section className="next"><h3>Worth finding out next</h3><ol>{v.sheet.next.map((n) => <li key={n} dir="auto">{n}</li>)}</ol></section>}
      {(part ? [part] : (Object.keys(PARTS) as Part[])).map((k) => {
        const own = points.filter((p) => p.part === k);
        return (
          <section key={k}>
            <h3>{PARTS[k]}</h3>
            {own.length ? <ul>{own.map((p) => (
              <li key={p.n}>
                <p dir="auto">{p.text}</p>
                <div className="from"><span className={p.basis}><Petal full={p.basis !== "guess"} />{BASIS[p.basis]}</span>
                  {p.url && <a href={p.url} target="_blank" rel="noreferrer">{site(p.url)}</a>}
                  {p.basis === "guess" && <button disabled={off} aria-label={`That’s right: ${p.text}`} onClick={() => act("confirm", { n: p.n, text: p.text })}>That’s right</button>}</div>
              </li>
            ))}</ul> : <p className="soft">Nothing yet</p>}
          </section>
        );
      })}
      {part && <button className="line" onClick={all}>Show all parts</button>}
    </>
  );
}

export function Questions({ idea, v, answers, put, off, act, use, ready }: {
  idea: Idea; v: Version; answers: Record<string, Answer>; put: (q: string, a: Answer) => void; off: boolean; act: Act; use: () => void; ready: number;
}) {
  return (
    <>
      {v.questions?.map((q) => {
        const a = answers[q.q] ?? {};
        return (
          <fieldset key={q.q}>
            <legend dir="auto">{q.q}</legend>
            {q.options.map((o) => <button key={o} className="option" dir="auto" aria-pressed={a.said === o} onClick={() => put(q.q, a.said === o ? {} : { said: o })}>{o}</button>)}
            <input dir="auto" aria-label={`Your own answer: ${q.q}`} placeholder="Or in your own words" value={q.options.includes(a.said ?? "") ? "" : a.said ?? ""} onChange={(e) => put(q.q, { said: e.target.value })} />
            <div className="unsure"><span>I don’t know:</span>{Object.entries(UNSURE).map(([how, label]) =>
              <button key={how} aria-pressed={a.how === how} onClick={() => put(q.q, a.how === how ? {} : { how: how as Answer["how"] })}>{label}</button>)}</div>
          </fieldset>
        );
      })}
      {!!idea.open.length && (
        <section><h3>Left open</h3><ul>{idea.open.map((o) => (
          <li key={o.q}><p dir="auto">{o.q}</p><div className="from"><span className="soft">{o.how === "look up" ? "Looked up with the next search" : "For later"}</span>
            <button disabled={off} aria-label={`Remove: ${o.q}`} onClick={() => act("close", { q: o.q })}>Remove</button></div></li>
        ))}</ul></section>
      )}
      {!!v.questions?.length && <div className="foot"><button className="main" disabled={off || !ready} onClick={use}>{ready ? `Use my ${ready === 1 ? "answer" : `${ready} answers`}` : "Use my answers"}</button></div>}
    </>
  );
}

export function Directions({ v, off, act }: { v: Version; off: boolean; act: Act }) {
  return (
    <>
      <p className="soft">Taking one makes a new version. This one stays, so you can take another later.</p>
      {v.directions?.map((d, n) => (
        <section key={n}><h3 dir="auto">{d.change}</h3><p dir="auto">{d.text}</p><p className="soft" dir="auto">{d.cost}</p>
          <button className="line" disabled={off} onClick={() => act("take", { n })}>Go this way</button></section>
      ))}
    </>
  );
}

export function Web({ seen, own, off, act }: { seen: Research; own: boolean; off: boolean; act: Act }) {
  const finds = (title: string, all: (Find & { name?: string; q?: string })[]) => (
    <section><h3>{title}</h3>{all.length ? <ul>{all.map((f, i) => (
      <li key={i}><p dir="auto">{(f.name || f.q) && <b>{f.name ?? f.q}: </b>}{f.text}</p><div className="from"><a href={f.url} target="_blank" rel="noreferrer">{site(f.url)}</a></div></li>
    ))}</ul> : <p className="soft">Nothing found</p>}</section>
  );
  return (
    <>
      <p className="soft">{own ? "" : "Searched for an earlier version. "}Open a source before you lean on it: nobody has checked them.</p>
      {finds("What else does this job", seen.others)}
      {finds("Signs that people need it", seen.support)}
      {finds("Signs against it", seen.against)}
      {!!seen.answers.length && finds("What you wanted looked up", seen.answers)}
      {seen.gap && <section><h3>What nobody seems to do yet</h3><p dir="auto">{seen.gap}</p></section>}
      <div className="foot"><button className="main" disabled={off} onClick={() => act("use")}>Work this into the idea</button></div>
    </>
  );
}

/** Links come from the web, so one may not parse even though it was checked to start with http. */
const site = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
