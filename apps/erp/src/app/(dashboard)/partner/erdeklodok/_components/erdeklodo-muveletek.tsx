"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input, Textarea } from "@erp/ui";
import {
  ERDEKLODO_ALLAPOTOK,
  ERDEKLODO_ALLAPOT_LABELS,
  ERDEKLODO_KEZI_TEVEKENYSEG_TIPUSOK,
  ERDEKLODO_TEVEKENYSEG_LABELS,
  type ErdeklodoAllapot,
  type PartnerOpcio,
} from "@erp/partner/client";
import { PartnerValaszto } from "@/components/partner-valaszto";
import { NativeSelect } from "../../_components/form-ui";
import {
  addTevekenysegAction,
  assignErdeklodoAction,
  changeAllapotAction,
  convertErdeklodoAction,
  linkErdeklodoPartnerAction,
  type ErdeklodoFormState,
} from "../actions";

const initial: ErdeklodoFormState = { success: false };

function useResult(state: ErdeklodoFormState, onOk?: (s: ErdeklodoFormState) => void) {
  const router = useRouter();
  useEffect(() => {
    if (state.success) {
      toast.success(state.message);
      onOk?.(state);
      router.refresh();
    } else if (state.message) toast.error(state.message);
  }, [state]);
}

export function ErdeklodoMuveletek({
  id,
  allapot,
  felelosVagyok,
  vanFelelos,
  partnerId,
  canConvert,
  canAjanlat,
  partnerek,
}: {
  id: string;
  allapot: ErdeklodoAllapot;
  felelosVagyok: boolean;
  vanFelelos: boolean;
  partnerId?: string;
  canConvert: boolean;
  canAjanlat: boolean;
  /** Existing partners the lead can be linked to; empty when it already has one. */
  partnerek: PartnerOpcio[];
}) {
  const router = useRouter();
  const [pendingAssign, startAssign] = useTransition();
  const [stState, stAction, stPending] = useActionState(
    changeAllapotAction.bind(null, id),
    initial,
  );
  const [tevState, tevAction, tevPending] = useActionState(
    addTevekenysegAction.bind(null, id),
    initial,
  );
  const [convState, convAction, convPending] = useActionState(
    convertErdeklodoAction.bind(null, id),
    initial,
  );
  useResult(stState);
  useResult(tevState);
  useResult(convState, (s) => {
    if (s.success && s.id) router.push(`/partner/${s.id}`);
  });

  const assign = (mode: "me" | "none") =>
    startAssign(async () => {
      const r = await assignErdeklodoAction(id, mode);
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message ?? "Sikertelen művelet");
    });

  const [meglevo, setMeglevo] = useState("");
  const ujAjanlatUrl = `/ertekesites/ajanlatok/new?erdeklodo=${id}`;

  const kapcsol = () =>
    startAssign(async () => {
      const r = await linkErdeklodoPartnerAction(id, meglevo);
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message ?? "Sikertelen művelet");
    });

  /** No partner yet: create it from the lead first, then open the offer wizard. */
  const partnerEsAjanlat = () =>
    startAssign(async () => {
      const r = await convertErdeklodoAction(id, initial);
      if (r.success) router.push(ujAjanlatUrl);
      else toast.error(r.message ?? "Sikertelen művelet");
    });

  const stErr = !stState.success ? stState.fieldErrors : undefined;
  const tevErr = !tevState.success ? tevState.fieldErrors : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form
        action={stAction}
        className="bg-card flex flex-col gap-3 rounded-xl border p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold">Állapot módosítása</h2>
        <NativeSelect
          name="allapot"
          aria-label="Új állapot"
          defaultValue={allapot}
          options={ERDEKLODO_ALLAPOTOK.map((k) => ({
            value: k,
            label: ERDEKLODO_ALLAPOT_LABELS[k],
          }))}
        />
        <Input
          name="elvesztesOka"
          placeholder="Elvesztés oka (csak „Elveszett” esetén kötelező)"
        />
        <Input name="megjegyzes" placeholder="Megjegyzés (opcionális)" />
        {stErr &&
          Object.values(stErr)
            .flat()
            .map((m) => (
              <p key={m} className="text-destructive text-sm">
                {m}
              </p>
            ))}
        <Button type="submit" size="sm" className="w-fit" disabled={stPending}>
          Állapot mentése
        </Button>
      </form>

      <form
        action={tevAction}
        className="bg-card flex flex-col gap-3 rounded-xl border p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold">Tevékenység rögzítése</h2>
        <NativeSelect
          name="tipus"
          aria-label="Tevékenység típusa"
          defaultValue="hivas"
          options={ERDEKLODO_KEZI_TEVEKENYSEG_TIPUSOK.map((k) => ({
            value: k,
            label: ERDEKLODO_TEVEKENYSEG_LABELS[k],
          }))}
        />
        <Textarea
          name="szoveg"
          rows={3}
          placeholder="Mi történt?"
          aria-label="Tevékenység leírása"
        />
        {tevErr?.szoveg && <p className="text-destructive text-sm">{tevErr.szoveg[0]}</p>}
        <Button type="submit" size="sm" className="w-fit" disabled={tevPending}>
          Rögzítés
        </Button>
      </form>

      <div className="bg-card flex flex-col gap-3 rounded-xl border p-5 shadow-sm lg:col-span-2">
        <h2 className="text-base font-semibold">Felelős, ajánlat és átemelés vevőnek</h2>
        <div className="flex flex-wrap gap-2">
          {!felelosVagyok && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pendingAssign}
              onClick={() => assign("me")}
            >
              Én leszek a felelős
            </Button>
          )}
          {vanFelelos && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pendingAssign}
              onClick={() => assign("none")}
            >
              Felelős törlése
            </Button>
          )}
          {canConvert && !partnerId && (
            <form action={convAction}>
              <Button type="submit" size="sm" disabled={convPending}>
                Átemelés vevőnek
              </Button>
            </form>
          )}
          {canAjanlat && partnerId && (
            <Button asChild size="sm">
              <Link href={ujAjanlatUrl}>Ajánlat készítése</Link>
            </Button>
          )}
          {canAjanlat && canConvert && !partnerId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pendingAssign || convPending}
              onClick={partnerEsAjanlat}
            >
              Partner felvétele és ajánlat készítése
            </Button>
          )}
        </div>
        {!partnerId && partnerek.length > 0 && (
          <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center">
            <span className="text-muted-foreground text-sm">Már ügyfelünk?</span>
            <div className="min-w-0 flex-1">
              <PartnerValaszto
                fajta="vevo"
                aria-label="Meglévő partner"
                partnerek={partnerek}
                value={meglevo}
                onChange={(e) => setMeglevo(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!meglevo || pendingAssign}
              onClick={kapcsol}
            >
              Partnerhez kapcsolás
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
