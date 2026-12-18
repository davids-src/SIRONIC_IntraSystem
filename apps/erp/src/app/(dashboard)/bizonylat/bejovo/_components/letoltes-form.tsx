"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, Input, Label } from "@erp/ui";
import { letoltesAction } from "../actions";

export function LetoltesForm({ tol, ig }: { tol: string; ig: string }) {
  const [datumTol, setTol] = useState(tol);
  const [datumIg, setIg] = useState(ig);
  const [pending, start] = useTransition();
  const letolt = () =>
    start(async () => {
      const r = await letoltesAction(datumTol, datumIg);
      (r.success ? toast.success : toast.error)(r.message);
    });
  return (
    <div className="bg-card flex flex-wrap items-end gap-3 rounded-xl border p-4 shadow-sm">
      <div className="flex flex-col gap-1">
        <Label htmlFor="datum-tol">Számla kelte ettől</Label>
        <Input
          id="datum-tol"
          type="date"
          value={datumTol}
          onChange={(e) => setTol(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="datum-ig">eddig</Label>
        <Input
          id="datum-ig"
          type="date"
          value={datumIg}
          onChange={(e) => setIg(e.target.value)}
        />
      </div>
      <Button onClick={letolt} loading={pending} disabled={pending}>
        Letöltés a NAV-tól
      </Button>
      {pending && (
        <p className="text-muted-foreground text-sm">
          Számlánként kb. egy másodperc — ne zárd be az oldalt.
        </p>
      )}
    </div>
  );
}
