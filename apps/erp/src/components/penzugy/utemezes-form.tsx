"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input, SearchSelect } from "@erp/ui";
import {
  UTEMEZES_TIPUSOK,
  UTEMEZES_TIPUS_LABELS,
  type UtemezesForras,
  type UtemezesTetel,
  type UtemezesTipus,
} from "@erp/ertekesites/client";
import { utemezesMentesAction } from "./actions";

type Sor = {
  tipus: UtemezesTipus;
  esedekes: string;
  napok: string;
  fazisId: string;
  osszeg: string;
  megjegyzes: string;
};

const URES: Sor = {
  tipus: "datum",
  esedekes: "",
  napok: "",
  fazisId: "",
  osszeg: "",
  megjegyzes: "",
};

const FELOSZTASOK = [[100], [50, 50], [30, 70], [30, 40, 30]];

export function UtemezesForm({
  forras,
  forrasId,
  tetelek,
  teljes,
  penznem,
  fazisok = [],
}: {
  forras: UtemezesForras;
  forrasId: string;
  tetelek: UtemezesTetel[];
  /** Gross total of the offer; without it there are no percentage presets. */
  teljes?: number;
  penznem: string;
  /** Phases of the linked project(s), for instalments tied to one. */
  fazisok?: Array<{ value: string; label: string }>;
}) {
  const router = useRouter();
  const [pending, indit] = useTransition();
  const [sorok, setSorok] = useState<Sor[]>(
    tetelek.map((t) => ({
      tipus: t.tipus ?? "datum",
      esedekes: t.esedekes ?? "",
      napok: t.napok === undefined ? "" : String(t.napok),
      fazisId: t.fazisId ?? "",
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
          ...(sorok[i] ?? URES),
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
          tipus: s.tipus,
          esedekes: s.tipus === "datum" ? s.esedekes : undefined,
          napok: s.tipus === "datum" || s.napok === "" ? undefined : Number(s.napok),
          fazisId: s.tipus === "fazis" ? s.fazisId : undefined,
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
        <div key={i} className="grid gap-2 sm:grid-cols-[12rem_10rem_10rem_1fr_auto]">
          <SearchSelect
            aria-label="Mikor esedékes"
            value={s.tipus}
            onValueChange={(v) => modosit(i, { tipus: v as UtemezesTipus })}
            options={UTEMEZES_TIPUSOK.map((t) => ({
              value: t,
              label: UTEMEZES_TIPUS_LABELS[t],
            }))}
          />
          {s.tipus === "datum" ? (
            <Input
              type="date"
              aria-label="Várható fizetés napja"
              value={s.esedekes}
              onChange={(e) => modosit(i, { esedekes: e.target.value })}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {s.tipus === "fazis" && (
                <SearchSelect
                  aria-label="Projekt fázis"
                  placeholder="Fázis"
                  value={s.fazisId}
                  onValueChange={(v) => modosit(i, { fazisId: v })}
                  options={fazisok}
                />
              )}
              <Input
                type="number"
                min="0"
                max="365"
                aria-label="Ennyi nappal utána"
                placeholder={`+ nap (${s.tipus === "teljesites" ? 30 : 8})`}
                value={s.napok}
                onChange={(e) => modosit(i, { napok: e.target.value })}
              />
            </div>
          )}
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
          onClick={() => setSorok((x) => [...x, URES])}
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
