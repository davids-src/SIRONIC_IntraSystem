import type { BadgeTone } from "@erp/ui";

/** The dashboard's colour hierarchy: red first, then amber, then blue / green. */
export const TONE_ORDER: BadgeTone[] = [
  "danger",
  "warning",
  "info",
  "success",
  "neutral",
];

const rank = (t: BadgeTone | undefined) => TONE_ORDER.indexOf(t ?? "neutral");

/** Stable sort, most urgent tone first. */
export function sortByTone<T extends { tone?: BadgeTone }>(items: T[]): T[] {
  return [...items].sort((a, b) => rank(a.tone) - rank(b.tone));
}

/** The most urgent tone of a group — drives the section's header colour. */
export function worstTone(items: Array<{ tone?: BadgeTone }>): BadgeTone {
  return items.reduce<BadgeTone>(
    (w, t) => (rank(t.tone) < rank(w) ? (t.tone ?? "neutral") : w),
    "neutral",
  );
}
