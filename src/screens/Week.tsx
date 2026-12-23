import { motion } from 'framer-motion'
import { ArrowLeftRight, ChevronDown, ChevronRight, Cookie, Moon, Plus, RotateCcw, Sun, Sunrise, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CookPanel } from './Kitchen'
import { BudgetPanel, GroceriesPanel } from './Groceries'
import { useDay } from '@/app/DayContext'
import { SLOT_META } from '@/app/meta'
import { AddFoodSheet } from '@/components/AddFoodSheet'
import { Avatar } from '@/components/Avatar'
import { stepFor } from '@/components/LogSheet'
import { useToast } from '@/components/Toast'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Sheet } from '@/components/ui/sheet'
import { Stepper } from '@/components/ui/stepper'
import { addPlanItem, allFoods, mealFor, removePlanItem, resetPlan, updatePlanItem } from '@/data/repository'
import type { DB, Food, HouseholdMember, Meal, MealItem, MealSlot, PortionStyle, Weekday } from '@/data/types'
import { MEAL_SLOTS } from '@/data/types'
import { useSession } from '@/hooks/useSession'
import { WEEKDAY_NAMES, fmtShortDate, fromISO, todayISO, weekDates } from '@/lib/dates'
import { fmtQty } from '@/lib/format'
import { PORTION_LABEL, nutrientsFor, personalItems, portionFor } from '@/lib/nutrition'
import { cn, fmtNum } from '@/lib/utils'

type Section = 'plan' | 'groceries' | 'cook' | 'budget'

export function WeekScreen() {
  const { household, cooks } = useSession()
  const location = useLocation()
  const [section, setSection] = useState<Section>(((location.state as { section?: Section } | null)?.section) ?? 'plan')
  const cook = cooks[0]
  return (
    <div className="px-4">
      <header className="pt-safe">
        <div className="pt-5">
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-mute">{household?.name} · kitchen</p>
          <h1 className="mt-0.5 font-display text-[28px] font-medium tracking-tight">
            {section === 'plan' ? 'Weekly plan' : section === 'groceries' ? 'Groceries' : section === 'budget' ? 'Budget' : cook ? cook.name : 'Your cook'}
          </h1>
        </div>
        <Segmented
          className="mt-4"
          value={section}
          onChange={setSection}
          options={[
            { value: 'plan', label: 'Plan' },
            { value: 'groceries', label: 'Groceries' },
            { value: 'cook', label: 'Cook' },
            { value: 'budget', label: 'Budget' },
          ]}
        />
      </header>
      <div className="mt-5">{section === 'plan' ? <WeekPlan /> : section === 'groceries' ? <GroceriesPanel /> : section === 'budget' ? <BudgetPanel /> : <CookPanel />}</div>
    </div>
  )
}

function WeekPlan() {
  const { db, member, members, nameOf } = useSession()
  const me = member!
  const navigate = useNavigate()
  const { setDate } = useDay()
  const [mode, setMode] = useState<'shared' | 'mine'>('mine')
  const [open, setOpen] = useState<{ day: Weekday; slot: MealSlot } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const toast = useToast()
  const dates = weekDates(todayISO())
  const today = todayISO()
  const [dayIdx, setDayIdx] = useState(() => Math.max(0, dates.indexOf(today)))
  const foods = allFoods(db)
  const day = dayIdx as Weekday
  const d = dates[dayIdx]
  const isToday = d === today
  const dayKcal = MEAL_SLOTS.reduce((sum, slot) => sum + plannedKcal(mealFor(db, me.householdId, day, slot), me, db, d), 0)

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-[14px] text-ink-soft">
          {fmtShortDate(dates[0])} – {fmtShortDate(dates[6])}
          <span className="hidden min-[380px]:inline"> · {members.length > 1 ? 'one menu, two portions' : 'your portions'}</span>
        </p>
        <Segmented
          size="sm"
          className="w-[150px] shrink-0"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'mine', label: 'Mine' },
            { value: 'shared', label: 'Shared' },
          ]}
        />
      </div>

      {/* Day picker */}
      <div className="mt-4 grid grid-cols-7 gap-1 rounded-[22px] bg-sand/70 p-1" role="tablist" aria-label="Day of the week">
        {dates.map((dt, i) => {
          const active = i === dayIdx
          return (
            <button
              key={dt}
              role="tab"
              aria-selected={active}
              onClick={() => setDayIdx(i)}
              className={cn('relative flex h-[54px] flex-col items-center justify-center rounded-[18px] transition-colors focus-ring', active ? 'text-ink' : 'text-ink-soft hover:text-ink')}
              aria-label={`${WEEKDAY_NAMES[i]}${dt === today ? ', today' : ''}`}
            >
              {active && <motion.span layoutId="week-day-pill" className="absolute inset-0 rounded-[18px] bg-card shadow-soft" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className={cn('relative text-[10px] font-bold uppercase tracking-wide', dt === today ? 'text-clay' : 'text-ink-mute')}>{WEEKDAY_NAMES[i].slice(0, 3)}</span>
              <span className="relative text-[16px] font-semibold tabular">{fromISO(dt).getDate()}</span>
            </button>
          )
        })}
      </div>

      <motion.div key={`${dayIdx}${mode}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} data-testid={`week-day-${dayIdx}`}>
        <div className="mt-5 flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[26px] font-medium leading-tight tracking-tight">
              {WEEKDAY_NAMES[dayIdx]}
              {isToday && <span className="rounded-full bg-clay px-2 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wide text-clay-on">Today</span>}
            </h2>
            <p className="text-[13px] text-ink-mute tabular">
              {fmtShortDate(d)}
              {mode === 'mine' && ` · ≈ ${fmtNum(dayKcal)} kcal for you`}
            </p>
          </div>
          <button
            onClick={() => {
              setDate(d)
              navigate('/')
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-sand px-3 text-[13px] font-semibold text-ink-soft transition hover:text-ink focus-ring"
          >
            Open day <ChevronRight size={14} />
          </button>
        </div>

        <div className="mt-3 space-y-3">
          {MEAL_SLOTS.map((slot) => (
            <PlanMealCard key={slot} slot={slot} meal={mealFor(db, me.householdId, day, slot)} mode={mode} member={me} db={db} date={d} onOpen={() => setOpen({ day, slot })} label={`Edit ${WEEKDAY_NAMES[dayIdx]} ${SLOT_META[slot].label}`} />
          ))}
        </div>
      </motion.div>

      {/* The week at a glance: the main dishes, one line a day */}
      <section className="mt-7" aria-label="The week at a glance">
        <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-mute">The week at a glance</h2>
        <ul className="overflow-hidden rounded-[24px] border border-line/80 bg-card shadow-soft">
          {dates.map((dt, i) => {
            const lunch = mainDish(mealFor(db, me.householdId, i as Weekday, 'lunch'), foods)
            const dinner = mainDish(mealFor(db, me.householdId, i as Weekday, 'dinner'), foods)
            return (
              <li key={dt} className="border-t border-line/60 first:border-t-0">
                <button onClick={() => setDayIdx(i)} className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-sand/40', i === dayIdx && 'bg-sand/50')}>
                  <span className={cn('w-9 shrink-0 text-[12px] font-bold uppercase tracking-wide', dt === today ? 'text-clay' : 'text-ink-mute')}>{WEEKDAY_NAMES[i].slice(0, 3)}</span>
                  <span className="min-w-0 flex-1 text-[13.5px] leading-snug">
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-meal-lunch" />
                      <span className="truncate">{lunch}</span>
                    </span>
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-meal-dinner" />
                      <span className="truncate text-ink-soft">{dinner}</span>
                    </span>
                  </span>
                  <ChevronRight size={15} className="shrink-0 text-ink-mute" />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="mt-6 flex justify-center">
        <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
          <RotateCcw size={14} /> Reset to the original plan
        </Button>
      </div>

      {open && (
        <MealPlanSheet
          meal={mealFor(db, me.householdId, open.day, open.slot)}
          title={`${WEEKDAY_NAMES[open.day]} · ${SLOT_META[open.slot].label}`}
          onClose={() => setOpen(null)}
          members={members}
          nameOf={nameOf}
          foods={foods}
          me={me}
        />
      )}

      <Sheet
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset the weekly plan?"
        description="This restores the original 7-day rotation for everyone in the household. Your food logs stay as they are."
        footer={
          <div className="flex gap-2">
            <Button variant="outline" size="lg" block onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              size="lg"
              block
              onClick={() => {
                resetPlan(me.householdId)
                setConfirmReset(false)
                toast({ text: 'Plan reset to the original rotation' })
              }}
            >
              Reset plan
            </Button>
          </div>
        }
      >
        <span />
      </Sheet>
    </div>
  )
}

const SLOT_ICON: Record<MealSlot, typeof Sun> = { breakfast: Sunrise, lunch: Sun, snack: Cookie, dinner: Moon }

/** The dish that makes the meal, e.g. "Aloo + beans · with rice": staples (rice, chapati) go last. */
function mainDish(meal: Meal | undefined, foods: Record<string, Food>): string {
  const items = (meal?.items ?? []).filter((it) => !it.onlyFor && !it.optional).map((it) => foods[it.foodId]).filter(Boolean)
  if (!items.length) return 'Nothing planned'
  const staple = (f: Food) => f.tags?.includes('staple')
  const mains = items.filter((f) => !staple(f)).slice(0, 2).map((f) => f.name)
  const base = items.find(staple)
  const baseName = base ? base.name.replace(/\s*\(.*\)/, '').toLowerCase() : ''
  if (!mains.length) return items.map((f) => f.name).join(' + ')
  return mains.join(' + ') + (base ? ` · with ${baseName}` : '')
}

function plannedKcal(meal: Meal | undefined, member: HouseholdMember, db: DB, date: string): number {
  if (!meal) return 0
  const items = personalItems(meal, member, date, allFoods(db), (id) => db.choices[`${member.userId}|${date}|${id}`]?.altIndex ?? -1)
  return items.filter((r) => !r.optional).reduce((s, r) => s + nutrientsFor(r.food, r.portion.amount, r.portion.unit).kcal, 0)
}

function PlanMealCard({ slot, meal, mode, member, db, date, onOpen, label }: { slot: MealSlot; meal?: Meal; mode: 'shared' | 'mine'; member: HouseholdMember; db: DB; date: string; onOpen: () => void; label: string }) {
  const meta = SLOT_META[slot]
  const Icon = SLOT_ICON[slot]
  const foods = allFoods(db)
  let rows: { key: string; name: string; qty?: string; muted?: boolean; swap?: boolean }[] = []
  if (meal && mode === 'shared') {
    rows = meal.items
      .filter((it) => !it.onlyFor)
      .map((it) => ({ key: it.id, name: [it.foodId, ...(it.alts?.map((a) => a.foodId) ?? [])].map((id) => foods[id]?.name ?? id).join(' or '), qty: it.optional ? 'optional' : undefined, muted: it.optional }))
    const addOns = meal.items.filter((it) => it.onlyFor).length
    if (addOns) rows.push({ key: 'addons', name: `+${addOns} personal add-on${addOns > 1 ? 's' : ''}`, muted: true })
  } else if (meal) {
    rows = personalItems(meal, member, date, foods, (id) => db.choices[`${member.userId}|${date}|${id}`]?.altIndex ?? -1).map((r) => ({
      key: r.item.id,
      name: r.food.name,
      qty: fmtQty(r.food, r.portion.amount, r.portion.unit),
      muted: r.optional,
      swap: !!r.item.alts?.length,
    }))
  }
  const kcal = mode === 'mine' ? plannedKcal(meal, member, db, date) : 0
  return (
    <button onClick={onOpen} aria-label={label} className="block w-full overflow-hidden rounded-[24px] border border-line/80 bg-card text-left shadow-soft transition hover:border-ink/20 active:scale-[0.995] focus-ring">
      <span className="flex items-center gap-3 px-3.5 pb-1.5 pt-3">
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-2xl', meta.soft, meta.text)}>
          <Icon size={17} strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-tight">{meta.label}</span>
          <span className="block text-[12px] text-ink-mute tabular">
            {meta.time}
            {kcal > 0 && ` · ≈ ${fmtNum(kcal)} kcal`}
          </span>
        </span>
        <span className="text-[12px] font-semibold text-ink-mute">Edit</span>
      </span>
      {rows.length === 0 ? (
        <span className="block px-4 pb-3.5 pt-1 text-[14px] text-ink-mute">Nothing planned — tap to add</span>
      ) : (
        <span className="block px-4 pb-3 pt-0.5">
          {rows.map((r) => (
            <span key={r.key} className={cn('flex items-baseline justify-between gap-3 py-1 text-[14px] leading-snug', r.muted && 'text-ink-mute')}>
              <span className="min-w-0">
                {r.name}
                {r.swap && <ArrowLeftRight size={11} className="ml-1 inline text-ink-mute" aria-label="has swaps" />}
              </span>
              {r.qty && <span className="shrink-0 text-[12.5px] text-ink-mute tabular">{r.qty}</span>}
            </span>
          ))}
        </span>
      )}
    </button>
  )
}

const STYLE_ORDER: PortionStyle[] = ['lighter', 'standard', 'hearty']

function MealPlanSheet({
  meal,
  title,
  onClose,
  members,
  nameOf,
  foods,
  me,
}: {
  meal?: Meal
  title: string
  onClose: () => void
  members: HouseholdMember[]
  nameOf: (id: string) => string
  foods: Record<string, Food>
  me: HouseholdMember
}) {
  const [open, setOpen] = useState(true)
  const [adding, setAdding] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const toast = useToast()
  const close = () => {
    setOpen(false)
    setTimeout(onClose, 250)
  }
  const styles = useMemo(() => {
    const s = new Set(members.map((m) => m.profile.portionStyle))
    return STYLE_ORDER.filter((x) => s.has(x))
  }, [members])

  if (!meal) return null

  return (
    <>
      <Sheet open={open && !adding} onOpenChange={(o) => !o && close()} title={title} description="Shared by the whole household. Portions adjust to each person.">
        <ul className="space-y-2">
          {meal.items.map((it) => (
            <PlanItemRow
              key={it.id}
              item={it}
              meal={meal}
              foods={foods}
              members={members}
              nameOf={nameOf}
              styles={styles}
              expanded={expanded === it.id}
              onToggle={() => setExpanded(expanded === it.id ? null : it.id)}
              onRemove={() => {
                removePlanItem(meal.id, it.id)
                toast({
                  text: `Removed ${foods[it.foodId]?.name ?? 'item'} from the plan`,
                  action: { label: 'Undo', onClick: () => addPlanItem(meal.id, { foodId: it.foodId, lighter: it.lighter, hearty: it.hearty, standard: it.standard }, { alts: it.alts, optional: it.optional, onlyFor: it.onlyFor }) },
                })
              }}
            />
          ))}
        </ul>
        {meal.items.length === 0 && <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-mute">No items yet.</p>}
        <Button variant="outline" block className="mt-4" onClick={() => setAdding(true)}>
          <Plus size={16} /> Add a dish to this meal
        </Button>
        <p className="mt-3 text-center text-[12px] text-ink-mute">Changes apply to every week, for everyone.</p>
      </Sheet>
      <AddFoodSheet
        open={adding}
        onOpenChange={(o) => !o && setAdding(false)}
        member={me}
        showSlot={false}
        title="Add to plan"
        confirmLabel="Add to plan"
        onAdd={({ food, amount, unit }) => {
          const st = stepFor(unit)
          const hearty = Math.max(st, Math.round((amount * 1.25) / st) * st)
          addPlanItem(meal.id, { foodId: food.id, lighter: { amount, unit }, hearty: { amount: hearty, unit } })
          toast({ text: `Added ${food.name} to the plan` })
          setAdding(false)
        }}
      />
    </>
  )
}

function PlanItemRow({
  item,
  meal,
  foods,
  members,
  nameOf,
  styles,
  expanded,
  onToggle,
  onRemove,
}: {
  item: MealItem
  meal: Meal
  foods: Record<string, Food>
  members: HouseholdMember[]
  nameOf: (id: string) => string
  styles: PortionStyle[]
  expanded: boolean
  onToggle: () => void
  onRemove: () => void
}) {
  const food = foods[item.foodId]
  if (!food) return null
  const altNames = item.alts?.map((a) => foods[a.foodId]?.name).filter(Boolean)
  const visibleTo = members.filter((m) => !item.onlyFor || m.profile.portionStyle === item.onlyFor)
  return (
    <li className="rounded-2xl border border-line bg-card">
      <button onClick={onToggle} className="flex w-full items-start gap-3 p-3.5 text-left" aria-expanded={expanded}>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">
            {food.name}
            {item.optional && <span className="ml-1.5 text-[12px] font-medium text-ink-mute">optional</span>}
          </span>
          {altNames?.length ? <span className="block text-[12px] text-ink-mute">or {altNames.join(' or ')}</span> : null}
          {item.onlyFor && <span className="block text-[12px] text-clay-deep">Personal add-on · {PORTION_LABEL[item.onlyFor].toLowerCase()}</span>}
          <span className="mt-2 flex flex-wrap gap-1.5">
            {visibleTo.map((m) => {
              const p = portionFor(item, m.profile.portionStyle)
              const f = foods[p.foodId ?? item.foodId] ?? food
              return (
                <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-sand py-0.5 pl-0.5 pr-2.5 text-[12px] font-semibold text-ink-soft">
                  <Avatar name={nameOf(m.userId)} hue={m.hue} size={20} />
                  {fmtQty(f, p.amount, p.unit ?? f.defaultUnit)}
                  {f.id !== food.id ? ` ${f.name.toLowerCase()}` : ''}
                </span>
              )
            })}
          </span>
        </span>
        <ChevronDown size={18} className={cn('mt-1 shrink-0 text-ink-mute transition-transform', expanded && 'rotate-180')} />
      </button>
      {expanded && (
        <div className="space-y-3 border-t border-line/70 p-3.5">
          {styles.map((style) => {
            const key = style
            const p = portionFor(item, style)
            const unit = p.unit ?? food.defaultUnit
            const who = members.filter((m) => m.profile.portionStyle === style).map((m) => nameOf(m.userId))
            return (
              <div key={key}>
                <p className="mb-1.5 text-[12px] font-semibold text-ink-soft">
                  {PORTION_LABEL[style]} <span className="font-medium text-ink-mute">· {who.join(', ')}</span>
                </p>
                <Stepper
                  value={p.amount}
                  step={stepFor(unit)}
                  min={stepFor(unit)}
                  max={unit === 'g' || unit === 'ml' ? 1000 : 10}
                  format={(v) => fmtQty(food, v, unit)}
                  label={`${PORTION_LABEL[style]} portion`}
                  onChange={(v) => {
                    const portion = { ...p, amount: v, unit, range: undefined }
                    updatePlanItem(meal.id, item.id, style === 'standard' ? { standard: portion } : { [style]: portion })
                  }}
                />
              </div>
            )
          })}
          <p className="text-[12px] text-ink-mute">≈ {fmtNum(nutrientsFor(food, food.defaultAmount, food.defaultUnit).kcal)} kcal per {fmtQty(food, food.defaultAmount, food.defaultUnit)}</p>
          <Button variant="danger" size="sm" onClick={onRemove}>
            <Trash2 size={14} /> Remove from plan
          </Button>
        </div>
      )}
    </li>
  )
}

