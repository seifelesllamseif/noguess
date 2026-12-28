// The drawing both logos share, and how noguess turns into nomiss: a pure function of time, so a page can play it and a script can film it.

/** One petal, pointing up from the middle: how far out its foot is, how wide and how far out its two bends are, and its tip. */
export type Petal = [foot: number, wide: number, bend: number, wide2: number, bend2: number, tip: number];
type Flower = { y: number; turn: number; petals: { turn: number; petal: Petal }[]; dot: { y: number; r: number; stretch: number } };

export const RING: Petal = [4.7, 4.76, 7.9, 3.64, 13.5, 16.1];
export const STEM: Petal = [7.1, 4.76, 10.3, 3.64, 15.9, 18.6];
const BUD: Petal = [2.4, 2.7, 4.2, 2.3, 7, 8.6];
const NONE: Petal = [2.4, 0, 2.4, 0, 2.4, 2.4];
// nomiss's own, from its favicon.
const LONG: Petal = [3, 3.4, 8.5, 2.6, 18, 22.5];
const SHORT: Petal = [6, 2, 8.5, 1.7, 13.2, 16];

/** Where the six petals of the ring point, and the one that is missing: the gap is what makes it a question. */
export const TURNS = [-90, -45, 0, 45, 90, 135];
const MISSING = 225;
const MIDDLE = 17, DOT = 42.8;

const n = (x: number) => +x.toFixed(2);
export const path = ([foot, w, b, w2, b2, tip]: Petal) =>
  `M0 ${n(-foot)}C${n(-w)} ${n(-b)} ${n(-w2)} ${n(-b2)} 0 ${n(-tip)}C${n(w2)} ${n(-b2)} ${n(w)} ${n(-b)} 0 ${n(-foot)}Z`;

/** From 0 to 1 and there it stays; `loose` below 1 swings past and comes back. Starts from standstill, so moves can be added up without a jolt. */
export function spring(t: number, speed: number, loose = 1): number {
  if (t <= 0) return 0;
  if (loose >= 1) return 1 - (1 + speed * t) * Math.exp(-speed * t);
  const swing = speed * Math.sqrt(1 - loose * loose);
  return 1 - Math.exp(-loose * speed * t) * (Math.cos(swing * t) + ((loose * speed) / swing) * Math.sin(swing * t));
}
/** Up and down again once, between two moments. */
const once = (t: number, from: number, to: number) => (t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from)) ** 2);

const LEAP = 0.3;
export const HIT = 0.56;

/** The flower `t` seconds in: noguess at 0, nomiss from about two seconds on. */
export function flower(t: number): Flower {
  const up = (at: number) => spring(at - LEAP, 15, 0.72);
  const breath = once(t, 0, 0.42);
  const petals = [...TURNS, 180, MISSING].map((turn) => {
    // The dot comes from below, so the petals there open first.
    const away = Math.abs(180 - Math.abs(turn)) / 180;
    const open = spring(t - HIT - away * 0.13, 12.5, 0.5);
    // The eighth petal comes out once the others have closed in, or it shows as a fleck between them.
    const gather = spring(t - LEAP - (turn === MISSING ? 0.13 : 0), 17);
    const from = turn === 180 ? STEM : turn === MISSING ? NONE : RING;
    const to = turn % 90 ? SHORT : LONG;
    return { turn, petal: from.map((x, i) => x + (i % 2 && i < 4 ? 0 : breath * 0.9) + (BUD[i] - x) * gather + (to[i] - BUD[i]) * open) as Petal };
  });
  const y = (at: number) => DOT + 1.4 * once(at, 0, 0.42) + (24 - DOT) * up(at);
  const speed = (y(t + 0.004) - y(t - 0.004)) / 0.008;
  return {
    y: MIDDLE + (24 - MIDDLE) * spring(t - LEAP, 13, 0.8),
    turn: 180 * spring(t - LEAP, 6),
    petals,
    dot: { y: y(t), r: 3.5 - 0.3 * breath + (2.4 - 3.5) * spring(t - HIT, 13, 0.4), stretch: 1 + Math.min(Math.abs(speed) / 260, 0.55) - 0.14 * breath },
  };
}
