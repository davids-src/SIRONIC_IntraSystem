import { after } from "next/server";
import { szinkronizalOldalAdminok } from "./oldal-adminok";

/** After the response: the save the user made never waits for (or fails with) the sites. */
export function oldalAdminokHatterben(
  szuro: { partnerId?: string; oldalId?: string },
  szereplo: string,
): void {
  after(() =>
    szinkronizalOldalAdminok(szuro, szereplo).catch((e: unknown) => {
      console.error("[oldal-adminok]", e);
    }),
  );
}
