"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Button, Input, SearchSelect } from "@erp/ui";
import {
  URES_TORZSLISTAK,
  type TorzslistaKulcs,
  type Torzslistak,
} from "@erp/db-core/torzslista-kulcsok";

const Kontextus = createContext<Torzslistak>(URES_TORZSLISTAK);

export function TorzslistaProvider({
  listak,
  children,
}: {
  listak: Torzslistak;
  children: ReactNode;
}) {
  return <Kontextus.Provider value={listak}>{children}</Kontextus.Provider>;
}

export const useTorzslistak = () => useContext(Kontextus);

/**
 * A category field offering the company list. A stored value that is no longer on the list stays
 * selectable, so editing a record never silently changes it. With an empty list it is free text.
 */
export function TorzsSelect({
  lista,
  id,
  name,
  defaultValue = "",
  elemek,
  onValueChange,
  uresCimke = "— nincs —",
  required,
}: {
  lista?: TorzslistaKulcs;
  /** Options given directly (product categories). */
  elemek?: string[];
  id: string;
  name: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  uresCimke?: string;
  required?: boolean;
}) {
  const listak = useTorzslistak();
  const torzs = elemek ?? (lista ? listak[lista] : []);
  if (torzs.length === 0) {
    return (
      <Input
        id={id}
        name={name}
        defaultValue={defaultValue}
        required={required}
        onChange={(e) => onValueChange?.(e.target.value)}
      />
    );
  }
  const opciok =
    defaultValue && !torzs.includes(defaultValue) ? [...torzs, defaultValue] : torzs;
  return (
    <SearchSelect
      id={id}
      name={name}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      required={required}
      placeholder="Válassz"
      options={[
        ...(required ? [] : [{ value: "", label: uresCimke }]),
        ...opciok.map((o) => ({ value: o, label: o })),
      ]}
    />
  );
}

/** Comma-separated tag input with the company tags as one-click toggles. */
export function CimkeMezo({ defaultValue = [] }: { defaultValue?: string[] }) {
  const { partnerCimkek } = useTorzslistak();
  const [ertek, setErtek] = useState(defaultValue.join(", "));
  const kivalasztott = ertek
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  const valt = (c: string) =>
    setErtek(
      (kivalasztott.includes(c)
        ? kivalasztott.filter((x) => x !== c)
        : [...kivalasztott, c]
      ).join(", "),
    );
  return (
    <div className="flex flex-col gap-2">
      <Input
        id="cimkek"
        name="cimkek"
        placeholder="vesszővel elválasztva"
        value={ertek}
        onChange={(e) => setErtek(e.target.value)}
      />
      {partnerCimkek.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {partnerCimkek.map((c) => (
            <Button
              key={c}
              type="button"
              size="sm"
              variant={kivalasztott.includes(c) ? "default" : "outline"}
              aria-pressed={kivalasztott.includes(c)}
              onClick={() => valt(c)}
            >
              {c}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
