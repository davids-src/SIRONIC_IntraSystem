import { hasPermission } from "@erp/auth";
import { Container, Input } from "@erp/ui";
import { penzugyApi } from "@erp/penzugy";
import { PENZNEMEK, PENZUGY_PERMISSIONS as P } from "@erp/penzugy/client";
import { budapestNap } from "@erp/lib/utils";
import {
  Field,
  NativeSelect,
  PageHeader,
  Section,
} from "@/app/(dashboard)/partner/_components/form-ui";
import { penz } from "@/lib/penzugy/figyelmeztetesek";
import { ActionButton, ActionForm } from "../_components/urlapok";
import { egyenlegAction, egyenlegTorlesAction } from "../actions";

export default async function EgyenlegPage() {
  const [sorok, irhat] = await Promise.all([
    penzugyApi.listEgyenlegek(),
    hasPermission(P.write),
  ]);

  return (
    <Container className="flex max-w-4xl flex-col gap-4 md:gap-5">
      <PageHeader
        title="Bankegyenleg"
        subtitle="Innen indul a számítás. Vidd fel hetente, a nap végi egyenleggel."
      />
      {irhat && (
        <Section
          title="Egyenleg rögzítése"
          description="Az adott nap végén a számlán lévő összeg. Az ezután fizetett tételek módosítják."
        >
          <ActionForm action={egyenlegAction} gomb="Rögzítés" urit>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Nap" htmlFor="nap" required>
                <Input
                  id="nap"
                  name="nap"
                  type="date"
                  required
                  defaultValue={budapestNap(new Date())}
                />
              </Field>
              <Field label="Egyenleg" htmlFor="osszeg" required>
                <Input id="osszeg" name="osszeg" type="number" step="any" required />
              </Field>
              <Field label="Pénznem" htmlFor="penznem">
                <NativeSelect
                  id="penznem"
                  name="penznem"
                  defaultValue="HUF"
                  options={PENZNEMEK.map((p) => ({ value: p, label: p }))}
                />
              </Field>
              <Field label="Megjegyzés" htmlFor="megjegyzes">
                <Input id="megjegyzes" name="megjegyzes" />
              </Field>
            </div>
          </ActionForm>
        </Section>
      )}

      <Section title="Rögzített egyenlegek">
        {sorok.length === 0 && (
          <p className="text-muted-foreground text-sm">Még nincs egyenleg.</p>
        )}
        <ul className="flex flex-col gap-1 text-sm">
          {[...sorok].reverse().map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-1"
            >
              <span>
                {e.nap} — <strong>{penz(e.osszeg, e.penznem)}</strong>
                {e.szamitott !== undefined && (
                  <span className="text-muted-foreground">
                    {" "}
                    · a tételek alapján {penz(e.szamitott, e.penznem)}, eltérés{" "}
                    {penz(e.osszeg - e.szamitott, e.penznem)}
                  </span>
                )}
                {e.megjegyzes && (
                  <span className="text-muted-foreground"> · {e.megjegyzes}</span>
                )}
              </span>
              {irhat && (
                <ActionButton
                  variant="ghost"
                  action={egyenlegTorlesAction.bind(null, e.id)}
                >
                  Törlés
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </Container>
  );
}
