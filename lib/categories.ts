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

/*
 * The tool categories from the PRD, in display order. The slug is what Convex stores and what
 * the Browse filter puts in the URL (`/tools?category=garden`); label and blurb are for people.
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
  slug: string;
  label: string;
  blurb: string;
  icon: LucideIcon;
}[];

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

export function categoryBySlug(slug: CategorySlug) {
  return CATEGORIES.find((c) => c.slug === slug)!;
}
