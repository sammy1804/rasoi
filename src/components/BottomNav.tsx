import { motion } from 'framer-motion'
import { BarChart3, CalendarDays, House, NotebookPen, UserRound } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '/', label: 'Home', icon: House },
  { to: '/week', label: 'Week', icon: CalendarDays },
  { to: '/log', label: 'Log', icon: NotebookPen },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

/** A floating glass tab bar, inset from the screen edges so it reads as one object under the thumb. */
export function BottomNav() {
  const { pathname } = useLocation()
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md px-3 pb-[max(10px,env(safe-area-inset-bottom))]" aria-label="Main">
      <ul className="pointer-events-auto grid grid-cols-5 gap-0.5 rounded-[26px] border border-line/70 bg-card/80 p-1.5 shadow-lift backdrop-blur-xl backdrop-saturate-150">
        {TABS.map((t) => {
          const active = t.to === '/' ? pathname === '/' : pathname.startsWith(t.to)
          const Icon = t.icon
          return (
            <li key={t.to}>
              <NavLink
                to={t.to}
                className={cn('relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10.5px] font-semibold transition-colors focus-ring', active ? 'text-paper' : 'text-ink-mute hover:text-ink')}
              >
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-[20px] bg-ink" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <Icon size={20} strokeWidth={active ? 2.3 : 1.9} className="relative" />
                <span className="relative">{t.label}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
