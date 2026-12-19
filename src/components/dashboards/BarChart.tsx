import type { DayRow } from "@/modules/analytics/series";

/**
 * Server-rendered SVG bar chart. Works without JavaScript, has a text alternative and a data table
 * for screen readers and keyboard users. One colour, so it never depends on hue alone.
 */
export function BarChart({ title, rows, format = (n) => String(n), color = "#0F766E" }: { title: string; rows: DayRow[]; format?: (n: number) => string; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const W = 600, H = 160, gap = 3;
  const bw = (W - gap * (rows.length - 1)) / rows.length;
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <figure className="rounded-2xl border-2 border-[#E3E6F5] bg-white p-5">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-lg font-black text-navy-800">{title}</span>
        <span className="text-sm font-bold text-navy-600">Total {format(total)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full" role="img" aria-label={`${title}. Total ${format(total)} over ${rows.length} days. Highest day ${format(max)}.`}>
        <line x1="0" y1={H} x2={W} y2={H} stroke="#C9CFEE" />
        {rows.map((r, i) => {
          const h = Math.round((r.value / max) * (H - 8));
          return <rect key={r.day} x={i * (bw + gap)} y={H - h} width={bw} height={h} rx="2" fill={color}><title>{`${r.day}: ${format(r.value)}`}</title></rect>;
        })}
        <text x="0" y={H + 16} fontSize="12" fill="#3D4370">{rows[0]?.day.slice(5)}</text>
        <text x={W} y={H + 16} fontSize="12" textAnchor="end" fill="#3D4370">{rows[rows.length - 1]?.day.slice(5)}</text>
      </svg>
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-bold text-navy-800">View as table</summary>
        <div className="mt-2 max-h-48 overflow-auto">
          <table className="w-full text-left text-sm"><thead><tr><th scope="col" className="py-1">Day</th><th scope="col" className="py-1">Value</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.day}><td className="py-0.5">{r.day}</td><td>{format(r.value)}</td></tr>)}</tbody></table>
        </div>
      </details>
    </figure>
  );
}
