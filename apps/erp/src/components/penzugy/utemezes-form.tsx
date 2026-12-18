"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input } from "@erp/ui";
import type { UtemezesForras, UtemezesTetel } from "@erp/ertekesites/client";
import { utemezesMentesAction } from "./actions";

type Sor = { esedekes: string; osszeg: string; megjegyzes: string };

const FELOSZTASOK = [[100], [50, 50], [30, 70], [30, 40, 30]];

export function UtemezesForm({
  forras,
  forrasId,
  tetelek,
  teljes,
  penznem,
}: {
  forras: UtemezesForras;
  forrasId: string;
  tetelek: UtemezesTetel[];
  /** Gross total of the offer; without it there are no percentage presets. */
  teljes?: number;
  penznem: string;
}) {
  const router = useRouter();
  const [pending, indit] = useTransition();
  const [sorok, setSorok] = useState<Sor[]>(
    tetelek.map((t) => ({
      esedekes: t.esedekes,
      osszeg: String(t.osszeg),
      megjegyzes: t.megjegyzes ?? "",
    })),
  );
  const modosit = (i: number, m: Partial<Sor>) =>
    setSorok((s) => s.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const osszesen = sorok.reduce((s, x) => s + (Number(x.osszeg) || 0), 0);

  /** Amounts by percentage; the last one takes the rounding, dates typed earlier stay. */
  function feloszt(szazalekok: number[]) {
    if (teljes === undefined) return;
    let hatra = teljes;
    setSorok(
      szazalekok.map((sz, i) => {
        const osszeg =
          i === szazalekok.length - 1
            ? Math.round(hatra * 100) / 100
            : Math.round((teljes * sz) / 100);
        hatra -= osszeg;
        return {
          esedekes: sorok[i]?.esedekes ?? "",
          osszeg: String(osszeg),
          megjegyzes: `${sz}%`,
        };
      }),
    );
  }

  function ment() {
    indit(async () => {
      const r = await utemezesMentesAction(
        forras,
        forrasId,
        sorok.map((s) => ({
          esedekes: s.esedekes,
          osszeg: Number(s.osszeg),
          megjegyzes: s.megjegyzes || undefined,
        })),
      );
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {sorok.map((s, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[10rem_10rem_1fr_auto]">
          <Input
            type="date"
            aria-label="Várható fizetés napja"
            value={s.esedekes}
            onChange={(e) => modosit(i, { esedekes: e.target.value })}
          />
          <Input
            type="number"
            min="0"
            step="any"
            aria-label={`Bruttó összeg (${penznem})`}
            placeholder={`Bruttó (${penznem})`}
            value={s.osszeg}
            onChange={(e) => modosit(i, { osszeg: e.target.value })}
          />
          <Input
            aria-label="Megjegyzés"
            placeholder="Megjegyzés (pl. előleg)"
            value={s.megjegyzes}
            onChange={(e) => modosit(i, { megjegyzes: e.target.value })}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSorok((x) => x.filter((_, j) => j !== i))}
          >
            Törlés
          </Button>
        </div>
      ))}
      <p className="text-muted-foreground text-sm">
        Ütemezve: {osszesen.toLocaleString("hu-HU")} {penznem}
        {teljes !== undefined &&
          ` / ${teljes.toLocaleString("hu-HU")} ${penznem} (bruttó)`}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setSorok((x) => [...x, { esedekes: "", osszeg: "", megjegyzes: "" }])
          }
        >
          Részlet hozzáadása
        </Button>
        {teljes !== undefined &&
          FELOSZTASOK.map((f) => (
            <Button
              key={f.join("-")}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => feloszt(f)}
            >
              {f.join("–")}%
            </Button>
          ))}
        <Button type="button" size="sm" disabled={pending} onClick={ment}>
          Ütemterv mentése
        </Button>
      </div>
    </div>
  );
}
