"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input, Textarea, SearchSelect } from "@erp/ui";
import {
  BESZERZES_AFA_KULCSOK,
  BESZERZES_ALAP_AFA,
  BESZERZES_PENZNEMEK,
  FIZIKAI_ALLAPOTOK,
  FIZIKAI_ALLAPOT_LABELS,
} from "@erp/eszkoz/client";
import { FajlFeltolto, mediaUrl } from "@/app/(dashboard)/projekt/_components/kozos";
import type { EszkozDetail } from "@erp/eszkoz";
import { Field, FormActions, FormSection, SELECT_CLASS } from "./form/form-layout";
import { createEszkozAction, updateEszkozAction, type EszkozFormState } from "../actions";

export function EszkozForm({
  eszkoz,
  szamlak,
}: {
  eszkoz?: EszkozDetail;
  /** Incoming invoices to pick from; `null` when the viewer may not read them. */
  szamlak: Array<{ value: string; label: string }> | null;
}) {
  const b = eszkoz?.beszerzes;
  const [mediaId, setMediaId] = useState(b?.bizonylatMediaId ?? "");
  const router = useRouter();
  const boundAction = eszkoz
    ? updateEszkozAction.bind(null, eszkoz.id)
    : createEszkozAction;
  const [state, action, pending] = useActionState(boundAction, {
    success: false,
  } satisfies EszkozFormState);

  useEffect(() => {
    if (state.success) {
      toast.success(state.message);
      router.push(`/eszkoz/${state.id ?? eszkoz?.id ?? ""}`);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state, router, eszkoz]);

  const fieldErrors = !state.success ? state.fieldErrors : undefined;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="bizonylatMediaId" value={mediaId} />
      {szamlak === null && b?.bejovoSzamlaId && (
        <input type="hidden" name="bejovoSzamlaId" value={b.bejovoSzamlaId} />
      )}
      <FormSection step={1} title="Alapadatok" columns={2}>
        <Field
          label="Megnevezés"
          htmlFor="megnevezes"
          required
          error={fieldErrors?.megnevezes?.[0]}
          className="sm:col-span-2"
        >
          <Input
            id="megnevezes"
            name="megnevezes"
            defaultValue={eszkoz?.megnevezes}
            required
          />
        </Field>
        <Field label="Márka" htmlFor="marka" error={fieldErrors?.marka?.[0]}>
          <Input id="marka" name="marka" defaultValue={eszkoz?.marka} />
        </Field>
        <Field label="Típusszám" htmlFor="tipusszam" error={fieldErrors?.tipusszam?.[0]}>
          <Input id="tipusszam" name="tipusszam" defaultValue={eszkoz?.tipusszam} />
        </Field>
        <Field label="Gyári szám" htmlFor="gyariSzam" error={fieldErrors?.gyariSzam?.[0]}>
          <Input id="gyariSzam" name="gyariSzam" defaultValue={eszkoz?.gyariSzam} />
        </Field>
        <Field
          label="Fizikai állapot"
          htmlFor="fizikaiAllapot"
          required
          error={fieldErrors?.fizikaiAllapot?.[0]}
        >
          <SearchSelect
            id="fizikaiAllapot"
            name="fizikaiAllapot"
            defaultValue={eszkoz?.fizikaiAllapot ?? "uj"}
            className={SELECT_CLASS}
          >
            {FIZIKAI_ALLAPOTOK.map((k) => (
              <option key={k} value={k}>
                {FIZIKAI_ALLAPOT_LABELS[k]}
              </option>
            ))}
          </SearchSelect>
        </Field>
        <Field
          label="Jegyzet"
          htmlFor="jegyzet"
          error={fieldErrors?.jegyzet?.[0]}
          className="sm:col-span-2"
        >
          <Textarea id="jegyzet" name="jegyzet" rows={3} defaultValue={eszkoz?.jegyzet} />
        </Field>
      </FormSection>

      <FormSection
        step={2}
        title="Beszerzés"
        description="Mennyibe került és melyik számlán szerepel — a pénzügy ebből látja az eszközbeszerzést. Üresen hagyva nincs rögzített költség."
        columns={2}
      >
        <Field
          label="Nettó ár"
          htmlFor="beszNetto"
          error={fieldErrors?.["beszerzes.netto"]?.[0]}
        >
          <Input
            id="beszNetto"
            name="beszNetto"
            inputMode="decimal"
            defaultValue={b?.netto}
          />
        </Field>
        <Field label="ÁFA-kulcs" htmlFor="beszAfa">
          <SearchSelect
            id="beszAfa"
            name="beszAfa"
            defaultValue={String(b?.afaKulcs ?? BESZERZES_ALAP_AFA)}
            className={SELECT_CLASS}
          >
            {BESZERZES_AFA_KULCSOK.map((k) => (
              <option key={k} value={k}>
                {k} %
              </option>
            ))}
          </SearchSelect>
        </Field>
        <Field label="Pénznem" htmlFor="beszPenznem">
          <SearchSelect
            id="beszPenznem"
            name="beszPenznem"
            defaultValue={b?.penznem ?? "HUF"}
            className={SELECT_CLASS}
          >
            {BESZERZES_PENZNEMEK.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </SearchSelect>
        </Field>
        <Field label="Beszerzés napja" htmlFor="beszNap">
          <Input id="beszNap" name="beszNap" type="date" defaultValue={b?.nap} />
        </Field>
        <Field
          label="Kifizetés napja"
          htmlFor="beszFizetve"
          hint="Üresen hagyva a beszerzés napján fizetettnek számít."
        >
          <Input id="beszFizetve" name="beszFizetve" type="date" defaultValue={b?.fizetve} />
        </Field>
        {szamlak && (
          <Field
            label="Beérkezett számla"
            htmlFor="bejovoSzamlaId"
            hint="Ha kiválasztod, a költséget a számla hozza — az eszköz ára nem számít kétszer."
          >
            <SearchSelect
              id="bejovoSzamlaId"
              name="bejovoSzamlaId"
              defaultValue={b?.bejovoSzamlaId ?? ""}
              className={SELECT_CLASS}
            >
              <option value="">— nincs kapcsolt számla —</option>
              {szamlak.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SearchSelect>
          </Field>
        )}
        <Field label="Számlaszám" htmlFor="szamlaszam" hint="Papír vagy külföldi számlához.">
          <Input id="szamlaszam" name="szamlaszam" defaultValue={b?.szamlaszam} />
        </Field>
        <Field label="Szállító" htmlFor="szallito">
          <Input id="szallito" name="szallito" defaultValue={b?.szallito} />
        </Field>
        <Field label="Számla fájl" hint="Kép vagy PDF." className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <FajlFeltolto
              label={mediaId ? "Másik fájl" : "Fájl feltöltése"}
              onFeltoltve={setMediaId}
            />
            {mediaId && (
              <a
                href={mediaUrl(mediaId)}
                target="_blank"
                rel="noreferrer"
                className="text-sm underline"
              >
                Feltöltött számla
              </a>
            )}
          </div>
        </Field>
      </FormSection>

      <FormActions>
        <Button type="submit" loading={pending} disabled={pending} size="lg">
          {eszkoz ? "Mentés" : "Eszköz felvétele"}
        </Button>
      </FormActions>
    </form>
  );
}
