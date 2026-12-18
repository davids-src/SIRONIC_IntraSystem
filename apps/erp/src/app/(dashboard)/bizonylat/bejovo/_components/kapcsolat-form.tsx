"use client";

import { useActionState, useState } from "react";
import { Button, Input, SearchSelect } from "@erp/ui";
import type { NavKapcsolatDto } from "@erp/bizonylat/client";
import { Field, FormSection } from "@/app/(dashboard)/partner/_components/form-ui";
import { navKapcsolatAction } from "../actions";

const TITKOK = [
  { nev: "login", cimke: "Technikai felhasználó neve", tipus: "text" },
  { nev: "jelszo", cimke: "Jelszó", tipus: "password" },
  { nev: "alairokulcs", cimke: "XML aláírókulcs", tipus: "password" },
] as const;

export function KapcsolatForm({ kapcsolat }: { kapcsolat: NavKapcsolatDto | null }) {
  const [allapot, action, pending] = useActionState(navKapcsolatAction, null);
  const [kornyezet, setKornyezet] = useState<string>(kapcsolat?.kornyezet ?? "teszt");
  return (
    <form action={action} className="flex flex-col gap-4">
      <FormSection
        title="NAV technikai felhasználó"
        description={
          kapcsolat
            ? "A mentett titkok nem jeleníthetők meg. Üresen hagyva a korábbi érték marad."
            : "Az Online Számla portálon, a Felhasználók között hozható létre."
        }
        columns={2}
      >
        <Field label="Környezet" htmlFor="kornyezet" required>
          <SearchSelect
            id="kornyezet"
            name="kornyezet"
            value={kornyezet}
            onChange={(e) => setKornyezet(e.target.value)}
          >
            <option value="teszt">Teszt</option>
            <option value="eles">Éles</option>
          </SearchSelect>
        </Field>
        <Field label="Cég adószáma" htmlFor="adoszam" required>
          <Input id="adoszam" name="adoszam" defaultValue={kapcsolat?.adoszam} required />
        </Field>
        <Field label="Kapcsolattartó e-mail" htmlFor="kapcsolatEmail" required>
          <Input
            id="kapcsolatEmail"
            name="kapcsolatEmail"
            type="email"
            defaultValue={kapcsolat?.kapcsolatEmail}
            required
          />
        </Field>
        {TITKOK.map((t) => (
          <Field key={t.nev} label={t.cimke} htmlFor={t.nev} required={!kapcsolat}>
            <Input
              id={t.nev}
              name={t.nev}
              type={t.tipus}
              autoComplete="new-password"
              required={!kapcsolat}
            />
          </Field>
        ))}
      </FormSection>
      {allapot && (
        <p
          className={
            allapot.success ? "text-muted-foreground text-sm" : "text-destructive text-sm"
          }
        >
          {allapot.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={pending} disabled={pending}>
          Mentés
        </Button>
      </div>
    </form>
  );
}
