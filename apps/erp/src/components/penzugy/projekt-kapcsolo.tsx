"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, SearchSelect } from "@erp/ui";
import {
  projektAjanlatbolAction,
  projektKapcsolasAction,
  type PenzugyEredmeny,
} from "./actions";

type Projekt = { id: string; azonosito: string; nev: string };

export function ProjektKapcsolo({
  ajanlatId,
  kapcsolt,
  szabad,
  kezelheto,
  letrehozhato,
}: {
  ajanlatId: string;
  kapcsolt: Projekt[];
  /** Unlinked projects of the same partner. */
  szabad: Projekt[];
  kezelheto: boolean;
  letrehozhato: boolean;
}) {
  const router = useRouter();
  const [pending, indit] = useTransition();
  const [valasztott, setValasztott] = useState("");

  const futtat = (fn: () => Promise<PenzugyEredmeny>) =>
    indit(async () => {
      const r = await fn();
      if (r.success) {
        toast.success(r.message);
        setValasztott("");
        router.refresh();
      } else toast.error(r.message);
    });

  return (
    <div className="flex flex-col gap-3 text-sm">
      {kapcsolt.length === 0 && (
        <p className="text-muted-foreground">Ebből az ajánlatból még nincs projekt.</p>
      )}
      {kapcsolt.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-2">
          <Link className="underline" href={`/projekt/${p.id}`}>
            {p.azonosito} · {p.nev}
          </Link>
          {kezelheto && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => futtat(() => projektKapcsolasAction(ajanlatId, p.id, false))}
            >
              Leválasztás
            </Button>
          )}
        </div>
      ))}
      {kezelheto && szabad.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-muted-foreground mb-1 text-xs">
            A partner meglévő projektjei
          </legend>
          <SearchSelect
            aria-label="Kapcsolandó projekt"
            value={valasztott}
            onValueChange={setValasztott}
          >
            <option value="">Válassz projektet</option>
            {szabad.map((p) => (
              <option key={p.id} value={p.id}>
                {p.azonosito} · {p.nev}
              </option>
            ))}
          </SearchSelect>
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending || !valasztott}
              onClick={() =>
                futtat(() => projektKapcsolasAction(ajanlatId, valasztott, true))
              }
            >
              Kijelölt projekt kapcsolása
            </Button>
          </div>
        </fieldset>
      )}
      {kezelheto && letrehozhato && kapcsolt.length === 0 && (
        <div>
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => futtat(() => projektAjanlatbolAction(ajanlatId))}
          >
            Projekt létrehozása az ajánlatból
          </Button>
        </div>
      )}
    </div>
  );
}
