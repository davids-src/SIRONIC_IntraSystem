import Link from "next/link";
import { AlertTriangleIcon, CircleAlertIcon, InfoIcon } from "lucide-react";
import { cn, type BadgeTone } from "@erp/ui";

const TONE_BOX: Record<BadgeTone, string> = {
  success: "border-success-border bg-success-soft text-success-soft-foreground",
  warning: "border-warning-border bg-warning-soft text-warning-soft-foreground",
  danger: "border-danger-border bg-danger-soft text-danger-soft-foreground",
  info: "border-info-border bg-info-soft text-info-soft-foreground",
  neutral: "border-border bg-muted/60 text-foreground",
};

export type DetailAlert = {
  tone: Exclude<BadgeTone, "success" | "neutral">;
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
};

/** What needs attention right now, colour = urgency. Renders nothing when there is nothing. */
export function AlertList({ alerts }: { alerts: DetailAlert[] }) {
  if (alerts.length === 0) return null;
  return (
    <div className="flex flex-col gap-2" role="region" aria-label="Figyelmeztetések">
      {alerts.map((a) => {
        const Icon =
          a.tone === "danger"
            ? CircleAlertIcon
            : a.tone === "warning"
              ? AlertTriangleIcon
              : InfoIcon;
        return (
          <div
            key={a.title}
            className={cn(
              "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
              TONE_BOX[a.tone],
            )}
          >
            <Icon className="mt-0.5 size-4 shrink-0" />
            <div className="flex-1">
              <p className="font-medium">{a.title}</p>
              {a.description && <p className="opacity-90">{a.description}</p>}
            </div>
            {a.href && (
              <Link
                href={a.href}
                className="shrink-0 font-medium underline underline-offset-2"
              >
                {a.hrefLabel ?? "Megnyitás"}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
