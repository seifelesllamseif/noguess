import type { Part, Point } from "@/lib/idea.ts";
import { PARTS } from "@/lib/idea.ts";
import { RING, TURNS, flower, path, type Petal as Shape } from "./flower.ts";

const { y, petals, dot } = flower(0);
const STEM = petals[TURNS.length].petal;

export function Logo({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="currentColor" aria-hidden="true">
      <g transform={`translate(24 ${y})`}>{petals.slice(0, -1).map(({ turn, petal }) => <path key={turn} transform={`rotate(${turn})`} d={path(petal)} />)}</g>
      <circle cx="24" cy={dot.y} r={dot.r} />
    </svg>
  );
}

/** One petal: full for what is known, an outline for a guess. */
export function Petal({ full }: { full: boolean }) {
  return (
    <svg className="petal" viewBox="0 0 12 24" width="7" height="14" aria-hidden="true" fill={full ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M6 22C.5 16 1.5 7 6 2C10.5 7 11.5 16 6 22Z" />
    </svg>
  );
}

const LONG = RING[5] - RING[0], BOX = { x: 6, w: 36, h: 48 };
/** The same petal with its foot at 0, to grow from there. */
const rooted = (p: Shape) => path(p.map((v, i) => (i === 1 || i === 3 ? v : v - p[0])) as Shape);

/** The logo as the idea itself: each petal of the ring is one part of it, and fills as its guesses become known; the stem is all of them. */
export function Flower({ points, part, pick, working }: { points?: Point[]; part: Part | null; pick: (p: Part | null) => void; working: boolean }) {
  return (
    <div className={`flower ${working ? "working" : ""}`}>
      <svg viewBox={`${BOX.x} 0 ${BOX.w} ${BOX.h}`} aria-hidden="true">
        <g transform={`translate(24 ${y})`}>
          {(Object.keys(PARTS) as Part[]).map((k, i) => {
            const own = points?.filter((p) => p.part === k) ?? [], known = own.filter((p) => p.basis !== "guess").length;
            return (
              <g key={k} transform={`rotate(${TURNS[i]}) translate(0 ${-RING[0]})`} onClick={points && (() => pick(part === k ? null : k))}>
                <g className={`one ${part && part !== k ? "dim" : ""}`} style={{ animationDelay: `${i * 0.14}s` }}>
                  <path className="line" d={rooted(RING)} />
                  <path className="full" d={rooted(RING)} style={{ transform: `scale(${own.length ? known / own.length : 0})` }} />
                </g>
              </g>
            );
          })}
          <g transform={`rotate(180) translate(0 ${-STEM[0]})`}>
            <path className="line" d={rooted(STEM)} />
            <path className="full" d={rooted(STEM)} style={{ transform: `scale(${points?.length ? points.filter((p) => p.basis !== "guess").length / points.length : 0})` }} />
          </g>
        </g>
        <circle className="full" cx="24" cy={dot.y} r={dot.r} />
      </svg>
      {points && (Object.keys(PARTS) as Part[]).map((k, i) => {
        const own = points.filter((p) => p.part === k), guesses = own.filter((p) => p.basis === "guess").length;
        const a = (TURNS[i] * Math.PI) / 180, out = RING[0] + LONG + 1.6;
        const x = ((24 + Math.sin(a) * out - BOX.x) / BOX.w) * 100, side = TURNS[i] < 0 ? "left" : TURNS[i] > 0 ? "right" : "above";
        return (
          <button key={k} className={`name ${side}`} aria-pressed={part === k} onClick={() => pick(part === k ? null : k)}
            style={{ top: `${((y - Math.cos(a) * out) / BOX.h) * 100}%`, ...(side === "left" ? { right: `${100 - x}%` } : { left: `${x}%` }) }}>
            {PARTS[k]}<small>{!own.length ? "Nothing yet" : guesses ? `${guesses} ${guesses === 1 ? "guess" : "guesses"}` : "Known"}</small>
          </button>
        );
      })}
    </div>
  );
}
