import { lanes, type Version } from "@/lib/idea.ts";

const ROW = 36;

/** The versions as they grew: a line goes on, and a second way out of a version starts its own. */
export function Tree({ versions, current, off, go }: { versions: Version[]; current: number; off: boolean; go: (id: number) => void }) {
  const line = lanes(versions), most = Math.max(...line, 1), step = Math.min(14, 90 / most), x = (i: number) => 11 + line[i] * step, y = (i: number) => i * ROW + ROW / 2;
  const width = 22 + most * step;
  return (
    <div className="tree">
      <svg width={width} height={versions.length * ROW} aria-hidden="true">
        {versions.map((v, i) => {
          const p = versions.findIndex((o) => o.id === v.parent);
          return p >= 0 && <path key={v.id} d={x(p) === x(i) ? `M${x(p)} ${y(p)}V${y(i)}` : `M${x(p)} ${y(p)}C${x(p)} ${y(p) + ROW * 0.7} ${x(i)} ${y(p) + ROW * 0.3} ${x(i)} ${y(p) + ROW}V${y(i)}`} />;
        })}
        {versions.map((v, i) => <circle key={v.id} className={v.id === current ? "here" : ""} cx={x(i)} cy={y(i)} r={v.id === current ? 5 : 3.5} />)}
      </svg>
      <ol>{versions.map((v, i) => (
        <li key={v.id}><button disabled={off} aria-current={v.id === current} title={v.change} onClick={() => go(v.id)} style={{ paddingInlineStart: width }}>
          <small><span className="sr">Version </span>{v.id}</small><span dir="auto">{v.change}</span>
        </button></li>
      ))}</ol>
    </div>
  );
}
