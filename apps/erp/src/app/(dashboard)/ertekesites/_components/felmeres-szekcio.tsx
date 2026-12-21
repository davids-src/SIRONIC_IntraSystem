"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  SearchMultiSelect,
  Textarea,
} from "@erp/ui";
import {
  FELMERES_ALLAPOT_LABELS,
  FELMERES_ALLAPOT_TONES,
  type FelmeresAllapot,
  type FelmeresDto,
} from "@erp/ertekesites/client";
import { felmeresAllapotAction, felmeresMentAction } from "../actions";

type Felhasznalo = { id: string; name: string };

function FelmeresDialog({
  ajanlatId,
  felmeres,
  felhasznalok,
  alapHelyszin,
  onClose,
}: {
  ajanlatId: string;
  felmeres?: FelmeresDto;
  felhasznalok: Felhasznalo[];
  alapHelyszin?: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [datum, setDatum] = useState(felmeres?.datum ?? "");
  const [kezdetIdo, setKezdetIdo] = useState(felmeres?.kezdetIdo ?? "09:00");
  const [vegIdo, setVegIdo] = useState(felmeres?.vegIdo ?? "");
  const [felelosIds, setFelelosIds] = useState<string[]>(
    felmeres?.felelosok.map((f) => f.userId) ?? [],
  );
  const [helyszin, setHelyszin] = useState(felmeres?.helyszin ?? alapHelyszin ?? "");
  const [megjegyzes, setMegjegyzes] = useState(felmeres?.megjegyzes ?? "");

  const mentes = () =>
    start(async () => {
      const r = await felmeresMentAction(ajanlatId, felmeres?.id ?? null, {
        datum,
        kezdetIdo,
        vegIdo,
        felelosIds,
        helyszin,
        megjegyzes,
      });
      if (r.success) {
        toast.success(r.message);
        onClose();
        router.refresh();
      } else toast.error(r.message ?? "A mentés nem sikerült.");
    });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{felmeres ? "Felmérés szerkesztése" : "Új felmérés"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="fm-datum">Nap *</Label>
            <Input
              id="fm-datum"
              type="date"
              value={datum}
              onChange={(e) => setDatum(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="fm-kezdet">Kezdés *</Label>
            <Input
              id="fm-kezdet"
              type="time"
              value={kezdetIdo}
              onChange={(e) => setKezdetIdo(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="fm-veg">Befejezés</Label>
            <Input
              id="fm-veg"
              type="time"
              value={vegIdo}
              onChange={(e) => setVegIdo(e.target.value)}
            />
          </div>
          <div className="col-span-3 flex flex-col gap-1">
            <Label htmlFor="fm-felelosok">Ki megy</Label>
            <SearchMultiSelect
              id="fm-felelosok"
              value={felelosIds}
              onValueChange={setFelelosIds}
              options={felhasznalok.map((u) => ({ value: u.id, label: u.name }))}
            />
          </div>
          <div className="col-span-3 flex flex-col gap-1">
            <Label htmlFor="fm-helyszin">Helyszín</Label>
            <Input
              id="fm-helyszin"
              value={helyszin}
              onChange={(e) => setHelyszin(e.target.value)}
            />
          </div>
          <div className="col-span-3 flex flex-col gap-1">
            <Label htmlFor="fm-megj">Megjegyzés</Label>
            <Textarea
              id="fm-megj"
              rows={2}
              value={megjegyzes}
              onChange={(e) => setMegjegyzes(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Mégse
          </Button>
          <Button loading={pending} disabled={pending || !datum || !kezdetIdo} onClick={mentes}>
            Mentés
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function FelmeresSzekcio({
  ajanlatId,
  felmeresek,
  felhasznalok,
  alapHelyszin,
  kezelheto,
}: {
  ajanlatId: string;
  felmeresek: FelmeresDto[];
  felhasznalok: Felhasznalo[];
  alapHelyszin?: string;
  kezelheto: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<{ felmeres?: FelmeresDto } | null>(null);

  const allapot = (f: FelmeresDto, ujAllapot: FelmeresAllapot) =>
    start(async () => {
      const r = await felmeresAllapotAction(ajanlatId, f.id, { allapot: ujAllapot });
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message ?? "A művelet nem sikerült.");
    });

  return (
    <div className="flex flex-col gap-3">
      {felmeresek.length === 0 && (
        <p className="text-muted-foreground text-sm">Még nincs felmérés ütemezve.</p>
      )}
      <ul className="flex flex-col gap-2">
        {felmeresek.map((f) => (
          <li
            key={f.id}
            className="bg-card flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm"
          >
            <span className="font-medium">
              {f.datum} {f.kezdetIdo}
              {f.vegIdo ? `–${f.vegIdo}` : ""}
            </span>
            <Badge variant={FELMERES_ALLAPOT_TONES[f.allapot]}>
              {FELMERES_ALLAPOT_LABELS[f.allapot]}
            </Badge>
            <span className="text-muted-foreground">
              {f.felelosok.map((x) => x.nev).join(", ") || "Nincs felelős"}
              {f.helyszin ? ` · ${f.helyszin}` : ""}
            </span>
            {f.megjegyzes && <span className="basis-full text-xs">{f.megjegyzes}</span>}
            {kezelheto && f.allapot === "tervezett" && (
              <span className="ml-auto flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setDialog({ felmeres: f })}>
                  Szerkesztés
                </Button>
                <Button size="sm" variant="outline" disabled={pending} onClick={() => allapot(f, "elvegezve")}>
                  Elvégezve
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => allapot(f, "lemondva")}>
                  Lemondás
                </Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {kezelheto && (
        <div>
          <Button size="sm" variant="outline" onClick={() => setDialog({})}>
            Új felmérés
          </Button>
        </div>
      )}
      {dialog && (
        <FelmeresDialog
          key={dialog.felmeres?.id ?? "uj"}
          ajanlatId={ajanlatId}
          felmeres={dialog.felmeres}
          felhasznalok={felhasznalok}
          alapHelyszin={alapHelyszin}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
