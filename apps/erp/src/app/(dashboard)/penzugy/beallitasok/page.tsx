import { requirePermission } from "@erp/auth";
import { Checkbox, Container, Input, Label } from "@erp/ui";
import { penzugyApi } from "@erp/penzugy";
import {
  AFA_IDOSZAKOK,
  AFA_IDOSZAK_LABELS,
  PENZUGY_PERMISSIONS as P,
} from "@erp/penzugy/client";
import {
  Field,
  NativeSelect,
  PageHeader,
  Section,
} from "@/app/(dashboard)/partner/_components/form-ui";
import { felhasznalokJoggal } from "@/lib/esemeny-figyelok";
import { ActionForm } from "../_components/urlapok";
import { beallitasAction } from "../actions";

export default async function PenzugyBeallitasPage() {
  await requirePermission(P.settings);
  const [b, emberek] = await Promise.all([
    penzugyApi.getBeallitas(),
    felhasznalokJoggal(P.read),
  ]);

  return (
    <Container className="flex max-w-3xl flex-col gap-4 md:gap-5">
      <PageHeader title="Pénzügyi beállítások" />
      <Section title="Figyelmeztetések és ÁFA">
        <ActionForm action={beallitasAction} gomb="Mentés">
          <Field label="Biztonsági minimum (Ft)" htmlFor="biztonsagiMinimum">
            <Input
              id="biztonsagiMinimum"
              name="biztonsagiMinimum"
              type="number"
              min="0"
              step="any"
              defaultValue={b.biztonsagiMinimum}
            />
          </Field>
          <Field label="ÁFA bevallás" htmlFor="afaIdoszak">
            <NativeSelect
              id="afaIdoszak"
              name="afaIdoszak"
              defaultValue={b.afaIdoszak}
              options={AFA_IDOSZAKOK.map((i) => ({
                value: i,
                label: AFA_IDOSZAK_LABELS[i],
              }))}
            />
          </Field>
          <Field label="ÁFA fizetési napja (a következő hónapban)" htmlFor="afaNap">
            <Input
              id="afaNap"
              name="afaNap"
              type="number"
              min="1"
              max="28"
              defaultValue={b.afaNap}
            />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">
              Kik kapjanak figyelmeztetést? (Ha senki nincs kijelölve: mindenki, aki látja
              a pénzügyet.)
            </legend>
            {emberek.map((e) => (
              <Label key={e.id} className="flex items-center gap-2 font-normal">
                <Checkbox
                  name="cimzettIds"
                  value={e.id}
                  defaultChecked={b.cimzettIds.includes(e.id)}
                />
                {e.nev}
              </Label>
            ))}
          </fieldset>
        </ActionForm>
      </Section>
    </Container>
  );
}
