// nomiss's petal, in a flower that is still a question: each one is grown further than the last. app/icon.svg is the same.
const PETALS: [turn: number, path: string][] = [
  [-90, "M0 -5.0C-3.63 -6.47 -2.78 -9.0 0 -10.2C2.78 -9.0 3.63 -6.47 0 -5.0Z"],
  [-45, "M0 -5.0C-4.09 -6.91 -3.13 -10.2 0 -11.76C3.13 -10.2 4.09 -6.91 0 -5.0Z"],
  [0, "M0 -5.0C-4.56 -7.35 -3.49 -11.4 0 -13.32C3.49 -11.4 4.56 -7.35 0 -5.0Z"],
  [45, "M0 -5.0C-5.02 -7.79 -3.84 -12.6 0 -14.88C3.84 -12.6 5.02 -7.79 0 -5.0Z"],
  [90, "M0 -5.0C-5.49 -8.23 -4.2 -13.8 0 -16.44C4.2 -13.8 5.49 -8.23 0 -5.0Z"],
  [135, "M0 -5.0C-5.95 -8.67 -4.55 -15.0 0 -18.0C4.55 -15.0 5.95 -8.67 0 -5.0Z"],
  [180, "M0 -7.0C-5.95 -10.55 -4.55 -16.69 0 -19.6C4.55 -16.69 5.95 -10.55 0 -7.0Z"],
];

export function Logo({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="currentColor" aria-hidden="true">
      <g transform="translate(21.2 16)">
        {PETALS.map(([turn, path]) => <path key={turn} transform={`rotate(${turn})`} d={path} />)}
        <circle cy="25.6" r="3.8" />
      </g>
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
