import { BookOpenTextIcon, ChefHatIcon, SpeakerHighIcon, YoutubeLogoIcon } from '@phosphor-icons/react'
import { CalendarOff, Copy, MessageCircle, Moon, Plus, Square, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SLOT_META } from '@/app/meta'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Field, Input } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { addCookLeave, leavesOf, removeCookLeave } from '@/data/repository'
import type { Cook, CookLanguage, CookVisit, DB, ISODate, MealSlot, Weekday } from '@/data/types'
import { MEAL_SLOTS } from '@/data/types'
import { WEEKDAY_SHORT, addDays, fmtShortDate, relativeDayLabel, todayISO, weekdayOf } from '@/lib/dates'
import {
  SLOT_EN,
  SLOT_HI,
  dayLabel,
  dishName,
  dishIngredients,
  dishKey,
  dishSpeech,
  ingredientText,
  fmtTime,
  qtyText,
  recipeFor,
  recipeSpeech,
  soakText,
  type CookDay,
  type CookDish,
  usesLine,
  videoUrl,
  visitLabel,
  visitSpeech,
  whatsappUrl,
} from '@/lib/kitchen'
import { useSpeech, type SpeechPart } from '@/lib/speech'
import { IconTile, MEAL_ICON } from './icons'
import { cn } from '@/lib/utils'
import { copyText } from '@/screens/Invite'
import { useToast } from './Toast'

/* ——————————— The cook's menu for one day ——————————— */

/**
 * Made to be followed without reading: a picture and one big number per dish
 * (the total for the whole house, never who eats what), a listen button that
 * reads it in simple sentences, a step-by-step recipe and a video one tap away.
 */
export function CookDayView({ day, lang }: { day: CookDay; lang: CookLanguage }) {
  const hi = lang === 'hi'
  const sp = useSpeech()
  const [recipe, setRecipe] = useState<CookDish | null>(null)

  if (day.off) {
    return (
      <div className="rounded-3xl border border-dashed border-line px-5 py-8 text-center" data-testid="cook-off">
        <CalendarOff className="mx-auto text-ink-mute" size={26} />
        <p className="mt-3 text-[20px] font-semibold">{hi ? 'आज छुट्टी है' : 'Day off'}</p>
        <p className="mt-1 text-[15px] text-ink-soft">
          {day.off.reason === 'weekly' ? (hi ? 'यह आपकी साप्ताहिक छुट्टी है।' : 'Regular weekly day off.') : day.off.note ?? (hi ? 'छुट्टी दर्ज है।' : 'Marked as not coming.')}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="cook-menu">
      {sp.supported && <VoiceBar sp={sp} lang={lang} />}
      {day.visits.map((v, vi) => (
        <section key={vi} className="overflow-hidden rounded-[22px] bg-card shadow-soft">
          <header className="flex items-center gap-3 px-4 pb-3 pt-4">
            <IconTile icon={ChefHatIcon} tone="bg-clay" size={44} />
            <div className="min-w-0 flex-1">
              <h3 className="text-[23px] font-bold leading-tight tracking-tight">{visitLabel(v, lang)}</h3>
              <p className="text-[15px] font-semibold text-ink-soft tabular">{fmtTime(v.time)}</p>
            </div>
            <ListenButton sp={sp} id={`v${vi}`} parts={visitSpeech(v, day, lang, vi)} lang={lang} big label={hi ? 'सब सुनें' : 'Listen'} />
          </header>
          {v.slots.every((s) => !s.dishes.length && !s.ready.length) && <p className="px-5 pb-4 text-ink-mute">{hi ? 'कुछ नहीं' : 'Nothing planned'}</p>}
          {v.slots.map((s) =>
            !s.dishes.length && !s.ready.length ? null : (
              <div key={s.slot} className="border-t border-line/60 px-4 py-3.5">
                <p className={cn('mb-3 flex items-center gap-2 text-[16px] font-bold', SLOT_META[s.slot].text)}>
                  <IconTile icon={MEAL_ICON[s.slot]} tone={SLOT_META[s.slot].dot} size={26} />
                  {hi ? SLOT_HI[s.slot] : SLOT_EN[s.slot]}
                  {s.time && <span className="text-[14px] font-semibold text-ink-mute">· {hi ? 'खाने का समय' : 'eat at'} {fmtTime(s.time)}</span>}
                </p>
                {s.dishes.length === 0 && <p className="text-[16px] text-ink-soft">{hi ? 'कुछ पकाना नहीं है' : 'Nothing to cook'}</p>}
                <ul className="space-y-2.5">
                  {s.dishes.map((d) => {
                    const key = dishKey(vi, s.slot, d.id)
                    const reading = sp.partKey === key
                    const note = [usesLine(d, lang), hi ? d.noteHi : d.note].filter(Boolean).join(' · ')
                    return (
                      <li key={d.id} className={cn('-mx-2 flex gap-3 rounded-2xl px-2 py-2 transition-colors', reading && 'bg-clay-soft')} data-testid="cook-dish">
                        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sand text-[30px] leading-none" aria-hidden>
                          {d.emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className={cn('text-[19px] font-semibold leading-snug', d.optional && 'text-ink-soft')}>{dishName(d, lang)}</span>
                            <span className="shrink-0 text-[22px] font-bold tabular">{qtyText(d.total, d.unit, lang)}</span>
                          </div>
                          {d.optional && <p className="text-[13px] font-medium text-ink-mute">{hi ? 'अगर कोई माँगे' : 'only if asked'}</p>}
                          {note && <p className="text-[14px] text-ink-soft">{note}</p>}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <ListenButton sp={sp} id={key} parts={dishSpeech(d, lang, key)} lang={lang} />
                            {recipeFor(d.id) && (
                              <button
                                onClick={() => {
                                  sp.stop()
                                  setRecipe(d)
                                }}
                                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sand px-3.5 text-[14px] font-semibold text-ink transition active:scale-95 focus-ring"
                                aria-label={`${hi ? 'विधि' : 'Recipe'}: ${dishName(d, lang)}`}
                              >
                                <BookOpenTextIcon size={17} weight="fill" className="text-meal-dinner" /> {hi ? 'विधि' : 'Recipe'}
                              </button>
                            )}
                            <a
                              href={videoUrl(d, lang)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sand px-3.5 text-[14px] font-semibold text-ink transition active:scale-95 focus-ring"
                              aria-label={`${hi ? 'वीडियो देखें' : 'Watch how to make'} ${dishName(d, lang)}`}
                            >
                              <YoutubeLogoIcon size={17} weight="fill" className="text-danger" /> {hi ? 'वीडियो' : 'Video'}
                            </a>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
                {s.ready.length > 0 && (
                  <p className="mt-3 text-[15px] text-ink-soft">
                    {hi ? 'साथ में दें' : 'Also serve'}: {s.ready.map((f) => dishName(f, lang)).join(', ')}
                  </p>
                )}
              </div>
            ),
          )}
        </section>
      ))}
      {day.soak.length > 0 && (
        <div className="flex items-center gap-3 rounded-[20px] bg-clay-soft px-4 py-3.5 text-clay-deep">
          <Moon size={22} className="shrink-0" />
          <p className="flex-1 text-[16px] font-semibold leading-snug">{soakText(day, lang)}</p>
          <ListenButton sp={sp} id="soak" parts={soakText(day, lang)} lang={lang} />
        </div>
      )}
      <RecipeSheet dish={recipe} lang={lang} sp={sp} onClose={() => setRecipe(null)} />
    </div>
  )
}

type Speech = ReturnType<typeof useSpeech>

function ListenButton({ sp, id, parts, lang, big, label }: { sp: Speech; id: string; parts: string | SpeechPart[]; lang: CookLanguage; big?: boolean; label?: string }) {
  if (!sp.supported) return null
  const hi = lang === 'hi'
  const on = sp.speaking === id
  return (
    <button
      onClick={() => sp.speak(id, parts, lang)}
      aria-label={label ?? (hi ? 'सुनें' : 'Listen')}
      aria-pressed={on}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-semibold transition active:scale-95 focus-ring',
        big ? 'h-12 px-4 text-[15px]' : 'h-10 px-3.5 text-[14px]',
        on ? 'bg-clay text-clay-on' : big ? 'bg-clay-soft text-clay-deep' : 'bg-sand text-ink',
      )}
    >
      {on ? <Square size={big ? 15 : 14} fill="currentColor" /> : <SpeakerHighIcon size={big ? 20 : 17} weight="fill" className={big ? '' : 'text-clay'} />}
      {on ? (hi ? 'रोकें' : 'Stop') : label ?? (hi ? 'सुनें' : 'Listen')}
    </button>
  )
}

/** Speed of the voice, and a hint when the phone has no Hindi voice installed. */
function VoiceBar({ sp, lang }: { sp: Speech; lang: CookLanguage }) {
  const hi = lang === 'hi'
  return (
    <div className="rounded-[20px] bg-card px-4 py-3 shadow-soft">
      <div className="flex items-center gap-3">
        <SpeakerHighIcon size={20} weight="fill" className="shrink-0 text-clay" />
        <span className="flex-1 text-[15px] font-semibold">{hi ? 'आवाज़ की रफ़्तार' : 'Voice speed'}</span>
        <div className="flex rounded-full bg-sand p-1" role="radiogroup" aria-label={hi ? 'आवाज़ की रफ़्तार' : 'Voice speed'}>
          {(['slow', 'normal'] as const).map((r) => (
            <button
              key={r}
              role="radio"
              aria-checked={sp.rate === r}
              onClick={() => sp.setRate(r)}
              className={cn('h-9 rounded-full px-3.5 text-[14px] font-semibold transition', sp.rate === r ? 'bg-card text-ink shadow-soft' : 'text-ink-mute')}
            >
              {r === 'slow' ? (hi ? 'धीरे' : 'Slow') : hi ? 'सामान्य' : 'Normal'}
            </button>
          ))}
        </div>
      </div>
      {sp.missingVoice(lang) && (
        <p className="mt-2 text-[13px] leading-snug text-ink-mute">
          {hi
            ? 'इस फ़ोन में हिंदी आवाज़ नहीं मिली। Settings → Accessibility (या General management) → Text-to-speech में हिंदी आवाज़ डाउनलोड करें।'
            : 'No Indian English voice on this phone. Add one in Settings → Accessibility → Text-to-speech (Android) or Spoken Content → Voices (iPhone).'}
        </p>
      )}
    </div>
  )
}

/** Step-by-step recipe, sized for the whole house, read aloud one step at a time. */
function RecipeSheet({ dish, lang, sp, onClose }: { dish: CookDish | null; lang: CookLanguage; sp: Speech; onClose: () => void }) {
  const hi = lang === 'hi'
  const r = dish ? recipeFor(dish.id) : undefined
  const steps = r ? (hi ? r.hi : r.en) : []
  const ing = dish ? dishIngredients(dish) : []
  const id = dish ? `recipe-${dish.id}` : 'recipe'
  return (
    <Sheet
      open={!!dish}
      onOpenChange={(o) => {
        if (!o) {
          sp.stop()
          onClose()
        }
      }}
      title={dish ? `${dish.emoji} ${dishName(dish, lang)}` : ''}
      description={dish ? `${hi ? 'पूरे घर के लिए' : 'For the whole house'}: ${qtyText(dish.total, dish.unit, lang)}` : undefined}
      footer={
        dish && (
          <div className="flex gap-2">
            {sp.supported && (
              <Button size="lg" block onClick={() => sp.speak(id, recipeSpeech(dish, lang), lang)}>
                {sp.speaking === id ? <Square size={15} fill="currentColor" /> : <SpeakerHighIcon size={20} weight="fill" />}
                {sp.speaking === id ? (hi ? 'रोकें' : 'Stop') : hi ? 'विधि सुनें' : 'Listen to the steps'}
              </Button>
            )}
            <a
              href={videoUrl(dish, lang)}
              target="_blank"
              rel="noreferrer"
              className={cn('inline-flex h-12 items-center justify-center gap-1.5 rounded-full bg-sand px-5 text-[15px] font-semibold text-ink focus-ring', !sp.supported && 'flex-1')}
            >
              <YoutubeLogoIcon size={19} weight="fill" className="text-danger" /> {hi ? 'वीडियो' : 'Video'}
            </a>
          </div>
        )
      }
    >
      {dish && (
        <div className="space-y-4 pb-2" data-testid="recipe-sheet">
          {ing.length > 0 && (
            <div>
              <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-mute">{hi ? 'सामान (लगभग)' : 'You need (about)'}</p>
              <div className="flex flex-wrap gap-1.5">
                {ing.map((i) => (
                  <span key={i[0]} className="rounded-full bg-card px-3 py-1.5 text-[15px] font-semibold shadow-soft">
                    {ingredientText(i, lang)}
                  </span>
                ))}
              </div>
            </div>
          )}
          <ol className="space-y-2">
            {steps.map((t, i) => {
              const on = sp.speaking === id && sp.partKey === `step-${i}`
              return (
                <li key={i}>
                  <button
                    onClick={() => sp.speak(`${id}-s${i}`, t, lang)}
                    className={cn('flex w-full gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors', on || sp.speaking === `${id}-s${i}` ? 'bg-clay-soft' : 'bg-card')}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-clay text-[15px] font-bold text-clay-on tabular">{i + 1}</span>
                    <span className="flex-1 text-[17px] leading-snug">{t}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          {sp.supported && <p className="text-center text-[13px] text-ink-mute">{hi ? 'किसी भी स्टेप को दबाकर उसे दोबारा सुनें' : 'Tap any step to hear it again'}</p>}
        </div>
      )}
    </Sheet>
  )
}

/* ——————————— Timings editor ——————————— */

export type VisitDraft = Omit<CookVisit, 'id'> & { id?: string }

export const VISIT_PRESETS: { label: string; visits: VisitDraft[] }[] = [
  {
    label: 'Morning & evening',
    visits: [
      { label: 'Morning', time: '07:45', slots: ['breakfast', 'lunch'] },
      { label: 'Evening', time: '18:30', slots: ['snack', 'dinner'] },
    ],
  },
  { label: 'Once, in the morning', visits: [{ label: 'Morning', time: '09:00', slots: ['breakfast', 'lunch', 'snack', 'dinner'] }] },
  { label: 'Only evenings', visits: [{ label: 'Evening', time: '18:30', slots: ['dinner'] }] },
]

export function VisitsEditor({ visits, onChange, lang = 'en' }: { visits: VisitDraft[]; onChange: (v: VisitDraft[]) => void; lang?: CookLanguage }) {
  const hi = lang === 'hi'
  const set = (i: number, patch: Partial<VisitDraft>) => onChange(visits.map((v, j) => (j === i ? { ...v, ...patch } : v)))
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {VISIT_PRESETS.map((p) => (
          <Chip key={p.label} active={JSON.stringify(p.visits.map(({ label, time, slots }) => ({ label, time, slots }))) === JSON.stringify(visits.map(({ label, time, slots }) => ({ label, time, slots })))} onClick={() => onChange(p.visits.map((v) => ({ ...v, slots: [...v.slots] })))}>
            {p.label}
          </Chip>
        ))}
      </div>
      {visits.map((v, i) => (
        <div key={i} className="rounded-2xl border border-line bg-card p-3.5">
          <div className="flex items-center gap-2">
            <Input aria-label={hi ? 'नाम' : 'Visit name'} value={v.label} onChange={(e) => set(i, { label: e.target.value })} className="h-11 min-w-0 flex-1" />
            <Input aria-label={hi ? 'समय' : 'Arrives at'} type="time" value={v.time} onChange={(e) => set(i, { time: e.target.value || v.time })} className="h-11 w-[142px] shrink-0 px-3 tabular" />
            {visits.length > 1 && (
              <button onClick={() => onChange(visits.filter((_, j) => j !== i))} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-mute hover:bg-sand" aria-label="Remove visit">
                <X size={16} />
              </button>
            )}
          </div>
          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-ink-soft">{hi ? 'कौन सा खाना बनाती हैं' : 'Cooks'}</p>
          <div className="flex flex-wrap gap-1.5">
            {MEAL_SLOTS.map((slot) => (
              <Chip
                key={slot}
                active={v.slots.includes(slot)}
                onClick={() => set(i, { slots: v.slots.includes(slot) ? v.slots.filter((x) => x !== slot) : MEAL_SLOTS.filter((x) => x === slot || v.slots.includes(x)) })}
                className="h-8 px-3"
              >
                {hi ? SLOT_HI[slot] : SLOT_EN[slot]}
              </Chip>
            ))}
          </div>
        </div>
      ))}
      {visits.length < 3 && (
        <Button variant="ghost" size="sm" onClick={() => onChange([...visits, { label: 'Afternoon', time: '13:00', slots: [] as MealSlot[] }])}>
          <Plus size={15} /> {hi ? 'एक और समय' : 'Add another visit'}
        </Button>
      )}
    </div>
  )
}

export function WeeklyOffPicker({ value, onChange }: { value: Weekday[]; onChange: (v: Weekday[]) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1">
      {WEEKDAY_SHORT.map((d, i) => {
        const on = value.includes(i as Weekday)
        return (
          <button
            key={d}
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== i) : ([...value, i] as Weekday[]).sort())}
            className={cn('h-10 rounded-xl text-[13px] font-semibold transition focus-ring', on ? 'bg-ink text-paper' : 'bg-sand text-ink-soft')}
          >
            {d.slice(0, 2)}
          </button>
        )
      })}
    </div>
  )
}

/* ——————————— Leave ——————————— */

export function LeaveSheet({ open, onClose, db, cook, byUserId, lang = 'en' }: { open: boolean; onClose: () => void; db: DB; cook: Cook; byUserId: string; lang?: CookLanguage }) {
  const hi = lang === 'hi'
  const today = todayISO()
  const [dates, setDates] = useState<ISODate[]>([])
  const [custom, setCustom] = useState('')
  const [note, setNote] = useState('')
  const toast = useToast()
  useEffect(() => {
    if (open) {
      setDates([])
      setNote('')
      setCustom('')
    }
  }, [open])
  const toggle = (d: ISODate) => setDates((xs) => (xs.includes(d) ? xs.filter((x) => x !== d) : [...xs, d].sort()))
  const quick = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n))
  const upcoming = leavesOf(db, cook.id).filter((l) => l.date >= today)
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={hi ? 'छुट्टी बताएँ' : `When is ${cook.name} not coming?`}
      description={hi ? 'जिन दिनों आप नहीं आएँगी, उन्हें चुनें।' : 'Pick the days. The family sees it on their home screen.'}
      footer={
        <Button
          size="lg"
          block
          disabled={dates.length === 0}
          onClick={() => {
            addCookLeave(cook.id, dates, byUserId, note)
            toast({ text: hi ? 'छुट्टी दर्ज हो गई' : `Saved — ${dates.length} day${dates.length > 1 ? 's' : ''} off` })
            onClose()
          }}
        >
          {hi ? 'सेव करें' : 'Save'}
        </Button>
      }
    >
      <div className="space-y-5 pb-2">
        <div className="grid grid-cols-4 gap-1.5">
          {quick.map((d, i) => {
            const on = dates.includes(d)
            const already = upcoming.some((l) => l.date === d)
            return (
              <button
                key={d}
                disabled={already}
                onClick={() => toggle(d)}
                aria-pressed={on}
                className={cn(
                  'flex h-16 flex-col items-center justify-center rounded-2xl text-center transition focus-ring disabled:opacity-40',
                  on ? 'bg-ink text-paper' : 'bg-sand text-ink',
                )}
              >
                <span className="text-[14px] font-semibold">{i === 0 ? (hi ? 'आज' : 'Today') : i === 1 ? (hi ? 'कल' : 'Tomorrow') : WEEKDAY_SHORT[weekdayOf(d)]}</span>
                <span className={cn('text-[12px]', on ? 'text-paper/70' : 'text-ink-mute')}>{fmtShortDate(d)}</span>
              </button>
            )
          })}
        </div>
        <Field label={hi ? 'कोई और तारीख' : 'Another date'}>
          <div className="flex gap-2">
            <Input type="date" min={today} value={custom} onChange={(e) => setCustom(e.target.value)} />
            <Button variant="secondary" className="h-12" disabled={!custom} onClick={() => custom && (toggle(custom), setCustom(''))}>
              {hi ? 'जोड़ें' : 'Add'}
            </Button>
          </div>
        </Field>
        {dates.some((d) => !quick.includes(d)) && (
          <div className="flex flex-wrap gap-1.5">
            {dates.filter((d) => !quick.includes(d)).map((d) => (
              <Chip key={d} active onClick={() => toggle(d)}>
                {fmtShortDate(d)} <X size={13} />
              </Chip>
            ))}
          </div>
        )}
        <Field label={hi ? 'वजह (ज़रूरी नहीं)' : 'Note (optional)'}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={hi ? 'जैसे: गाँव जा रही हूँ' : 'e.g. going to the village'} />
        </Field>
      </div>
    </Sheet>
  )
}

export function LeaveList({ db, cook, lang = 'en', canEdit = true, compact }: { db: DB; cook: Pick<Cook, 'id' | 'weeklyOff'>; lang?: CookLanguage; canEdit?: boolean; compact?: boolean }) {
  const hi = lang === 'hi'
  const today = todayISO()
  const upcoming = leavesOf(db, cook.id).filter((l) => l.date >= today)
  const weekly = cook.weeklyOff.map((d) => WEEKDAY_SHORT[d]).join(', ')
  if (compact && upcoming.length === 0) return null
  return (
    <div data-testid="leave-list">
      {weekly && (
        <p className="mb-2 text-[14px] text-ink-soft">
          {hi ? 'साप्ताहिक छुट्टी' : 'Weekly off'}: <b>{weekly}</b>
        </p>
      )}
      {upcoming.length === 0 ? (
        <p className="text-[14px] text-ink-mute">{hi ? 'कोई छुट्टी दर्ज नहीं।' : 'No days off coming up.'}</p>
      ) : (
        <ul className="divide-y divide-line/70 overflow-hidden rounded-2xl bg-card">
          {upcoming.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-4 py-3">
              <CalendarOff size={18} className="shrink-0 text-clay" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{hi ? dayLabel(l.date, 'hi') : `${relativeDayLabel(l.date)}, ${fmtShortDate(l.date)}`}</span>
                {l.note && <span className="block truncate text-[13px] text-ink-mute">{l.note}</span>}
              </span>
              {canEdit && (
                <button onClick={() => removeCookLeave(l.id)} className="grid h-9 w-9 place-items-center rounded-full text-ink-mute hover:bg-sand hover:text-ink" aria-label={`Remove day off on ${l.date}`}>
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ——————————— WhatsApp ——————————— */

/** Opens WhatsApp with the message typed in. With a phone it opens that chat; without, WhatsApp asks who to send to (pick the group). */
export function WhatsAppButtons({ text, phone, toLabel, compact }: { text: string; phone?: string; toLabel?: string; compact?: boolean }) {
  const toast = useToast()
  return (
    <div className={cn('flex flex-wrap gap-2', compact && 'flex-nowrap')}>
      {phone && (
        <a
          href={whatsappUrl(text, phone)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 items-center gap-2 rounded-full bg-wa px-4 text-[14px] font-semibold text-white shadow-soft transition active:scale-[0.97] focus-ring"
        >
          <MessageCircle size={17} /> {toLabel ?? 'Send on WhatsApp'}
        </a>
      )}
      <a
        href={whatsappUrl(text)}
        target="_blank"
        rel="noreferrer"
        className={cn(
          'inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition active:scale-[0.97] focus-ring',
          phone ? 'border border-line bg-card text-ink' : 'bg-wa text-white shadow-soft',
        )}
      >
        <MessageCircle size={17} /> {phone ? 'Share to group' : 'Share on WhatsApp'}
      </a>
      <button
        onClick={async () => {
          const ok = await copyText(text)
          toast({ text: ok ? 'Copied — paste it anywhere' : 'Couldn’t copy' })
        }}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-card px-4 text-[14px] font-semibold text-ink transition active:scale-[0.97] focus-ring"
        aria-label="Copy message"
      >
        <Copy size={16} /> {compact ? '' : 'Copy'}
      </button>
    </div>
  )
}
