import Link from "next/link";
import type { KapcsoltTetelInfo } from "@/lib/tetel-kapcsolat";

/** The árlista item a document line is linked to. Services have no detail page: list link. */
export function KapcsoltTetel({ tetel }: { tetel?: KapcsoltTetelInfo }) {
  if (!tetel) return null;
  const href =
    tetel.forras === "termek"
      ? `/arlista/termekek/${tetel.id}`
      : "/arlista/szolgaltatasok";
  return (
    <span className="text-muted-foreground block text-xs">
      Árlista:{" "}
      <Link href={href} className="hover:text-foreground underline">
        {tetel.kod} · {tetel.nev}
      </Link>
    </span>
  );
}
