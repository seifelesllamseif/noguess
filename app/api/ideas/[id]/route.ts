import { STATES, add, grow, list, research, text, version, type Idea, type Open, type State, type Word } from "../../../../lib/idea.ts";
import { hand } from "../../../../lib/handover.ts";
import { stream } from "../../../../lib/run.ts";
import { change, get } from "../../../../lib/store.ts";
import { directions, fold, look, questions, read } from "../../../../lib/think.ts";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  try { return Response.json(await get((await params).id)); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 404 }); }
}

/** Everything that happens to an idea. `v` is the version on the screen, which may not be the newest. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return stream(async (signal): Promise<Idea> => {
    const idea = await get(id), v = version(idea, Number(body.v)), found = research(idea, v);
    // The model works on what was read above; what it made goes into the idea as it is by then.
    const grown = async (news: string, words: Word[], also: (i: Idea) => void = () => {}) => {
      const { name, made } = await fold(v, news, words, found, signal);
      return change(id, (i) => { also(i); return grow(i, version(i, v.id), made, name); });
    };
    switch (body.do) {
      case "read": {
        const { name, sheet } = await read(v, found, signal);
        return change(id, (i) => { version(i, v.id).sheet = sheet; if (name) i.name = name; });
      }
      case "say": {
        const said = text(body.said);
        if (!said) throw new Error("Write what you would change first.");
        return grown(said, [{ said }]);
      }
      case "ask": {
        const asked = await questions(idea, v, found, signal);
        return change(id, (i) => { version(i, v.id).questions = asked; });
      }
      case "answer": {
        const given = list(body.answers).map((a) => ({ q: text(a?.q), said: text(a?.said), how: a?.how })).filter((a) => a.q && (a.said || a.how));
        if (!given.length) throw new Error("Answer at least one, even with I don't know.");
        const open: Open[] = given.filter((a) => !a.said && (a.how === "later" || a.how === "look up")).map(({ q, how }) => ({ q, how }));
        const keep = (i: Idea) => { i.open = [...i.open.filter((o) => !given.some((a) => a.q === o.q)), ...open]; };
        const now = given.filter((a) => a.said || a.how === "suggest");
        if (!now.length) return change(id, (i) => { keep(i); version(i, v.id).questions = undefined; });
        return grown(now.map((a) => `${a.q}\n-> ${a.said || "They do not know. Suggest the likeliest answer, as a guess."}`).join("\n"),
          now.filter((a) => a.said).map((a) => ({ asked: a.q, said: a.said })), keep);
      }
      case "turn": {
        const ways = await directions(v, text(body.said), found, signal);
        return change(id, (i) => { version(i, v.id).directions = ways; });
      }
      case "take": {
        const way = v.directions?.[Number(body.n)];
        if (!way) throw new Error("That direction is not there any more.");
        return grown(`They chose this direction: ${way.change}\n${way.text}`, [{ asked: "Which direction?", said: way.change }]);
      }
      case "look": {
        const seen = await look(idea, v, signal);
        return change(id, (i) => { const at = version(i, v.id); at.research = add(research(i, at), seen); i.open = i.open.filter((o) => !seen.answers.some((a) => a.q === o.q)); });
      }
      case "use": {
        if (!found) throw new Error("There is no research to use yet.");
        return grown("Work in what the research found: correct what it shows to be wrong, and say how the idea differs from what exists.", []);
      }
      case "confirm":
        return change(id, (i) => {
          const at = version(i, v.id), point = at.sheet?.points[Number(body.n)];
          if (!point || point.text !== body.text) throw new Error("That line changed meanwhile.");
          point.basis = "said";
          at.words.push({ asked: "Is this right?", said: point.text });
        });
      case "go":
        return change(id, (i) => { i.current = v.id; });
      case "state":
        if (!Object.hasOwn(STATES, body.state)) throw new Error("No such state.");
        return change(id, (i) => { i.state = body.state as State; });
      case "close":
        return change(id, (i) => { i.open = i.open.filter((o) => o.q !== body.q); });
      case "hand":
        await hand(idea, v, text(body.folder));
        return change(id, (i) => { i.state = "building"; i.current = v.id; });
      default:
        throw new Error("Nothing here does that.");
    }
  });
}
