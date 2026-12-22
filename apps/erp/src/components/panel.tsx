import Link from "next/link";
import { cn } from "@erp/ui";
import type { BadgeTone } from "@erp/ui";

/** Header band and outline per urgency — the dashboard's colour hierarchy. */
const PANEL_TONE: Record<BadgeTone, { section: string; header: string }> = {
  danger: {
    section: "border-danger-border",
    header: "bg-danger-soft text-danger-soft-foreground border-danger-border",
  },
  warning: {
    section: "border-warning-border",
    header: "bg-warning-soft text-warning-soft-foreground border-warning-border",
  },
  info: {
    section: "border-info-border",
    header: "bg-info-soft text-info-soft-foreground border-info-border",
  },
  success: {
    section: "border-success-border",
    header: "bg-success-soft text-success-soft-foreground border-success-border",
  },
  neutral: { section: "", header: "bg-card-header" },
};

/** Titled dashboard panel with an optional "see all" link. */
export function Panel({
  title,
  description,
  href,
  hrefLabel = "Összes",
  tone = "neutral",
  id,
  className,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  tone?: BadgeTone;
  /** Anchor target for a tile that points to this block. */
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "bg-card scroll-mt-4 overflow-hidden rounded-xl border shadow-sm",
        PANEL_TONE[tone].section,
        className,
      )}
    >
      <header
        className={cn(
          "flex items-center justify-between gap-2 border-b px-5 py-3",
          PANEL_TONE[tone].header,
        )}
      >
        <div>
          <h2 className="text-base leading-6 font-semibold">{title}</h2>
          {description && (
            <p
              className={cn(
                "text-xs",
                tone === "neutral" ? "text-muted-foreground" : "opacity-80",
              )}
            >
              {description}
            </p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            className={cn(
              "text-xs underline underline-offset-2",
              tone === "neutral"
                ? "text-muted-foreground hover:text-foreground"
                : "opacity-80 hover:opacity-100",
            )}
          >
            {hrefLabel}
          </Link>
        )}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}
