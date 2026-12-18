/**
 * Composition root of the project material list: joins `projekt` (the list), `keszlet` (the
 * reservations) and `arlista` / `partner` / `ertekesites` (purchase orders). The domain packages
 * never import each other. No permission checks here — the Server Actions do that.
 */
import { arlistaApi } from "@erp/arlista";
import { ertekesitesApi } from "@erp/ertekesites";
import { megrendeloSchema } from "@erp/ertekesites/validation";
import { keszletApi } from "@erp/keszlet";
import { partnerApi } from "@erp/partner";
import { projektApi, type AnyagSor } from "@erp/projekt";

export type Eredmeny = { ok: true; message: string } | { ok: false; message: string };

type Sor = { arlistaTermekId: string; raktarhelyKod: string; mennyiseg: number };

const sikertelen = (message: string): Eredmeny => ({ ok: false, message });

async function anyag(projektId: string, anyagId: string): Promise<AnyagSor | undefined> {
  return (await projektApi.listAnyagok(projektId)).find((a) => a.id === anyagId);
}

/**
 * Reserves stock for one material line, from the location with the most free stock first.
 * `muveletId` comes from the client: resubmitting the same operation reserves nothing twice.
 */
export async function anyagFoglalas(
  projektId: string,
  anyagId: string,
  mennyiseg: number,
  muveletId: string,
  actorId: string,
): Promise<Eredmeny> {
  const a = await anyag(projektId, anyagId);
  if (!a) return sikertelen("A tétel nem található a projekt anyaglistáján.");
  if (a.muveletKulcsok.includes(muveletId))
    return { ok: true, message: "A foglalás már rögzítve van." };
  if (!(mennyiseg > 0)) return sikertelen("A mennyiség legyen pozitív szám.");
  if (!a.arlistaTetelId)
    return sikertelen("Ez a tétel nincs árlistához kötve, nem foglalható.");
  const hianyzik = a.szukseges - a.foglalt;
  if (mennyiseg > hianyzik)
    return sikertelen(
      `Legfeljebb ${Math.max(0, hianyzik)} ${a.egyseg} foglalható le ehhez a tételhez.`,
    );

  const keszlet = (await keszletApi.termekSorok([a.arlistaTetelId]))
    .map((s) => ({ ...s, szabad: s.keszlet - s.foglalt }))
    .filter((s) => s.szabad > 0)
    .sort((x, y) => y.szabad - x.szabad);
  const sorok: Sor[] = [];
  let marad = mennyiseg;
  for (const s of keszlet) {
    if (marad <= 0) break;
    const db = Math.min(marad, s.szabad);
    sorok.push({
      arlistaTermekId: s.arlistaTermekId,
      raktarhelyKod: s.raktarhelyKod,
      mennyiseg: db,
    });
    marad -= db;
  }
  if (marad > 0)
    return sikertelen(
      `Nincs elég szabad készlet: kért ${mennyiseg}, szabad ${mennyiseg - marad} ${a.egyseg}.`,
    );

  const ref = {
    referenceType: "projekt" as const,
    referenceId: `${projektId}:${anyagId}:${muveletId}`,
  };
  const foglalt = await keszletApi.foglal(sorok, ref, actorId);
  if (!foglalt.ok) return sikertelen(foglalt.message);
  const szamlalo = await projektApi.modAnyagFoglalt(
    projektId,
    anyagId,
    mennyiseg,
    muveletId,
  );
  if (!szamlalo.ok) {
    // A concurrent delivery of the same operation booked it: the stock reservation is its own.
    if ((await anyag(projektId, anyagId))?.muveletKulcsok.includes(muveletId))
      return { ok: true, message: "A foglalás már rögzítve van." };
    await keszletApi.foglalFeloldas(sorok, ref, actorId);
    return sikertelen(szamlalo.message);
  }
  return { ok: true, message: `${mennyiseg} ${a.egyseg} lefoglalva.` };
}

/**
 * Which stock rows a release draws from: first what this project reserved, then (reservations
 * carried over from the old system, which name no project) whatever no project claims.
 */
async function feloldandoSorok(
  projektId: string,
  arlistaTermekId: string,
  mennyiseg: number,
): Promise<Sor[]> {
  const [keszlet, foglalasok] = await Promise.all([
    keszletApi.termekSorok([arlistaTermekId]),
    keszletApi.foglalasok(arlistaTermekId, "projekt"),
  ]);
  const osszeg = (hely: string, sajat: boolean) =>
    foglalasok
      .filter(
        (f) =>
          f.raktarhelyKod === hely &&
          (!sajat || f.referenceId.startsWith(`${projektId}:`)),
      )
      .reduce((s, f) => s + f.mennyiseg, 0);

  const sorok = new Map<string, number>();
  let marad = mennyiseg;
  const vesz = (hely: string, elerheto: number) => {
    const db = Math.min(marad, elerheto);
    if (db <= 0) return;
    sorok.set(hely, (sorok.get(hely) ?? 0) + db);
    marad -= db;
  };
  for (const s of keszlet)
    vesz(s.raktarhelyKod, Math.min(s.foglalt, osszeg(s.raktarhelyKod, true)));
  for (const s of keszlet) {
    const gazdatlan = s.foglalt - Math.max(0, osszeg(s.raktarhelyKod, false));
    vesz(
      s.raktarhelyKod,
      Math.min(gazdatlan, s.foglalt - (sorok.get(s.raktarhelyKod) ?? 0)),
    );
  }
  return [...sorok].map(([raktarhelyKod, db]) => ({
    arlistaTermekId,
    raktarhelyKod,
    mennyiseg: db,
  }));
}

export async function anyagFeloldas(
  projektId: string,
  anyagId: string,
  mennyiseg: number,
  muveletId: string,
  actorId: string,
): Promise<Eredmeny> {
  const a = await anyag(projektId, anyagId);
  if (!a) return sikertelen("A tétel nem található a projekt anyaglistáján.");
  if (a.muveletKulcsok.includes(muveletId))
    return { ok: true, message: "A feloldás már rögzítve van." };
  if (!(mennyiseg > 0) || mennyiseg > a.foglalt)
    return sikertelen(`Legfeljebb ${a.foglalt} ${a.egyseg} foglalás oldható fel.`);

  const sorok = a.arlistaTetelId
    ? await feloldandoSorok(projektId, a.arlistaTetelId, mennyiseg)
    : [];
  // The counter moves first: of two concurrent releases only one passes this step.
  const szamlalo = await projektApi.modAnyagFoglalt(
    projektId,
    anyagId,
    -mennyiseg,
    muveletId,
  );
  if (!szamlalo.ok) return sikertelen(szamlalo.message);
  if (sorok.length > 0) {
    const r = await keszletApi.foglalFeloldas(
      sorok,
      { referenceType: "projekt", referenceId: `${projektId}:${anyagId}:${muveletId}` },
      actorId,
    );
    if (!r.ok) {
      await projektApi.modAnyagFoglalt(projektId, anyagId, mennyiseg, muveletId, true);
      return sikertelen(r.message);
    }
  }
  const keszletbol = sorok.reduce((s, x) => s + x.mennyiseg, 0);
  return {
    ok: true,
    message:
      keszletbol < mennyiseg
        ? `Foglalás feloldva. A készletben ebből csak ${keszletbol} ${a.egyseg} volt lefoglalva.`
        : `${mennyiseg} ${a.egyseg} foglalás feloldva.`,
  };
}

export type ProjektRendeles = {
  id: string;
  azonosito: string;
  beszallitoNev: string;
  allapot: string;
  bruttoOsszeg: number;
  penznem: string;
};

export type AnyagAllapot = AnyagSor & {
  /** On draft or sent purchase orders of this project — not yet received. */
  rendelve: number;
  /** Still to be ordered: needed − reserved − on order. */
  hianyzik: number;
};

const kulcs = (arlistaTetelId: string | undefined, nev: string) => arlistaTetelId ?? nev;

/** The material list with its ordering state, and the project's purchase orders. */
export async function anyagOsszesites(
  projektId: string,
): Promise<{ anyagok: AnyagAllapot[]; rendelesek: ProjektRendeles[] }> {
  const [anyagok, rendelesek] = await Promise.all([
    projektApi.listAnyagok(projektId),
    ertekesitesApi.listProjektMegrendelok(projektId),
  ]);
  const uton = new Map<string, number>();
  for (const m of rendelesek) {
    if (m.allapot !== "piszkozat" && m.allapot !== "elkuldve") continue;
    for (const s of m.sorok) {
      const k = kulcs(s.arlistaTetelId, s.leiras);
      uton.set(k, (uton.get(k) ?? 0) + s.mennyiseg);
    }
  }
  return {
    anyagok: anyagok.map((a) => {
      const k = kulcs(a.arlistaTetelId, a.nev);
      // The same product may sit on two migrated lines: each order quantity counts once.
      const rendelve = Math.min(uton.get(k) ?? 0, Math.max(0, a.szukseges - a.foglalt));
      uton.set(k, (uton.get(k) ?? 0) - rendelve);
      return {
        ...a,
        rendelve,
        hianyzik: Math.max(0, a.szukseges - a.foglalt - rendelve),
      };
    }),
    rendelesek: rendelesek.map((m) => ({
      id: m.id,
      azonosito: m.azonosito,
      beszallitoNev: m.beszallitoNev,
      allapot: m.allapot,
      bruttoOsszeg: m.bruttoOsszeg,
      penznem: m.penznem,
    })),
  };
}

type Nezo = { userId: string; permissions: readonly string[] };

/** The preferred supplier of each missing item, where the viewer may see purchase data. */
export async function javasoltBeszallitok(
  anyagok: AnyagAllapot[],
  partnerek: Array<{ id: string; nev: string }>,
  nezo: Nezo,
): Promise<Record<string, string>> {
  const nevSzerint = new Map(partnerek.map((p) => [p.nev.trim().toLowerCase(), p.id]));
  const out: Record<string, string> = {};
  for (const a of anyagok) {
    if (a.hianyzik <= 0 || !a.arlistaTetelId) continue;
    const t = await arlistaApi.getTermek(nezo, a.arlistaTetelId);
    const nev = t?.beszerzes?.elonyosBeszallito?.trim().toLowerCase();
    const id = nev ? nevSzerint.get(nev) : undefined;
    if (id) out[a.id] = id;
  }
  return out;
}

/**
 * One draft purchase order per supplier (and currency) for the missing quantities of the chosen
 * lines. Quantities are recomputed here, so a second click finds them already on order. The unit
 * price is the last purchase price if the user may see it, the list price otherwise.
 */
export async function anyagMegrendelok(
  projektId: string,
  valasztas: Array<{ anyagId: string; beszallitoId: string }>,
  szereplo: { id: string; nev: string },
  nezo: Nezo,
): Promise<Eredmeny> {
  const { anyagok } = await anyagOsszesites(projektId);
  const partnerek = new Map(
    (await partnerApi.listPartnerOptions()).map((p) => [p.id, p.nev]),
  );
  const csoportok = new Map<
    string,
    { beszallitoId: string; penznem: string; sorok: unknown[] }
  >();
  for (const v of valasztas) {
    const a = anyagok.find((x) => x.id === v.anyagId);
    if (!a || a.hianyzik <= 0) continue;
    if (!partnerek.has(v.beszallitoId)) return sikertelen("A beszállító nem található.");
    const t = a.arlistaTetelId
      ? await arlistaApi.getTermek(nezo, a.arlistaTetelId)
      : null;
    const penznem = t?.penznem ?? "HUF";
    const k = `${v.beszallitoId}:${penznem}`;
    const csoport =
      csoportok.get(k) ??
      csoportok.set(k, { beszallitoId: v.beszallitoId, penznem, sorok: [] }).get(k)!;
    csoport.sorok.push({
      arlistaTetelId: a.arlistaTetelId,
      leiras: t?.nev ?? a.nev,
      mennyiseg: a.hianyzik,
      egyseg: a.egyseg,
      nettoEgysegar: t?.beszerzes?.utolsoBeszerzesiAr ?? t?.nettoAr ?? 0,
      afaKulcs: t?.afaKulcs ?? 27,
    });
  }
  if (csoportok.size === 0)
    return sikertelen("Nincs megrendelhető tétel: válassz beszállítót a hiányzókhoz.");

  // Every order is validated before the first one is created.
  const bemenetek = [];
  for (const c of csoportok.values()) {
    const p = megrendeloSchema.safeParse({
      ...c,
      projektId,
      megjegyzes: "A projekt anyaglistájából készült.",
    });
    if (!p.success)
      return sikertelen(p.error.issues[0]?.message ?? "Érvénytelen megrendelés.");
    bemenetek.push(p.data);
  }
  for (const b of bemenetek)
    await ertekesitesApi.createMegrendelo(
      b,
      { beszallitoNev: partnerek.get(b.beszallitoId)! },
      szereplo,
    );
  return {
    ok: true,
    message: `${bemenetek.length} megrendelőlap-piszkozat létrehozva.`,
  };
}
