import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { ArrowLeftRight, Camera, Check, ChefHat, Cookie, Droplet, Eye, Flame, Footprints, Leaf, Lock, MessageCircle, Minus, Moon, Plus, Sparkles, Sun, Sunrise, UserPlus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useDay } from '@/app/DayContext'
import { SLOT_META, slotForNow } from '@/app/meta'
import { AddFoodSheet } from '@/components/AddFoodSheet'
import { InstallCard } from '@/components/AppSheets'
import { ActivitySheet } from '@/components/ActivitySheet'
import { SayItSheet } from '@/components/SayItSheet'
import { getPhoto } from '@/data/photos'
import { Avatar } from '@/components/Avatar'
import { DayStrip } from '@/components/DayStrip'
import { Rings } from '@/components/Ring'
import { LogSheet, MiniStatus, type LogTarget } from '@/components/LogSheet'
import { StatusCheck } from '@/components/StatusCheck'
import { useToast } from '@/components/Toast'
import { Button } from '@/components/ui/button'
import { ProgressBar } from '@/components/ui/progress'
import { activityFor, allFoods, clearPlanLog, cookIsOff, markTip, setWater, upsertLog } from '@/data/repository'
import { targetNote, workoutKind } from '@/lib/fitness'
import { buildCookDay, cookMessage, fmtTime, whatsappUrl } from '@/lib/kitchen'
import type { Cook, FoodLog, HouseholdMember, ISODate, MealSlot } from '@/data/types'
import { useSession } from '@/hooks/useSession'
import { addDays, fmtHomeDate, relativeDayLabel, todayISO, weekDates } from '@/lib/dates'
import { fmtQty, fmtRange } from '@/lib/format'
import { PORTION_LABEL, nutrientsFor, rampWeekLabel } from '@/lib/nutrition'
import { dayInsights, dayView, type DayView, type PlannedRow, type SlotView } from '@/lib/summary'
import { cn, fmtAmount, fmtNum } from '@/lib/utils'

export function HomeScreen() {
  const s = useSession()
  const { db, member, partner, nameOf, household } = s
  const { date, setDate, viewUserId, setViewUserId } = useDay()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [dir, setDir] = useState(0)
  const [target, setTarget] = useState<LogTarget | null>(null)
  const [adding, setAdding] = useState<{ slot?: MealSlot } | null>(null)
  const [say, setSay] = useState<{ slot?: MealSlot; photos?: File[] } | null>(null)
  const [moving, setMoving] = useState(false)

  const me = member!
  const viewing: HouseholdMember = (viewUserId && partner && viewUserId === partner.userId ? partner : me) ?? me
  const isMine = viewing.userId === me.userId
  const view = useMemo(() => dayView(db, viewing, date), [db, viewing, date])

  // first visit after onboarding lands here with ?welcome=1
  useEffect(() => {
    if (params.get('welcome')) {
      setDate(todayISO())
      setViewUserId(null)
      params.delete('welcome')
      setParams(params, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const changeDay = (n: number) => {
    setDir(n)
    setDate(addDays(date, n))
  }
  const pickDay = (d: ISODate) => {
    setDir(d > date ? 1 : -1)
    setDate(d)
  }
  const dragging = useRef(false)
  const onDragEnd = (_: unknown, info: PanInfo) => {
    setTimeout(() => (dragging.current = false), 0)
    if (Math.abs(info.offset.x) < 70 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return
    changeDay(info.offset.x < 0 ? 1 : -1)
    if (!me.tips.swipe) markTip(me.id, 'swipe')
  }

  const tick = (row: PlannedRow, slot: MealSlot) => {
    if (!isMine) return
    if (row.log) {
      clearPlanLog(me.userId, date, row.item.id)
      return
    }
    const log = upsertLog({
      householdId: me.householdId,
      userId: me.userId,
      date,
      slot,
      foodId: row.food.id,
      amount: row.portion.amount,
      unit: row.portion.unit,
      status: 'eaten',
      mealItemId: row.item.id,
    })
    if (!me.tips.firstTick) {
      markTip(me.id, 'firstTick')
      toast({ text: `Nice — +${Math.round(log.nutrients.protein)} g protein, +${fmtNum(log.nutrients.kcal)} kcal added` })
    }
  }

  const weekMarks = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of weekDates(date)) m.set(d, d > todayISO() ? 0 : dayView(db, viewing, d).mealsDone)
    return m
  }, [db, viewing, date])

  const tipOrder = ['intro', 'plannedVsEaten', 'firstTick', 'sharing'] as const
  const activeTip = isMine && date === todayISO() ? tipOrder.find((t) => !me.tips[t]) : undefined
  const firstPlannedId = activeTip === 'firstTick' ? (view.slots.find((sl) => sl.slot === slotForNow())?.planned.find((r) => !r.log && !r.optional) ?? view.slots.flatMap((x) => x.planned).find((r) => !r.log && !r.optional))?.item.id : undefined

  const ramp = rampWeekLabel(viewing.profile, date)
  const viewingName = nameOf(viewing.userId)
  const sharing = viewing.sharing
  const showCalories = isMine || sharing.calories
  const showProtein = isMine || sharing.protein
  const showItems = isMine || sharing.fullLog
  const showCompletion = isMine || sharing.mealCompletion || sharing.fullLog

  const isToday = date === todayISO()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="px-4">
      <header className="pt-safe">
        <div className="flex items-end justify-between gap-3 pt-5">
          <div className="min-w-0">
            <p className={cn('flex items-center gap-2 text-[14px] font-medium', isToday ? 'text-ink-soft' : 'text-clay')}>
              {isToday ? `${greeting}, ${nameOf(me.userId).split(' ')[0]}` : relativeDayLabel(date)}
              {!isToday && (
                <button onClick={() => pickDay(todayISO())} className="rounded-full bg-sand px-2.5 py-0.5 text-[12px] font-semibold text-ink-soft hover:text-ink focus-ring">
                  Back to today
                </button>
              )}
            </p>
            <h1 className="mt-0.5 truncate font-display text-[clamp(26px,8vw,32px)] font-medium leading-[1.1] tracking-[-0.02em]" data-testid="home-date">
              {fmtHomeDate(date)}
            </h1>
          </div>
          <button onClick={() => navigate('/profile')} className="mb-1 flex shrink-0 -space-x-2 rounded-full focus-ring" aria-label={`${household?.name} household`}>
            {s.members.map((m) => (
              <Avatar key={m.id} name={nameOf(m.userId)} hue={m.hue} size={32} className="ring-2 ring-paper" />
            ))}
          </button>
        </div>
        <div className="-mx-1 mt-4">
          <DayStrip date={date} onChange={pickDay} marks={(d) => weekMarks.get(d) ?? 0} />
        </div>
      </header>

      {/* Whose day */}
      <div className="mt-4 flex gap-1 rounded-full bg-sand/80 p-1" role="tablist" aria-label="Whose tracker">
        <PersonTab member={me} name={nameOf(me.userId)} sub="You" active={isMine} view={isMine ? view : dayView(db, me, date)} onClick={() => setViewUserId(null)} />
        {partner ? (
          <PersonTab member={partner} name={nameOf(partner.userId)} active={!isMine} view={!isMine ? view : dayView(db, partner, date)} onClick={() => setViewUserId(partner.userId)} />
        ) : (
          <button onClick={() => navigate('/invite')} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-ink-soft transition hover:text-ink focus-ring">
            <UserPlus size={16} /> Invite your person
          </button>
        )}
      </div>

      {isMine && s.cooks[0] && date >= todayISO() && date <= addDays(todayISO(), 1) && <KitchenStrip cook={s.cooks[0]} date={date} />}

      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.12}
        dragDirectionLock
        onDragStart={() => (dragging.current = true)}
        onDragEnd={onDragEnd}
        onClickCapture={(e) => {
          if (dragging.current) {
            e.stopPropagation()
            e.preventDefault()
          }
        }}
        style={{ touchAction: 'pan-y' }}
      >
          <motion.div
            key={`${date}|${viewing.userId}`}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
          >
            <TodayHero view={view} member={viewing} isMine={isMine} name={viewingName} showCalories={showCalories} showProtein={showProtein} ramp={ramp && viewing.profile.breakfastRamp.enabled ? ramp : null} />

            {(showCalories || (isMine && viewing.profile.trackWater)) && (
              <div className={cn('mt-3 grid gap-3', showCalories && isMine && viewing.profile.trackWater ? 'grid-cols-2' : 'grid-cols-1')}>
                {showCalories && <MovementCard view={view} member={viewing} readOnly={!isMine} onOpen={() => setMoving(true)} compact={isMine && viewing.profile.trackWater} />}
                {isMine && viewing.profile.trackWater && <Water member={viewing} date={date} glasses={view.water} />}
              </div>
            )}

            {isMine && date === todayISO() && !activeTip && <InstallCard />}

            {activeTip && activeTip !== 'firstTick' && (
              <CoachCard
                tip={activeTip}
                memberName={nameOf(me.userId)}
                partnerName={partner ? nameOf(partner.userId) : undefined}
                style={PORTION_LABEL[me.profile.portionStyle].toLowerCase()}
                onDone={() => markTip(me.id, activeTip)}
                onInvite={() => navigate('/invite')}
                onSettings={() => {
                  markTip(me.id, activeTip)
                  navigate('/profile#sharing')
                }}
              />
            )}
            {activeTip === 'firstTick' && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex items-center gap-2 rounded-2xl bg-clay-soft px-4 py-3 text-[14px] text-clay-deep">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-clay text-clay-on">
                  <Check size={14} strokeWidth={3} />
                </span>
                <span className="flex-1 font-semibold">Tick something you’ve already eaten today</span>
                <button onClick={() => markTip(me.id, 'firstTick')} className="text-[12px] font-semibold opacity-70 hover:opacity-100">
                  Skip
                </button>
              </motion.div>
            )}

            {/* Meals */}
            {showItems ? (
              <>
                <h2 className="mb-2 mt-7 flex items-baseline justify-between px-1">
                  <span className="font-display text-[22px] font-medium tracking-tight">{isToday ? 'Today’s meals' : 'Meals'}</span>
                  <span className="text-[13px] font-semibold text-ink-mute tabular">{view.mealsDone} of 4 done</span>
                </h2>
                <div className="space-y-3">
                  {view.slots.map((sl) => (
                    <MealSection
                      key={sl.slot}
                      sl={sl}
                      readOnly={!isMine}
                      now={isToday && sl.slot === slotForNow()}
                      pulseId={firstPlannedId}
                      onTick={(r) => tick(r, sl.slot)}
                      onEdit={(r) => setTarget({ kind: 'planned', row: r, slot: sl.slot, date })}
                      onEditExtra={(l) => setTarget({ kind: 'log', log: l })}
                      onAdd={() => setSay({ slot: sl.slot })}
                      onPhoto={(photos) => setSay({ slot: sl.slot, photos })}
                      foodsName={(id) => allFoods(db)[id]?.name ?? 'Food'}
                      db={db}
                    />
                  ))}
                </div>
              </>
            ) : (
              <CompletionOnly view={view} name={viewingName} show={showCompletion} />
            )}

            {(isMine || showCalories || showProtein) && <DailySummary view={view} member={viewing} isMine={isMine} />}

            {isMine && !me.tips.swipe && <p className="mt-4 text-center text-[12px] text-ink-mute">Tip: swipe left or right to move between days</p>}
          </motion.div>
      </motion.div>

      {isMine && (
        <motion.button
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setSay({})}
          className="fixed bottom-[calc(86px+max(10px,env(safe-area-inset-bottom)))] right-[max(16px,calc(50vw-224px+16px))] z-20 flex h-14 items-center gap-2 rounded-full bg-clay pl-4 pr-5 text-[15px] font-semibold text-clay-on shadow-lift focus-ring"
          aria-label="Add food"
        >
          <Plus size={20} strokeWidth={2.5} /> Add food
        </motion.button>
      )}

      <LogSheet target={target} member={me} onClose={() => setTarget(null)} />
      <ActivitySheet open={moving} onClose={() => setMoving(false)} member={me} date={date} />
      <SayItSheet open={!!say} onClose={() => setSay(null)} member={me} date={date} defaultSlot={say?.slot} initialPhotos={say?.photos} onBrowse={() => setAdding({ slot: say?.slot })} />
      <AddFoodSheet
        open={!!adding}
        onOpenChange={(o) => !o && setAdding(null)}
        member={me}
        defaultSlot={adding?.slot}
        onAdd={({ food, amount, unit, slot }) => {
          upsertLog({ householdId: me.householdId, userId: me.userId, date, slot, foodId: food.id, amount, unit, status: 'eaten' })
          toast({ text: `Added ${food.name} to ${SLOT_META[slot].label.toLowerCase()}` })
        }}
      />
    </div>
  )
}

/* ——————————————— Pieces ——————————————— */

function MovementCard({ view, member, readOnly, onOpen, compact }: { view: DayView; member: HouseholdMember; readOnly: boolean; onOpen: () => void; compact?: boolean }) {
  const { db } = useSession()
  const a = view.target.active
  const goal = member.profile.stepGoal ?? 8000
  const workouts = activityFor(db, member.userId, view.date)?.workouts ?? []
  const empty = a.steps === 0 && workouts.length === 0
  if (readOnly && empty) return null
  return (
    <button
      onClick={readOnly ? undefined : onOpen}
      disabled={readOnly}
      className="flex min-h-[132px] w-full flex-col rounded-3xl border border-line/80 bg-card p-4 text-left shadow-soft transition enabled:hover:border-ink/20 enabled:active:scale-[0.99] focus-ring"
      data-testid="movement-card"
      aria-label="Movement: steps and workouts"
    >
      <span className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-soft">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-chart-2/10 text-chart-2">
            <Footprints size={15} />
          </span>
          Movement
        </span>
        {!readOnly && <Plus size={17} className="text-ink-mute" />}
      </span>
      {empty ? (
        <span className="mt-auto pt-3">
          <span className="block text-[15px] font-semibold leading-snug">Add steps & workouts</span>
          <span className="mt-0.5 block text-[12px] leading-snug text-ink-mute">{compact ? 'Your calories follow your day' : 'Your calories follow how active the day was'}</span>
        </span>
      ) : (
        <span className="mt-3 block">
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="font-display text-[28px] font-medium leading-none tracking-tight tabular">{fmtNum(a.steps)}</span>
            <span className="text-[12px] font-semibold text-ink-mute">/ {fmtNum(goal)} steps</span>
          </span>
          <ProgressBar value={a.steps} max={goal} className="mt-2.5 h-1.5" barClassName="bg-chart-2" />
          <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-ink-soft tabular">
            <span className="inline-flex items-center gap-1">
              <Flame size={13} className="text-clay" /> {fmtNum(a.total)} kcal active
            </span>
            {workouts.slice(0, compact ? 1 : 3).map((w) => (
              <span key={w.id} className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5">
                <span aria-hidden>{workoutKind(w.type).emoji}</span> {compact ? `${w.minutes}m` : `${workoutKind(w.type).label} · ${w.minutes} min`}
              </span>
            ))}
            {compact && workouts.length > 1 && <span className="text-ink-mute">+{workouts.length - 1}</span>}
          </span>
        </span>
      )}
    </button>
  )
}

function KitchenStrip({ cook, date }: { cook: Cook; date: ISODate }) {
  const { db } = useSession()
  const navigate = useNavigate()
  const off = cookIsOff(db, cook, date)
  const isToday = date === todayISO()
  const msg = cookMessage(buildCookDay(db, cook, date))
  return (
    <div className={cn('mt-3 flex items-center gap-3 rounded-2xl border px-3 py-2.5', off.off ? 'border-clay/30 bg-clay-soft' : 'border-line/80 bg-card')} data-testid="kitchen-strip">
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', off.off ? 'bg-clay text-clay-on' : 'bg-sand text-ink-soft')}>
        <ChefHat size={17} />
      </span>
      <button onClick={() => navigate('/week', { state: { section: 'cook' } })} className="min-w-0 flex-1 text-left">
        <span className={cn('block truncate text-[14px] font-semibold', off.off && 'text-clay-deep')}>
          {off.off ? `${cook.name} is off ${isToday ? 'today' : 'tomorrow'}` : `${cook.name} · ${cook.visits.map((v) => fmtTime(v.time)).join(' & ')}`}
        </span>
        <span className={cn('block truncate text-[12px]', off.off ? 'text-clay-deep/80' : 'text-ink-mute')}>
          {off.off ? off.leave?.note ?? (off.reason === 'weekly' ? 'Weekly day off' : 'Marked as not coming') : `${isToday ? 'Today' : 'Tomorrow'}’s menu is ready to send`}
        </span>
      </button>
      {!off.off && (
        <a
          href={whatsappUrl(msg, cook.phone)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-wa px-3 text-[13px] font-semibold text-white focus-ring"
          aria-label={`Send ${isToday ? 'today' : 'tomorrow'}’s menu to ${cook.name} on WhatsApp`}
        >
          <MessageCircle size={15} /> Send
        </a>
      )}
    </div>
  )
}

function PersonTab({ member, name, sub, active, view, onClick }: { member: HouseholdMember; name: string; sub?: string; active: boolean; view: DayView; onClick: () => void }) {
  const canSeeProtein = !!sub || member.sharing.protein
  return (
    <button role="tab" aria-selected={active} onClick={onClick} className={cn('relative flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full pl-1.5 pr-3 text-left transition-colors focus-ring', active ? 'text-ink' : 'text-ink-soft hover:text-ink')}>
      {active && <motion.span layoutId="person-pill" className="absolute inset-0 rounded-full bg-card shadow-soft" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
      <Avatar name={name} hue={member.hue} size={34} className="relative" />
      <span className="relative min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold leading-tight">
          {name}
          {sub && <span className="ml-1 hidden font-medium text-ink-mute min-[380px]:inline">· {sub}</span>}
        </span>
        <span className="block truncate text-[11.5px] font-medium text-ink-mute tabular">
          {canSeeProtein ? `${Math.round(view.totals.protein)}/${member.profile.proteinTarget} g protein` : `${view.mealsDone}/4 meals`}
        </span>
      </span>
    </button>
  )
}

/** The day at a glance: calories and protein as rings, with the numbers beside them. */
function TodayHero({ view, member, isMine, name, showCalories, showProtein, ramp }: { view: DayView; member: HouseholdMember; isMine: boolean; name: string; showCalories: boolean; showProtein: boolean; ramp: string | null }) {
  const p = member.profile
  const target = view.target.target
  const eaten = view.totals.kcal
  const left = Math.round(target - eaten)
  const protein = view.totals.protein
  return (
    <section className="mt-3 rounded-[28px] border border-line/80 bg-card p-4 shadow-soft" aria-label="Today’s progress">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-ink-soft">
          {isMine ? 'Your plan' : `${name}’s plan`} <span className="text-ink-mute">· {PORTION_LABEL[p.portionStyle]}</span>
        </p>
        {!isMine && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold text-ink-mute">
            <Eye size={12} /> View only
          </span>
        )}
      </div>
      {showCalories || showProtein ? (
        <div className="flex items-center gap-4">
          <Rings
            size={128}
            stroke={11}
            label={[showCalories ? `${fmtNum(eaten)} of ${fmtNum(target)} kcal` : '', showProtein ? `${Math.round(protein)} of ${p.proteinTarget} g protein` : ''].filter(Boolean).join(', ')}
            tracks={[...(showCalories ? [{ value: eaten, max: target, color: 'rgb(var(--ink))' }] : []), ...(showProtein ? [{ value: protein, max: p.proteinTarget, color: 'rgb(var(--clay))' }] : [])]}
          >
            {showCalories ? (
              <span>
                <motion.span key={left} initial={{ opacity: 0.4, y: -3 }} animate={{ opacity: 1, y: 0 }} className="block font-display text-[26px] font-medium leading-none tracking-tight tabular">
                  {fmtNum(Math.abs(left))}
                </motion.span>
                <span className="mt-1 block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-mute">{left >= 0 ? 'kcal to go' : 'over plan'}</span>
              </span>
            ) : (
              <span className="font-display text-[24px] font-medium tabular">{Math.round(protein)} g</span>
            )}
          </Rings>
          <div className="min-w-0 flex-1 space-y-3">
            {showCalories ? (
              <HeroStat dot="bg-ink" label="Calories" testId="metric-kcal" value={fmtNum(eaten)} of={`/ ${fmtNum(target)} kcal`} />
            ) : (
              <PrivateStat label="Calories" />
            )}
            {showProtein ? (
              <HeroStat dot="bg-clay" label="Protein" testId="metric-protein" value={`${Math.round(protein)}`} of={`/ ${p.proteinTarget} g`} sub={protein >= p.proteinMin ? 'In your range' : `${Math.max(0, Math.round(p.proteinMin - protein))} g to your ${p.proteinMin} g`} />
            ) : (
              <PrivateStat label="Protein" />
            )}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">Meals</p>
              <div className="mt-1 flex items-center gap-1" aria-label={`${view.mealsDone} of 4 meals done`}>
                {view.slots.map((sl) => (
                  <span key={sl.slot} className={cn('h-1.5 flex-1 rounded-full', sl.done ? SLOT_META[sl.slot].dot : sl.eatenCount > 0 ? SLOT_META[sl.slot].dot + ' opacity-40' : 'bg-sand')} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-ink-mute">
          <Lock size={14} /> {name} keeps their numbers private.
        </p>
      )}
      {(showCalories && view.target.adjust !== 0) || ramp ? (
        <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-line/60 pt-3">
          {showCalories && view.target.adjust !== 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-clay-soft px-2.5 py-1 text-[12px] font-medium text-clay-deep" data-testid="target-note">
              <Flame size={12} /> {targetNote(view.target)}
            </span>
          )}
          {ramp && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-2.5 py-1 text-[12px] font-medium text-ink-soft">
              <Sparkles size={12} className="text-meal-breakfast" /> {ramp}
            </span>
          )}
        </div>
      ) : null}
    </section>
  )
}

function HeroStat({ dot, label, value, of, sub, testId }: { dot: string; label: string; value: string; of: string; sub?: string; testId?: string }) {
  return (
    <div data-testid={testId}>
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">
        <span className={cn('h-2 w-2 rounded-full', dot)} /> {label}
      </p>
      <p className="mt-0.5 whitespace-nowrap tabular">
        <span className="text-[19px] font-bold tracking-tight">{value}</span> <span className="text-[13px] font-semibold text-ink-mute">{of}</span>
      </p>
      {sub && <p className="truncate text-[11.5px] text-ink-mute">{sub}</p>}
    </div>
  )
}

function PrivateStat({ label }: { label: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-mute">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-mute">
        <Lock size={13} /> Private
      </p>
    </div>
  )
}

const SLOT_ICON: Record<MealSlot, typeof Sun> = { breakfast: Sunrise, lunch: Sun, snack: Cookie, dinner: Moon }

function MealSection({
  sl,
  readOnly,
  now,
  pulseId,
  onTick,
  onEdit,
  onEditExtra,
  onAdd,
  onPhoto,
  foodsName,
  db,
}: {
  sl: SlotView
  readOnly: boolean
  now?: boolean
  pulseId?: string
  onTick: (r: PlannedRow) => void
  onEdit: (r: PlannedRow) => void
  onEditExtra: (l: FoodLog) => void
  onAdd: () => void
  onPhoto?: (photos: File[]) => void
  foodsName: (id: string) => string
  db: ReturnType<typeof useSession>['db']
}) {
  const meta = SLOT_META[sl.slot]
  const Icon = SLOT_ICON[sl.slot]
  const photos = [...new Set([...sl.planned.map((r) => r.log?.photoId), ...sl.extras.map((l) => l.photoId)].filter(Boolean))].map((id) => getPhoto(id)).filter(Boolean) as string[]
  const kcal = [...sl.planned.map((r) => r.log), ...sl.extras].reduce((sum, l) => sum + (l && l.status !== 'skipped' ? l.nutrients.kcal : 0), 0)
  return (
    <section aria-label={meta.label} data-testid={`slot-${sl.slot}`} className={cn('overflow-hidden rounded-[24px] border bg-card shadow-soft transition-colors', now && !sl.done ? 'border-ink/25' : 'border-line/80')}>
      <div className="flex items-center gap-3 px-3.5 pb-2 pt-3">
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-2xl', meta.soft, meta.text)}>
          <Icon size={19} strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold leading-tight tracking-tight">
            {meta.label}
            {now && !sl.done && <span className="rounded-full bg-ink px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-paper">Now</span>}
          </h3>
          <p className="text-[12px] text-ink-mute tabular">
            {meta.time}
            {kcal > 0 && ` · ${fmtNum(kcal)} kcal`}
          </p>
        </div>
        <AnimatePresence initial={false} mode="popLayout">
          {sl.done ? (
            <motion.span
              key="done"
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold', meta.soft, meta.text)}
            >
              <Check size={12} strokeWidth={3} /> Done
            </motion.span>
          ) : (
            <motion.span key="count" className="text-[12px] font-semibold text-ink-mute tabular">
              {sl.markedCount}/{sl.requiredCount}
            </motion.span>
          )}
        </AnimatePresence>
        {!readOnly && onPhoto && (
          <label className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-sand text-ink-soft transition hover:text-ink active:scale-95 focus-within:ring-2 focus-within:ring-clay/40" aria-label={`Add a photo of ${meta.label.toLowerCase()}`}>
            <Camera size={16} />
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])]
                e.target.value = ''
                if (files.length) onPhoto(files)
              }}
            />
          </label>
        )}
      </div>
      {photos.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-3.5 pb-2">
          {photos.slice(0, 4).map((url, i) => (
            <img key={i} src={url} alt={`${meta.label} photo ${i + 1}`} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
          ))}
        </div>
      )}
      <ul>
        {sl.planned.map((r) => (
          <ItemRow key={r.item.id} r={r} readOnly={readOnly} pulse={pulseId === r.item.id} onTick={() => onTick(r)} onEdit={() => onEdit(r)} />
        ))}
        {sl.extras.map((l) => (
          <ExtraRow key={l.id} log={l} name={foodsName(l.foodId)} readOnly={readOnly} onEdit={() => onEditExtra(l)} db={db} />
        ))}
        {!readOnly && (
          <li className="border-t border-line/60">
            <button onClick={onAdd} className="flex w-full items-center gap-2 px-4 py-3 text-[13px] font-semibold text-ink-mute transition hover:text-ink">
              <Plus size={15} /> Had something else? Say or type it
            </button>
          </li>
        )}
        {readOnly && sl.planned.length === 0 && sl.extras.length === 0 && <li className="border-t border-line/60 px-4 py-3 text-sm text-ink-mute">Nothing planned</li>}
      </ul>
    </section>
  )
}

const fmtP = (g: number) => (g < 10 ? fmtAmount(Math.round(g * 2) / 2) : `${Math.round(g)}`)

/** The right-hand numbers of a row; tapping them opens the editor. */
function RowNumbers({ kcal, protein, skipped, label, readOnly, onEdit }: { kcal: number; protein: number; skipped?: boolean; label: string; readOnly: boolean; onEdit: () => void }) {
  const body = skipped ? (
    <span className="text-[12px] font-semibold text-ink-mute">Skipped</span>
  ) : (
    <>
      <span className="block text-[14px] font-semibold tabular">
        {fmtNum(kcal)} <span className="text-[11px] font-medium text-ink-mute">kcal</span>
      </span>
      <span className="block text-[11.5px] text-ink-mute tabular">{fmtP(protein)} g protein</span>
    </>
  )
  if (readOnly) return <span className="shrink-0 py-2.5 pl-2 text-right">{body}</span>
  return (
    <button onClick={onEdit} className="shrink-0 rounded-xl py-2.5 pl-2 pr-1 text-right transition hover:bg-sand/60 focus-ring" aria-label={label}>
      {body}
    </button>
  )
}

function ItemRow({ r, readOnly, pulse, onTick, onEdit }: { r: PlannedRow; readOnly: boolean; pulse?: boolean; onTick: () => void; onEdit: () => void }) {
  const status = r.log?.status ?? 'planned'
  const n = r.log ? r.log.nutrients : nutrientsFor(r.food, r.portion.amount, r.portion.unit)
  const plannedQty = fmtQty(r.food, r.portion.amount, r.portion.unit)
  const changed = r.log && (r.log.amount !== r.portion.amount || r.log.unit !== r.portion.unit || r.log.status === 'partial')
  const actualQty = r.log ? fmtQty(r.food, r.log.amount, r.log.unit) : ''
  return (
    <li className={cn('flex items-center gap-1 border-t border-line/60 pl-1.5 pr-2.5', r.optional && !r.log && 'bg-paper/50')}>
      <StatusCheck status={status} onClick={onTick} onLongPress={readOnly ? undefined : onEdit} disabled={readOnly} label={`${r.food.name}: ${status === 'planned' ? 'mark as eaten' : 'mark as not eaten'}`} pulse={pulse && status === 'planned'} />
      <button onClick={readOnly ? undefined : onEdit} disabled={readOnly} className="min-w-0 flex-1 py-2.5 pl-1 text-left disabled:cursor-default">
        <span className={cn('flex flex-wrap items-center gap-x-1.5 text-[15px] font-semibold leading-snug transition-colors', status === 'skipped' && 'text-ink-mute line-through decoration-ink-mute/50', status === 'eaten' && 'text-ink-soft')}>
          {r.food.name}
          {r.optional && <span className="rounded-full bg-sand px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-ink-mute">optional</span>}
          {r.item.alts?.length ? <ArrowLeftRight size={12} className="text-ink-mute" aria-label="has swaps" /> : null}
          {r.disliked && <span className="rounded-full bg-clay-soft px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-clay-deep">not a fave · swap?</span>}
        </span>
        <span className="block truncate text-[13px] text-ink-mute">
          {changed ? (
            <>
              <span className="line-through decoration-ink-mute/40">{plannedQty}</span> → had {r.log!.status === 'partial' ? `${Math.round(r.log!.fraction * 100)}% of ${actualQty}` : actualQty}
            </>
          ) : (
            <>
              {plannedQty}
              {r.portion.hint ? ` · ${r.portion.hint}` : ''}
              {r.portion.range && r.portion.range[0] !== r.portion.range[1] ? ` · aim ${fmtRange(r.food, r.portion.range, r.portion.unit)}` : ''}
            </>
          )}
        </span>
      </button>
      <RowNumbers kcal={n.kcal} protein={n.protein} skipped={status === 'skipped'} label={`Edit ${r.food.name}`} readOnly={readOnly} onEdit={onEdit} />
    </li>
  )
}

function ExtraRow({ log, name, readOnly, onEdit, db }: { log: FoodLog; name: string; readOnly: boolean; onEdit: () => void; db: ReturnType<typeof useSession>['db'] }) {
  const food = allFoods(db)[log.foodId]
  return (
    <li className="flex items-center gap-1 border-t border-line/60 pl-1.5 pr-2.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-clay-soft text-clay-deep">
          <Plus size={14} strokeWidth={3} />
        </span>
      </span>
      <button onClick={readOnly ? undefined : onEdit} disabled={readOnly} className="min-w-0 flex-1 py-2.5 pl-1 text-left">
        <span className="block truncate text-[15px] font-semibold leading-snug">{name}</span>
        <span className="block truncate text-[13px] text-ink-mute">{fmtQty(food, log.amount, log.unit)} · extra</span>
      </button>
      <RowNumbers kcal={log.nutrients.kcal} protein={log.nutrients.protein} label={`Edit ${name}`} readOnly={readOnly} onEdit={onEdit} />
    </li>
  )
}

function CompletionOnly({ view, name, show }: { view: DayView; name: string; show: boolean }) {
  if (!show)
    return (
      <div className="mt-5 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-mute">
        <Lock size={18} className="mx-auto mb-2" />
        {name} hasn’t shared their log. That’s okay — you still share the same plan.
      </div>
    )
  return (
    <div className="mt-5 grid grid-cols-2 gap-2">
      {view.slots.map((sl) => (
        <div key={sl.slot} className="flex items-center gap-3 rounded-2xl border border-line/80 bg-card px-4 py-3">
          <span className={cn('h-2.5 w-2.5 rounded-full', SLOT_META[sl.slot].dot)} />
          <span className="flex-1 text-[14px] font-semibold">{SLOT_META[sl.slot].label}</span>
          {sl.done ? <Check size={16} className="text-ink" strokeWidth={3} /> : <span className="text-[12px] text-ink-mute tabular">{sl.markedCount}/{sl.requiredCount}</span>}
        </div>
      ))}
    </div>
  )
}

function DailySummary({ view, member, isMine }: { view: DayView; member: HouseholdMember; isMine: boolean }) {
  const p = member.profile
  const insights = isMine ? dayInsights(view, p) : []
  const fv = Math.round(view.fv * 2) / 2
  return (
    <section className="mt-6 rounded-[28px] bg-sand/60 p-4" aria-label="Daily summary" data-testid="daily-summary">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-mute">The day in short</h2>
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink-soft tabular">
          <Leaf size={13} className="text-meal-lunch" /> {fmtAmount(fv)} fruit & veg
        </span>
      </div>
      {insights.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {insights.map((ins, i) => (
            <motion.li
              key={ins.text}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-start gap-2.5 rounded-2xl bg-card px-3.5 py-2.5 text-[14px] leading-snug"
            >
              <span className={cn('mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full', ins.tone === 'good' ? 'bg-meal-lunch' : ins.tone === 'nudge' ? 'bg-clay' : 'bg-ink-mute')} />
              {ins.text}
            </motion.li>
          ))}
        </ul>
      )}
      {isMine && (
        <p className="mt-3 px-1 text-[11.5px] leading-relaxed text-ink-mute">
          If you ate everything planned today: ≈ {fmtNum(view.plannedTotals.kcal)} kcal · {Math.round(view.plannedTotals.protein)} g protein. All numbers are estimates.
        </p>
      )}
    </section>
  )
}

function Water({ member, date, glasses }: { member: HouseholdMember; date: ISODate; glasses: number }) {
  const target = member.profile.waterTargetGlasses
  return (
    <div className="flex min-h-[132px] flex-col rounded-3xl border border-line/80 bg-card p-4 shadow-soft">
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-soft">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-water/10 text-water">
            <Droplet size={15} />
          </span>
          Water
        </span>
        <span className="flex gap-1">
          <button onClick={() => setWater(member.userId, date, glasses - 1)} disabled={glasses <= 0} className="grid h-8 w-8 place-items-center rounded-full bg-sand disabled:opacity-30 focus-ring" aria-label="Remove a glass of water">
            <Minus size={14} />
          </button>
          <button onClick={() => setWater(member.userId, date, glasses + 1)} className="grid h-8 w-8 place-items-center rounded-full bg-ink text-paper focus-ring" aria-label="Add a glass of water">
            <Plus size={14} />
          </button>
        </span>
      </span>
      <span className="mt-3 block">
        <span className="flex items-baseline gap-1.5 tabular" aria-live="polite">
          <span className="font-display text-[28px] font-medium leading-none tracking-tight">{glasses}</span>
          <span className="text-[12px] font-semibold text-ink-mute">/ {target} glasses</span>
        </span>
        <span className="mt-2.5 flex gap-[3px]" aria-hidden>
          {Array.from({ length: Math.max(target, glasses) }).map((_, i) => (
            <span key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors duration-300', i < glasses ? 'bg-water-fill' : 'bg-sand')} />
          ))}
        </span>
        <span className="mt-2 block text-[12px] font-semibold text-ink-mute">Optional · just for you</span>
      </span>
    </div>
  )
}

function CoachCard({
  tip,
  memberName,
  partnerName,
  style,
  onDone,
  onInvite,
  onSettings,
}: {
  tip: 'intro' | 'plannedVsEaten' | 'sharing'
  memberName: string
  partnerName?: string
  style: string
  onDone: () => void
  onInvite: () => void
  onSettings: () => void
}) {
  const content = {
    intro: {
      title: `Welcome, ${memberName}`,
      body: partnerName
        ? `This is your plan — the same meals as ${partnerName}, with ${style} sized for your goal.`
        : `This is your plan — home-style meals with ${style} sized for your goal. When your person joins, they’ll see the same meals with their own portions.`,
    },
    plannedVsEaten: {
      title: 'Planned vs eaten',
      body: '○ is planned. Tap the circle once you’ve eaten it ✓. Had less or more? Tap the item to log what you actually had — half a cup, 75%, or skipped.',
    },
    sharing: {
      title: partnerName ? `Sharing with ${partnerName}` : 'Better with two',
      body: partnerName
        ? `You can see each other’s progress. Choose exactly what ${partnerName} sees — full log, calories, protein or just meal completion.`
        : 'Invite your second person so you both tick off the same meals. They’ll set up their own goals.',
    },
  }[tip]
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative mt-3 rounded-2xl bg-ink p-4 pr-10 text-paper shadow-lift" data-testid={`coach-${tip}`}>
      <button onClick={onDone} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-paper/60 hover:text-paper" aria-label="Dismiss">
        <X size={16} />
      </button>
      <p className="font-display text-[19px] leading-tight">{content.title}</p>
      <p className="mt-1.5 text-[14px] leading-relaxed text-paper/75">{content.body}</p>
      {tip === 'plannedVsEaten' && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-paper/80">
          {(['planned', 'eaten', 'partial', 'skipped'] as const).map((st) => (
            <span key={st} className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2 py-0.5 text-ink">
              <MiniStatus s={st} /> {{ planned: 'Planned', eaten: 'Eaten', partial: 'Partly', skipped: 'Skipped' }[st]}
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <Button size="sm" className="bg-paper text-ink hover:bg-paper/90" onClick={onDone}>
          Got it
        </Button>
        {tip === 'sharing' && (
          <Button size="sm" variant="ghost" className="text-paper/80 hover:bg-paper/10 hover:text-paper" onClick={partnerName ? onSettings : onInvite}>
            {partnerName ? 'Sharing settings' : 'Invite now'}
          </Button>
        )}
      </div>
    </motion.div>
  )
}
