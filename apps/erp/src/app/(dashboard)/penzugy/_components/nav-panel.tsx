import Link from "next/link";
import { Badge, Button } from "@erp/ui";
import type { NavAllapot } from "@erp/bizonylat/client";
import { Section } from "@/app/(dashboard)/partner/_components/form-ui";

const ido = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("hu-HU", {
        timeZone: "Europe/Budapest",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "még nem volt";

/** Setup state and open work of the NAV link, with how it feeds the finances. */
export function NavPanel({
  a,
  beallithat,
  lathatja,
}: {
  a: NavAllapot;
  beallithat: boolean;
  lathatja: boolean;
}) {
  const k = a.kapcsolat;
  return (
    <Section
      title="NAV Online Számla kapcsolat"
      description="A cégnek kiállított (bejövő) számlák a NAV-tól jönnek; a kimenő számlák a Számlák modulból (Billingo)."
    >
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Állapot</dt>
        <dd>
          {k ? (
            <Badge variant={k.kornyezet === "eles" ? "success" : "warning"}>
              Beállítva · {k.kornyezet === "eles" ? "éles" : "teszt"} környezet · adószám{" "}
              {k.adoszam}
            </Badge>
          ) : (
            <Badge variant="danger">Nincs beállítva</Badge>
          )}
        </dd>
        <dt className="text-muted-foreground">Utolsó letöltés</dt>
        <dd>{ido(k?.utolsoLetoltes)}</dd>
        <dt className="text-muted-foreground">Napi automatikus letöltés</dt>
        <dd>
          {k?.napiLetoltes ? "bekapcsolva" : "kikapcsolva"}
          {k?.utolsoAutomatikus &&
            ` · utoljára ${ido(k.utolsoAutomatikus.at)}, ${k.utolsoAutomatikus.uj} új számla${
              k.utolsoAutomatikus.hiba ? ` — hiba: ${k.utolsoAutomatikus.hiba}` : ""
            }`}
        </dd>
        <dt className="text-muted-foreground">Letöltött számlák</dt>
        <dd>
          {a.szamlak} db{a.legujabb ? `, a legújabb kelte ${a.legujabb}` : ""}
        </dd>
        <dt className="text-muted-foreground">Könyvelésre vár</dt>
        <dd>
          {lathatja ? (
            <Link className="underline" href="/bizonylat/bejovo">
              {a.konyvelendo} számla
            </Link>
          ) : (
            `${a.konyvelendo} számla`
          )}
        </dd>
        <dt className="text-muted-foreground">Fizetetlen</dt>
        <dd>
          <Link className="underline" href="/penzugy/tetelek">
            {a.fizetetlen} számla
          </Link>
          {a.hianyos > 0 && (
            <span className="text-warning">
              {" "}
              · {a.hianyos} számlának nincs összege (kimarad a cash flow-ból)
            </span>
          )}
        </dd>
      </dl>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Hogyan működik?</summary>
        <ul className="text-muted-foreground mt-2 flex list-disc flex-col gap-1 pl-5">
          <li>
            A letöltés a <strong>Bizonylatok → Bejövő számlák</strong> oldalon indul
            („Letöltés a NAV-tól”), vagy naponta magától, ha a NAV kapcsolatnál
            bekapcsolod. A NAV csak olvasható: a rendszer semmit nem küld be.
          </li>
          <li>
            Eltárolja a szállítót, a tételeket, a nettó / ÁFA / bruttó összeget, a
            kiállítás és a teljesítés napját, a fizetési határidőt és módot. A tételek a
            Készletbe, az Eszközök közé vagy „csak költségként” könyvelhetők.
          </li>
          <li>
            A <strong>cash flow</strong> a kifizetetlen számlát a fizetési határidején
            várja kiadásként. A kifizetést a NAV nem tudja: a Kiadások és tételek oldalon
            kell jelölni (a készpénzes és kártyás számla magától fizetett). A sztornózott
            pár kimarad.
          </li>
          <li>
            Az <strong>ÁFA-becslés</strong> levonható ÁFA-ként a teljesítés napja szerint
            számolja; a számla adatlapján jelölhető, ha nem vonható le, vagy fordított
            adózású. A becslés nem bevallás.
          </li>
          <li>
            A számla a saját adatlapján <strong>projekthez rendelhető</strong>, és egy
            projektköltséggel összekapcsolható, hogy ne számítson kétszer.
          </li>
        </ul>
      </details>
      {beallithat && (
        <div>
          <Button asChild size="sm" variant="outline">
            <Link href="/bizonylat/bejovo/beallitasok">NAV kapcsolat beállítása</Link>
          </Button>
        </div>
      )}
    </Section>
  );
}
