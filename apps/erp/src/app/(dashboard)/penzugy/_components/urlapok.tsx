"use client";

import { useActionState, useEffect, useRef, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@erp/ui";
import type { PenzugyValasz } from "../actions";

/** A form around server-rendered fields; shows the result and clears itself if asked. */
export function ActionForm({
  action,
  gomb,
  urit,
  className,
  children,
}: {
  action: (elozo: PenzugyValasz | null, f: FormData) => Promise<PenzugyValasz>;
  gomb: string;
  urit?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [allapot, kuld, folyamatban] = useActionState(action, null);
  const [, indit] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!allapot) return;
    if (!allapot.success) return void toast.error(allapot.message);
    toast.success(allapot.message);
    if (urit) form.current?.reset();
  }, [allapot, urit]);

  return (
    // Submitted by hand: a failed save must not wipe what was typed.
    <form
      ref={form}
      className={className ?? "flex flex-col gap-3"}
      onSubmit={(e) => {
        e.preventDefault();
        const adat = new FormData(e.currentTarget);
        indit(() => kuld(adat));
      }}
    >
      {children}
      <div>
        <Button type="submit" size="sm" loading={folyamatban} disabled={folyamatban}>
          {gomb}
        </Button>
      </div>
    </form>
  );
}

export function ActionButton({
  action,
  children,
  variant = "outline",
}: {
  action: () => Promise<PenzugyValasz>;
  children: ReactNode;
  variant?: "outline" | "ghost";
}) {
  const [folyamatban, indit] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      disabled={folyamatban}
      onClick={() =>
        indit(async () => {
          const r = await action();
          if (r.success) toast.success(r.message);
          else toast.error(r.message);
        })
      }
    >
      {children}
    </Button>
  );
}
