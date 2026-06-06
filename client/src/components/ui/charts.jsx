import { useId } from 'react'

/** Smooth area sparkline. data: number[]. */
export function Sparkline({ data = [], width = 280, height = 56, stroke = 'var(--accent)', className }) {
  if (!data.length) return <div className={className} style={{ height }} />
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const span = max - min || 1
  const stepX = width / (data.length - 1 || 1)
  const pts = data.map((v, i) => [i * stepX, height - ((v - min) / span) * (height - 6) - 3])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  const gid = useId()
  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Vertical mini bar chart. data: number[]; labels optional. */
export function MiniBars({ data = [], labels = [], color = 'var(--accent)', height = 88, className }) {
  const max = Math.max(...data, 1)
  return (
    <div className={`flex items-end gap-1.5 ${className || ''}`} style={{ height }}>
      {data.map((v, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
          <div className="w-full rounded-t-md transition-all" style={{ height: `${Math.max(4, (v / max) * (height - 18))}px`, background: color, opacity: 0.85 }} title={`${labels[i] ?? ''}: ${v}`} />
          {labels[i] && <span className="text-[9px] text-ink-3 truncate w-full text-center">{labels[i]}</span>}
        </div>
      ))}
    </div>
  )
}

/** Donut chart. segments: {value, color, label}[]. */
export function Donut({ segments = [], size = 132, thickness = 16, centerLabel, centerSub }) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1
  const r = (size - thickness) / 2
  const c = size / 2
  const circ = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="flex items-center gap-5">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0">
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--line)" strokeWidth={thickness} />
        {segments.map((seg, i) => {
          const len = (seg.value / total) * circ
          const el = (
            <circle key={i} cx={c} cy={c} r={r} fill="none" stroke={seg.color} strokeWidth={thickness}
              strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-offset} strokeLinecap="butt" />
          )
          offset += len
          return el
        })}
      </svg>
      <div className="min-w-0">
        {centerLabel != null && <div className="text-[24px] font-bold tnum text-ink leading-none">{centerLabel}</div>}
        {centerSub && <div className="text-[12px] text-ink-3 mb-2">{centerSub}</div>}
        <div className="flex flex-col gap-1.5 mt-1">
          {segments.map((seg, i) => (
            <div key={i} className="flex items-center gap-2 text-[12px]">
              <span className="size-2 rounded-full shrink-0" style={{ background: seg.color }} />
              <span className="text-ink-2 flex-1 truncate">{seg.label}</span>
              <span className="text-ink-3 tnum">{seg.value.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
