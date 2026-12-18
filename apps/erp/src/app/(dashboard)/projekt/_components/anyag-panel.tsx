"use client";

import { useState } from "react";
import Link from "next/link";
import { Trash2Icon } from "lucide-react";
import { Badge, Button, Input, SearchSelect } from "@erp/ui";
import {
  MEGRENDELO_ALLAPOT_LABELS,
  MEGRENDELO_ALLAPOT_TONES,
  type MegrendeloAllapot,
} from "@erp/ertekesites/client";
import type { AnyagAllapot, ProjektRendeles } from "@/lib/projekt-anyagok";
import {
  addAnyagAction,
  anyagMegrendelokAction,
  feloldAnyagAction,
  foglalAnyagAction,
  removeAnyagAction,
  setAnyagSzuksegesAction,
} from "../anyag-actions";
import { useMuvelet } from "./kozos";
import { EmptyNote } from "./layout";
import { PartnerValaszto } from "@/components/partner-valaszto";
import type { PartnerOpcio } from "@erp/partner/client";

type Opcio = { id: string; nev: string };

function AnyagSorElem({
  projektId,
  a,
  szabad,
  szerkeszthet,
  foglalhat,
}: {
  projektId: string;
  a: AnyagAllapot;
  szabad?: number;
  szerkeszthet: boolean;
  foglalhat: boolean;
}) {
  const { futtat, pending } = useMuvelet();
  const [kell, setKell] = useState(String(a.szukseges));
  const [db, setDb] = useState("");
  const mennyiseg = Number(db.replace(",", "."));
  const ujKell = Number(kell.replace(",", "."));
  const foglalas = (action: typeof foglalAnyagAction) =>
    futtat(
      () => action(projektId, a.id, mennyiseg, crypto.randomUUID()),
      () => setDb(""),
    );

  return (
    <li className="flex flex-col gap-2 border-b py-3 text-sm last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{a.nev}</span>
        <div className="flex flex-wrap items-center gap-2">
          {a.foglalt >= a.szukseges ? (
            <Badge variant="success">Lefoglalva</Badge>
          ) : a.hianyzik > 0 ? (
            <Badge variant="warning">
              Hiányzik: {a.hianyzik} {a.egyseg}
            </Badge>
          ) : (
            <Badge variant="info">Megrendelve</Badge>
          )}
          {szerkeszthet && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${a.nev} törlése a listáról`}
              title={a.foglalt > 0 ? "Előbb oldd fel a foglalást" : "Törlés"}
              disabled={pending || a.foglalt > 0}
              onClick={() => futtat(() => removeAnyagAction(projektId, a.id))}
            >
              <Trash2Icon className="size-4" />
            </Button>
          )}
        </div>
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="flex items-center gap-2">
          Szükséges:
          {szerkeszthet ? (
            <>
              <Input
                className="h-8 w-24"
                inputMode="decimal"
                aria-label={`${a.nev}: szükséges mennyiség`}
                value={kell}
                onChange={(e) => setKell(e.target.value)}
              />
              {a.egyseg}
              {ujKell !== a.szukseges && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending || !(ujKell > 0)}
                  onClick={() =>
                    futtat(() => setAnyagSzuksegesAction(projektId, a.id, ujKell))
                  }
                >
                  Mentés
                </Button>
              )}
            </>
          ) : (
            <span>
              {a.szukseges} {a.egyseg}
            </span>
          )}
        </span>
        <span>
          Lefoglalt: {a.foglalt} {a.egyseg}
        </span>
        {a.rendelve > 0 && (
          <span>
            Megrendelés alatt: {a.rendelve} {a.egyseg}
          </span>
        )}
        {szabad !== undefined && (
          <span>
            Szabad készlet: {szabad} {a.egyseg}
          </span>
        )}
      </div>
      {foglalhat && a.arlistaTetelId && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="h-8 w-24"
            inputMode="decimal"
            aria-label={`${a.nev}: foglalandó vagy feloldandó mennyiség`}
            placeholder={a.egyseg}
            value={db}
            onChange={(e) => setDb(e.target.value)}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={pending || !(mennyiseg > 0)}
            onClick={() => foglalas(foglalAnyagAction)}
          >
            Lefoglalás
          </Button>
          {a.foglalt > 0 && (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending || !(mennyiseg > 0)}
              onClick={() => foglalas(feloldAnyagAction)}
            >
              Feloldás
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

function UjTetel({ projektId, termekek }: { projektId: string; termekek: Opcio[] }) {
  const { futtat, pending } = useMuvelet();
  const [tetel, setTetel] = useState("");
  const [db, setDb] = useState("1");
  const mennyiseg = Number(db.replace(",", "."));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-56 flex-1">
        <SearchSelect
          name="anyagTetel"
          aria-label="Termék az árlistából"
          value={tetel}
          onChange={(e) => setTetel(e.target.value)}
        >
          <option value="">Termék az árlistából…</option>
          {termekek.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nev}
            </option>
          ))}
        </SearchSelect>
      </div>
      <Input
        className="w-24"
        inputMode="decimal"
        aria-label="Szükséges mennyiség"
        value={db}
        onChange={(e) => setDb(e.target.value)}
      />
      <Button
        disabled={pending || !tetel || !(mennyiseg > 0)}
        onClick={() =>
          futtat(
            () => addAnyagAction(projektId, tetel, mennyiseg),
            () => {
              setTetel("");
              setDb("1");
            },
          )
        }
      >
        Hozzáadás
      </Button>
    </div>
  );
}

function Rendeles({
  projektId,
  hianyzok,
  partnerek,
  javaslat,
}: {
  projektId: string;
  hianyzok: AnyagAllapot[];
  partnerek: PartnerOpcio[];
  javaslat: Record<string, string>;
}) {
  const { futtat, pending } = useMuvelet();
  const [nyitva, setNyitva] = useState(false);
  const [valasztas, setValasztas] = useState<Record<string, string>>({});
  const beszallito = (id: string) => valasztas[id] ?? javaslat[id] ?? "";
  const kivalasztott = hianyzok
    .map((a) => ({ anyagId: a.id, beszallitoId: beszallito(a.id) }))
    .filter((v) => v.beszallitoId);

  if (!nyitva)
    return (
      <Button variant="outline" className="self-start" onClick={() => setNyitva(true)}>
        Megrendelőlap a hiányzó tételekről
      </Button>
    );
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
      <p className="text-muted-foreground">
        Beszállítónként egy piszkozat készül a hiányzó mennyiségekről. A beszállító nélkül
        hagyott tétel kimarad.
      </p>
      {hianyzok.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-2">
          <span className="min-w-48 flex-1">
            {a.nev} — {a.hianyzik} {a.egyseg}
          </span>
          <div className="min-w-56">
            <PartnerValaszto
              name={`beszallito-${a.id}`}
              aria-label={`${a.nev}: beszállító`}
              alapSzerep="beszallito"
              value={beszallito(a.id)}
              onChange={(e) => setValasztas((v) => ({ ...v, [a.id]: e.target.value }))}
              partnerek={partnerek}
              uresCimke="Nincs beszállító"
            />
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <Button
          disabled={pending || kivalasztott.length === 0}
          onClick={() =>
            futtat(
              () => anyagMegrendelokAction(projektId, kivalasztott),
              () => setNyitva(false),
            )
          }
        >
          Piszkozatok létrehozása
        </Button>
        <Button variant="ghost" onClick={() => setNyitva(false)}>
          Mégse
        </Button>
      </div>
    </div>
  );
}

export function AnyagPanel({
  projektId,
  anyagok,
  szabad,
  termekek,
  partnerek,
  javaslat,
  rendelesek,
  szerkeszthet,
  foglalhat,
  rendelhet,
}: {
  projektId: string;
  anyagok: AnyagAllapot[];
  szabad: Record<string, number>;
  termekek: Opcio[];
  partnerek: PartnerOpcio[];
  javaslat: Record<string, string>;
  rendelesek: ProjektRendeles[];
  szerkeszthet: boolean;
  foglalhat: boolean;
  rendelhet: boolean;
}) {
  const hianyzok = anyagok.filter((a) => a.hianyzik > 0);
  return (
    <div className="flex flex-col gap-3">
      {anyagok.length === 0 ? (
        <EmptyNote>Még nincs tétel az anyaglistán.</EmptyNote>
      ) : (
        <ul>
          {anyagok.map((a) => (
            <AnyagSorElem
              key={`${a.id}:${a.szukseges}`}
              projektId={projektId}
              a={a}
              szabad={a.arlistaTetelId ? szabad[a.arlistaTetelId] : undefined}
              szerkeszthet={szerkeszthet}
              foglalhat={foglalhat}
            />
          ))}
        </ul>
      )}
      {szerkeszthet && termekek.length > 0 && (
        <UjTetel projektId={projektId} termekek={termekek} />
      )}
      {rendelhet && hianyzok.length > 0 && (
        <Rendeles
          projektId={projektId}
          hianyzok={hianyzok}
          partnerek={partnerek}
          javaslat={javaslat}
        />
      )}
      {rendelesek.length > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          <span className="font-medium">A projekt megrendelőlapjai</span>
          {rendelesek.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2">
              <Link className="underline" href={`/ertekesites/megrendelok/${r.id}`}>
                {r.azonosito}
              </Link>
              <span>{r.beszallitoNev}</span>
              <span className="text-muted-foreground">
                {r.bruttoOsszeg.toLocaleString("hu-HU")} {r.penznem}
              </span>
              <Badge variant={MEGRENDELO_ALLAPOT_TONES[r.allapot as MegrendeloAllapot]}>
                {MEGRENDELO_ALLAPOT_LABELS[r.allapot as MegrendeloAllapot]}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
