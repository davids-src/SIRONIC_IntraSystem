/**
 * The árlista item link of document lines (offer, purchase order, certificate): resolving the
 * linked items for display, and the pure rules of picking / replacing / removing a link.
 */
import { arlistaApi } from "@erp/arlista";

export type KapcsoltTetelInfo = {
  id: string;
  kod: string;
  nev: string;
  forras: "termek" | "szolgaltatas";
};

/** Linked items of the lines, by id — only the kinds the viewer may read. */
export async function betoltKapcsoltTetelek(
  sorok: ReadonlyArray<{ arlistaTetelId?: string }>,
  permissions: readonly string[],
): Promise<Record<string, KapcsoltTetelInfo>> {
  const tetelek = await arlistaApi.kapcsoltTetelek(
    sorok.flatMap((s) => s.arlistaTetelId ?? []),
  );
  return Object.fromEntries(
    tetelek
      .filter((t) => permissions.includes(`arlista:${t.forras}:read`))
      .map((t) => [t.id, t]),
  );
}
