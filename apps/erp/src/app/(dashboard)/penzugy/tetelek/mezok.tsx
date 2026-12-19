import { Input } from "@erp/ui";
import {
  BEVETEL_KATEGORIAK,
  KIADAS_KATEGORIAK,
  PENZNEMEK,
  type KeziTetel,
  type Szabaly,
} from "@erp/penzugy/client";
import { Field, NativeSelect } from "@/app/(dashboard)/partner/_components/form-ui";

/** The fields one-off items and recurring rules share. */
export function TetelMezok({
  ertek,
  projektek,
}: {
  ertek?: KeziTetel | Szabaly;
  projektek: Array<{ value: string; label: string }>;
}) {
  const kategoriak = [
    ...Object.entries(KIADAS_KATEGORIAK).map(([value, l]) => ({
      value,
      label: `Kiadás · ${l}`,
    })),
    ...Object.entries(BEVETEL_KATEGORIAK).map(([value, l]) => ({
      value,
      label: `Bevétel · ${l}`,
    })),
  ];
  const tetel = ertek as KeziTetel | undefined;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Megnevezés" htmlFor="megnevezes" required>
        <Input
          name="megnevezes"
          required
          defaultValue={ertek?.megnevezes}
          aria-label="Megnevezés"
        />
      </Field>
      <Field label="Kategória" htmlFor="kategoria" required>
        <NativeSelect
          name="kategoria"
          defaultValue={ertek?.kategoria ?? "fix"}
          options={kategoriak}
        />
      </Field>
      <Field label="Bruttó összeg" htmlFor="osszeg" required>
        <Input
          name="osszeg"
          type="number"
          min="0"
          step="any"
          required
          defaultValue={ertek?.osszeg}
          aria-label="Bruttó összeg"
        />
      </Field>
      <Field label="Benne lévő ÁFA (bérnél, adónál: nincs)" htmlFor="afaKulcs">
        <NativeSelect
          name="afaKulcs"
          defaultValue={ertek?.afaKulcs === undefined ? "" : String(ertek.afaKulcs)}
          placeholder="Nincs ÁFA-tartalma"
          options={[27, 18, 5, 0].map((k) => ({ value: String(k), label: `${k} %` }))}
        />
      </Field>
      <Field label="Pénznem" htmlFor="penznem">
        <NativeSelect
          name="penznem"
          defaultValue={ertek?.penznem ?? "HUF"}
          options={PENZNEMEK.map((p) => ({ value: p, label: p }))}
        />
      </Field>
      <Field label="Projekt" htmlFor="projektId">
        <NativeSelect
          name="projektId"
          defaultValue={ertek?.projektId ?? ""}
          placeholder="— nincs —"
          options={projektek}
        />
      </Field>
      <Field label="Partner / kedvezményezett" htmlFor="partnerNev">
        <Input name="partnerNev" defaultValue={tetel?.partnerNev} aria-label="Partner" />
      </Field>
      <Field label="Megjegyzés" htmlFor="megjegyzes">
        <Input
          name="megjegyzes"
          defaultValue={tetel?.megjegyzes}
          aria-label="Megjegyzés"
        />
      </Field>
    </div>
  );
}
