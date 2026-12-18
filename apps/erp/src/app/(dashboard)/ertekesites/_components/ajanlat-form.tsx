"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { Button, Input, Label, Textarea, matchesSearch } from "@erp/ui";
import {
  AFA_KULCSOK,
  PENZNEMEK,
  SOR_TIPUSOK,
  SOR_TIPUS_LABELS,
  ajanlatOsszesites,
  type AjanlatDetail,
  type AjanlatSor,
} from "@erp/ertekesites/client";
import {
  arSnapshotAction,
  createAjanlatAction,
  updateAjanlatAction,
  type ErtekesitesFormState,
} from "../actions";
import {
  Field,
  FormSection,
  NativeSelect,
} from "@/app/(dashboard)/partner/_components/form-ui";
import { PartnerValaszto } from "@/components/partner-valaszto";
import type { PartnerOpcio } from "@erp/partner/client";
import { TetelKapcsolo } from "@/components/arlista/tetel-kapcsolo";
import { KapcsoltTetel } from "@/components/arlista/kapcsolt-tetel";
import type { KapcsoltTetelInfo } from "@/lib/tetel-kapcsolat";
import {
  kapcsolatNelkul,
  kapcsolatValtas,
  koltsegNelkul,
} from "@/lib/tetel-kapcsolat-szabalyok";

type ArlistaElem = {
  id: string;
  kod: string;
  nev: string;
  egyseg: string;
  forras: "termek" | "szolgaltatas";
  nettoAr?: number;
};

type SorAllapot = AjanlatSor & { key: string };

let seq = 0;
const kulcs = () => `s${seq++}`;
const FT = new Intl.NumberFormat("hu-HU");
const day = (iso?: string) => (iso ? iso.slice(0, 10) : "");

const keziSor = (): SorAllapot => ({
  key: kulcs(),
  forras: "kezi",
  sorTipus: "termek",
  leiras: "",
  mennyiseg: 1,
  egyseg: "db",
  nettoEgysegar: 0,
  afaKulcs: 27,
});

/**
 * The offer wizard (header, partner, lines from árlista / service / manual, discount). The totals
 * preview uses the same pure function the server recalculates with; árlistás prices come from a
 * snapshot fetched through a server action and are frozen into the line.
 */
export function AjanlatForm({
  ajanlat,
  partnerek,
  arlista,
  kapcsoltak = {},
  erdeklodo,
}: {
  ajanlat?: AjanlatDetail;
  partnerek: PartnerOpcio[];
  arlista: ArlistaElem[];
  /** The items the saved lines are linked to (they may no longer be pickable). */
  kapcsoltak?: Record<string, KapcsoltTetelInfo>;
  /** The lead the offer is being made from (new offers only). */
  erdeklodo?: { id: string; partnerId: string; uzletiEgyseg?: string };
}) {
  const router = useRouter();
  const action = ajanlat
    ? updateAjanlatAction.bind(null, ajanlat.id)
    : createAjanlatAction;
  const [state, formAction, pending] = useActionState(action, {
    success: false,
  } as ErtekesitesFormState);
  const [, startTransition] = useTransition();

  const [partnerId, setPartnerId] = useState(
    ajanlat?.partnerId ?? erdeklodo?.partnerId ?? "",
  );
  const [globKedv, setGlobKedv] = useState(
    ajanlat?.osszegek.globalisKedvezmenySzazalek ?? 0,
  );
  const [sorok, setSorok] = useState<SorAllapot[]>(
    () => ajanlat?.sorok.map((s) => ({ ...s, key: kulcs() })) ?? [],
  );
  const [kereses, setKereses] = useState("");
  const [foglalt, setFoglalt] = useState(false);

  useEffect(() => {
    if (state.success) {
      toast.success(state.message);
      router.push(`/ertekesites/ajanlatok/${state.id}`);
    } else if (state.message) toast.error(state.message);
    else if (state.fieldErrors)
      toast.error("A mentés nem sikerült — a hibák az űrlap tetején láthatók.");
  }, [state, router]);

  const osszesites = useMemo(() => ajanlatOsszesites(sorok, globKedv), [sorok, globKedv]);
  const talalatok = useMemo(() => {
    const q = kereses.trim();
    if (!q) return [];
    return arlista.filter((a) => matchesSearch(`${a.kod} ${a.nev}`, q)).slice(0, 12);
  }, [kereses, arlista]);

  const err = (name: string) =>
    !state.success ? state.fieldErrors?.[name]?.[0] : undefined;

  // Every validation error, including line fields that have no input of their own.
  const hibaLista = Object.entries((!state.success && state.fieldErrors) || {}).map(
    ([mezo, uzenetek]) => {
      const sor = /^sorok\.(\d+)\./.exec(mezo);
      const elotag = sor ? `${Number(sor[1]) + 1}. tétel: ` : "";
      return `${elotag}${uzenetek.join(", ")}`;
    },
  );

  const frissit = (key: string, mezok: Partial<SorAllapot>) =>
    setSorok((l) => l.map((s) => (s.key === key ? { ...s, ...mezok } : s)));

  /** The frozen line data of an item priced for the chosen partner. */
  async function arlistaAdat(tetelId: string) {
    if (!partnerId) {
      toast.error(
        "Előbb válassz partnert — az árak az ő árazási profilja szerint számolódnak.",
      );
      return null;
    }
    setFoglalt(true);
    const r = await arSnapshotAction(tetelId, partnerId);
    setFoglalt(false);
    if (!r.ok) {
      toast.error(r.message);
      return null;
    }
    const snap = r.snapshot;
    return {
      arlistaTetelId: tetelId,
      forras: snap.forras,
      sorTipus:
        snap.forras === "termek" ? ("termek" as const) : ("szolgaltatas" as const),
      leiras: snap.nev,
      egyseg: snap.egyseg,
      nettoEgysegar: snap.vegAr,
      afaKulcs: snap.afaKulcs,
      arSnapshot: snap,
    };
  }

  async function arlistabol(elem: ArlistaElem) {
    const adat = await arlistaAdat(elem.id);
    if (!adat) return;
    setSorok((l) => [...l, { key: kulcs(), mennyiseg: 1, ...adat }]);
    setKereses("");
  }

  async function tetelValtas(sor: SorAllapot, id: string) {
    const fajta = kapcsolatValtas(sor, id);
    if (fajta === "bontas")
      setSorok((l) => l.map((s) => (s.key === sor.key ? kapcsolatNelkul(s) : s)));
    else if (fajta === "kapcsolas") frissit(sor.key, { arlistaTetelId: id });
    else if (fajta === "csere") {
      const adat = await arlistaAdat(id);
      if (adat)
        setSorok((l) =>
          l.map((s) => (s.key === sor.key ? { ...koltsegNelkul(s), ...adat } : s)),
        );
    }
  }

  /** The partner decides the price multiplier: changing it re-freezes every árlistás line. */
  function partnerValtas(uj: string) {
    setPartnerId(uj);
    const erintett = sorok.filter((s) => s.arSnapshot);
    if (!uj || erintett.length === 0) return;
    startTransition(async () => {
      setFoglalt(true);
      for (const s of erintett) {
        const r = await arSnapshotAction(
          s.arSnapshot!.tetelId,
          uj,
          s.arSnapshot?.egysegDb ?? undefined,
        );
        if (r.ok)
          frissit(s.key, {
            arSnapshot: r.snapshot,
            nettoEgysegar: r.snapshot.vegAr,
            afaKulcs: r.snapshot.afaKulcs,
          });
        else toast.error(`${s.leiras}: ${r.message}`);
      }
      setFoglalt(false);
      toast.info("Az árlistás tételek ára az új partner profilja szerint újraszámolva.");
    });
  }

  const kuldendoSorok = sorok.map((s) => {
    const rest = { ...s } as Partial<SorAllapot>;
    delete rest.key;
    return rest;
  });

  return (
    <form action={formAction} className="flex flex-col gap-4 md:gap-5">
      <input type="hidden" name="sorok" value={JSON.stringify(kuldendoSorok)} />
      {erdeklodo && <input type="hidden" name="erdeklodoId" value={erdeklodo.id} />}
      {state.success === false && state.message && (
        <p className="text-destructive text-sm">{state.message}</p>
      )}
      {hibaLista.length > 0 && (
        <ul role="alert" className="text-destructive list-disc pl-5 text-sm">
          {hibaLista.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
      )}

      <FormSection title="1. Fejléc és partner" columns={2}>
        <Field
          label="Ajánlat címe"
          htmlFor="cim"
          required
          error={err("cim")}
          className="sm:col-span-2"
        >
          <Input id="cim" name="cim" defaultValue={ajanlat?.cim} />
        </Field>
        <Field label="Partner" htmlFor="partnerId" required error={err("partnerId")}>
          <PartnerValaszto
            fajta="vevo"
            id="partnerId"
            name="partnerId"
            value={partnerId}
            onChange={(e) => partnerValtas(e.target.value)}
            uresCimke="Válassz vevőt"
            partnerek={partnerek}
          />
        </Field>
        <Field label="Pénznem" htmlFor="penznem">
          <NativeSelect
            id="penznem"
            name="penznem"
            defaultValue={ajanlat?.penznem ?? "HUF"}
            options={PENZNEMEK.map((p) => ({ value: p, label: p }))}
          />
        </Field>
        <Field label="Érvényesség" htmlFor="ervenyesseg" error={err("ervenyesseg")}>
          <Input
            id="ervenyesseg"
            name="ervenyesseg"
            type="date"
            defaultValue={day(ajanlat?.ervenyesseg)}
          />
        </Field>
        <Field label="Üzleti egység" htmlFor="uzletiEgyseg">
          <Input
            id="uzletiEgyseg"
            name="uzletiEgyseg"
            defaultValue={ajanlat?.uzletiEgyseg ?? erdeklodo?.uzletiEgyseg}
          />
        </Field>
        <Field
          label="Megjegyzés (az ajánlaton is megjelenik)"
          htmlFor="megjegyzes"
          className="sm:col-span-2"
        >
          <Textarea
            id="megjegyzes"
            name="megjegyzes"
            rows={3}
            defaultValue={ajanlat?.megjegyzes}
          />
        </Field>
      </FormSection>

      <FormSection
        title="2. Tételek"
        description="Árlistából (a partner árazási profilja szerint befagyasztott ár) vagy kézzel felvett tételek. Az opcionálisnak jelölt tétel nem számít bele a végösszegbe."
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="arlista-kereses">
            Keresés az árlistában (termék, szolgáltatás)
          </Label>
          <Input
            id="arlista-kereses"
            value={kereses}
            onChange={(e) => setKereses(e.target.value)}
            placeholder="Kód vagy név…"
            autoComplete="off"
          />
          {talalatok.length > 0 && (
            <ul className="bg-card divide-y rounded-md border text-sm">
              {talalatok.map((a) => (
                <li key={`${a.forras}-${a.id}`}>
                  <button
                    type="button"
                    disabled={foglalt}
                    onClick={() => arlistabol(a)}
                    className="hover:bg-muted flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
                  >
                    <span>
                      <span className="text-muted-foreground mr-2 font-mono text-xs">
                        {a.kod}
                      </span>
                      {a.nev}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {a.forras === "termek" ? "Termék" : "Szolgáltatás"}
                      {a.nettoAr != null ? ` · ${FT.format(a.nettoAr)} Ft` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSorok((l) => [...l, keziSor()])}
            >
              <PlusIcon className="mr-1 size-4" />
              Kézi tétel
            </Button>
          </div>
          {err("sorok") && <p className="text-destructive text-sm">{err("sorok")}</p>}
        </div>

        {sorok.length === 0 ? (
          <p className="text-muted-foreground text-sm">Még nincs tétel.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead className="text-muted-foreground text-left text-xs">
                <tr>
                  <th className="p-1">Megnevezés</th>
                  <th className="p-1">Típus</th>
                  <th className="p-1">Menny.</th>
                  <th className="p-1">Egység</th>
                  <th className="p-1">Nettó egységár</th>
                  <th className="p-1">ÁFA</th>
                  <th className="p-1">Kedv. %</th>
                  <th className="p-1 text-center">Opcionális</th>
                  <th className="p-1 text-right">Nettó összesen</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sorok.map((s, i) => {
                  const zarolt = Boolean(s.arSnapshot) && !s.arSnapshot?.egyedi;
                  const p = osszesites.sorok[i];
                  return (
                    <tr key={s.key} className="border-t align-top">
                      <td className="p-1">
                        <Input
                          aria-label="Megnevezés"
                          value={s.leiras}
                          onChange={(e) => frissit(s.key, { leiras: e.target.value })}
                        />
                        {s.arSnapshot && (
                          <p className="text-muted-foreground mt-0.5 text-xs">
                            {s.arSnapshot.kod} · befagyasztott ár (
                            {day(s.arSnapshot.keszult)})
                          </p>
                        )}
                        <TetelKapcsolo
                          value={s.arlistaTetelId}
                          tetelek={arlista}
                          kapcsolt={kapcsoltak[s.arlistaTetelId ?? ""]}
                          disabled={foglalt}
                          onValueChange={(id) => tetelValtas(s, id)}
                        />
                        <KapcsoltTetel tetel={kapcsoltak[s.arlistaTetelId ?? ""]} />
                      </td>
                      <td className="p-1">
                        <NativeSelect
                          aria-label="Típus"
                          value={s.sorTipus}
                          disabled={s.forras === "termek"}
                          onChange={(e) =>
                            frissit(s.key, {
                              sorTipus: e.target.value as AjanlatSor["sorTipus"],
                            })
                          }
                          options={SOR_TIPUSOK.map((t) => ({
                            value: t,
                            label: SOR_TIPUS_LABELS[t],
                          }))}
                        />
                      </td>
                      <td className="w-20 p-1">
                        <Input
                          aria-label="Mennyiség"
                          type="number"
                          min="0"
                          step="any"
                          value={s.mennyiseg}
                          onChange={(e) =>
                            frissit(s.key, { mennyiseg: Number(e.target.value) })
                          }
                        />
                      </td>
                      <td className="w-20 p-1">
                        <Input
                          aria-label="Egység"
                          value={s.egyseg}
                          onChange={(e) => frissit(s.key, { egyseg: e.target.value })}
                        />
                      </td>
                      <td className="w-32 p-1">
                        <Input
                          aria-label="Nettó egységár"
                          type="number"
                          min="0"
                          step="any"
                          value={s.nettoEgysegar}
                          readOnly={zarolt}
                          onChange={(e) =>
                            frissit(s.key, { nettoEgysegar: Number(e.target.value) })
                          }
                        />
                      </td>
                      <td className="w-24 p-1">
                        <NativeSelect
                          aria-label="ÁFA"
                          value={String(s.afaKulcs)}
                          disabled={Boolean(s.arSnapshot)}
                          onChange={(e) =>
                            frissit(s.key, { afaKulcs: Number(e.target.value) })
                          }
                          options={AFA_KULCSOK.map((k) => ({
                            value: String(k),
                            label: `${k}%`,
                          }))}
                        />
                      </td>
                      <td className="w-20 p-1">
                        <Input
                          aria-label="Kedvezmény százalék"
                          type="number"
                          min="0"
                          max="100"
                          value={s.kedvezmenySzazalek ?? 0}
                          onChange={(e) =>
                            frissit(s.key, { kedvezmenySzazalek: Number(e.target.value) })
                          }
                        />
                      </td>
                      <td className="p-1 text-center">
                        <input
                          type="checkbox"
                          aria-label="Opcionális tétel"
                          className="accent-primary mt-2.5 size-4"
                          checked={Boolean(s.opcionalis)}
                          onChange={(e) =>
                            frissit(s.key, { opcionalis: e.target.checked })
                          }
                        />
                      </td>
                      <td className="p-1 text-right whitespace-nowrap">
                        {FT.format(Math.round(p?.nettoKedvezmeny ?? 0))} Ft
                      </td>
                      <td className="p-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Tétel törlése"
                          onClick={() =>
                            setSorok((l) => l.filter((x) => x.key !== s.key))
                          }
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </FormSection>

      <FormSection title="3. Kedvezmény és végösszeg" columns={2}>
        <Field
          label="Globális kedvezmény (%)"
          htmlFor="globalisKedvezmenySzazalek"
          error={err("globalisKedvezmenySzazalek")}
        >
          <Input
            id="globalisKedvezmenySzazalek"
            name="globalisKedvezmenySzazalek"
            type="number"
            min="0"
            max="100"
            step="any"
            value={globKedv}
            onChange={(e) => setGlobKedv(Number(e.target.value))}
          />
        </Field>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Nettó összesen</dt>
          <dd className="text-right">{FT.format(osszesites.nettoOsszeg)} Ft</dd>
          {osszesites.globalisKedvezmenyOsszeg > 0 && (
            <>
              <dt className="text-muted-foreground">Kedvezmény</dt>
              <dd className="text-right">
                -{FT.format(osszesites.globalisKedvezmenyOsszeg)} Ft
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">ÁFA</dt>
          <dd className="text-right">{FT.format(osszesites.afaOsszeg)} Ft</dd>
          <dt className="font-semibold">Bruttó végösszeg</dt>
          <dd className="text-right font-semibold">
            {FT.format(osszesites.bruttoOsszeg)} Ft
          </dd>
          {osszesites.opcionalis && (
            <>
              <dt className="text-muted-foreground">Opcionális tételek (bruttó)</dt>
              <dd className="text-muted-foreground text-right">
                {FT.format(osszesites.opcionalis.brutto)} Ft
              </dd>
            </>
          )}
        </dl>
        <p className="text-muted-foreground text-xs sm:col-span-2">
          Az előnézet tájékoztató: mentéskor a szerver újraszámolja az összegeket.
        </p>
      </FormSection>

      <div className="flex gap-2">
        <Button type="submit" disabled={pending || foglalt}>
          {ajanlat ? "Ajánlat mentése" : "Ajánlat létrehozása"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Mégse
        </Button>
      </div>
    </form>
  );
}
