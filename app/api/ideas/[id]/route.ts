import { join } from "node:path";
import { STATES, add, agree, confirm, grow, list, research, text, version, type Idea, type Open, type State, type Word } from "../../../../lib/idea.ts";
import { hand } from "../../../../lib/handover.ts";
import { is, place } from "../../../../lib/local.ts";
import { stream, type Seen } from "../../../../lib/run.ts";
import { around, change, get } from "../../../../lib/store.ts";
import { directions, fold, live, look, questions, read, translate } from "../../../../lib/think.ts";
import { code } from "../../../../lib/words.ts";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  try { return Response.json({ data: await get((await params).id) }); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 404 }); }
}

/** Everything that happens to an idea. `v` is the version on the screen, which may not be the newest. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return stream(async (signal, tell): Promise<Idea> => {
    let last = "";
    const on = { signal, seen: (now: Seen) => { const next = live(now), says = JSON.stringify(next); if (says !== last) tell(next); last = says; } };
    const idea = await get(id), v = version(idea, Number(body.v)), found = research(idea, v);
    // The model works on what was read above; what it made goes into the idea as it is by then.
    const grown = async (news: string, words: Word[], also: (i: Idea) => void = () => {}, title?: string, from = v) => {
      const { name, lang, made } = await fold(from, news, words, found, on);
      return change(id, (i) => { also(i); if (lang) i.lang = lang; return grow(i, version(i, v.id), title ? { ...made, title } : made, name); });
    };
    switch (body.do) {
      case "read": {
        const { name, lang, sheet } = await read(v, found, on);
        return change(id, (i) => { version(i, v.id).sheet = sheet; if (name) i.name = name; if (lang) i.lang = lang; });
      }
      case "say": {
        const said = text(body.said);
        if (!said) throw new Error("Write it first");
        return grown(said, [{ said }]);
      }
      case "ask": {
        const asked = await questions(idea, v, found, on);
        return change(id, (i) => { version(i, v.id).questions = asked; });
      }
      case "answer": {
        const given = list(body.answers).map((a) => ({ q: text(a?.q), said: text(a?.said), how: a?.how })).filter((a) => a.q && (a.said || a.how));
        if (!given.length) throw new Error("Answer at least one first");
        const open: Open[] = given.filter((a) => !a.said && (a.how === "later" || a.how === "look up")).map(({ q, how }) => ({ q, how }));
        const keep = (i: Idea) => { i.open = [...i.open.filter((o) => !given.some((a) => a.q === o.q)), ...open]; };
        const now = given.filter((a) => a.said || a.how === "suggest");
        if (!now.length) return change(id, (i) => { keep(i); version(i, v.id).questions = undefined; });
        return grown(now.map((a) => `${a.q}\n-> ${a.said || "They do not know. Suggest the likeliest answer, as a guess."}`).join("\n"),
          now.filter((a) => a.said).map((a) => ({ asked: a.q, said: a.said })), keep);
      }
      // What the people they showed it to say: which guesses are right is known from them at once, all else is worked in like an answer.
      case "hear": {
        const all = idea.heard ?? [], told = all.filter((h) => h.said);
        if (!all.length) throw new Error("Nobody said anything yet");
        const sure = await change(id, (i) => agree(i, version(i, v.id)));
        if (!told.length) return sure;
        return grown(told.map((h) => `${h.about ? `${h.about}\n-> ` : ""}${h.by}, who was shown the idea: ${h.said}`).join("\n"), told.map((h) => ({ ...(h.about && { asked: h.about }), said: h.said, by: h.by })),
          (i) => { i.heard = i.heard?.filter((h) => !told.some((t) => t.by === h.by && t.at === h.at)); }, undefined, version(sure, v.id));
      }
      case "unhear":
        return change(id, (i) => { i.heard = i.heard?.filter((h) => h.by !== body.by || h.at !== body.at); });
      case "turn": {
        const ways = await directions(v, found, on);
        return change(id, (i) => { version(i, v.id).directions = ways; });
      }
      case "take": {
        const way = v.directions?.[Number(body.n)];
        if (!way) throw new Error("That direction is gone");
        return grown(`They chose this direction: ${way.change}\n${way.text}`, [{ asked: "Which direction?", said: way.change }], undefined, way.title);
      }
      case "look": {
        const seen = await look(idea, v, on);
        return change(id, (i) => { const at = version(i, v.id); at.research = add(research(i, at), seen); i.open = i.open.filter((o) => !seen.answers.some((a) => a.q === o.q)); });
      }
      case "use": {
        if (!found) throw new Error("Nothing was found yet");
        return grown("Work in what the research found: correct what it shows to be wrong, and say how the idea differs from what exists.", []);
      }
      case "confirm":
        return change(id, (i) => confirm(version(i, v.id), Number(body.n), body.text, body.on !== false));
      case "go":
        return change(id, (i) => { i.current = v.id; });
      case "state":
        if (!Object.hasOwn(STATES, body.state)) throw new Error("No such state");
        return change(id, (i) => { i.state = body.state as State; });
      case "close":
        return change(id, (i) => { i.open = i.open.filter((o) => o.q !== body.q); });
      // The languages an export speaks. The model only says what was never said in them; none leaves all as it is.
      case "translate": {
        const base = body.with ? version(idea, Number(body.with)) : null, out = [...new Set(list(body.out).map((l) => code(text(l).slice(0, 60))).filter(Boolean))].slice(0, 2);
        const told = await Promise.all(out.map(async (to) => {
          const had = { ...await around(to), ...idea.told?.[to] }, { lang, words } = await translate({ ...idea, told: { [to]: had } }, to, v, base, signal);
          return { lang, words: { ...had, ...words } };
        }));
        return change(id, (i) => { i.out = told.map((t) => t.lang); for (const { lang, words } of told) i.told = { ...i.told, [lang]: { ...i.told?.[lang], ...words } }; });
      }
      case "hand": {
        const had = await is(join(await place(text(body.folder)), "map")), folder = await hand(idea, v, text(body.folder));
        return change(id, (i) => { i.state = "building"; i.current = v.id; i.map = { folder, v: v.id, ...((!had || i.map?.fresh) && { fresh: true }) }; });
      }
      default:
        throw new Error("Nothing here does that");
    }
  });
}
