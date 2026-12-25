import { BowlFoodIcon, CookieIcon, MoonStarsIcon, SunHorizonIcon, type Icon } from '@phosphor-icons/react'
import type { MealSlot } from '@/data/types'
import { cn } from '@/lib/utils'

/** Filled glyphs for the four meals (Phosphor, used with weight="fill"). */
export const MEAL_ICON: Record<MealSlot, Icon> = { breakfast: SunHorizonIcon, lunch: BowlFoodIcon, snack: CookieIcon, dinner: MoonStarsIcon }

/**
 * An iOS-Settings-style icon: a white filled glyph on a solid coloured rounded square.
 * `tone` is a background token class such as `bg-meal-lunch` or `bg-clay`.
 */
export function IconTile({ icon: I, tone, size = 36, className }: { icon: Icon; tone: string; size?: number; className?: string }) {
  return (
    <span className={cn('grid shrink-0 place-items-center text-card', tone, className)} style={{ width: size, height: size, borderRadius: size * 0.28 }} aria-hidden>
      <I size={Math.round(size * 0.58)} weight="fill" />
    </span>
  )
}
