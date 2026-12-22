import Link from "next/link";
import { cn, type BadgeTone } from "@erp/ui";

export type Segment = { label: string; value: number; tone: BadgeTone; href?: string };

const TONE_FILL: Record<BadgeTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-muted-foreground/40",
};

/** One distribution bar with a legend; each legend row opens the list behind its number. */
export function StackBar({
  segments,
  emptyText,
}: {
  segments: Segment[];
  emptyText: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (total === 0) return <p className="text-muted-foreground text-sm">{emptyText}</p>;
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(", ")}
      >
        {segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <div
              key={s.label}
              className={cn("h-full", TONE_FILL[s.tone])}
              style={{ width: `${(s.value / total) * 100}%` }}
              title={`${s.label}: ${s.value}`}
            />
          ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {segments.map((s) => {
          const row = (
            <>
              <span
                className={cn("size-2.5 shrink-0 rounded-sm", TONE_FILL[s.tone])}
                aria-hidden
              />
              <span className="text-muted-foreground flex-1 truncate">{s.label}</span>
              <span className="font-medium tabular-nums">{s.value}</span>
            </>
          );
          return (
            <li key={s.label}>
              {s.href ? (
                <Link
                  href={s.href}
                  className="hover:bg-muted flex items-center gap-2 rounded px-1 py-0.5"
                >
                  {row}
                </Link>
              ) : (
                <div className="flex items-center gap-2 px-1 py-0.5">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
