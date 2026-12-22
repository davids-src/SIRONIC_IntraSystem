"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PlusIcon } from "lucide-react";
import { Badge, Button, type BadgeTone } from "@erp/ui";
import type { MuveletState } from "../actions";

export type KanbanOszlop<K extends string> = { kulcs: K; cimke: string; tone: BadgeTone };

/**
 * Column board with drag-and-drop. A move shows at once and falls back if the server refuses
 * it. Native drag events do not fire on touch screens, so cards keep their own state select,
 * wired to the same `athelyez` callback.
 */
export function KanbanTabla<T extends { id: string }, K extends string>({
  oszlopok,
  elemek,
  oszlopa,
  mozgathato,
  onAthelyez,
  kartya,
  onUj,
  ujCimke,
}: {
  oszlopok: Array<KanbanOszlop<K>>;
  elemek: T[];
  oszlopa: (elem: T) => K;
  mozgathato: (elem: T) => boolean;
  onAthelyez: (elem: T, cel: K) => Promise<MuveletState>;
  kartya: (
    elem: T,
    vezerles: { athelyez: (cel: K) => void; pending: boolean },
  ) => React.ReactNode;
  /** Shows an add button under the first column. */
  onUj?: () => void;
  ujCimke?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [athelyezett, setAthelyezett] = useOptimistic(
    {} as Record<string, K>,
    (allapot, m: { id: string; cel: K }) => ({ ...allapot, [m.id]: m.cel }),
  );
  const [huzott, setHuzott] = useState<string | null>(null);
  const [celOszlop, setCelOszlop] = useState<K | null>(null);
  const helye = (e: T) => athelyezett[e.id] ?? oszlopa(e);

  const athelyez = (elem: T, cel: K) => {
    if (!mozgathato(elem) || helye(elem) === cel) return;
    startTransition(async () => {
      setAthelyezett({ id: elem.id, cel });
      const r = await onAthelyez(elem, cel);
      if (r.success) router.refresh();
      else toast.error(r.message ?? "A művelet nem sikerült.");
    });
  };

  const vege = () => {
    setHuzott(null);
    setCelOszlop(null);
  };

  return (
    <div className="flex snap-x gap-3 overflow-x-auto pb-2">
      {oszlopok.map((o, i) => {
        const tartalom = elemek.filter((e) => helye(e) === o.kulcs);
        return (
          <section
            key={o.kulcs}
            aria-label={o.cimke}
            className={`bg-muted/30 flex min-w-64 flex-1 snap-start flex-col gap-2 rounded-lg border-2 p-2 ${
              celOszlop === o.kulcs
                ? "border-primary border-dashed"
                : "border-transparent"
            }`}
            onDragOver={(ev) => {
              if (!huzott) return;
              ev.preventDefault();
              setCelOszlop(o.kulcs);
            }}
            onDrop={(ev) => {
              ev.preventDefault();
              const elem = elemek.find((e) => e.id === huzott);
              vege();
              if (elem) athelyez(elem, o.kulcs);
            }}
          >
            <Badge variant={o.tone} className="w-fit">
              {o.cimke} · {tartalom.length}
            </Badge>
            <div className="flex max-h-[65vh] min-h-16 flex-col gap-2 overflow-y-auto">
              {tartalom.map((e) => (
                <div
                  key={e.id}
                  draggable={mozgathato(e)}
                  onDragStart={(ev) => {
                    ev.dataTransfer.setData("text/plain", e.id);
                    ev.dataTransfer.effectAllowed = "move";
                    setHuzott(e.id);
                  }}
                  onDragEnd={vege}
                  className={`${mozgathato(e) ? "cursor-grab" : ""} ${huzott === e.id ? "opacity-50" : ""}`}
                >
                  {kartya(e, { athelyez: (cel) => athelyez(e, cel), pending })}
                </div>
              ))}
            </div>
            {i === 0 && onUj && (
              <Button variant="ghost" size="sm" className="justify-start" onClick={onUj}>
                <PlusIcon className="size-4" />
                {ujCimke}
              </Button>
            )}
          </section>
        );
      })}
    </div>
  );
}
