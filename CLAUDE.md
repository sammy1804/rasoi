# Rasoi — working notes for Claude

Shared 7-day meal planner + food tracker for two people (Samridhi and Naina). React 18 + TypeScript + Tailwind + framer-motion + vaul. Mobile-first.

## Where it runs

- **Public site (share this; install it from here):** https://sammy1804.github.io/rasoi/ — built from `dist/` by `.github/workflows/deploy.yml` on every push to the working branch. Anyone can open it; no Claude account needed. Added to the home screen it's the phone app and updates itself on each push. Hash-routed (`/#/join/CODE`, `/#/c/<menu>`), so it works on any static host. Needs GitHub Pages enabled once (repo Settings → Pages → Source: GitHub Actions).
- **Claude phone page:** https://claude.ai/artifact/TeKtzRJc1CdJRGS2xTwDfK — built from `dist-mobile/index.html` (one self-contained file). Private to the user; routes in memory; links it generates point at the public site (`publicBase()` in `src/app/target.ts`).
- The user often prompts from their phone. After **every** change they ask for, finish the loop below without waiting to be asked, so both are current.

## The loop for every change

1. Make the change in `src/`.
2. `npm run smoke` — typechecks, builds both targets, and runs the end-to-end checks on an emulated iPhone (onboarding, join by code, ticking, partial portions, add food, cook, groceries by shop, budget, the cook's link on the public build, every tab, no sideways scroll at 360px in light and dark, no console errors). Fix anything that fails. Add a check to `scripts/smoke.cjs` when you add a feature. It takes about 3 minutes: run it with a long timeout.
3. Republish the Claude phone page: Artifact tool, `action: "publish"`, `file_path: /home/user/rasoi/dist-mobile/index.html`, `url: https://claude.ai/artifact/TeKtzRJc1CdJRGS2xTwDfK` (read it first if this conversation has not published it). Never publish without `url` — that would create a second link.
4. Commit and push to the working branch — this redeploys the public site. Check the "Deploy to GitHub Pages" run finished.
5. Tell the user in a line or two what changed and that the same links are updated (pull to refresh).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on :5173 (public-site build, hash routes like `/#/join/CODE`) |
| `npm run smoke` | Matcher checks, build both targets, full end-to-end suite (~4 min) |
| `npm run check:understand` | Test the on-phone meal matcher on real sentences |
| `npm run check:fitness` | Test the movement → calories maths |
| `npm run check:sync` | Sync schema on real Postgres (PGlite) + two simulated phones |
| `npm run build:mobile` | Only build `dist-mobile/index.html` |
| `npm run build` | Public site in `dist/` (GitHub Pages; installable as a home-screen app) |
| `npm run typecheck` | TypeScript only |
| `npm run plan:totals` | Print estimated daily kcal/protein of the seeded plan per portion style |

## Two build targets

`src/app/target.ts` → `IS_MOBILE_PAGE` is true for the Claude phone page. Differences: in-memory routing, invites shared as a **code** instead of a link, no manifest. Everything else is identical. `publicLink(route)` builds links for other people and always points at the public site.

## Architecture

- `src/data/types.ts` — entities (User, Household, HouseholdMember, MealPlan, Meal, Food, FoodLog, Recipe, WeightLog…).
- `src/data/store.ts` — in-memory DB persisted to localStorage; who-you-are is per-tab in sessionStorage.
- `src/data/repository.ts` — every read and mutation the UI uses.
- `src/sync/*` — syncing a household between phones through Supabase (see below).
- `src/data/foods.ts`, `src/data/mealPlanSeed.ts` — nutrition estimates and the 7-day rotation with lighter/hearty portions.
- `src/lib/nutrition.ts` (portions, targets, ramp), `src/lib/summary.ts` (day view, insights, weekly review).
- `src/screens/*` — Onboarding, Invite, Home, Week, Log, Progress, Profile.

## Sync between phones (Supabase)

- **How**: every phone keeps the whole DB locally (unchanged). `src/sync/engine.ts` (pure) lists a household's records (`recordsOf`: households, members, their users, plan, meals, logs, water, choices, activity, cook, leave, groceries, spend; never the cook's own app data), diffs them against a per-household **shadow** of hashes the server has (`changes`), and applies incoming rows (`applyRows`; an edit not yet sent keeps the local version, last write wins per record). Only a *missing* record counts as a deletion (tombstone `deleted = true`); a record whose parent hasn't arrived is kept.
- **Server** (`supabase/schema.sql`, run once in the SQL editor): `households(id uuid, code)`, `members(household_id, user_id = auth.uid())`, `records(household_id, coll, id, data jsonb, deleted, updated_at by server clock)`, RLS = members only, RPCs `create_household(code)` / `join_household(code)`, `records` in the `supabase_realtime` publication. Each phone signs in **anonymously** (Auth → allow anonymous sign-ins); the 6-character code is the key to a household.
- **Runtime** (`src/sync/index.ts`): `startSync()` in `main.tsx`; pushes ~0.5 s after any change, live updates through Realtime, plus a pull when the app is opened, comes back online, and every minute. Offline edits wait (the shadow still differs). A linked household that disappears from the phone (reset, demo, data brought in) is unlinked, never deleted on the server. Status: `useSyncStatus()`; Profile → "Both phones" (`SyncCard`) turns it on for an existing household and shows synced/offline/error.
- **Joining**: Onboarding's code step looks a code up on the server when it isn't on the phone (`joinRemote`), pulls the household, then offers "I'm <name>" for existing members as well as joining as a new person. New households are linked at creation. Demo codes (RASOI1/2) get a fresh code before linking; a code already on the server with the same household id is joined (data copied between phones merges), otherwise a new code is made.
- **Config** (`src/sync/config.ts`): `SUPABASE_URL` + anon key (public by design; RLS protects the data), or `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. Off on the Claude phone page (it can't reach outside hosts). The supabase-js chunk is only loaded when configured.
- **Tests**: `npm run check:sync` runs the schema on PGlite (real Postgres in WASM, with a stand-in `auth.uid()`) to check RLS, codes and tombstones, and simulates two phones through the engine. The smoke test runs two emulated phones against `scripts/sync-test-server.cjs` (same operations over HTTP, enabled by `localStorage['rasoi:sync:test-url']`): create, join by code, ticks both ways, offline catch-up.
- Photos (`src/data/photos.ts`) don't sync; the meal does.

## Logging by talking, typing or photo

- **"What did you eat?"** (`src/components/SayItSheet.tsx`) opens from the Home/Log "Add food" button, from "Had something else?" under each meal, and from the camera button on each meal. The person says, types or photographs the meal; the app shows the foods and amounts it worked out; they fix anything and add it. The classic searchable food list is one tap away ("Pick from the food list instead").
- **Two ways it understands** (`src/lib/understand.ts`, both return `Understood`):
  - `understandText` — an on-phone matcher, no network: English, Hinglish and Hindi numbers ("ek", "dedh", "½"), units (katori, cup, glass, slice, g…), sizes (small/big), food aliases (roti → chapati, dahi → curd…), which meal, and "skipped / instead of". Runs everywhere, including the public site. `npm run check:understand` tests it on real sentences — add a case when you add aliases.
  - Claude (`src/lib/assistant.ts` → `askClaude`) — only on the Claude phone page, through the artifact `sample` capability with images. It reads photos and looser sentences. Its JSON reply is never trusted: `fromClaude` validates ids, units and amounts against the library. If Claude fails and there are words, the matcher takes over.
- **Photos**: a photo alone is enough where Claude can see it (it's worked out automatically). On the public site there is no AI, so the photo is saved with the meal and the person says or types what's in it. Thumbnails live in `src/data/photos.ts` (own localStorage key, newest 40), referenced by `FoodLog.photoId`.
- **Voice** (`useVoice`): Claude's `dictation` capability where offered (desktop Chromium), else the browser's speech recognition (Chrome on Android, Safari on iPhone), else a hint to use the keyboard's mic key.
- **Plan matching**: a recognised food that is on today's plan for that meal ticks the planned item with the amount actually eaten; "I had this instead of the plan" marks the rest of that meal skipped.
- **Publishing**: the Claude phone page must be published with `capabilities: { sample: { images: true }, dictation: {} }` (omitting `capabilities` on later publishes keeps them). Load the `artifact-capabilities` skill before changing this.

## Movement: steps, workouts and calories

- **Logging** (`src/components/ActivitySheet.tsx`, opened from the movement card on Home): steps for the day and any workouts (type, minutes, effort), typed or said ("8,000 steps and 45 min yoga" → `parseActivity`). Stored as `ActivityLog` per person per day. A web page can't read the phone's step counter or Health/Google Fit, so steps are entered by hand.
- **Calories burned** (`src/lib/fitness.ts`): steps → distance from height (step ≈ 0.413 × height) → ≈ 0.5 kcal per kg per km; workouts → (MET − 1) × weight × hours, MET by type and effort in `WORKOUTS`. Both are extra calories above resting, and both are estimates.
- **The day's calorie target follows activity** (`dayTarget`): the profile's target is the anchor and already assumes a usual amount of movement for the person's activity level (`usualActiveKcal` = BMR × (activity factor − 1.2)). The day's target = base + (active − usual), capped at ±250 kcal, never below 1,200. Guard rails: a day with no movement logged is left alone; **today is never lowered** while it's still going (it only climbs as you move); someone gaining weight never drops below their base. `Profile.adjustForActivity = false` switches it off. `DayView.target` carries the result — use `view.target.target` wherever a day's calorie target is shown, never `profile.calorieTarget` directly.
- **Graphs** (Progress): calories per day with a line over each bar for that day's own target, steps per day against the step goal, calories burned by moving against the usual, tiles for average steps and workouts, and steps in the 4-week trend. Movement is shown to the other person under the "calories" sharing setting.
- `npm run check:fitness` tests the maths and the sentence parser; keep it passing when changing either.

## Kitchen: cook, groceries, WhatsApp, Zepto

- **Family's cook profile** (`Cook`, `CookLeave` in `types.ts`; actions in `repository.ts`): name, WhatsApp number, Hindi/English, visits (time + which meals), weekly off, marked leave. Family manages it in Week → Cook.
- **The cook's own app** (`src/screens/CookApp.tsx`): she has her own account (`CookAccount`: just name + language, created from Welcome → "मैं कुक हूँ" or by opening a house link) and can work at **several houses**. A house is either a `Cook` record on this phone linked by `userId` (added with the family code — it takes over the profile the family set up rather than duplicating it) or a `CookHouse` added from a family's **house link** (`/h/:data`, `src/screens/HouseLink.tsx`). The app shows the day's route across all houses in time order, each house's menu, a house filter, per-house timings, and days off per house with a WhatsApp message ready for each family. `housesFor()` hides the difference between the two kinds.
- **House link**: `buildHouseSnapshot` packs the house (name, people, her timings, reply number) plus the menu for each weekday, deflate-compressed (~1,200 chars). The plan repeats weekly, so the link stays right until the family changes the plan and re-sends; re-importing refreshes the menu but keeps timings the cook changed herself. This is how a house gets onto the cook's *own* phone without a backend. A typed family code only finds households stored on the same phone.
- **Demo family codes**: `RASOI1` (Samridhi & Naina's "Home") and `RASOI2` ("Mehta house") work on any phone: `ensureDemoHouse` adds the demo house into the existing data. Real codes never contain O, I or 1, so they can't clash. "Try with demo houses" in the cook's empty state adds both.
- **What to cook**: `src/lib/kitchen.ts` → `cookSlots` adds up both people's personal portions per dish (e.g. 5 chapatis = 2 + 3), with the main raw ingredient ("≈ 200 g paneer") and soak reminders for tomorrow. **The cook only ever sees the total for the house** (user, Dec 2026): never names or a per-person split, on screen, in speech or in the WhatsApp text (`CookDish.per` stays in the data for the family only). The smoke test checks this. Hindi names, cook notes and raw ingredients per serving live in `src/data/kitchen.ts`. Countable items (chapati, chilla, eggs) are always whole numbers.
- **The cook's link** (`src/screens/CookLink.tsx`, route `/c/:data`): the WhatsApp message ends with a link that carries the whole day's menu inside it (`encodeCookDay` / `decodeCookDay`, ~800 chars). The cook taps it on her own phone and sees pictures, big numbers, a listen button, a step-by-step **recipe** (`src/data/recipes.ts`, Hindi + English, 1–5 simple steps, light oil; ingredients scaled to the day's total by `dishIngredients`; every cooked dish in `KITCHEN` must have one) and a recipe video per dish (family-chosen link in `household.recipeVideos`, else a YouTube search). "Done" and "I'm not coming" open WhatsApp to `household.contactPhone`. No login, no backend. `CookDay` is plain data shared by the in-app view, the link, speech and the WhatsApp text — keep it serialisable. Bump the version number in the packed format if its shape changes.
- **Voice** (`src/lib/speech.ts` + `sayQty`/`sayTime`/`dishSpeech`/`visitSpeech`/`recipeSpeech` in `kitchen.ts`): reads short sentences one by one (phones cut off long ones), highlights the dish being read, waits for voices to load and picks the best hi-IN / en-IN voice, slow/normal speed remembered per phone, a hint when no Hindi voice is installed. Spoken Hindi uses natural numbers and times ("डेढ़ कटोरी", "सुबह पौने 8 बजे"). No regex look-behind anywhere: older iPhones can't parse it and the whole app fails to load.
- **Cook on a shared phone**: Week → Cook → "Open her app here" (`signInAsCook`), or she picks herself under "On this phone" on the welcome screen.
- **WhatsApp**: `cookMessage` / `weekMenuMessage` / `groceryMessage` build the text; buttons open `https://wa.me/<number>?text=…` (cook's chat) or `wa.me/?text=…` (pick the house group). Automatic group posting needs Meta's WhatsApp Business Groups API (business account, server, webhooks): not possible from a static site.
- **Groceries by shop** (`src/screens/Groceries.tsx`, logic in `src/lib/kitchen.ts`): three kinds of shop — `quick` (Zepto etc., chosen order days; the list covers from the next order day until the one after), `bulk` (DMart, a month of staples), `subscription` (Country Delight; per-weekday amounts and a "set: 500 ml daily" hint, never in order lists). Defaults: milk/curd/paneer → subscription, `PANTRY` → bulk, the rest → quick; per-item override in `household.itemShop`.
- **Filling the cart automatically**: Zepto (`https://mcp.zepto.co.in/mcp`, github.com/zeptonow/mcp) and Swiggy Instamart (`https://mcp.swiggy.com/im`) run official MCP connectors for AI assistants; neither has a normal REST API, and Country Delight / DMart / Blinkit have nothing public. So "Fill my Zepto cart with Claude" copies `orderPrompt(...)`: the user pastes it into a Claude chat that has the store's connector (one-time: add custom connector, sign in with mobile + OTP) and Claude fills the real cart, stopping before payment. Tool names aren't documented, so don't hard-code them. If the user adds the connector to this session and asks you to order, show the cart and total and get an explicit yes before any step that places an order or pays.
- **Zepto without Claude — checked Nov 2026, not possible yet**: there is no API key of any kind. Unofficial reverse-engineered projects only read prices and stock, none write to a cart, and using them would break Zepto's terms. The MCP endpoint is the one official door; a web app could in principle sign in to it directly (OAuth with mobile + OTP) and call its search/cart tools with no AI, but Zepto only allows sign-in redirects back to claude.ai, VS Code, Postman and localhost, so our site would need Zepto to allowlist its address (they ask for a GitHub issue on zeptonow/mcp). The sandbox blocks `mcp.zepto.co.in`, so its sign-in metadata hasn't been inspected. Don't build against undocumented Zepto endpoints.
- **Budget** (`BudgetPanel`): `PRICES` in `src/data/kitchen.ts` are rough ₹ per kg / litre / piece, editable per item (`household.prices`). `monthlyEstimate` = a typical week × 30/7, split by shop. `household.budgetMonthly`, `SpendLog` entries (logged from ticked items or by hand), month-to-date vs pace.
- **Graphs** (`src/components/charts.tsx`): calories/protein per day, meal-completion grid, macro split, both-people protein (% of own target, one axis), 4-week trend. Chart colours are the validated `--c1/--c2/--c3` tokens; don't add colours without re-running the dataviz palette validator.

## Product rules (from the user — keep them)

- Same household meal, different portions per person. Samridhi: lighter, egg whites only, ~1,650 kcal, 75–90 g protein. Naina: hearty, gradual breakfast ramp, 65–75+ g protein.
- Never include kaddu, matar paneer, plain soy-bean sabzi, unfamiliar regional vegetable names or complicated recipes. Lauki never as a shared meal. Aloo only paired with another veg.
- Paneer as bhurji / kadai / tikka / chilla topping / curd-cashew dip. Soy as keema / crispy chunks / cutlets.
- Numbers are estimates — always say so; never medical advice. No guilt language. Don't encourage daily weighing.
- Design (Dec 2026, user asked for "modern like Apple Health"): iOS grouped grey background, white borderless cards, system font, one pink-red accent (`clay` token, Health's colour), coloured category headers, mobile-first, one-hand use. **Light theme only** (user asked, Dec 2026): a phone in dark mode still gets the light theme; the smoke test checks this. Colours come from tokens in `src/index.css` — never hard-code a colour.

## Visual language (Apple Health style, Dec 2026)

- **Surfaces**: `paper` = #F2F2F7, `card` = white, cards have **no border and no real shadow** (`shadow-soft` is near-invisible). Radii: `rounded-[20px]` list cards, `rounded-[22px]` hero; `3xl` = 22px.
- **Type**: system font stack (SF Pro on Apple, Roboto elsewhere), no web fonts. Screen titles are iOS large titles: `text-[34px] font-bold tracking-[-0.025em]`, not `font-display`. `font-display` = SF Pro Rounded, bold, only for big numbers.
- **Icons**: category icons are **Phosphor** (`@phosphor-icons/react`, import the `…Icon` names) with `weight="fill"`, like SF Symbols. `IconTile` (`src/components/icons.tsx`) = white filled glyph on a solid coloured rounded square (iOS Settings style): meals (`MEAL_ICON`: sunrise, bowl, cookie, moon with stars, on `SLOT_META[slot].dot`), the cook strip, Profile rows (`ActionRow` `tone`), Add-food tiles, install card. The tab bar uses Phosphor regular, filled when active. Small action glyphs (chevrons, plus, x, camera) stay lucide.
- **Ticks** (`StatusCheck`, `tone`): filled in the meal's colour, like iOS Reminders.
- **Card header** (the Health signature): coloured icon + coloured label, 15px semibold — Nutrition = `clay`, Movement = `chart-3` (orange), Water = `water`, meals = `SLOT_META[slot].text`.
- **Rings** (`Ring.tsx`): track is the ring's own colour at 16%. Home: outer = calories (`clay`), inner = protein (`c1`, green). Rings stop at full; centre says "kcal to go" or "over plan" (never alarming).
- **Tab bar** (`BottomNav`): floating frosted capsule, active tab = clay icon + label on a `sand` capsule. "Add food" is the one clay-filled button: a round 58px "+" (aria-label "Add food") above the bar (`bottom-[calc(86px+…)]`). The current meal gets a ring in its own colour (`SLOT_META[slot].ring`) and a "Now" pill in its soft colour, never clay.
- **Chart cards** (`ChartCard`): title 16px semibold sentence case on its own line, one steady grey line under it (the goal, e.g. "Dashed line: 75 g", or the tapped value). No uppercase headers inside cards. Progress's sticky switch sits on a frosted `bg-paper/85` strip.
- **Welcome**: the illustration is today's rings with the four meal tiles around it.
- **Charts**: calories = `clay`, protein = `c1`, steps = `c2`, active kcal = `c3`. `--c1/--c2/--c3` were validated with the dataviz `validate_palette.js` on the white card (#FFFFFF); re-run it if you change them.
- **Home**: grey date caption + large date title → day strip → segmented person switch (`role="tab"`) → Nutrition rings card → Movement + Water tiles → meal cards (coloured meal name, compact rows, kcal/protein on the right is the edit button "Edit <food>") → "The day in short" as a section of white insight rows.
- **Week → Plan**: one day at a time (day picker, `week-day-pill`), four meal cards, then "The week at a glance" (main dish first, staples as "· with rice").
- **Progress**: sticky Overview / Food / Movement / Body switch. Big tiles carry 7 tiny bars against a dashed goal. Tests visit every section.

## On the phone as an app

- **Install** (`src/lib/install.ts`, `src/components/AppSheets.tsx`): the public site is a home-screen web app (manifest, `apple-touch-icon.png` 180px, maskable 512). Android/desktop Chrome: we keep `beforeinstallprompt` and show a real "Install Rasoi" button. iPhone has no prompt: Safari → Share → Add to Home Screen, shown as steps. Entry points: Home card (after the first-run tips, dismissible), Profile → "App on your phone". On the Claude page the same sheet walks through opening the public site in Safari.
- **Updates**: `vite.config.ts` writes `dist/sw.js` at build time (version = hash of the built file names, precaches everything). Page = network first (4 s, then cache), hashed assets = cache first; `ignoreVary` is needed because the server sends `Vary: Origin`. A new version waits; `UpdateBanner` shows "Update" and posts `skip-waiting`, then the page reloads. A resumed home-screen app checks for a new version after 30 min away. No service worker on the Claude page.
- **Moving data** (`src/lib/backup.ts`): on iPhone the home-screen app, Safari and the Claude page each have their own storage. "Copy my data" puts `rasoi-data:<deflated DB>` on the clipboard; "Bring my data" (welcome screen and Profile) finds it in pasted text, previews who/how many logs, and replaces. Photos aren't included.
- **Nothing is lost by a replace**: `replaceDB` keeps the previous data under `rasoi:db:backup` (demo, reset, import). Profile → "Put back the previous data" swaps them (`restoreBackup`), so it can be undone too.

## Gotchas

- Don't use `AnimatePresence mode="wait"` for step/page transitions — it got stuck unmounting. Use enter-only keyed `motion.div`.
- The Home swipe area swallows the click that ends a drag (`onClickCapture`); keep that when editing it.
- Data lives in each phone's browser and syncs through Supabase once `src/sync/config.ts` is filled in (public site only). The cook's link still carries the menu itself, so the cook needs no account.
- Smoke tests must not assume a weekday: the plan differs by day, so pick "today's first breakfast item" rather than a named dish.
- `scripts/smoke.cjs` must kill the preview server's whole process group (`detached` + `process.kill(-pid)`), or the port stays busy.
- `npx tsx --tsconfig tsconfig.json scripts/kitchen-preview.ts [YYYY-MM-DD]` prints the demo cook's WhatsApp message (HI + EN), the cook link size, the Zepto order prompt, shop lists and cost estimate — handy when changing kitchen logic.
- Text-to-speech and YouTube links depend on the phone: listen buttons hide themselves where the browser has no speech support (e.g. inside the Claude app's page viewer).
