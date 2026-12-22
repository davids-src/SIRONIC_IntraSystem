/**
 * Link to a list with its `f.<kulcs>=<érték>` URL filters already applied — what the numbers on
 * the overview pages open. A value list becomes a repeated parameter (multi-select / date
 * range, positional), `undefined` / empty values are dropped.
 */
export type SzuroErtek =
  string | number | boolean | Array<string | number> | undefined | null;

export function szuroUrl(lista: string, szurok: Record<string, SzuroErtek> = {}): string {
  const params = new URLSearchParams();
  for (const [kulcs, ertek] of Object.entries(szurok)) {
    if (ertek === undefined || ertek === null) continue;
    for (const v of Array.isArray(ertek) ? ertek : [ertek])
      params.append(`f.${kulcs}`, String(v));
  }
  const qs = params.toString();
  if (!qs) return lista;
  return `${lista}${lista.includes("?") ? "&" : "?"}page=1&${qs}`;
}
