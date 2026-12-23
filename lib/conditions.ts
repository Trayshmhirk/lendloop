import type { Condition } from "@/convex/lib/validators";

// What each stored condition reads as on a tag and in the listing form, in display order.
export const CONDITIONS: readonly { value: Condition; label: string }[] = [
  { value: "new", label: "New" },
  { value: "good", label: "Good condition" },
  { value: "fair", label: "Fair condition" },
  { value: "worn", label: "Well used" },
];

export function conditionLabel(condition: Condition): string {
  return CONDITIONS.find((c) => c.value === condition)!.label;
}
