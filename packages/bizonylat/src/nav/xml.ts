/**
 * Minimal reader for the well-formed XML of NAV Online Számla: elements and text only.
 * Namespace prefixes are dropped, attributes are ignored, DTDs are not processed.
 */
export type XmlElem = { nev: string; gyerekek: XmlElem[]; szoveg: string };

const ENTITASOK: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

const dekodol = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-z]+);/g, (egesz, e: string) => {
    if (e[0] !== "#") return ENTITASOK[e] ?? egesz;
    return String.fromCodePoint(
      e[1] === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)),
    );
  });

export const escapeXml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TOKEN =
  /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<(\/?)([^\s/>]+)(?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*(\/?)>|([^<]+)/g;

export function olvasXml(xml: string): XmlElem {
  const gyoker: XmlElem = { nev: "", gyerekek: [], szoveg: "" };
  const verem = [gyoker];
  for (const m of xml.matchAll(TOKEN)) {
    const [, cdata, zaro, nev, onzaro, szoveg] = m;
    const teto = verem[verem.length - 1]!;
    if (cdata !== undefined) teto.szoveg += cdata;
    else if (szoveg !== undefined) teto.szoveg += dekodol(szoveg);
    else if (nev !== undefined) {
      const helyi = nev.slice(nev.indexOf(":") + 1);
      if (zaro) {
        if (verem.length === 1 || teto.nev !== helyi) throw new Error("Hibás XML");
        verem.pop();
      } else {
        const elem: XmlElem = { nev: helyi, gyerekek: [], szoveg: "" };
        teto.gyerekek.push(elem);
        if (!onzaro) verem.push(elem);
      }
    }
  }
  if (verem.length !== 1 || !gyoker.gyerekek[0]) throw new Error("Hibás XML");
  return gyoker.gyerekek[0];
}

/** All elements reached by following the child names. */
export function mind(e: XmlElem | undefined, ...ut: string[]): XmlElem[] {
  let szint = e ? [e] : [];
  for (const nev of ut)
    szint = szint.flatMap((x) => x.gyerekek.filter((g) => g.nev === nev));
  return szint;
}

export const elso = (e: XmlElem | undefined, ...ut: string[]): XmlElem | undefined =>
  mind(e, ...ut)[0];

export function ertek(e: XmlElem | undefined, ...ut: string[]): string | undefined {
  return elso(e, ...ut)?.szoveg.trim() || undefined;
}

export function szam(e: XmlElem | undefined, ...ut: string[]): number | undefined {
  const s = ertek(e, ...ut);
  if (s === undefined) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}
