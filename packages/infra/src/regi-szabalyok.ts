/** Pure rules tying a record of the former Telepítések module to today's stacks and sites. */

export type RegiKulcsok = {
  domain?: string;
  stackNev?: string;
  portainerStackId?: number;
  partnerId?: string;
};
export type EloStack = {
  id: string;
  nev: string;
  portainerStackId: number;
  partnerId?: string;
};
export type EloOldal = { id: string; hostnevek: string[]; partnerId?: string };

const host = (h: string) =>
  h
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^www\./, "");

/**
 * The stack is matched by its Portainer id; a re-created stack gets a new id, so the name is the
 * fallback, but only when it is unambiguous. The site is matched by hostname (`www.` ignored).
 * The partner recorded on the old record wins over the site's, which wins over the stack's.
 */
export function regiKapcsolas<S extends EloStack, O extends EloOldal>(
  r: RegiKulcsok,
  stackek: S[],
  oldalak: O[],
): { stack?: S; oldal?: O; partnerId?: string } {
  let stack = stackek.find((s) => s.portainerStackId === r.portainerStackId);
  if (!stack && r.stackNev) {
    const azonosNevu = stackek.filter((s) => s.nev === r.stackNev);
    if (azonosNevu.length === 1) stack = azonosNevu[0];
  }
  const domain = r.domain ? host(r.domain) : "";
  const oldal = domain
    ? oldalak.find((o) => o.hostnevek.some((h) => host(h) === domain))
    : undefined;
  return {
    stack,
    oldal,
    partnerId: r.partnerId || oldal?.partnerId || stack?.partnerId || undefined,
  };
}
