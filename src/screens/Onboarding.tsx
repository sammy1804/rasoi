import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, ChefHat, ClipboardPaste, Home as HomeIcon, Link2, Sparkles, Users } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DataSheet } from '@/components/AppSheets'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Field, Input, NumberInput } from '@/components/ui/field'
import { Segmented } from '@/components/ui/segmented'
import { Stepper } from '@/components/ui/stepper'
import { Switch } from '@/components/ui/switch'
import { NAINA_PROFILE, SAMRIDHI_PROFILE, buildDemo } from '@/data/demo'
import { getSyncStatus, isLinked, joinRemote, linkHousehold } from '@/sync'
import { DEFAULT_MEAL_TIMES, checkJoin, createCookAccount, createHousehold, joinHousehold, membersOf, switchUser, type CookInput } from '@/data/repository'
import { CookForm, MealTimesEditor, emptyCook } from './Kitchen'
import { SLOT_META, hueOf } from '@/app/meta'
import { IconTile, MEAL_ICON } from '@/components/icons'
import { Rings } from '@/components/Ring'
import type { Activity, CookLanguage, Diet, Goal, MealSlot, PortionStyle, Profile } from '@/data/types'
import { useSession } from '@/hooks/useSession'
import { todayISO } from '@/lib/dates'
import { portionStyleForGoal, suggestTargets } from '@/lib/nutrition'
import { cn, parseJoinInput } from '@/lib/utils'

type Mode = 'create' | 'join' | 'cook'
type Step = 'welcome' | 'choose' | 'code' | 'about' | 'food' | 'targets' | 'household' | 'cook' | 'cook-me'

const STEPS: Record<Mode, Step[]> = {
  create: ['welcome', 'choose', 'about', 'food', 'targets', 'household', 'cook'],
  join: ['welcome', 'choose', 'code', 'about', 'food', 'targets'],
  cook: ['welcome', 'choose', 'cook-me'],
}

const DISLIKE_OPTIONS = ['Lauki', 'Kaddu', 'Karela', 'Spinach', 'Baingan', 'Bhindi', 'Mushroom', 'Tinda', 'Egg yolk', 'Rajma']

interface Draft {
  name: string
  age: number | ''
  sex: 'female' | 'male'
  heightCm: number | ''
  weightKg: number | ''
  goal: Goal
  activity: Activity
  activityNote: string
  diet: Diet
  dislikes: string[]
  lowBreakfast: boolean
  calorieTarget: number
  proteinMin: number
  proteinTarget: number
  portionStyle: PortionStyle
  targetsTouched: boolean
}

const emptyDraft: Draft = {
  name: '',
  age: '',
  sex: 'female',
  heightCm: '',
  weightKg: '',
  goal: 'maintain',
  activity: 'moderate',
  activityNote: '',
  diet: 'veg',
  dislikes: [],
  lowBreakfast: false,
  calorieTarget: 1800,
  proteinMin: 60,
  proteinTarget: 75,
  portionStyle: 'standard',
  targetsTouched: false,
}

function fromProfile(name: string, p: Profile): Draft {
  return {
    name,
    age: p.age ?? '',
    sex: p.sex,
    heightCm: p.heightCm,
    weightKg: p.weightKg,
    goal: p.goal,
    activity: p.activity,
    activityNote: p.activityNote ?? '',
    diet: p.diet,
    dislikes: p.dislikes.map((d) => d.charAt(0).toUpperCase() + d.slice(1)),
    lowBreakfast: p.breakfastRamp.enabled,
    calorieTarget: p.calorieTarget,
    proteinMin: p.proteinMin,
    proteinTarget: p.proteinTarget,
    portionStyle: p.portionStyle,
    targetsTouched: true,
  }
}

const slide = {
  enter: (dir: number) => ({ x: dir > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
}

export function Onboarding({ initialCode }: { initialCode?: string }) {
  const navigate = useNavigate()
  const { db, nameOf } = useSession()
  const joining = initialCode !== undefined
  const [mode, setMode] = useState<Mode>(joining ? 'join' : 'create')
  const [step, setStep] = useState<Step>(joining ? 'code' : 'welcome')
  const [dir, setDir] = useState(1)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [code, setCode] = useState(initialCode ?? '')
  const [householdName, setHouseholdName] = useState('Home')
  const [busy, setBusy] = useState(false)
  const [mealTimes, setMealTimes] = useState<Record<MealSlot, string>>({ ...DEFAULT_MEAL_TIMES })
  const [hasCook, setHasCook] = useState<boolean | null>(null)
  const [cookDraft, setCookDraft] = useState<CookInput>(emptyCook())

  const steps = STEPS[mode]
  const idx = steps.indexOf(step)
  const go = (s: Step, d = 1) => {
    setDir(d)
    setStep(s)
    window.scrollTo({ top: 0 })
  }
  const next = () => go(steps[Math.min(idx + 1, steps.length - 1)], 1)
  const back = () => {
    if (joining && step === 'code') return navigate('/welcome')
    go(steps[Math.max(idx - 1, 0)], -1)
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const suggested = useMemo(() => {
    if (!draft.heightCm || !draft.weightKg) return null
    return suggestTargets({
      age: draft.age || undefined,
      sex: draft.sex,
      heightCm: draft.heightCm,
      weightKg: draft.weightKg,
      goal: draft.goal,
      activity: draft.activity,
    })
  }, [draft.age, draft.sex, draft.heightCm, draft.weightKg, draft.goal, draft.activity])

  const enterTargets = () => {
    if (!draft.targetsTouched && suggested) {
      setDraft((d) => ({ ...d, ...suggested, portionStyle: portionStyleForGoal(d.goal) }))
    }
    next()
  }

  const toProfile = (): Profile => ({
    age: draft.age || undefined,
    sex: draft.sex,
    heightCm: Number(draft.heightCm),
    weightKg: Number(draft.weightKg),
    goal: draft.goal,
    activity: draft.activity,
    activityNote: draft.activityNote.trim() || undefined,
    diet: draft.diet,
    dislikes: draft.dislikes.map((d) => d.toLowerCase()),
    calorieTarget: draft.calorieTarget,
    proteinMin: Math.min(draft.proteinMin, draft.proteinTarget),
    proteinTarget: draft.proteinTarget,
    portionStyle: draft.portionStyle,
    breakfastRamp: { enabled: draft.lowBreakfast, startPct: 70, weeklyStepPct: 10, startedOn: todayISO() },
    trackWater: true,
    waterTargetGlasses: 8,
  })

  const finishCreate = () => {
    setBusy(true)
    const made = createHousehold({ name: draft.name, profile: toProfile() }, householdName, { mealTimes, cook: hasCook && cookDraft.name.trim() ? cookDraft : undefined })
    // share it through the sync server from the start, so the second phone can join with the code
    if (getSyncStatus().available) void linkHousehold(made.householdId)
    navigate('/invite?new=1', { replace: true })
  }

  const finishJoin = () => {
    setBusy(true)
    const res = joinHousehold(code, { name: draft.name, profile: toProfile() })
    if (res.error) {
      setBusy(false)
      go('code', -1)
      return
    }
    navigate('/?welcome=1', { replace: true })
  }

  const join = code ? checkJoin(code) : null
  // A code that isn't on this phone: ask the sync server, which brings the household's data here.
  const [lookup, setLookup] = useState<'idle' | 'looking' | 'not-found' | 'offline'>('idle')
  const localHousehold = join?.household
  useEffect(() => {
    const c = code.trim().toUpperCase()
    if (step !== 'code' || c.length !== 6 || !getSyncStatus().available) return setLookup('idle')
    if (localHousehold) {
      // already on this phone (e.g. copied across): make sure it syncs
      if (!isLinked(localHousehold.id)) void linkHousehold(localHousehold.id)
      return setLookup('idle')
    }
    let live = true
    setLookup('looking')
    joinRemote(c).then((r) => {
      if (live) setLookup(r.error === 'not-found' ? 'not-found' : r.error ? 'offline' : 'idle')
    })
    return () => {
      live = false
    }
  }, [code, step, localHousehold])
  const chooseMe = (userId: string) => {
    switchUser(userId)
    navigate('/', { replace: true })
  }
  const joinOwner = join?.members[0]
  const cookValid = cookDraft.name.trim().length > 0 && cookDraft.visits.length > 0 && cookDraft.visits.every((v) => v.slots.length > 0)
  // The cook's own sign-up: just her name and language. She adds houses inside her app.
  const [me, setMe] = useState<{ name: string; phone: string; language: CookLanguage }>({ name: '', phone: '', language: 'hi' })
  const finishCook = () => {
    setBusy(true)
    createCookAccount(me)
    navigate('/', { replace: true })
  }

  const people = useMemo(() => {
    const out: { userId: string; name: string; hue: number; role: string }[] = []
    for (const h of Object.values(db.households)) {
      for (const m of membersOf(db, h.id)) out.push({ userId: m.userId, name: nameOf(m.userId), hue: m.hue, role: h.name })
    }
    for (const a of Object.values(db.cookAccounts)) out.push({ userId: a.userId, name: a.name, hue: 2, role: 'Cook · कुक' })
    return out.slice(0, 6)
  }, [db, nameOf])

  const aboutValid = draft.name.trim().length > 0 && Number(draft.heightCm) >= 100 && Number(draft.heightCm) <= 230 && Number(draft.weightKg) >= 25 && Number(draft.weightKg) <= 250

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-paper">
      {step !== 'welcome' && (
        <header className="pt-safe sticky top-0 z-10 bg-paper/90 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4">
            <button onClick={back} className="grid h-10 w-10 place-items-center rounded-full hover:bg-sand focus-ring" aria-label="Back">
              <ArrowLeft size={20} />
            </button>
            <div className="flex flex-1 items-center justify-center gap-1.5" aria-hidden>
              {steps.slice(1).map((s, i) => (
                <span
                  key={s}
                  className={cn('h-1.5 rounded-full transition-all duration-300', i + 1 <= idx ? 'bg-ink' : 'bg-line')}
                  style={{ width: i + 1 === idx ? 22 : 6 }}
                />
              ))}
            </div>
            <span className="w-10" />
          </div>
        </header>
      )}

      <div className="relative flex flex-1 flex-col overflow-x-hidden">
          <motion.div
            key={step}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            className="flex flex-1 flex-col px-6 pb-[max(24px,env(safe-area-inset-bottom))]"
          >
            {step === 'welcome' && (
              <Welcome
                people={people}
                onStart={() => {
                  setMode('create')
                  go('choose')
                }}
                onCook={() => {
                  setMode('cook')
                  go('cook-me')
                }}
                onJoin={() => {
                  setMode('join')
                  go('choose')
                }}
                onDemo={() => {
                  buildDemo()
                  navigate('/', { replace: true })
                }}
                onContinue={(userId) => {
                  switchUser(userId)
                  navigate('/')
                }}
              />
            )}

            {step === 'choose' && (
              <Screen title="Start or join a kitchen" sub="One person sets up the household. Everyone else, the cook included, joins with a code.">
                <div className="mt-2 space-y-3">
                  <ChoiceCard
                    active={mode === 'create'}
                    onClick={() => setMode('create')}
                    icon={<HomeIcon size={20} />}
                    title="Create a household"
                    text="Set up your goals, get the shared 7-day plan, then invite your person."
                  />
                  <ChoiceCard
                    active={mode === 'join'}
                    onClick={() => setMode('join')}
                    icon={<Link2 size={20} />}
                    title="Join a household"
                    text="Got an invite link or a 6-letter code? Join and set your own goals."
                  />
                  <ChoiceCard
                    active={mode === 'cook'}
                    onClick={() => setMode('cook')}
                    icon={<ChefHat size={20} />}
                    title="I’m the cook · मैं खाना बनाती हूँ"
                    text="Your own app: add every house you cook at, see each day’s menu and how much to make."
                  />
                </div>
                <Footer>
                  <Button size="lg" block onClick={next}>
                    Continue <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}

            {step === 'code' && (
              <Screen title="Join your household" sub="Paste the invite link, or type the 6-letter code you were sent.">
                <Field label="Invite link or code">
                  <Input
                    autoFocus={!initialCode}
                    value={code}
                    onChange={(e) => setCode(parseJoinInput(e.target.value) ?? e.target.value.toUpperCase())}
                    placeholder="e.g. 7XK92A"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="font-mono text-lg tracking-[0.2em] uppercase"
                  />
                </Field>
                <AnimatePresence mode="wait">
                  {code.length >= 4 && join && (
                    <motion.div key={join.error ?? 'ok'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4">
                      {join.error === 'not-found' && code.length >= 6 && lookup === 'looking' && (
                        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft" data-testid="join-looking">Looking for your household…</p>
                      )}
                      {join.error === 'not-found' && code.length >= 6 && lookup === 'offline' && (
                        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft">Couldn’t reach the sync server. Check the internet and try again.</p>
                      )}
                      {join.error === 'not-found' && code.length >= 6 && (lookup === 'not-found' || lookup === 'idle') && (
                        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft">
                          We couldn’t find that code. Check it with the person who invited you — codes are 6 characters.
                        </p>
                      )}
                      {join.household && join.members.length > 0 && (
                        <div className="mb-3" data-testid="join-pick">
                          <p className="mb-2 text-[13px] font-semibold text-ink-mute">Already in {join.household.name}? Tap your name</p>
                          <div className="grid grid-cols-2 gap-2">
                            {join.members.map((m) => (
                              <button
                                key={m.id}
                                onClick={() => chooseMe(m.userId)}
                                className="flex items-center gap-2.5 rounded-2xl bg-card px-3 py-2.5 text-left shadow-soft transition active:scale-[0.98] focus-ring"
                              >
                                <Avatar name={nameOf(m.userId)} hue={m.hue} size={34} />
                                <span className="truncate text-[15px] font-semibold">I’m {nameOf(m.userId)}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {join.error === 'full' && (
                        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-ink-soft">That household already has two people, so pick who you are above.</p>
                      )}
                      {!join.error && join.household && (
                        <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-soft">
                          {joinOwner && <Avatar name={nameOf(joinOwner.userId)} hue={joinOwner.hue} size={44} />}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{join.household.name}</p>
                            <p className="text-sm text-ink-soft">
                              {joinOwner ? `${nameOf(joinOwner.userId)} is waiting for you` : 'Ready to join'}
                            </p>
                          </div>
                          <Check className="text-clay" size={20} />
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
                <Footer>
                  <Button size="lg" block disabled={!join || !!join.error} onClick={next}>
                    Join {join?.household?.name ?? 'household'} <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}

            {step === 'about' && (
              <Screen
                title={mode === 'join' ? 'Now, a little about you' : 'First, a little about you'}
                sub="Just enough to size your portions. You can change any of this later."
              >
                <QuickFill
                  onPick={(who) => setDraft(who === 'Samridhi' ? fromProfile('Samridhi', SAMRIDHI_PROFILE()) : fromProfile('Naina', NAINA_PROFILE()))}
                  suggest={mode === 'join' ? 'Naina' : 'Samridhi'}
                />
                <div className="space-y-4">
                  <Field label="What should we call you?">
                    <Input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Your name" autoComplete="given-name" />
                  </Field>
                  <div className="grid grid-cols-3 gap-3">
                    <Field label="Age">
                      <NumberInput value={draft.age} onChange={(v) => set('age', v)} placeholder="—" min={12} max={100} />
                    </Field>
                    <Field label="Height">
                      <NumberInput value={draft.heightCm} onChange={(v) => set('heightCm', v)} suffix="cm" placeholder="155" />
                    </Field>
                    <Field label="Weight">
                      <NumberInput value={draft.weightKg} onChange={(v) => set('weightKg', v)} suffix="kg" placeholder="55" step={0.1} />
                    </Field>
                  </div>
                  <Field label="Your goal">
                    <div className="grid gap-2">
                      {(
                        [
                          ['lose', 'Lose weight gradually', 'Keep muscle, lighter portions'],
                          ['maintain', 'Maintain', 'Eat well, stay steady'],
                          ['gain', 'Gain weight gradually', 'Preferably muscle — heartier portions'],
                        ] as const
                      ).map(([v, t, s]) => (
                        <OptionRow key={v} active={draft.goal === v} onClick={() => set('goal', v)} title={t} sub={s} />
                      ))}
                    </div>
                  </Field>
                  <Field label="How active are you?">
                    <Segmented
                      value={draft.activity}
                      onChange={(v) => set('activity', v)}
                      options={[
                        { value: 'light', label: 'Light' },
                        { value: 'moderate', label: 'Moderate' },
                        { value: 'active', label: 'Very' },
                      ]}
                    />
                    <Input
                      className="mt-2"
                      value={draft.activityNote}
                      onChange={(e) => set('activityNote', e.target.value)}
                      placeholder="Optional — e.g. calisthenics Mon–Fri"
                    />
                  </Field>
                  <Field label="For the estimate formula" hint="Only used to suggest a starting calorie number.">
                    <Segmented
                      size="sm"
                      value={draft.sex}
                      onChange={(v) => set('sex', v)}
                      options={[
                        { value: 'female', label: 'Female' },
                        { value: 'male', label: 'Male' },
                      ]}
                    />
                  </Field>
                </div>
                <Footer>
                  <Button size="lg" block disabled={!aboutValid} onClick={next}>
                    Continue <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}

            {step === 'food' && (
              <Screen title="How do you eat?" sub="We’ll keep these out of your plan, or offer swaps.">
                <Field label="Diet">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['veg', 'Vegetarian', 'No eggs'],
                        ['egg-whites', 'Veg + egg whites', 'No yolks'],
                        ['eggs', 'Veg + eggs', 'Whole eggs fine'],
                        ['non-veg', 'Non-veg', 'Eats meat too'],
                      ] as const
                    ).map(([v, t, s]) => (
                      <OptionRow key={v} compact active={draft.diet === v} onClick={() => set('diet', v)} title={t} sub={s} />
                    ))}
                  </div>
                </Field>
                <div className="mt-6">
                  <p className="mb-2 text-[13px] font-semibold text-ink-soft">Anything you’d rather not eat?</p>
                  <DislikePicker value={draft.dislikes} onChange={(v) => set('dislikes', v)} />
                </div>
                <div className="mt-6 flex items-start gap-4 rounded-2xl border border-line bg-card p-4">
                  <div className="flex-1">
                    <p className="font-semibold">Small appetite in the mornings?</p>
                    <p className="mt-0.5 text-sm text-ink-soft">
                      We’ll start your breakfast at about 70% and build up 10% a week — no pressure.
                    </p>
                  </div>
                  <Switch checked={draft.lowBreakfast} onChange={(v) => set('lowBreakfast', v)} label="Small breakfast appetite" />
                </div>
                <Footer>
                  <Button size="lg" block onClick={enterTargets}>
                    Continue <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}

            {step === 'targets' && (
              <Screen title="Your daily targets" sub="A gentle starting point based on what you told us. These are estimates, not medical advice — tweak them any time.">
                <div className="space-y-3">
                  <TargetRow
                    label="Calories"
                    sub={suggested ? `Suggested ≈ ${suggested.calorieTarget.toLocaleString('en-IN')} kcal` : undefined}
                  >
                    <Stepper
                      value={draft.calorieTarget}
                      step={50}
                      min={1000}
                      max={4000}
                      label="calories"
                      format={(n) => `${n.toLocaleString('en-IN')} kcal`}
                      onChange={(n) => setDraft((d) => ({ ...d, calorieTarget: n, targetsTouched: true }))}
                    />
                  </TargetRow>
                  <TargetRow label="Protein" sub="A range is kinder than a single number">
                    <div className="flex items-center gap-2">
                      <Stepper
                        className="flex-1"
                        value={draft.proteinMin}
                        step={5}
                        min={30}
                        max={draft.proteinTarget}
                        label="minimum protein"
                        format={(n) => `${n} g`}
                        onChange={(n) => setDraft((d) => ({ ...d, proteinMin: n, targetsTouched: true }))}
                      />
                      <span className="text-ink-mute">to</span>
                      <Stepper
                        className="flex-1"
                        value={draft.proteinTarget}
                        step={5}
                        min={draft.proteinMin}
                        max={200}
                        label="protein target"
                        format={(n) => `${n} g`}
                        onChange={(n) => setDraft((d) => ({ ...d, proteinTarget: n, targetsTouched: true }))}
                      />
                    </div>
                  </TargetRow>
                  <TargetRow label="Portions" sub="Everyone eats the same meal — only the amount changes.">
                    <Segmented
                      size="sm"
                      value={draft.portionStyle}
                      onChange={(v) => set('portionStyle', v)}
                      options={[
                        { value: 'lighter', label: 'Lighter' },
                        { value: 'standard', label: 'Standard' },
                        { value: 'hearty', label: 'Hearty' },
                      ]}
                    />
                    <p className="mt-2 text-xs text-ink-mute">{portionExample(draft.portionStyle)}</p>
                  </TargetRow>
                </div>
                <Footer>
                  {mode === 'create' ? (
                    <Button size="lg" block onClick={next}>
                      Looks good <ArrowRight size={18} />
                    </Button>
                  ) : (
                    <Button size="lg" variant="accent" block disabled={busy} onClick={finishJoin}>
                      Join and see today’s plan <ArrowRight size={18} />
                    </Button>
                  )}
                </Footer>
              </Screen>
            )}

            {step === 'household' && (
              <Screen title="Name your kitchen" sub="This is what your person will see when they join.">
                <Field label="Household name">
                  <Input value={householdName} onChange={(e) => setHouseholdName(e.target.value)} placeholder="Home" />
                </Field>
                <div className="mt-4 flex flex-wrap gap-2">
                  {['Home', 'Our kitchen', 'Flat 4B', 'The Rasoi'].map((n) => (
                    <Chip key={n} active={householdName === n} onClick={() => setHouseholdName(n)}>
                      {n}
                    </Chip>
                  ))}
                </div>
                <div className="mt-8 rounded-2xl bg-sand/70 p-4 text-sm text-ink-soft">
                  <p className="flex items-center gap-2 font-semibold text-ink">
                    <Sparkles size={16} className="text-clay" /> Your shared plan is ready
                  </p>
                  <p className="mt-1">
                    A 7-day home-style rotation — chilla, dal-chawal, paneer, soya, chaat. Edit it any time from the Week tab.
                  </p>
                </div>
                <div className="mt-8">
                  <p className="mb-2 text-[13px] font-semibold text-ink-soft">When do you usually eat?</p>
                  <MealTimesEditor value={mealTimes} onChange={setMealTimes} />
                </div>
                <Footer>
                  <Button size="lg" block disabled={!householdName.trim()} onClick={next}>
                    Continue <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}

            {step === 'cook' && (
              <Screen title="Do you have a cook?" sub="Rasoi tells them what to make and how much for both of you — on WhatsApp, in Hindi or English.">
                <div className="space-y-3">
                  <ChoiceCard active={hasCook === true} onClick={() => setHasCook(true)} icon={<ChefHat size={20} />} title="Yes, add our cook" text="Name, timings and days off. Takes a minute." />
                  <ChoiceCard active={hasCook === false} onClick={() => setHasCook(false)} icon={<HomeIcon size={20} />} title="We cook ourselves" text="You can add a cook later from the Week tab." />
                </div>
                {hasCook && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
                    <CookForm value={cookDraft} onChange={setCookDraft} />
                  </motion.div>
                )}
                <Footer>
                  <Button size="lg" variant="accent" block disabled={busy || hasCook === null || (hasCook && !cookValid)} onClick={finishCreate}>
                    Create household <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}

            {step === 'cook-me' && (
              <Screen title="नमस्ते! · Welcome" sub="यह आपका अपना ऐप है। नाम बताइए — घर आप बाद में जोड़ सकती हैं। · This is your own app. Tell us your name; you add houses next.">
                <div className="space-y-4">
                  <Field label="आपका नाम · Your name">
                    <Input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} placeholder="जैसे: Sunita" autoComplete="given-name" className="h-14 text-[18px]" />
                  </Field>
                  <Field label="भाषा · Language">
                    <Segmented
                      value={me.language}
                      onChange={(l) => setMe({ ...me, language: l })}
                      options={[
                        { value: 'hi', label: 'हिंदी' },
                        { value: 'en', label: 'English' },
                      ]}
                    />
                  </Field>
                  <Field label="व्हाट्सऐप नंबर · WhatsApp number (optional)">
                    <Input type="tel" inputMode="tel" value={me.phone} onChange={(e) => setMe({ ...me, phone: e.target.value })} placeholder="98xxxxxxxx" className="h-14 text-[18px]" />
                  </Field>
                </div>
                <div className="mt-6 space-y-2 rounded-2xl bg-sand/70 p-4 text-[15px] leading-relaxed text-ink-soft">
                  <p>🏠 जितने घरों में काम करती हैं, सब जोड़ें · Add every house you work at</p>
                  <p>🍲 हर घर का खाना और कितना बनाना है · Each house’s menu and how much</p>
                  <p>🔊 सुनें और ▶ वीडियो देखें · Listen, and watch recipe videos</p>
                  <p>📅 छुट्टी बताएँ · Tell them when you’re not coming</p>
                </div>
                <Footer>
                  <Button size="lg" variant="accent" block disabled={busy || !me.name.trim()} onClick={finishCook}>
                    शुरू करें · Start <ArrowRight size={18} />
                  </Button>
                </Footer>
              </Screen>
            )}
          </motion.div>
      </div>
    </div>
  )
}

function portionExample(style: PortionStyle) {
  if (style === 'lighter') return 'e.g. Kadai paneer: 80–100 g paneer + 1–2 chapatis'
  if (style === 'hearty') return 'e.g. Kadai paneer: 100–120 g paneer + 2–3 chapatis + optional curd'
  return 'e.g. Kadai paneer: ~100 g paneer + 2 chapatis'
}

/* ———————— Pieces ———————— */

function Welcome({
  onStart,
  onJoin,
  onCook,
  onDemo,
  people,
  onContinue,
}: {
  onStart: () => void
  onJoin: () => void
  onCook: () => void
  onDemo: () => void
  people: { userId: string; name: string; hue: number; role: string }[]
  onContinue: (userId: string) => void
}) {
  const existingName = people.length > 0
  const [bringing, setBringing] = useState(false)
  const navigate = useNavigate()
  return (
    <div className="flex flex-1 flex-col pt-safe">
      <div className="flex items-center justify-between pt-6">
        <span className="font-display text-xl font-semibold tracking-tight">rasoi</span>
        <button onClick={onDemo} className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-ink-soft hover:bg-sand focus-ring">
          Try demo
        </button>
      </div>
      <div className="relative mt-8 flex flex-1 flex-col justify-center">
        <PlateArt />
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mt-10 font-display text-[44px] font-bold leading-[1.02] tracking-[-0.02em]"
        >
          Eat better.
          <br />
          <span className="italic text-clay">Together.</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="mt-4 text-lg text-ink-soft">
          One kitchen. One meal plan.
          <br />
          Your own goals.
        </motion.p>
      </div>
      <div className="space-y-2 pb-2 pt-8">
        {people.length > 0 && (
          <div className="mb-2">
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-mute">On this phone</p>
            <div className="grid grid-cols-2 gap-2">
              {people.map((p) => (
                <button
                  key={p.userId}
                  onClick={() => onContinue(p.userId)}
                  className="flex items-center gap-2.5 rounded-2xl bg-card px-3 py-2.5 text-left shadow-soft transition active:scale-[0.98] focus-ring"
                >
                  <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full font-display font-semibold', hueOf(p.hue).bg, hueOf(p.hue).text)}>{p.name.charAt(0)}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{p.name}</span>
                    <span className="block truncate text-[11px] text-ink-mute">{p.role}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <Button size="lg" variant={existingName ? 'outline' : 'primary'} block onClick={onStart}>
          Create a shared plan
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" variant="secondary" className="px-3 text-[15px]" onClick={onJoin}>
            <Users size={17} /> I have an invite
          </Button>
          <Button size="lg" variant="secondary" className="px-3 text-[15px]" onClick={onCook}>
            <ChefHat size={17} /> मैं कुक हूँ
          </Button>
        </div>
        <button onClick={() => setBringing(true)} className="mx-auto flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-ink-soft hover:bg-sand hover:text-ink focus-ring">
          <ClipboardPaste size={15} /> Bring my data
          <span className="font-normal text-ink-mute">from another copy</span>
        </button>
      </div>
      <DataSheet
        open={bringing}
        onClose={() => setBringing(false)}
        onDone={(d) => {
          setBringing(false)
          if (d.userId) navigate('/', { replace: true })
        }}
      />
    </div>
  )
}

/** A small preview of the app: today's rings with the four meals around them. */
function PlateArt() {
  const meals = [
    { slot: 'breakfast' as const, x: -86, y: -46, d: 0.2 },
    { slot: 'lunch' as const, x: 86, y: -46, d: 0.28 },
    { slot: 'snack' as const, x: -86, y: 46, d: 0.36 },
    { slot: 'dinner' as const, x: 86, y: 46, d: 0.44 },
  ]
  return (
    <div className="relative mx-auto h-48 w-full max-w-[300px]" aria-hidden>
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 18 }}
        className="absolute left-1/2 top-1/2 -ml-[78px] -mt-[78px] grid h-[156px] w-[156px] place-items-center rounded-full bg-card shadow-lift"
      >
        <Rings
          size={128}
          stroke={13}
          gap={4}
          tracks={[
            { value: 0.72, max: 1, color: 'rgb(var(--clay))' },
            { value: 0.58, max: 1, color: 'rgb(var(--c1))' },
          ]}
        />
      </motion.div>
      {meals.map((m) => (
        <motion.span
          key={m.slot}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: m.d, type: 'spring', stiffness: 260, damping: 16 }}
          className="absolute left-1/2 top-1/2"
          style={{ marginLeft: m.x - 24, marginTop: m.y - 24 }}
        >
          <IconTile icon={MEAL_ICON[m.slot]} tone={SLOT_META[m.slot].dot} size={48} className="shadow-lift" />
        </motion.span>
      ))}
    </div>
  )
}

function Screen({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col pt-2">
      <h1 className="text-[32px] font-bold leading-tight tracking-[-0.025em]">{title}</h1>
      {sub && <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{sub}</p>}
      <div className="mt-6 flex flex-1 flex-col">{children}</div>
    </div>
  )
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 -mx-6 mt-auto bg-gradient-to-t from-paper via-paper to-paper/0 px-6 pb-2 pt-6">{children}</div>
}

function ChoiceCard({ active, onClick, icon, title, text }: { active: boolean; onClick: () => void; icon: ReactNode; title: string; text: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex w-full items-start gap-4 rounded-2xl border bg-card p-4 text-left transition focus-ring',
        active ? 'border-ink shadow-soft' : 'border-line hover:border-ink/20',
      )}
    >
      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-xl', active ? 'bg-ink text-paper' : 'bg-sand text-ink-soft')}>{icon}</span>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-ink-soft">{text}</span>
      </span>
      <span className={cn('mt-1 grid h-5 w-5 place-items-center rounded-full border-2', active ? 'border-ink bg-ink' : 'border-line')}>
        {active && <Check size={12} className="text-paper" strokeWidth={3.5} />}
      </span>
    </button>
  )
}

function OptionRow({ active, onClick, title, sub, compact }: { active: boolean; onClick: () => void; title: string; sub: string; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl border bg-card text-left transition focus-ring',
        compact ? 'px-3.5 py-3' : 'px-4 py-3.5',
        active ? 'border-ink shadow-soft' : 'border-line hover:border-ink/20',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-snug">{title}</span>
        <span className="block text-[13px] text-ink-mute">{sub}</span>
      </span>
      {!compact && (
        <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', active ? 'border-ink bg-ink' : 'border-line')}>
          {active && <Check size={12} className="text-paper" strokeWidth={3.5} />}
        </span>
      )}
    </button>
  )
}

function TargetRow({ label, sub, children }: { label: string; sub?: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <span className="font-semibold">{label}</span>
        {sub && <span className="text-right text-xs text-ink-mute">{sub}</span>}
      </div>
      {children}
    </div>
  )
}

export function DislikePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [custom, setCustom] = useState('')
  const all = [...new Set([...DISLIKE_OPTIONS, ...value])]
  const toggle = (d: string) => onChange(value.some((v) => v.toLowerCase() === d.toLowerCase()) ? value.filter((v) => v.toLowerCase() !== d.toLowerCase()) : [...value, d])
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {all.map((d) => (
          <Chip key={d} active={value.some((v) => v.toLowerCase() === d.toLowerCase())} onClick={() => toggle(d)}>
            {d}
          </Chip>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const c = custom.trim()
          if (c && !value.some((v) => v.toLowerCase() === c.toLowerCase())) onChange([...value, c.charAt(0).toUpperCase() + c.slice(1)])
          setCustom('')
        }}
      >
        <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Add another…" className="h-10 rounded-full" />
        <Button type="submit" size="sm" variant="secondary" className="h-10" disabled={!custom.trim()}>
          Add
        </Button>
      </form>
    </div>
  )
}

function QuickFill({ onPick, suggest }: { onPick: (who: 'Samridhi' | 'Naina') => void; suggest: 'Samridhi' | 'Naina' }) {
  const other = suggest === 'Samridhi' ? 'Naina' : 'Samridhi'
  return (
    <div className="-mt-2 mb-5 flex flex-wrap items-center gap-2 text-[13px] text-ink-mute">
      <span>Testing?</span>
      <button className="rounded-full bg-sand px-3 py-1 font-semibold text-ink-soft hover:text-ink focus-ring" onClick={() => onPick(suggest)}>
        Fill in as {suggest}
      </button>
      <button className="rounded-full px-2 py-1 font-semibold hover:text-ink-soft focus-ring" onClick={() => onPick(other)}>
        or {other}
      </button>
    </div>
  )
}

