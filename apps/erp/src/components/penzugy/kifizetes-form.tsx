"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input } from "@erp/ui";
import type { Kifizetes, UtemezesForras } from "@erp/ertekesites/client";
import { kifizetesMentesAction } from "./actions";

/** Marks an offer or a project without an offer as paid, without an invoice of ours. */
export function KifizetesForm({
  forras,
  forrasId,
  kifizetes,
}: {
  forras: UtemezesForras;
  forrasId: string;
  kifizetes: Kifizetes | null;
}) {
  const router = useRouter();
  const [pending, indit] = useTransition();
  const [nap, setNap] = useState(kifizetes?.nap ?? "");
  const [osszeg, setOsszeg] = useState(String(kifizetes?.osszeg ?? ""));

  function ment(adat: Kifizetes | null) {
    indit(async () => {
      const r = await kifizetesMentesAction(forras, forrasId, adat);
      if (!r.success) return void toast.error(r.message);
      toast.success(r.message);
      if (!adat) {
        setNap("");
        setOsszeg("");
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="date"
        className="w-44"
        aria-label="A fizetés napja"
        value={nap}
        onChange={(e) => setNap(e.target.value)}
      />
      {forras === "projekt" && (
        <Input
          type="number"
          min="0"
          step="any"
          className="w-44"
          aria-label="Kapott bruttó összeg (HUF)"
          placeholder="Bruttó (HUF)"
          value={osszeg}
          onChange={(e) => setOsszeg(e.target.value)}
        />
      )}
      <Button
        type="button"
        size="sm"
        disabled={pending || !nap}
        onClick={() => ment({ nap, osszeg: osszeg === "" ? undefined : Number(osszeg) })}
      >
        {kifizetes ? "Módosítás" : "Kifizetve"}
      </Button>
      {kifizetes && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => ment(null)}
        >
          Jelölés törlése
        </Button>
      )}
    </div>
  );
}
