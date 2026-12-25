import { motion } from 'framer-motion'
import { CalendarDotsIcon, ChartBarIcon, HouseIcon, NotePencilIcon, UserCircleIcon } from '@phosphor-icons/react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '/', label: 'Home', icon: HouseIcon },
  { to: '/week', label: 'Week', icon: CalendarDotsIcon },
  { to: '/log', label: 'Log', icon: NotePencilIcon },
  { to: '/progress', label: 'Progress', icon: ChartBarIcon },
  { to: '/profile', label: 'Profile', icon: UserCircleIcon },
]

/** A floating glass tab bar (iOS style: tinted active tab on a soft capsule), inset from the screen edges so it reads as one object under the thumb. */
export function BottomNav() {
  const { pathname } = useLocation()
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md px-3 pb-[max(10px,env(safe-area-inset-bottom))]" aria-label="Main">
      <ul className="pointer-events-auto grid grid-cols-5 gap-0.5 rounded-full border border-line/60 bg-card/75 p-1 shadow-lift backdrop-blur-2xl backdrop-saturate-[1.8]">
        {TABS.map((t) => {
          const active = t.to === '/' ? pathname === '/' : pathname.startsWith(t.to)
          const Icon = t.icon
          return (
            <li key={t.to}>
              <NavLink
                to={t.to}
                className={cn('relative flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-colors focus-ring', active ? 'text-clay' : 'text-ink hover:text-ink-soft')}
              >
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-sand" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <Icon size={24} weight={active ? 'fill' : 'regular'} className="relative" />
                <span className="relative">{t.label}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
