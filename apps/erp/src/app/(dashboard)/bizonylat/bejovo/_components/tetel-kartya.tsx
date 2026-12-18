"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge, Button, Input, Label, SearchSelect } from "@erp/ui";
import {
  SOR_ALLAPOT_LABELS,
  SOR_ALLAPOT_TONES,
  type BejovoSorDto,
  type SorCel,
} from "@erp/bizonylat/client";
import {
  automatikaKiAction,
  konyvelesAction,
  termekTalalatokAction,
  visszanyitAction,
  type Allapot,
  type TermekTalalat,
} from "../actions";

const SZAM = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 2 });
const CEL_LABELS: Record<SorCel, string> = {
  keszlet: "Árukészlet (bevételezés)",
  eszkoz: "Tárgyi eszköz",
  koltseg: "Csak költség",
};

export function TetelKartya({
  szamlaId,
  sor,
  penznem,
  celok,
  helyek,
}: {
  szamlaId: string;
  sor: BejovoSorDto;
  penznem: string;
  celok: SorCel[];
  helyek: Array<{ kod: string; nev: string }>;
}) {
  const j = sor.javaslat;
  const [cel, setCel] = useState<string>(j && celok.includes(j.cel) ? j.cel : "");
  const [termek, setTermek] = useState<{ id: string; nev: string } | null>(
    j?.termekId && j.termekNev ? { id: j.termekId, nev: j.termekNev } : null,
  );
  const [hely, setHely] = useState(j?.raktarhelyKod ?? helyek[0]?.kod ?? "");
  const [marka, setMarka] = useState(j?.marka ?? "");
  const [automatikus, setAutomatikus] = useState(j?.automatikus ?? false);
  const [q, setQ] = useState(sor.cikkszam ?? "");
  const [talalatok, setTalalatok] = useState<TermekTalalat[] | null>(null);
  const [pending, start] = useTransition();

  const futtat = (f: () => Promise<Allapot>) =>
    start(async () => {
      const r = await f();
      (r.success ? toast.success : toast.error)(r.message);
    });
  const nyitott = sor.allapot === "nyitott";
  const megszakadt = sor.allapot === "folyamatban";
  const hianyos = !cel || (cel === "keszlet" && !termek);
  const azon = `sor-${sor.index}`;

  return (
    <section className="bg-card flex flex-col gap-3 rounded-xl border p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{sor.megnevezes}</p>
          <p className="text-muted-foreground text-sm">
            {sor.cikkszam && `Cikkszám: ${sor.cikkszam} · `}
            {SZAM.format(sor.mennyiseg)} {sor.egyseg}
            {sor.netto !== undefined && ` · nettó ${SZAM.format(sor.netto)} ${penznem}`}
            {sor.afaKulcs !== undefined && ` · ÁFA ${Math.round(sor.afaKulcs * 100)}%`}
          </p>
        </div>
        <Badge variant={SOR_ALLAPOT_TONES[sor.allapot]}>
          {SOR_ALLAPOT_LABELS[sor.allapot]}
        </Badge>
      </div>

      {sor.konyveles && (
        <p className="text-muted-foreground text-sm">
          {sor.konyveles.automatikus && "Automatikusan könyvelve. "}
          {sor.konyveles.cimke &&
            `${sor.konyveles.cimke} → ${sor.konyveles.raktarhelyKod || "nincs raktárhely"}`}
          {sor.konyveles.eszkozIdk.map((id, i) => (
            <Link key={id} href={`/eszkoz/${id}`} className="mr-2 underline">
              {i + 1}. eszköz
            </Link>
          ))}
        </p>
      )}

      {sor.automatika && celok.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Ez a tétel a következő letöltésekkor automatikusan könyvelődik.</span>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => futtat(() => automatikaKiAction(szamlaId, sor.index))}
          >
            Kikapcsolás
          </Button>
        </div>
      )}

      {sor.allapot === "koltseg" && celok.length > 0 && (
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => futtat(() => visszanyitAction(szamlaId, sor.index))}
          >
            Visszanyitás
          </Button>
        </div>
      )}

      {megszakadt && celok.length > 0 && (
        <div>
          <Button
            variant="outline"
            size="sm"
            loading={pending}
            disabled={pending}
            onClick={() =>
              // The server replays the stored intent; this value only has to be allowed.
              futtat(() => konyvelesAction(szamlaId, sor.index, { cel: "koltseg" }))
            }
          >
            Könyvelés befejezése
          </Button>
        </div>
      )}

      {nyitott && celok.length > 0 && (
        <div className="grid items-end gap-3 md:grid-cols-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${azon}-cel`}>Hova kerüljön?</Label>
            <SearchSelect
              id={`${azon}-cel`}
              value={cel}
              onChange={(e) => setCel(e.target.value)}
            >
              <option value="">Válassz…</option>
              {celok.map((c) => (
                <option key={c} value={c}>
                  {CEL_LABELS[c]}
                </option>
              ))}
            </SearchSelect>
          </div>

          {cel === "keszlet" && (
            <>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${azon}-q`}>Árlista termék</Label>
                <div className="flex gap-2">
                  <Input
                    id={`${azon}-q`}
                    value={q}
                    placeholder="Név vagy kód"
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter")
                        start(async () => setTalalatok(await termekTalalatokAction(q)));
                    }}
                  />
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      start(async () => setTalalatok(await termekTalalatokAction(q)))
                    }
                  >
                    Keresés
                  </Button>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`${azon}-hely`}>Raktárhely</Label>
                <SearchSelect
                  id={`${azon}-hely`}
                  value={hely}
                  onChange={(e) => setHely(e.target.value)}
                >
                  <option value="">Nincs hozzárendelve</option>
                  {helyek.map((h) => (
                    <option key={h.kod} value={h.kod}>
                      {h.kod} — {h.nev}
                    </option>
                  ))}
                </SearchSelect>
              </div>
              <div className="text-sm md:col-span-3">
                {talalatok && (
                  <ul className="mb-2 divide-y rounded-md border">
                    {talalatok.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          className="hover:bg-muted w-full px-3 py-2 text-left"
                          onClick={() => {
                            setTermek({ id: t.id, nev: `${t.nev} (${t.kod})` });
                            setTalalatok(null);
                          }}
                        >
                          {t.nev}{" "}
                          <span className="text-muted-foreground">
                            {t.kod} · {t.egyseg}
                          </span>
                        </button>
                      </li>
                    ))}
                    {talalatok.length === 0 && (
                      <li className="px-3 py-2">
                        Nincs ilyen termék —{" "}
                        <Link href="/arlista/termekek/new" className="underline">
                          vedd fel az árlistába
                        </Link>
                        .
                      </li>
                    )}
                  </ul>
                )}
                Kiválasztva: <strong>{termek?.nev ?? "még nincs"}</strong>
              </div>
            </>
          )}

          {cel === "eszkoz" && (
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${azon}-marka`}>Márka (nem kötelező)</Label>
              <Input
                id={`${azon}-marka`}
                value={marka}
                onChange={(e) => setMarka(e.target.value)}
              />
            </div>
          )}

          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input
              type="checkbox"
              checked={automatikus}
              onChange={(e) => setAutomatikus(e.target.checked)}
            />
            Ettől a szállítótól ezt a tételt ezentúl automatikusan könyvelje így
          </label>
          <div className="flex justify-end">
            <Button
              loading={pending}
              disabled={pending || hianyos}
              onClick={() =>
                futtat(() =>
                  konyvelesAction(szamlaId, sor.index, {
                    cel: cel as SorCel,
                    termekId: cel === "keszlet" ? termek?.id : undefined,
                    raktarhelyKod: cel === "keszlet" ? hely : undefined,
                    marka: cel === "eszkoz" ? marka : undefined,
                    automatikus,
                  }),
                )
              }
            >
              Könyvelés
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
