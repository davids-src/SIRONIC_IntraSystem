"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
  SearchSelect,
} from "@erp/ui";
import type { HetiTervSor } from "@erp/projekt";
import {
  FELMERES_ALLAPOT_LABELS,
  FELMERES_ALLAPOT_TONES,
  type FelmeresDto,
} from "@erp/ertekesites/client";
import {
  HETI_ALLAPOTOK,
  HETI_ALLAPOT_LABELS,
  HETI_ALLAPOT_TONES,
  PRIORITASOK,
  PRIORITAS_LABELS,
  PRIORITAS_TONES,
  hetCimke,
  hetEltolas,
  type HetiAllapot,
  type Prioritas,
} from "@erp/projekt/client";
import {
  archiveHetiTervAction,
  createHetiTervAction,
  restoreHetiTervAction,
  setHetiAllapotAction,
  updateHetiTervAction,
} from "../actions";
import { KanbanTabla } from "./kanban-tabla";
import { ArchivGombok, useMuvelet } from "./kozos";
import { SELECT_CLASS, datum, maiNap } from "./layout";

type Felhasznalo = { id: string; name: string };
type ProjektOpcio = { id: string; azonosito: string; nev: string };

const PRIO_SULY: Record<Prioritas, number> = {
  surgos: 0,
  magas: 1,
  kozepes: 2,
  alacsony: 3,
};

function TervDialog({
  open,
  onClose,
  terv,
  ev,
  het,
  felhasznalok,
  projektek,
  sajatId,
  delegalhat,
}: {
  open: boolean;
  onClose: () => void;
  terv?: HetiTervSor;
  ev: number;
  het: number;
  felhasznalok: Felhasznalo[];
  projektek: ProjektOpcio[];
  sajatId: string;
  delegalhat: boolean;
}) {
  const { futtat, pending } = useMuvelet();
  const [cim, setCim] = useState(terv?.cim ?? "");
  const [leiras, setLeiras] = useState(terv?.leiras ?? "");
  const [felelosId, setFelelosId] = useState(terv?.felelosId ?? sajatId);
  const [prioritas, setPrioritas] = useState<Prioritas>(terv?.prioritas ?? "kozepes");
  const [hatarido, setHatarido] = useState(terv?.hatarido ?? "");
  const [projektId, setProjektId] = useState(terv?.projektId ?? "");
  const [hibajegyId, setHibajegyId] = useState(terv?.hibajegyId ?? "");
  const [munkalapId, setMunkalapId] = useState(terv?.munkalapId ?? "");

  const input = {
    felelosId,
    cim,
    leiras: leiras || undefined,
    ev,
    het,
    prioritas,
    hatarido: hatarido || undefined,
    projektId: projektId || undefined,
    hibajegyId: hibajegyId || undefined,
    munkalapId: munkalapId || undefined,
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{terv ? "Heti terv szerkesztése" : "Új heti terv"}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="ht-cim">Cím *</Label>
            <Input id="ht-cim" value={cim} onChange={(e) => setCim(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ht-leiras">Leírás</Label>
            <Textarea
              id="ht-leiras"
              rows={2}
              value={leiras}
              onChange={(e) => setLeiras(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="ht-felelos">Felelős</Label>
              <SearchSelect
                id="ht-felelos"
                className={SELECT_CLASS}
                value={felelosId}
                disabled={!delegalhat}
                onChange={(e) => setFelelosId(e.target.value)}
              >
                {(delegalhat
                  ? felhasznalok
                  : felhasznalok.filter((u) => u.id === sajatId)
                ).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="ht-prio">Prioritás</Label>
              <SearchSelect
                id="ht-prio"
                className={SELECT_CLASS}
                value={prioritas}
                onChange={(e) => setPrioritas(e.target.value as Prioritas)}
              >
                {PRIORITASOK.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITAS_LABELS[p]}
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="ht-hat">Határidő</Label>
              <Input
                id="ht-hat"
                type="date"
                value={hatarido}
                onChange={(e) => setHatarido(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="ht-projekt">Projekt</Label>
              <SearchSelect
                id="ht-projekt"
                className={SELECT_CLASS}
                value={projektId}
                onChange={(e) => setProjektId(e.target.value)}
              >
                <option value="">— nincs —</option>
                {projektek.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.azonosito} — {p.nev}
                  </option>
                ))}
              </SearchSelect>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="ht-hibajegy">Hibajegy azonosító</Label>
              <Input
                id="ht-hibajegy"
                value={hibajegyId}
                onChange={(e) => setHibajegyId(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="ht-munkalap">Munkalap azonosító</Label>
              <Input
                id="ht-munkalap"
                value={munkalapId}
                onChange={(e) => setMunkalapId(e.target.value)}
              />
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {terv && (
              <div className="mr-auto">
                <ArchivGombok
                  kompakt
                  alany="terv"
                  archivalt={false}
                  onArchive={async (ok) => {
                    const r = await archiveHetiTervAction(terv.id, ok);
                    if (r.success) onClose();
                    return r;
                  }}
                />
              </div>
            )}
            <Button variant="outline" onClick={onClose} disabled={pending}>
              Mégse
            </Button>
            <Button
              loading={pending}
              disabled={pending || !cim.trim()}
              onClick={() =>
                futtat(
                  () =>
                    terv
                      ? updateHetiTervAction(terv.id, input)
                      : createHetiTervAction(input),
                  onClose,
                )
              }
            >
              Mentés
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Kartya({
  terv,
  szerkeszthet,
  onSzerkeszt,
  projektNevek,
  athelyez,
  pending,
  lejart,
}: {
  terv: HetiTervSor;
  szerkeszthet: boolean;
  onSzerkeszt: () => void;
  projektNevek: Map<string, string>;
  athelyez: (cel: HetiAllapot) => void;
  pending: boolean;
  lejart: boolean;
}) {
  return (
    <div className="bg-card flex flex-col gap-1.5 rounded-lg border p-3 text-sm shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          className="text-left font-medium hover:underline disabled:no-underline"
          disabled={!szerkeszthet || terv.archivalt}
          onClick={onSzerkeszt}
        >
          {terv.cim}
        </button>
        <Badge variant={PRIORITAS_TONES[terv.prioritas]}>
          {PRIORITAS_LABELS[terv.prioritas]}
        </Badge>
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
        <span>{terv.felelosNev}</span>
        {terv.hatarido && <span>Határidő: {datum(terv.hatarido)}</span>}
        {lejart && <Badge variant="danger">Lejárt</Badge>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {terv.projektId && (
          <Link href={`/projekt/${terv.projektId}`} className="underline">
            {projektNevek.get(terv.projektId) ?? "Projekt"}
          </Link>
        )}
        {terv.hibajegyId && <span>Hibajegy: {terv.hibajegyId}</span>}
        {terv.munkalapId && <span>Munkalap: {terv.munkalapId}</span>}
        {szerkeszthet && !terv.archivalt && (
          <SearchSelect
            aria-label="Állapot"
            className={`${SELECT_CLASS} !ml-auto !h-7 !w-auto !text-xs`}
            value={terv.allapot}
            disabled={pending}
            onChange={(e) => athelyez(e.target.value as HetiAllapot)}
          >
            {HETI_ALLAPOTOK.map((a) => (
              <option key={a} value={a}>
                {HETI_ALLAPOT_LABELS[a]}
              </option>
            ))}
          </SearchSelect>
        )}
      </div>
      {terv.archivalt && (
        <ArchivGombok
          kompakt
          alany="terv"
          archivalt
          ok={terv.archivalasOka}
          onRestore={szerkeszthet ? () => restoreHetiTervAction(terv.id) : undefined}
        />
      )}
    </div>
  );
}

const NAPOK = ["Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat", "Vasárnap"];

/** The week's offer surveys by day; each links to its offer. Empty days are left out. */
function FelmeresNaptar({
  felmeresek,
  hetfo,
}: {
  felmeresek: FelmeresDto[];
  hetfo: string;
}) {
  const napok = NAPOK.map((nev, i) => {
    const d = new Date(`${hetfo}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    const kulcs = d.toISOString().slice(0, 10);
    return { nev, kulcs, elemek: felmeresek.filter((f) => f.datum === kulcs) };
  }).filter((n) => n.elemek.length > 0);
  if (napok.length === 0) return null;
  return (
    <section aria-label="Felmérések" className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">Felmérések ({felmeresek.length})</h2>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {napok.map((n) => (
          <div key={n.kulcs} className="bg-muted/30 flex flex-col gap-2 rounded-lg p-2">
            <span className="text-muted-foreground text-xs font-medium">
              {n.nev} · {n.kulcs}
            </span>
            {n.elemek.map((f) => (
              <Link
                key={f.id}
                href={`/ertekesites/ajanlatok/${f.ajanlatId}`}
                className="bg-card hover:border-primary flex flex-col gap-1 rounded-lg border border-l-4 border-l-sky-500 p-3 text-sm shadow-sm"
              >
                <span className="font-medium">
                  {f.kezdetIdo}
                  {f.vegIdo ? `–${f.vegIdo}` : ""} · Felmérés
                </span>
                <span>
                  {f.ajanlatAzonosito} · {f.partnerNev}
                </span>
                <span className="text-muted-foreground text-xs">
                  {f.felelosok.map((x) => x.nev).join(", ") || "Nincs felelős"}
                  {f.helyszin ? ` · ${f.helyszin}` : ""}
                </span>
                <Badge variant={FELMERES_ALLAPOT_TONES[f.allapot]} className="w-fit">
                  {FELMERES_ALLAPOT_LABELS[f.allapot]}
                </Badge>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function HetiBoard({
  tervek,
  felmeresek = [],
  hetfo,
  ev,
  het,
  felhasznalok,
  projektek,
  sajatId,
  delegalhat,
  irhat,
  felelosSzuro,
  archivaltakkal,
}: {
  tervek: HetiTervSor[];
  felmeresek?: FelmeresDto[];
  hetfo: string;
  ev: number;
  het: number;
  felhasznalok: Felhasznalo[];
  projektek: ProjektOpcio[];
  sajatId: string;
  delegalhat: boolean;
  irhat: boolean;
  felelosSzuro: string;
  archivaltakkal: boolean;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ terv?: HetiTervSor } | null>(null);
  const projektNevek = new Map(projektek.map((p) => [p.id, p.azonosito]));
  const [kereses, setKereses] = useState("");
  const [projektSzuro, setProjektSzuro] = useState("");
  const [ma] = useState(maiNap);
  const keresett = kereses.trim().toLocaleLowerCase("hu-HU");
  const lathato = tervek
    .filter((t) => !projektSzuro || t.projektId === projektSzuro)
    .filter(
      (t) =>
        !keresett ||
        `${t.cim} ${t.leiras ?? ""}`.toLocaleLowerCase("hu-HU").includes(keresett),
    )
    .sort((x, y) => PRIO_SULY[x.prioritas] - PRIO_SULY[y.prioritas]);

  const href = (
    h: { ev: number; het: number },
    extra?: { felelos?: string; archivalt?: boolean },
  ) => {
    const p = new URLSearchParams({ ev: String(h.ev), het: String(h.het) });
    const f = extra?.felelos ?? felelosSzuro;
    if (f) p.set("felelos", f);
    if (extra?.archivalt ?? archivaltakkal) p.set("archivalt", "1");
    return `/projekt/heti-terv?${p.toString()}`;
  };
  const elozo = hetEltolas({ ev, het }, -1);
  const kovetkezo = hetEltolas({ ev, het }, 1);

  const jogosult = (t: HetiTervSor) => irhat && (delegalhat || t.felelosId === sajatId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href={href(elozo)} aria-label="Előző hét">
            <ChevronLeftIcon className="size-4" />
          </Link>
        </Button>
        <span className="min-w-28 text-center font-semibold">
          {hetCimke({ ev, het })}
        </span>
        <Button asChild variant="outline" size="sm">
          <Link href={href(kovetkezo)} aria-label="Következő hét">
            <ChevronRightIcon className="size-4" />
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link href="/projekt/heti-terv">Ez a hét</Link>
        </Button>
        <SearchSelect
          aria-label="Felelős szűrő"
          className={`${SELECT_CLASS} !w-auto`}
          value={felelosSzuro}
          onChange={(e) => router.push(href({ ev, het }, { felelos: e.target.value }))}
        >
          <option value="">Mindenki</option>
          {felhasznalok.map((u) => (
            <option key={u.id} value={u.id}>
              {u.id === sajatId ? `${u.name} (én)` : u.name}
            </option>
          ))}
        </SearchSelect>
        <SearchSelect
          aria-label="Projekt szűrő"
          className={`${SELECT_CLASS} !w-auto max-w-60`}
          value={projektSzuro}
          onChange={(e) => setProjektSzuro(e.target.value)}
        >
          <option value="">Minden projekt</option>
          {projektek.map((p) => (
            <option key={p.id} value={p.id}>
              {p.azonosito} — {p.nev}
            </option>
          ))}
        </SearchSelect>
        <Input
          type="search"
          aria-label="Keresés a tervek között"
          placeholder="Keresés…"
          className="w-44"
          value={kereses}
          onChange={(e) => setKereses(e.target.value)}
        />
        <Button asChild variant="outline" size="sm">
          <Link href={href({ ev, het }, { archivalt: !archivaltakkal })}>
            {archivaltakkal ? "Archiváltak elrejtése" : "Archiváltak mutatása"}
          </Link>
        </Button>
        {irhat && (
          <Button className="ml-auto" onClick={() => setDialog({})}>
            Új heti terv
          </Button>
        )}
      </div>

      <FelmeresNaptar felmeresek={felmeresek} hetfo={hetfo} />

      <KanbanTabla
        oszlopok={HETI_ALLAPOTOK.map((a) => ({
          kulcs: a,
          cimke: HETI_ALLAPOT_LABELS[a],
          tone: HETI_ALLAPOT_TONES[a],
        }))}
        elemek={lathato}
        oszlopa={(t) => t.allapot}
        mozgathato={(t) => jogosult(t) && !t.archivalt}
        onAthelyez={(t, cel) => setHetiAllapotAction(t.id, cel)}
        onUj={irhat ? () => setDialog({}) : undefined}
        ujCimke="Új terv"
        kartya={(t, { athelyez, pending }) => (
          <Kartya
            terv={t}
            szerkeszthet={jogosult(t)}
            projektNevek={projektNevek}
            onSzerkeszt={() => setDialog({ terv: t })}
            athelyez={athelyez}
            pending={pending}
            lejart={t.allapot !== "kesz" && !!t.hatarido && t.hatarido.slice(0, 10) < ma}
          />
        )}
      />

      {dialog && (
        <TervDialog
          key={dialog.terv?.id ?? "uj"}
          open
          onClose={() => setDialog(null)}
          terv={dialog.terv}
          ev={ev}
          het={het}
          felhasznalok={felhasznalok}
          projektek={projektek}
          sajatId={sajatId}
          delegalhat={delegalhat}
        />
      )}
    </div>
  );
}
