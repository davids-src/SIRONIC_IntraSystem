"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button, Input } from "@erp/ui";
import { Panel } from "@/components/panel";
import { TORZSLISTAK, type Torzslistak } from "@erp/db-core/torzslista-kulcsok";
import {
  mentTermekKategoriakAction,
  mentTorzslistaAction,
  type TorzsEredmeny,
} from "../actions";

type Elem = { nev: string; elotag: string };

/** One list: every change saves the whole list at once. */
function Lista({
  cim,
  leiras,
  kezdo,
  elotaggal = false,
  mentes,
}: {
  cim: string;
  leiras: string;
  kezdo: Elem[];
  elotaggal?: boolean;
  mentes: (elemek: Elem[]) => Promise<TorzsEredmeny>;
}) {
  const router = useRouter();
  const [elemek, setElemek] = useState(kezdo);
  const [uj, setUj] = useState<Elem>({ nev: "", elotag: "" });
  const [folyamatban, start] = useTransition();
  // Rows are uncontrolled; a failed save remounts them with the stored values.
  const [verzio, setVerzio] = useState(0);

  const ment = (kov: Elem[], siker?: () => void) =>
    start(async () => {
      const r = await mentes(kov);
      if (r.ok) {
        setElemek(kov);
        siker?.();
        router.refresh();
      } else {
        toast.error(r.message);
      }
      setVerzio((v) => v + 1);
    });

  const modosit = (i: number, mezo: keyof Elem, ertek: string) => {
    const tiszta = mezo === "elotag" ? ertek.trim().toUpperCase() : ertek.trim();
    if (tiszta !== elemek[i]![mezo]) {
      ment(elemek.map((e, j) => (j === i ? { ...e, [mezo]: tiszta } : e)));
    }
  };
  const mozgat = (i: number, irany: -1 | 1) => {
    const kov = [...elemek];
    [kov[i], kov[i + irany]] = [kov[i + irany]!, kov[i]!];
    ment(kov);
  };

  return (
    <Panel title={cim} description={leiras}>
      <div className="flex flex-col gap-2">
        {elemek.length === 0 && (
          <p className="text-muted-foreground text-sm">
            Üres lista: az űrlapon szabad szövegként írható be.
          </p>
        )}
        {elemek.map((e, i) => (
          <div key={`${verzio}-${i}-${e.nev}`} className="flex items-center gap-1">
            <Input
              aria-label={`${cim}: ${i + 1}. elem neve`}
              defaultValue={e.nev}
              disabled={folyamatban}
              onBlur={(ev) => modosit(i, "nev", ev.target.value)}
            />
            {elotaggal && (
              <Input
                aria-label={`${e.nev} kódelőtagja`}
                className="w-24 font-mono"
                defaultValue={e.elotag}
                disabled={folyamatban}
                onBlur={(ev) => modosit(i, "elotag", ev.target.value)}
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${e.nev} feljebb`}
              disabled={folyamatban || i === 0}
              onClick={() => mozgat(i, -1)}
            >
              <ArrowUpIcon className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${e.nev} lejjebb`}
              disabled={folyamatban || i === elemek.length - 1}
              onClick={() => mozgat(i, 1)}
            >
              <ArrowDownIcon className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`${e.nev} törlése`}
              disabled={folyamatban}
              onClick={() => ment(elemek.filter((_, j) => j !== i))}
            >
              <Trash2Icon className="size-4" />
            </Button>
          </div>
        ))}
        <form
          className="flex items-center gap-1 pt-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!uj.nev.trim()) return;
            ment([...elemek, { nev: uj.nev.trim(), elotag: uj.elotag.trim() }], () =>
              setUj({ nev: "", elotag: "" }),
            );
          }}
        >
          <Input
            aria-label={`${cim}: új elem`}
            placeholder="Új elem"
            value={uj.nev}
            onChange={(ev) => setUj({ ...uj, nev: ev.target.value })}
          />
          {elotaggal && (
            <Input
              aria-label="Új kategória kódelőtagja"
              placeholder="Előtag"
              className="w-24 font-mono uppercase"
              value={uj.elotag}
              onChange={(ev) => setUj({ ...uj, elotag: ev.target.value })}
            />
          )}
          <Button
            type="submit"
            variant="outline"
            disabled={folyamatban || !uj.nev.trim()}
          >
            <PlusIcon className="mr-1 size-4" />
            Hozzáadás
          </Button>
        </form>
      </div>
    </Panel>
  );
}

export function TorzsadatKezelo({ listak }: { listak: Torzslistak }) {
  return (
    <>
      <Lista
        cim="Termékkategóriák"
        leiras="Termék űrlapján. Az előtag az új termék kódjának eleje."
        elotaggal
        kezdo={listak.termekKategoriak}
        mentes={mentTermekKategoriakAction}
      />
      {TORZSLISTAK.map((l) => (
        <Lista
          key={l.kulcs}
          cim={l.cim}
          leiras={`Itt választható: ${l.hol}.`}
          kezdo={listak[l.kulcs].map((nev) => ({ nev, elotag: "" }))}
          mentes={(elemek) =>
            mentTorzslistaAction(
              l.kulcs,
              elemek.map((e) => e.nev),
            )
          }
        />
      ))}
    </>
  );
}
