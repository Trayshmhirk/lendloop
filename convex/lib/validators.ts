import { v } from "convex/values";
import { appError } from "./errors";

/*
 * The listing vocabulary, in one dependency-free place. The frontend's labels and icons
 * (lib/categories.ts) are type-checked against these lists, so the two can't drift apart.
 */

export const CATEGORY_SLUGS = [
  "power-tools",
  "hand-tools",
  "garden",
  "kitchen",
  "camping",
  "cleaning",
  "other",
] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const CONDITIONS = ["new", "good", "fair", "worn"] as const;
export type Condition = (typeof CONDITIONS)[number];

export const categoryValidator = v.union(
  v.literal("power-tools"),
  v.literal("hand-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("cleaning"),
  v.literal("other"),
);

export const conditionValidator = v.union(
  v.literal("new"),
  v.literal("good"),
  v.literal("fair"),
  v.literal("worn"),
);

export const toolStatusValidator = v.union(
  v.literal("available"),
  v.literal("on_loan"),
  v.literal("removed"),
);

export const LIMITS = {
  toolName: { min: 2, max: 80 },
  toolDescription: { min: 1, max: 500 },
  removalReason: { min: 3, max: 200 },
} as const;

// C0 and C1 control characters, except tab and newline (handled below) and carriage return
// (normalised to newline first).
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

/**
 * Normalises free text from the client, then checks its length in characters (not UTF-16 units,
 * so an emoji counts once). Single-line text collapses all whitespace; multi-line text keeps
 * line breaks but at most one blank line in a row.
 */
export function cleanText(
  raw: string,
  field: string,
  { min, max }: { min: number; max: number },
  { multiline = false }: { multiline?: boolean } = {},
): string {
  const normalised = raw.replace(/\r\n?/g, "\n");
  if (CONTROL_CHARACTERS.test(normalised)) {
    throw appError("INVALID", `${field} contains characters that can't be saved.`);
  }

  const text = multiline
    ? normalised
        .split("\n")
        .map((line) => line.replace(/[ \t]+/g, " ").trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : normalised.replace(/\s+/g, " ").trim();

  const length = [...text].length;
  if (length < min) {
    throw appError(
      "INVALID",
      min === 1 ? `${field} can't be empty.` : `${field} needs at least ${min} characters.`,
    );
  }
  if (length > max) {
    throw appError("INVALID", `${field} can be at most ${max} characters.`);
  }
  return text;
}
