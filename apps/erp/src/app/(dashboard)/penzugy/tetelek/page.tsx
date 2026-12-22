import Link from "next/link";
import { hasPermission } from "@erp/auth";
import { Badge, Button, Container, Input } from "@erp/ui";
import { penzugyApi } from "@erp/penzugy";
import {
  KATEGORIA_LABELS,
  PENZUGY_PERMISSIONS as P,
  elofordulasok,
  napHozzaad,
  type KeziTetel,
  type Szabaly,
} from "@erp/penzugy/client";
import { bizonylatCashflowApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as B } from "@erp/bizonylat/client";
import { eszkozApi } from "@erp/eszkoz";
import { projektKapcsolatApi } from "@erp/projekt";
import { budapestNap } from "@erp/lib/utils";
import {
  Field,
  NativeSelect,
  PageHeader,
  Section,
} from "@/app/(dashboard)/partner/_components/form-ui";
import { penz } from "@/lib/penzugy/figyelmeztetesek";
import { koltsegBrutto } from "@/lib/penzugy/cashflow";
import {
  lehetsegesDuplikatumok,
  lehetsegesEszkozDuplikatumok,
} from "@/lib/penzugy/duplikatum";
import { eszkozBrutto } from "@/lib/penzugy/eszkoz-koltseg";
import { cimToredek, ismetlodoIllesztes } from "@/lib/penzugy/illesztes";
import { ActionButton, ActionForm } from "../_components/urlapok";
import { TetelMezok } from "./mezok";
import {
  archivalAction,
  bejovoFizetveAction,
  bejovoPotlasAction,
  bejovoRegiFizetveAction,
  eszkozParositasAction,
  kivetelAction,
  koltsegKapcsolasAction,
  koltsegLevalasztasAction,
  koltsegParositasAction,
  szabalyAction,
  tetelAction,
  tetelFizetveAction,
} from "../actions";

const ismetles = (s: Szabaly) =>
  s.gyakorisag === "heti"
    ? `${s.minden > 1 ? `${s.minden} hetente` : "hetente"}`
    : `${s.minden > 1 ? `${s.minden} havonta` : "havonta"}, a hónap ${s.napAHonapban ?? Number(s.kezdet.slice(8))}. napján`;

export default async function TetelekPage({
  searchParams,
}: {
  /** `szamla` + `sor`: a new recurring item pre-filled from an invoice line. */
  searchParams: Promise<{
    tetel?: string;
    szabaly?: string;
    szamla?: string;
    sor?: string;
  }>;
}) {
  const q = await searchParams;
  const ma = budapestNap(new Date());
  const [
    tetelek,
    szabalyok,
    bejovo,
    koltsegek,
    kapcsolatok,
    projektek,
    irhat,
    potolhat,
    eszkozok,
  ] = await Promise.all([
    penzugyApi.listTetelek(),
    penzugyApi.listSzabalyok(),
    bizonylatCashflowApi.listBejovo(),
    projektKapcsolatApi.listKoltsegek(),
    penzugyApi.listKoltsegKapcsolatok(),
    projektKapcsolatApi.list(),
    hasPermission(P.write),
    hasPermission(B.bejovoWrite),
    eszkozApi.listBeszerzesek(),
  ]);
  const projektOpciok = projektek.map((p) => ({
    value: p.id,
    label: `${p.azonosito} · ${p.nev}`,
  }));
  const szamlaOpciok = bejovo.szamlak.map((s) => ({
    value: s.id,
    label: `${s.szallitoNev} · ${s.szamlaszam} · ${penz(s.brutto, s.penznem)}`,
  }));
  const szerkTetel: KeziTetel | undefined = tetelek.find((t) => t.id === q.tetel);
  const szerkSzabaly = szabalyok.find((s) => s.id === q.szabaly);
  const illesztes = ismetlodoIllesztes(szabalyok, bejovo.szamlak);
  const szallitok = new Map(
    bejovo.szamlak.flatMap((s) =>
      s.szallitoAdoszam ? [[s.szallitoAdoszam, s.szallitoNev] as const] : [],
    ),
  );
  if (szerkSzabaly?.szamlazoAdoszam && !szallitok.has(szerkSzabaly.szamlazoAdoszam))
    szallitok.set(szerkSzabaly.szamlazoAdoszam, "Korábbi szállító");
  const minta = bejovo.szamlak.find((s) => s.id === q.szamla);
  const mintaSor = minta?.sorok?.[Number(q.sor)];
  const kulcs = Math.round((mintaSor?.afaKulcs ?? 0) * 100);
  const vazlat: Szabaly | undefined =
    !szerkSzabaly && minta && mintaSor
      ? {
          id: "",
          irany: "kiadas",
          megnevezes: cimToredek(mintaSor.megnevezes),
          kategoria: "fix",
          osszeg: Math.round((mintaSor.netto ?? 0) * (1 + (mintaSor.afaKulcs ?? 0))),
          penznem: minta.penznem,
          kezdet: minta.teljesites ?? minta.kiallitas,
          gyakorisag: "havi",
          minden: 1,
          afaKulcs: [27, 18, 5].includes(kulcs) ? kulcs : undefined,
          szamlazoAdoszam: minta.szallitoAdoszam,
          tetelCim: cimToredek(mintaSor.megnevezes),
          kivetelek: [],
        }
      : undefined;
  const urlap = szerkSzabaly ?? vazlat;
  const fizetetlen = bejovo.szamlak
    .filter((s) => !s.fizetve)
    .sort((a, b) => (a.hatarido ?? a.kiallitas).localeCompare(b.hatarido ?? b.kiallitas));
  const kapcsolt = new Map(
    kapcsolatok.map((k) => [k.projektKoltsegId, k.bejovoSzamlaId]),
  );
  const szamlaNev = new Map(szamlaOpciok.map((o) => [o.value, o.label]));
  const duplikatumok = lehetsegesDuplikatumok(koltsegek, bejovo.szamlak, kapcsolatok);
  const eszkozDuplikatumok = lehetsegesEszkozDuplikatumok(eszkozok, bejovo.szamlak);

  return (
    <Container className="flex max-w-5xl flex-col gap-4 md:gap-5">
      <PageHeader
        title="Kiadások és tételek"
        subtitle="Ami nem ajánlatból és számlából jön: bérek, bérleti díj, hitel, egyszeri költségek és bevételek."
      />

      {irhat && (
        <Section
          title={szerkSzabaly ? "Ismétlődő tétel szerkesztése" : "Új ismétlődő tétel"}
          description="Például bér minden hónap 10-én. A hétvégére eső nap hétfőre csúszik."
        >
          <ActionForm
            key={szerkSzabaly?.id ?? (vazlat ? `${q.szamla}:${q.sor}` : "uj")}
            action={szabalyAction.bind(null, szerkSzabaly?.id)}
            gomb={szerkSzabaly ? "Mentés" : "Felvétel"}
            urit={!szerkSzabaly}
          >
            <TetelMezok ertek={urlap} projektek={projektOpciok} />
            <div className="grid gap-3 sm:grid-cols-5">
              <Field label="Kezdete" htmlFor="kezdet" required>
                <Input
                  id="kezdet"
                  name="kezdet"
                  type="date"
                  required
                  defaultValue={urlap?.kezdet}
                />
              </Field>
              <Field label="Vége" htmlFor="vege">
                <Input id="vege" name="vege" type="date" defaultValue={urlap?.vege} />
              </Field>
              <Field label="Gyakoriság" htmlFor="gyakorisag">
                <NativeSelect
                  id="gyakorisag"
                  name="gyakorisag"
                  defaultValue={urlap?.gyakorisag ?? "havi"}
                  options={[
                    { value: "havi", label: "Havonta" },
                    { value: "heti", label: "Hetente" },
                  ]}
                />
              </Field>
              <Field label="Minden hányadik" htmlFor="minden">
                <Input
                  id="minden"
                  name="minden"
                  type="number"
                  min="1"
                  max="52"
                  defaultValue={urlap?.minden ?? 1}
                />
              </Field>
              <Field label="A hónap napja" htmlFor="napAHonapban">
                <Input
                  id="napAHonapban"
                  name="napAHonapban"
                  type="number"
                  min="1"
                  max="31"
                  placeholder="mint a kezdet"
                  defaultValue={urlap?.napAHonapban}
                />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Számlázó partner (NAV-számlák)" htmlFor="szamlazoAdoszam">
                <NativeSelect
                  id="szamlazoAdoszam"
                  name="szamlazoAdoszam"
                  defaultValue={urlap?.szamlazoAdoszam ?? ""}
                  placeholder="— nem várunk számlát —"
                  options={[...szallitok].map(([value, nev]) => ({
                    value,
                    label: `${nev} (${value})`,
                  }))}
                />
              </Field>
              <Field label="Tételcím a számlán (egy része elég)" htmlFor="tetelCim">
                <Input
                  id="tetelCim"
                  name="tetelCim"
                  placeholder="üres = a partner minden tétele"
                  defaultValue={urlap?.tetelCim}
                />
              </Field>
            </div>
          </ActionForm>
          {szerkSzabaly && (
            <Link className="text-sm underline" href="/penzugy/tetelek">
              Mégse, új tétel
            </Link>
          )}
        </Section>
      )}

      <Section title="Ismétlődő tételek">
        {szabalyok.length === 0 && (
          <p className="text-muted-foreground text-sm">Még nincs ismétlődő tétel.</p>
        )}
        {szabalyok.map((s) => (
          <details key={s.id} className="border-t pt-2 text-sm" open={q.szabaly === s.id}>
            <summary className="cursor-pointer">
              <strong>{s.megnevezes}</strong> — {penz(s.osszeg, s.penznem)}, {ismetles(s)}{" "}
              ({KATEGORIA_LABELS[s.kategoria]}, {s.kezdet}
              {s.vege ? ` – ${s.vege}` : "-tól"})
            </summary>
            <div className="flex flex-col gap-2 py-2">
              {irhat && (
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`?szabaly=${s.id}`}>Szerkesztés</Link>
                  </Button>
                  <ActionButton action={archivalAction.bind(null, "szabaly", s.id)}>
                    Archiválás
                  </ActionButton>
                </div>
              )}
              {s.szamlazoAdoszam && (
                <div className="flex flex-col gap-1">
                  <p className="font-medium">
                    Számlák ettől: {szallitok.get(s.szamlazoAdoszam) ?? s.szamlazoAdoszam}
                    {s.tetelCim ? ` · „${s.tetelCim}”` : ""}
                  </p>
                  {illesztes.parok
                    .filter((p) => p.szabaly.id === s.id)
                    .slice(-6)
                    .reverse()
                    .map((p) => {
                      const elteres = Math.round(p.brutto - p.terv);
                      return (
                        <p key={`${p.szamla.id}:${p.eredetiNap}`}>
                          {p.eredetiNap} ←{" "}
                          <Link
                            className="underline"
                            href={`/bizonylat/bejovo/${p.szamla.id}`}
                          >
                            {p.szamla.szamlaszam}
                          </Link>{" "}
                          {penz(p.brutto, s.penznem)}{" "}
                          {elteres !== 0 && (
                            <Badge variant="warning">
                              {elteres > 0 ? "+" : ""}
                              {penz(elteres, s.penznem)} a tervhez képest
                            </Badge>
                          )}
                        </p>
                      );
                    })}
                  {!illesztes.parok.some((p) => p.szabaly.id === s.id) && (
                    <p className="text-muted-foreground">Még nincs illeszkedő számla.</p>
                  )}
                </div>
              )}
              <p className="text-muted-foreground text-xs">
                Egy-egy alkalom kihagyható, átírható, áttehető vagy fizetettnek jelölhető.
              </p>
              {elofordulasok(s, napHozzaad(ma, 100))
                .filter(
                  (e) =>
                    e.nap >= napHozzaad(ma, -35) &&
                    !illesztes.kivaltva(s.id, e.eredetiNap),
                )
                .map((e) => {
                  const k = s.kivetelek.find((x) => x.nap === e.eredetiNap);
                  return (
                    <ActionForm
                      key={`${e.eredetiNap}:${JSON.stringify(k)}`}
                      action={kivetelAction.bind(null, s.id, e.eredetiNap)}
                      gomb="Alkalom mentése"
                      className="flex flex-wrap items-end gap-2 border-t pt-2"
                    >
                      <span className="w-28">{e.nap}</span>
                      <Input
                        className="w-32"
                        name="osszeg"
                        type="number"
                        step="any"
                        aria-label="Eltérő összeg"
                        placeholder={String(s.osszeg)}
                        defaultValue={k?.osszeg}
                      />
                      <label className="flex flex-col text-xs">
                        Áttéve
                        <Input name="ujNap" type="date" defaultValue={k?.ujNap} />
                      </label>
                      <label className="flex flex-col text-xs">
                        Fizetve
                        <Input name="fizetve" type="date" defaultValue={k?.fizetve} />
                      </label>
                      <label className="flex items-center gap-1 text-xs">
                        <input type="checkbox" name="kihagyva" /> Kihagyás
                      </label>
                    </ActionForm>
                  );
                })}
              {s.kivetelek
                .filter((k) => k.kihagyva)
                .map((k) => (
                  <ActionForm
                    key={k.nap}
                    action={kivetelAction.bind(null, s.id, k.nap)}
                    gomb={`${k.nap} visszaállítása`}
                  />
                ))}
            </div>
          </details>
        ))}
      </Section>

      {irhat && (
        <Section title={szerkTetel ? "Egyedi tétel szerkesztése" : "Új egyedi tétel"}>
          <ActionForm
            key={szerkTetel?.id ?? "uj"}
            action={tetelAction.bind(null, szerkTetel?.id)}
            gomb={szerkTetel ? "Mentés" : "Felvétel"}
            urit={!szerkTetel}
          >
            <TetelMezok ertek={szerkTetel} projektek={projektOpciok} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Esedékes" htmlFor="esedekes" required>
                <Input
                  id="esedekes"
                  name="esedekes"
                  type="date"
                  required
                  defaultValue={szerkTetel?.esedekes}
                />
              </Field>
              <Field label="Fizetve (ha már megtörtént)" htmlFor="fizetve">
                <Input
                  id="fizetve"
                  name="fizetve"
                  type="date"
                  defaultValue={szerkTetel?.fizetve}
                />
              </Field>
              <Field label="Ez a bejövő számla váltja ki" htmlFor="bejovoSzamlaId">
                <NativeSelect
                  id="bejovoSzamlaId"
                  name="bejovoSzamlaId"
                  defaultValue={szerkTetel?.bejovoSzamlaId ?? ""}
                  placeholder="— nincs —"
                  options={szamlaOpciok}
                />
              </Field>
            </div>
          </ActionForm>
          {szerkTetel && (
            <Link className="text-sm underline" href="/penzugy/tetelek">
              Mégse, új tétel
            </Link>
          )}
        </Section>
      )}

      <Section title="Egyedi tételek">
        {tetelek.length === 0 && (
          <p className="text-muted-foreground text-sm">Még nincs egyedi tétel.</p>
        )}
        <ul className="flex flex-col gap-1 text-sm">
          {tetelek.map((t) => (
            <li
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
            >
              <span>
                {t.esedekes} · <strong>{t.megnevezes}</strong> —{" "}
                {t.irany === "kiadas" ? "−" : "+"}
                {penz(t.osszeg, t.penznem)} ({KATEGORIA_LABELS[t.kategoria]}){" "}
                <Badge
                  variant={t.fizetve ? "success" : t.esedekes < ma ? "danger" : "info"}
                >
                  {t.fizetve
                    ? `Fizetve ${t.fizetve}`
                    : t.esedekes < ma
                      ? "Lejárt"
                      : "Tervezett"}
                </Badge>
              </span>
              {irhat && (
                <span className="flex flex-wrap gap-1">
                  <ActionButton
                    action={tetelFizetveAction.bind(null, t.id, t.fizetve ? null : ma)}
                  >
                    {t.fizetve ? "Mégsem fizetett" : "Ma fizetve"}
                  </ActionButton>
                  <Button asChild size="sm" variant="ghost">
                    <Link href={`?tetel=${t.id}`}>Szerkesztés</Link>
                  </Button>
                  <ActionButton
                    variant="ghost"
                    action={archivalAction.bind(null, "tetel", t.id)}
                  >
                    Archiválás
                  </ActionButton>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title={`Fizetetlen szállítói számlák (${fizetetlen.length})`}
        description="A NAV-ból letöltött számlák. A készpénzes és kártyás számla magától fizetettnek számít."
      >
        {bejovo.hianyos > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="warning">
              {bejovo.hianyos} régebbi számlának nincs összege
            </Badge>
            {potolhat && (
              <ActionButton action={bejovoPotlasAction}>
                Összegek pótlása a NAV-ból
              </ActionButton>
            )}
          </div>
        )}
        {irhat && fizetetlen.length > 0 && (
          <ActionForm
            action={bejovoRegiFizetveAction}
            gomb="Az ennél régebbi határidejűek fizetettek"
            className="flex flex-wrap items-end gap-2"
          >
            <Input
              className="w-44"
              type="date"
              name="elotte"
              aria-label="Határnap"
              required
            />
          </ActionForm>
        )}
        <ul className="flex flex-col gap-1 text-sm">
          {fizetetlen.slice(0, 100).map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
            >
              <span>
                {s.hatarido ?? s.kiallitas} ·{" "}
                <Link className="underline" href={`/bizonylat/bejovo/${s.id}`}>
                  {s.szamlaszam}
                </Link>{" "}
                — {s.szallitoNev}, {penz(s.brutto, s.penznem)}
              </span>
              {irhat && (
                <ActionButton action={bejovoFizetveAction.bind(null, s.id, ma)}>
                  Ma fizetve
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="Projektköltség és bejövő számla összekapcsolása"
        description="Ha egy projektre felvitt költség ugyanaz a pénz, mint egy NAV-számla, kapcsold össze, hogy csak egyszer számítson."
      >
        {irhat && (
          <ActionForm action={koltsegKapcsolasAction} gomb="Összekapcsolás" urit>
            <div className="grid gap-3 sm:grid-cols-2">
              <NativeSelect
                id="projektKoltsegId"
                name="projektKoltsegId"
                placeholder="Projektköltség"
                options={koltsegek
                  .filter((k) => !kapcsolt.has(k.id))
                  .map((k) => ({
                    value: k.id,
                    label: `${k.nap} · ${k.leiras} · ${penz(koltsegBrutto(k), k.penznem)} bruttó`,
                  }))}
              />
              <NativeSelect
                id="koltsegSzamla"
                name="bejovoSzamlaId"
                placeholder="Bejövő számla"
                options={szamlaOpciok}
              />
            </div>
          </ActionForm>
        )}
        {eszkozDuplikatumok.length > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">
              Eszköz és számla ugyanaz lehet ({eszkozDuplikatumok.length}) — azonos
              összeg, közeli nap:
            </p>
            <ul className="flex flex-col gap-1">
              {eszkozDuplikatumok.map((d) => (
                <li
                  key={d.eszkoz.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
                >
                  <span>
                    <Badge variant="warning">Ellenőrizd</Badge>{" "}
                    <Link className="underline" href={`/eszkoz/${d.eszkoz.id}`}>
                      {d.eszkoz.megnevezes}
                    </Link>{" "}
                    ({penz(eszkozBrutto(d.eszkoz.beszerzes), d.eszkoz.beszerzes.penznem)})
                    ≈{" "}
                    <Link className="underline" href={`/bizonylat/bejovo/${d.szamla.id}`}>
                      {d.szamla.szallitoNev} · {d.szamla.szamlaszam}
                    </Link>{" "}
                    ({d.szamla.kiallitas}, {penz(d.szamla.brutto, d.szamla.penznem)})
                  </span>
                  {irhat && (
                    <ActionButton
                      action={eszkozParositasAction.bind(null, d.eszkoz.id, d.szamla.id)}
                    >
                      Ugyanaz — összekapcsolás
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {duplikatumok.length > 0 && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-medium">
              Lehetséges duplikációk ({duplikatumok.length}) — azonos összeg, közeli nap:
            </p>
            <ul className="flex flex-col gap-1">
              {duplikatumok.map((d) => (
                <li
                  key={d.koltseg.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
                >
                  <span>
                    <Badge variant="warning">Ellenőrizd</Badge>{" "}
                    <Link
                      className="underline"
                      href={`/projekt/koltsegek/${d.koltseg.id}`}
                    >
                      {d.koltseg.leiras}
                    </Link>{" "}
                    ({d.koltseg.nap}, {penz(koltsegBrutto(d.koltseg), d.koltseg.penznem)})
                    ≈{" "}
                    <Link className="underline" href={`/bizonylat/bejovo/${d.szamla.id}`}>
                      {d.szamla.szallitoNev} · {d.szamla.szamlaszam}
                    </Link>{" "}
                    ({d.szamla.kiallitas}, {penz(d.szamla.brutto, d.szamla.penznem)})
                  </span>
                  {irhat && (
                    <ActionButton
                      action={koltsegParositasAction.bind(
                        null,
                        d.koltseg.id,
                        d.szamla.id,
                      )}
                    >
                      Ugyanaz — összekapcsolás
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="flex flex-col gap-1 text-sm">
          {koltsegek
            .filter((k) => kapcsolt.has(k.id))
            .map((k) => (
              <li
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
              >
                <span>
                  {k.leiras} ({penz(koltsegBrutto(k), k.penznem)}) ↔{" "}
                  {szamlaNev.get(kapcsolt.get(k.id)!) ?? "törölt számla"}
                </span>
                {irhat && (
                  <ActionButton
                    variant="ghost"
                    action={koltsegLevalasztasAction.bind(null, k.id)}
                  >
                    Leválasztás
                  </ActionButton>
                )}
              </li>
            ))}
        </ul>
      </Section>
    </Container>
  );
}
