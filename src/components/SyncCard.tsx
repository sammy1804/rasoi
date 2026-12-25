import { ArrowsClockwiseIcon, CloudCheckIcon, CloudSlashIcon, CloudWarningIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { IS_MOBILE_PAGE } from '@/app/target'
import { Button } from '@/components/ui/button'
import type { Household } from '@/data/types'
import { cn } from '@/lib/utils'
import { isLinked, linkHousehold, syncNow, useSyncStatus } from '@/sync'

/** Profile → "Both phones": turn syncing on, and see whether it's working. */
export function SyncCard({ household }: { household: Household }) {
  const st = useSyncStatus()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const linked = isLinked(household.id)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  if (!st.available) {
    return (
      <Shell tone="bg-ink-mute" icon={<CloudSlashIcon weight="fill" />} title="Not syncing" testid="sync-card">
        {IS_MOBILE_PAGE
          ? 'This Claude page can’t reach the sync server. Use the installed app (the public site) on both phones to share ticks and logs.'
          : 'This copy of the app has no sync server yet, so everything stays on this phone.'}
      </Shell>
    )
  }

  if (!linked) {
    return (
      <Shell tone="bg-chart-2" icon={<ArrowsClockwiseIcon weight="bold" />} title="Sync both phones" testid="sync-card">
        <p>Turn this on once. Then everything either of you logs, ticks or changes shows up on the other phone too.</p>
        {err && <p className="mt-2 text-danger">{err}</p>}
        <Button
          className="mt-3"
          block
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setErr(undefined)
            const res = await linkHousehold(household.id)
            setBusy(false)
            if (res.error) setErr(res.error)
          }}
        >
          {busy ? 'Turning on…' : 'Turn on sync'}
        </Button>
      </Shell>
    )
  }

  const icon = st.phase === 'error' ? <CloudWarningIcon weight="fill" /> : st.phase === 'offline' ? <CloudSlashIcon weight="fill" /> : <CloudCheckIcon weight="fill" />
  const tone = st.phase === 'error' ? 'bg-danger' : st.phase === 'offline' ? 'bg-ink-mute' : 'bg-chart-1'
  const line =
    st.phase === 'syncing'
      ? 'Syncing…'
      : st.phase === 'offline'
        ? 'Offline. Changes are saved here and go out when you’re back online.'
        : st.phase === 'error'
          ? 'Couldn’t reach the sync server just now. Changes are saved here and go out on the next try.'
          : `Synced ${ago(st.lastSynced)}`
  return (
    <Shell tone={tone} icon={icon} title="Syncing both phones" testid="sync-card" status={st.phase}>
      <p data-testid="sync-line">{line}</p>
      <p className="mt-1 text-ink-mute">
        On the other phone: open Rasoi → <b className="font-semibold text-ink-soft">I have an invite</b> → code <span className="font-mono font-semibold tracking-[0.12em] text-ink-soft">{household.code}</span>.
      </p>
      <Button className="mt-3" variant="secondary" size="sm" onClick={() => void syncNow()} disabled={st.phase === 'syncing'}>
        <ArrowsClockwiseIcon size={15} weight="bold" className={cn(st.phase === 'syncing' && 'animate-spin')} /> Sync now
      </Button>
    </Shell>
  )
}

function Shell({ tone, icon, title, children, testid, status }: { tone: string; icon: React.ReactNode; title: string; children: React.ReactNode; testid: string; status?: string }) {
  return (
    <div className="px-4 py-3.5" data-testid={testid} data-status={status}>
      <div className="flex items-center gap-3">
        <span className={cn('grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] text-card [&_svg]:h-[18px] [&_svg]:w-[18px]', tone)} aria-hidden>
          {icon}
        </span>
        <span className="text-[15px] font-semibold">{title}</span>
      </div>
      <div className="mt-2 text-[14px] leading-snug text-ink-soft">{children}</div>
    </div>
  )
}

function ago(iso?: string) {
  if (!iso) return 'just now'
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}
