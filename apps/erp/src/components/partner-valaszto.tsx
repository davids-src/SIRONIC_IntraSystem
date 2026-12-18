"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  SEARCH_SELECT_CLASS,
  cn,
  type SearchSelectChangeEvent,
} from "@erp/ui";
import {
  PARTNER_SZEREP_LABELS,
  PARTNER_TIPUS_LABELS,
  type PartnerFajta,
  type PartnerOpcio,
} from "@erp/partner/client";
import {
  szurtPartnerek,
  type SzerepSzuro,
  type TipusSzuro,
} from "@/lib/partner-valaszto";

const SZEREP_SZUROK: Array<[SzerepSzuro, string]> = [
  ["mind", "Mind"],
  ["ugyfel", PARTNER_SZEREP_LABELS.ugyfel],
  ["alvallalkozo_megbizo", PARTNER_SZEREP_LABELS.alvallalkozo_megbizo],
  ["beszallito", PARTNER_SZEREP_LABELS.beszallito],
];
const TIPUS_SZUROK: Array<[TipusSzuro, string]> = [
  ["mind", "Mind"],
  ["ceg", PARTNER_TIPUS_LABELS.ceg],
  ["magansemely", PARTNER_TIPUS_LABELS.magansemely],
  ["eseti", PARTNER_TIPUS_LABELS.eseti],
];

const FAJTA_SZOVEGEK: Record<
  PartnerFajta,
  { cim: string; keres: string; valassz: string; nincs: string }
> = {
  vevo: {
    cim: "Vevő kiválasztása",
    keres: "Vevő keresése",
    valassz: "Válassz vevőt",
    nincs:
      "Nincs a keresésnek megfelelő vevő. A csak beszállító partnerek itt nem jelennek meg.",
  },
  beszallito: {
    cim: "Beszállító kiválasztása",
    keres: "Beszállító keresése",
    valassz: "Válassz beszállítót",
    nincs:
      "Nincs a keresésnek megfelelő beszállító. A partner szerepe legyen Beszállító vagy Vegyes.",
  },
};
const SEMLEGES_SZOVEGEK = {
  cim: "Partner kiválasztása",
  keres: "Partner keresése",
  valassz: "Válassz partnert",
  nincs: "Nincs a keresésnek megfelelő partner.",
};

export type PartnerValasztoProps = {
  partnerek: PartnerOpcio[];
  id?: string;
  /** Renders a form-submitting hidden input, like a select. */
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (e: SearchSelectChangeEvent) => void;
  /** Label of the empty ("nothing chosen") choice; without it the choice cannot be cleared. */
  uresCimke?: string;
  /** Customer or supplier field: lists only that side. Without it every partner is offered. */
  fajta?: PartnerFajta;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

function Cimkek({ p }: { p: PartnerOpcio }) {
  return (
    <>
      {p.tipus && <Badge variant="info">{PARTNER_TIPUS_LABELS[p.tipus]}</Badge>}
      <Badge variant="neutral">
        {p.partnerSzerep
          ? PARTNER_SZEREP_LABELS[p.partnerSzerep]
          : "Szerep nincs megadva"}
      </Badge>
    </>
  );
}

function SzuroSor<T extends string>({
  cimke,
  opciok,
  ertek,
  valt,
}: {
  cimke: string;
  opciok: Array<[T, string]>;
  ertek: T;
  valt: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={cimke} className="flex flex-wrap items-center gap-1.5">
      <span className="text-muted-foreground w-16 text-xs">{cimke}</span>
      {opciok.map(([v, felirat]) => (
        <Button
          key={v}
          type="button"
          size="sm"
          variant={ertek === v ? "default" : "outline"}
          aria-pressed={ertek === v}
          onClick={() => valt(v)}
        >
          {felirat}
        </Button>
      ))}
    </div>
  );
}

/**
 * The partner field of every form: a button showing the chosen partner and its type, opening a
 * dialog with search and role / type filters.
 */
export function PartnerValaszto({
  partnerek,
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  uresCimke,
  fajta,
  disabled,
  className,
  "aria-label": ariaLabel,
}: PartnerValasztoProps) {
  const controlled = value !== undefined;
  const [belso, setBelso] = useState(defaultValue);
  const jelenlegi = controlled ? value : belso;
  const [nyitva, setNyitva] = useState(false);
  const [keres, setKeres] = useState("");
  const [szerep, setSzerep] = useState<SzerepSzuro>("mind");
  const [tipus, setTipus] = useState<TipusSzuro>("mind");
  const [aktiv, setAktiv] = useState(0);
  const rejtett = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);

  // A native select returns to its default on <form reset>.
  useEffect(() => {
    const f = rejtett.current?.form;
    if (!f || controlled) return;
    const onReset = () => setBelso(defaultValue);
    f.addEventListener("reset", onReset);
    return () => f.removeEventListener("reset", onReset);
  }, [controlled, defaultValue]);

  useEffect(() => {
    lista.current
      ?.querySelector<HTMLElement>(`[data-idx="${aktiv}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [aktiv]);

  const valasztott = partnerek.find((p) => p.id === jelenlegi);
  // A stored value that is not among the options (archived partner) is kept and shown as such.
  const felirat =
    valasztott?.nev ?? (jelenlegi ? "Archivált vagy ismeretlen partner" : "");
  const talalatok = nyitva
    ? szurtPartnerek(partnerek, { keres, szerep, tipus, fajta })
    : [];
  const szoveg = fajta ? FAJTA_SZOVEGEK[fajta] : SEMLEGES_SZOVEGEK;

  const nyit = (be: boolean) => {
    if (be) {
      setKeres("");
      setSzerep("mind");
      setTipus("mind");
      setAktiv(0);
    }
    setNyitva(be);
  };

  const valaszt = (uj: string) => {
    if (!controlled) setBelso(uj);
    const cel = { value: uj, name: name ?? "" };
    onChange?.({ target: cel, currentTarget: cel });
    setNyitva(false);
  };

  const billentyu = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const irany = e.key === "ArrowDown" ? 1 : -1;
      setAktiv((i) => Math.max(0, Math.min(talalatok.length - 1, i + irany)));
    } else if (e.key === "Enter") {
      e.preventDefault(); // never submits the surrounding form
      const p = talalatok[aktiv];
      if (p) valaszt(p.id);
    }
  };

  return (
    // The dialog is portalled but its events still bubble here: keep them off a clickable table row.
    <span
      data-row-ignore
      className="block min-w-0"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={nyitva}
        onClick={() => nyit(true)}
        className={cn(
          SEARCH_SELECT_CLASS,
          "flex items-center gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className={cn("flex-1 truncate", !felirat && "text-muted-foreground")}>
          {felirat || uresCimke || szoveg.valassz}
        </span>
        {valasztott?.tipus && (
          <Badge variant="info">{PARTNER_TIPUS_LABELS[valasztott.tipus]}</Badge>
        )}
        <ChevronsUpDown aria-hidden className="text-muted-foreground size-4 shrink-0" />
      </button>
      {name && <input ref={rejtett} type="hidden" name={name} value={jelenlegi} />}

      <Dialog open={nyitva} onOpenChange={nyit}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-3 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{szoveg.cim}</DialogTitle>
            <DialogDescription>
              Keress névre, rövid névre, adószámra vagy városra.
            </DialogDescription>
          </DialogHeader>
          <Input
            aria-label={szoveg.keres}
            placeholder="Keresés…"
            autoComplete="off"
            value={keres}
            onChange={(e) => {
              setKeres(e.target.value);
              setAktiv(0);
            }}
            onKeyDown={billentyu}
          />
          {!fajta && (
            <SzuroSor
              cimke="Szerep"
              opciok={SZEREP_SZUROK}
              ertek={szerep}
              valt={(v) => {
                setSzerep(v);
                setAktiv(0);
              }}
            />
          )}
          <SzuroSor
            cimke="Típus"
            opciok={TIPUS_SZUROK}
            ertek={tipus}
            valt={(v) => {
              setTipus(v);
              setAktiv(0);
            }}
          />
          {uresCimke && jelenlegi && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => valaszt("")}
            >
              Választás törlése
            </Button>
          )}
          <ul
            ref={lista}
            className="min-h-0 flex-1 divide-y overflow-y-auto rounded-md border"
          >
            {talalatok.length === 0 && (
              <li className="text-muted-foreground px-3 py-6 text-center text-sm">
                {szoveg.nincs}
              </li>
            )}
            {talalatok.map((p, idx) => (
              <li key={p.id}>
                <button
                  type="button"
                  data-idx={idx}
                  aria-current={p.id === jelenlegi}
                  onClick={() => valaszt(p.id)}
                  className={cn(
                    "hover:bg-accent flex w-full items-center gap-3 px-3 py-2 text-left text-sm",
                    idx === aktiv && "bg-accent",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="break-words font-medium">{p.nev}</span>
                      <Cimkek p={p} />
                    </span>
                    {(p.adoszam || p.varos) && (
                      <span className="text-muted-foreground block text-xs">
                        {[p.adoszam, p.varos].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                  {p.id === jelenlegi && <Check className="size-4 shrink-0" />}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </span>
  );
}
