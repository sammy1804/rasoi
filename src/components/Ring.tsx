import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

export interface RingTrack {
  value: number
  max: number
  /** a CSS colour, normally a token: 'rgb(var(--ink))' */
  color: string
}

/**
 * Concentric progress rings (outermost first), drawn with SVG and animated on change.
 * Each ring stops at full: going past the target is shown as a full ring, never as an alarm.
 */
export function Rings({ tracks, size = 132, stroke = 12, gap = 4, children, label }: { tracks: RingTrack[]; size?: number; stroke?: number; gap?: number; children?: ReactNode; label?: string }) {
  const c = size / 2
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        {tracks.map((t, i) => {
          const r = c - stroke / 2 - i * (stroke + gap)
          if (r <= stroke / 2) return null
          const pct = t.max > 0 ? Math.max(0, Math.min(1, t.value / t.max)) : 0
          return (
            <g key={i}>
              <circle cx={c} cy={c} r={r} fill="none" stroke={t.color} strokeOpacity={0.16} strokeWidth={stroke} />
              <motion.circle
                cx={c}
                cy={c}
                r={r}
                fill="none"
                stroke={t.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: pct === 0 ? 0.0001 : pct, opacity: pct === 0 ? 0 : 1 }}
                transition={{ type: 'spring', stiffness: 90, damping: 18 }}
              />
            </g>
          )
        })}
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center text-center">{children}</div>}
    </div>
  )
}
