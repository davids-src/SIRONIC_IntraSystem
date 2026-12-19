"use client";

import { useActionState, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, Input, SearchSelect } from "@erp/ui";
import type { NavKapcsolatDto } from "@erp/bizonylat/client";
import { Field, FormSection } from "@/app/(dashboard)/partner/_components/form-ui";
import { navKapcsolatAction, navTesztAction } from "../actions";

const TITKOK = [
  { nev: "login", cimke: "Technikai felhasználó neve", tipus: "text" },
  { nev: "jelszo", cimke: "Jelszó", tipus: "password" },
  { nev: "alairokulcs", cimke: "XML aláírókulcs", tipus: "password" },
] as const;

export function KapcsolatForm({ kapcsolat }: { kapcsolat: NavKapcsolatDto | null }) {
  const [allapot, action, pending] = useActionState(navKapcsolatAction, null);
  const [kornyezet, setKornyezet] = useState<string>(kapcsolat?.kornyezet ?? "teszt");
  const [tesztel, indit] = useTransition();
  const teszt = () =>
    indit(async () => {
      const r = await navTesztAction();
      if (r.success) toast.success(r.message);
      else toast.error(r.message);
    });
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
      <FormSection
        title="Automatikus letöltés"
        description="Az ütemezett feladat naponta letölti az elmúlt napok új számláit (az első alkalommal 30 napra visszamenőleg). Automatikus könyvelést nem végez: azt a következő kézi letöltés indítja."
      >
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="napiLetoltes"
            defaultChecked={kapcsolat?.napiLetoltes}
            className="size-4"
          />
          Napi automatikus letöltés
        </label>
        {kapcsolat?.utolsoAutomatikus && (
          <p className="text-muted-foreground text-xs">
            Utolsó automatikus letöltés:{" "}
            {new Date(kapcsolat.utolsoAutomatikus.at).toLocaleString("hu-HU", {
              timeZone: "Europe/Budapest",
            })}
            , {kapcsolat.utolsoAutomatikus.uj} új számla
            {kapcsolat.utolsoAutomatikus.hiba
              ? ` — hiba: ${kapcsolat.utolsoAutomatikus.hiba}`
              : ""}
          </p>
        )}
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
      <div className="flex justify-end gap-2">
        {kapcsolat && (
          <Button
            type="button"
            variant="outline"
            loading={tesztel}
            disabled={tesztel || pending}
            onClick={teszt}
          >
            Kapcsolat tesztelése
          </Button>
        )}
        <Button type="submit" loading={pending} disabled={pending}>
          Mentés
        </Button>
      </div>
    </form>
  );
}
