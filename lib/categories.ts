import {
  CookingPot,
  Drill,
  Hammer,
  Package,
  Shovel,
  SprayCan,
  Tent,
  type LucideIcon,
} from "lucide-react";
import type { CategorySlug } from "@/convex/lib/validators";

/*
 * Labels, blurbs and icons for the tool categories, in display order. The slugs are defined
 * once in convex/lib/validators.ts (what Convex stores, and what the Browse filter puts in the
 * URL); the types here fail the build if this list invents a slug or misses one.
 */
export const CATEGORIES = [
  {
    slug: "power-tools",
    label: "Power tools",
    blurb: "Drills, sanders, saws",
    icon: Drill,
  },
  {
    slug: "hand-tools",
    label: "Hand tools",
    blurb: "Hammers, spanners, ladders",
    icon: Hammer,
  },
  { slug: "garden", label: "Garden", blurb: "Mowers, trimmers, spades", icon: Shovel },
  { slug: "kitchen", label: "Kitchen", blurb: "Mixers, big pots, pasta makers", icon: CookingPot },
  { slug: "camping", label: "Camping", blurb: "Tents, stoves, cool boxes", icon: Tent },
  {
    slug: "cleaning",
    label: "Cleaning",
    blurb: "Pressure washers, carpet cleaners",
    icon: SprayCan,
  },
  { slug: "other", label: "Other", blurb: "Anything else worth sharing", icon: Package },
] as const satisfies readonly {
  slug: CategorySlug;
  label: string;
  blurb: string;
  icon: LucideIcon;
}[];

export type { CategorySlug };

// Fails the build if a backend category has no entry above.
type MissingCategory = Exclude<CategorySlug, (typeof CATEGORIES)[number]["slug"]>;
const everyCategoryListed: [MissingCategory] extends [never] ? true : MissingCategory = true;
void everyCategoryListed;

export function categoryBySlug(slug: CategorySlug) {
  return CATEGORIES.find((c) => c.slug === slug)!;
}
