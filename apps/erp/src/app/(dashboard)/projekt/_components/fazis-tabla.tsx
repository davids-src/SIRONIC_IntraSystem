"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  SearchSelect,
} from "@erp/ui";
import type { FazisSor } from "@erp/projekt";
import {
  FAZIS_ALLAPOTOK,
  FAZIS_ALLAPOT_LABELS,
  FAZIS_ALLAPOT_TONES,
  fazisAthelyezes,
  type FazisAllapot,
} from "@erp/projekt/client";
import { addFazisAction, removeFazisAction, updateFazisAction } from "../actions";
import { KanbanTabla } from "./kanban-tabla";
import { useMuvelet } from "./kozos";
import { EmptyNote, SELECT_CLASS, datum, maiNap } from "./layout";

const OSZLOPOK = FAZIS_ALLAPOTOK.map((a) => ({
  kulcs: a,
  cimke: FAZIS_ALLAPOT_LABELS[a],
  tone: FAZIS_ALLAPOT_TONES[a],
}));

function FazisDialog({
  projektId,
  fazis,
  onClose,
}: {
  projektId: string;
  fazis?: FazisSor;
  onClose: () => void;
}) {
  const { futtat, pending } = useMuvelet();
  const [nev, setNev] = useState(fazis?.nev ?? "");
  const [allapot, setAllapot] = useState<FazisAllapot>(fazis?.allapot ?? "fuggoben");
  const [szazalek, setSzazalek] = useState(String(fazis?.szazalek ?? 0));
  const [hatarido, setHatarido] = useState(fazis?.hatarido?.slice(0, 10) ?? "");
  const [torles, setTorles] = useState(false);
  const input = { nev, allapot, szazalek, hatarido: hatarido || undefined };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{fazis ? "Fázis szerkesztése" : "Új fázis"}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pending || !nev.trim()) return;
            futtat(
              () =>
                fazis
                  ? updateFazisAction(projektId, fazis.id, input)
                  : addFazisAction(projektId, input),
              onClose,
            );
          }}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="fazis-nev">Fázis neve *</Label>
            <Input id="fazis-nev" value={nev} onChange={(e) => setNev(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="fazis-allapot">Állapot</Label>
              <SearchSelect
                id="fazis-allapot"
                className={SELECT_CLASS}
                value={allapot}
                onChange={(e) => {
                  const cel = e.target.value as FazisAllapot;
                  setAllapot(cel);
                  setSzazalek(
                    String(fazisAthelyezes(cel, Number(szazalek) || 0).szazalek),
                  );
                }}
              >
                {FAZIS_ALLAPOTOK.map((a) => (
                  <option key={a} value={a}>
                    {FAZIS_ALLAPOT_LABELS[a]}
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="fazis-szazalek">Készültség %</Label>
              <Input
                id="fazis-szazalek"
                type="number"
                min={0}
                max={100}
                value={szazalek}
                onChange={(e) => setSzazalek(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="fazis-hatarido">Határidő</Label>
              <Input
                id="fazis-hatarido"
                type="date"
                value={hatarido}
                onChange={(e) => setHatarido(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {fazis && (
              <Button
                type="button"
                variant="outline"
                className="text-destructive mr-auto"
                disabled={pending}
                onClick={() =>
                  torles
                    ? futtat(() => removeFazisAction(projektId, fazis.id), onClose)
                    : setTorles(true)
                }
              >
                {torles ? "Biztosan törlöd?" : "Törlés"}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Mégse
            </Button>
            <Button type="submit" loading={pending} disabled={pending || !nev.trim()}>
              Mentés
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FazisTabla({
  id,
  fazisok,
  szerkeszthet,
}: {
  id: string;
  fazisok: FazisSor[];
  szerkeszthet: boolean;
}) {
  const [dialog, setDialog] = useState<{ fazis?: FazisSor } | null>(null);
  const [ma] = useState(maiNap);

  if (fazisok.length === 0 && !szerkeszthet)
    return <EmptyNote>Még nincs fázis.</EmptyNote>;

  return (
    <>
      <KanbanTabla
        oszlopok={OSZLOPOK}
        elemek={fazisok}
        oszlopa={(f) => f.allapot}
        mozgathato={() => szerkeszthet}
        onAthelyez={(f, cel) =>
          updateFazisAction(id, f.id, {
            nev: f.nev,
            hatarido: f.hatarido,
            ...fazisAthelyezes(cel, f.szazalek),
          })
        }
        onUj={szerkeszthet ? () => setDialog({}) : undefined}
        ujCimke="Új fázis"
        kartya={(f, { athelyez, pending }) => {
          const lejart =
            f.allapot !== "kesz" && !!f.hatarido && f.hatarido.slice(0, 10) < ma;
          return (
            <div className="bg-card flex flex-col gap-2 rounded-lg border p-3 text-sm shadow-sm">
              <button
                type="button"
                className="text-left font-medium hover:underline disabled:no-underline"
                disabled={!szerkeszthet}
                onClick={() => setDialog({ fazis: f })}
              >
                {f.nev}
              </button>
              <div className="flex items-center gap-2">
                <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full"
                    style={{ width: `${f.szazalek}%` }}
                  />
                </div>
                <span className="text-muted-foreground text-xs">{f.szazalek}%</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {f.hatarido && (
                  <span className="text-muted-foreground text-xs">
                    Határidő: {datum(f.hatarido)}
                  </span>
                )}
                {lejart && <Badge variant="danger">Lejárt</Badge>}
                {szerkeszthet && (
                  <SearchSelect
                    aria-label="Fázis állapota"
                    className={`${SELECT_CLASS} !ml-auto !h-7 !w-auto !text-xs`}
                    value={f.allapot}
                    disabled={pending}
                    onChange={(e) => athelyez(e.target.value as FazisAllapot)}
                  >
                    {FAZIS_ALLAPOTOK.map((a) => (
                      <option key={a} value={a}>
                        {FAZIS_ALLAPOT_LABELS[a]}
                      </option>
                    ))}
                  </SearchSelect>
                )}
              </div>
            </div>
          );
        }}
      />
      {dialog && (
        <FazisDialog
          key={dialog.fazis?.id ?? "uj"}
          projektId={id}
          fazis={dialog.fazis}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
