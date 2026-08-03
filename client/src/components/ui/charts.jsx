import { useId } from 'react'

/** Smooth area sparkline with a soft glow on the line. data: number[]. */
export function Sparkline({ data = [], width = 280, height = 56, stroke = 'var(--accent)', fill = true, className }) {
  if (!data.length) return <div className={className} style={{ height }} />
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const span = max - min || 1
  const stepX = width / (data.length - 1 || 1)
  const pts = data.map((v, i) => [i * stepX, height - ((v - min) / span) * (height - 6) - 3])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  const gid = useId()
  const fid = useId()
  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.30" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
        <filter id={fid} x="-10%" y="-40%" width="120%" height="200%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2.5" floodColor={stroke} floodOpacity="0.45" />
        </filter>
      </defs>
      {fill && <path d={area} fill={`url(#${gid})`} />}
      <path
        d={line} fill="none" stroke={stroke} strokeWidth="2.4"
        strokeLinecap="round" strokeLinejoin="round"
        vectorEffect="non-scaling-stroke" filter={`url(#${fid})`}
      />
    </svg>
  )
}

/** Vertical mini bar chart with gradient bars. data: number[]; labels optional. */
export function MiniBars({ data = [], labels = [], color = 'var(--accent)', height = 88, className }) {
  const max = Math.max(...data, 1)
  return (
    <div className={`flex items-end gap-1.5 ${className || ''}`} style={{ height }}>
      {data.map((v, i) => (
        <div key={i} className="group/bar flex-1 flex flex-col items-center gap-1 min-w-0">
          <div
            className="w-full rounded-md transition-all duration-200 group-hover/bar:brightness-110"
            style={{
              height: `${Math.max(4, (v / max) * (height - 18))}px`,
              background: `linear-gradient(to top, ${color}, color-mix(in srgb, ${color} 50%, #fff))`,
              boxShadow: `0 2px 8px -3px color-mix(in srgb, ${color} 65%, transparent)`,
            }}
            title={`${labels[i] ?? ''}: ${v}`}
          />
          {labels[i] && <span className="text-[9px] text-ink-3 truncate w-full text-center">{labels[i]}</span>}
        </div>
      ))}
    </div>
  )
}

/**
 * Radial gauge — progress toward a target, as an arc rather than a bar.
 *
 * A full-width progress bar reads as a stray underline once a card gets wide,
 * which is what these replaced. An arc holds its shape at any card width and
 * carries the figure in the middle, so the metric is legible on its own.
 *
 * `percent` may exceed 100 when a target is beaten; the arc caps at full while
 * the caption keeps the real number.
 */
export function Gauge({ percent = 0, size = 92, thickness = 9, color = 'var(--accent)', label, sub }) {
  const r = (size - thickness) / 2
  const c = size / 2
  const circ = 2 * Math.PI * r
  // Three-quarter sweep, leaving a gap at the bottom so it reads as a gauge
  // rather than a loading spinner.
  const sweep = 0.75
  const track = circ * sweep
  const filled = track * Math.max(0, Math.min(1, percent / 100))

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-[225deg]">
          <circle
            cx={c} cy={c} r={r} fill="none" stroke="var(--line-strong)" strokeWidth={thickness}
            strokeDasharray={`${track} ${circ - track}`} strokeLinecap="round"
          />
          <circle
            cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={thickness}
            strokeDasharray={`${filled} ${circ - filled}`} strokeLinecap="round"
            style={{ transition: 'stroke-dasharray .6s cubic-bezier(.22,1,.36,1)' }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center leading-none">
          {label && <div className="text-[17px] font-bold tnum text-ink">{label}</div>}
        </div>
      </div>
      {sub && <div className="text-[11px] text-ink-3 mt-1.5 text-center">{sub}</div>}
    </div>
  )
}

/** Donut chart with rounded, separated arcs. segments: {value, color, label}[]. */
export function Donut({ segments = [], size = 132, thickness = 17, centerLabel, centerSub }) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1
  const r = (size - thickness) / 2
  const c = size / 2
  const circ = 2 * Math.PI * r
  const gap = total > 1 ? circ * 0.014 : 0
  let offset = 0
  return (
    <div className="flex items-center gap-5">
      <svg
        width={size} height={size} viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 shrink-0" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.20))' }}
      >
        <circle cx={c} cy={c} r={r} fill="none" stroke="var(--line)" strokeWidth={thickness} />
        {segments.map((seg, i) => {
          const len = (seg.value / total) * circ
          const draw = Math.max(0, len - gap)
          const el = (
            <circle
              key={i} cx={c} cy={c} r={r} fill="none" stroke={seg.color} strokeWidth={thickness}
              strokeDasharray={`${draw} ${circ - draw}`} strokeDashoffset={-offset} strokeLinecap="round"
            />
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
