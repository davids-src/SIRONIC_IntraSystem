/**
 * Pure rules of the árlista item link on a document line (client-safe). Picking an item for a
 * free line only links it and keeps what was typed; replacing a linked item takes over the new
 * item's data; removing the link leaves the line's text and price as they are.
 */
export type KapcsolhatoSor = {
  arlistaTetelId?: string;
  arSnapshot?: unknown;
  forras?: string;
  beszerzesiEgysegar?: number;
  belsoKoltseg?: number;
};

/** What picking `id` in the line's selector means. */
export function kapcsolatValtas(
  sor: KapcsolhatoSor,
  id: string,
): "nincs" | "bontas" | "kapcsolas" | "csere" {
  if (id === (sor.arlistaTetelId ?? "")) return "nincs";
  if (!id) return "bontas";
  return sor.arlistaTetelId ? "csere" : "kapcsolas";
}

/** The line without its link; a price-list line becomes a manual one. */
export function kapcsolatNelkul<T extends KapcsolhatoSor>(sor: T): T {
  const s = { ...sor };
  delete s.arlistaTetelId;
  delete s.arSnapshot;
  if (s.forras !== undefined) s.forras = "kezi";
  return s;
}

/** Internal costs belonged to the replaced item. */
export function koltsegNelkul<T extends KapcsolhatoSor>(sor: T): T {
  const s = { ...sor };
  delete s.beszerzesiEgysegar;
  delete s.belsoKoltseg;
  return s;
}
