"use client";

import { Button } from "@erp/ui";
import { partnerHozzaferesVisszavonAction } from "../actions";
import { useMuvelet } from "./muveletek";

export function PartnerHozzaferesVisszavonGomb({
  oldalId,
  portalUserId,
}: {
  oldalId: string;
  portalUserId: string;
}) {
  const { pending, futtat } = useMuvelet();
  return (
    <Button
      size="sm"
      variant="destructive"
      loading={pending}
      onClick={() =>
        futtat(() => partnerHozzaferesVisszavonAction(oldalId, portalUserId))
      }
    >
      Visszavonás
    </Button>
  );
}
