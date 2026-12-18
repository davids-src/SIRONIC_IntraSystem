"use client";

import { SearchSelect } from "@erp/ui";

export type KapcsolhatoTetel = { id: string; kod: string; nev: string };

/**
 * Per-line selector of the linked árlista item. `kapcsolt` is the resolved current link: it stays
 * listed even when the item is no longer pickable (archived, inactive).
 */
export function TetelKapcsolo({
  value,
  tetelek,
  kapcsolt,
  disabled,
  onValueChange,
}: {
  value?: string;
  tetelek: KapcsolhatoTetel[];
  kapcsolt?: KapcsolhatoTetel;
  disabled?: boolean;
  onValueChange: (id: string) => void;
}) {
  const lista =
    value && !tetelek.some((t) => t.id === value)
      ? [kapcsolt ?? { id: value, kod: "", nev: "Nem elérhető tétel" }, ...tetelek]
      : tetelek;
  return (
    <SearchSelect
      aria-label="Kapcsolt árlista-tétel"
      className="mt-1 text-xs"
      disabled={disabled}
      value={value ?? ""}
      onValueChange={onValueChange}
      options={[
        { value: "", label: "Nincs árlista-tétel" },
        ...lista.map((t) => ({
          value: t.id,
          label: t.kod ? `${t.kod} · ${t.nev}` : t.nev,
        })),
      ]}
    />
  );
}
