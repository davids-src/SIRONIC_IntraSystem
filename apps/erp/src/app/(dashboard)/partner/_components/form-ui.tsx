import type { ReactNode } from "react";
import { Label, cn, SearchSelect, type SearchSelectProps } from "@erp/ui";

/** Small presentational helpers shared by the Partner forms and detail pages (no state). */

export function FormSection({
  title,
  description,
  children,
  columns = 1,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  columns?: 1 | 2;
}) {
  return (
    <section className="bg-card flex flex-col overflow-hidden rounded-xl border shadow-sm">
      <div className="bg-card-header border-b px-5 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && (
          <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>
        )}
      </div>
      <div className={cn("grid gap-4 p-5", columns === 2 && "sm:grid-cols-2")}>
        {children}
      </div>
    </section>
  );
}

export function Field({
  label,
  htmlFor,
  required,
  error,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}

/** `SearchSelect` fed by an option list (the name is historic: it is no longer a native select). */
export function NativeSelect({
  options,
  placeholder,
  ...props
}: Omit<SearchSelectProps, "options" | "children" | "placeholder"> & {
  options: Array<{ value: string; label: string }>;
  /** Label of the empty ("nothing chosen") entry; without it there is none. */
  placeholder?: string;
}) {
  return (
    <SearchSelect
      {...props}
      options={
        placeholder !== undefined
          ? [{ value: "", label: placeholder }, ...options]
          : options
      }
    />
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  chips,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  chips?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
        {chips && <div className="flex flex-wrap gap-1.5">{chips}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Facts({ items }: { items: Array<{ label: string; value?: ReactNode }> }) {
  const shown = items.filter(
    (i) => i.value !== undefined && i.value !== null && i.value !== "",
  );
  if (shown.length === 0)
    return <p className="text-muted-foreground text-sm">Nincs megadott adat.</p>;
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {shown.map((i) => (
        <div key={i.label}>
          <dt className="text-muted-foreground text-xs">{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-card flex flex-col overflow-hidden rounded-xl border shadow-sm">
      <div className="bg-card-header border-b px-5 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="text-muted-foreground text-xs">{description}</p>}
      </div>
      <div className="flex flex-col gap-3 p-5">{children}</div>
    </section>
  );
}

export function formatCim(c?: {
  iranyitoszam?: string;
  varos?: string;
  utca?: string;
  orszag?: string;
}): string | undefined {
  if (!c) return undefined;
  const line = [[c.iranyitoszam, c.varos].filter(Boolean).join(" "), c.utca, c.orszag]
    .filter(Boolean)
    .join(", ");
  return line || undefined;
}
