"use client";

import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, Input } from "@erp/ui";
import {
  invitePortalUserAction,
  sendPortalInviteAction,
  setPortalActiveAction,
  setPortalRoleAction,
  type PortalActionState,
} from "../portal/actions";
import { Field } from "./form-ui";

type Role = { key: string; nev: string };

function useMuvelet() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<PortalActionState>) =>
    start(async () => {
      const r = await action();
      if (r.success) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
    });
  return { pending, run };
}

export function PortalSorMuveletek({
  partnerId,
  userId,
  isActive,
  hasPassword,
  rolak,
  roles,
}: {
  partnerId: string;
  userId: string;
  isActive: boolean;
  hasPassword: boolean;
  rolak: string[];
  roles: Role[];
}) {
  const { pending, run } = useMuvelet();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => sendPortalInviteAction(partnerId, userId))}
      >
        {hasPassword ? "Jelszó-beállító link küldése" : "Meghívó küldése"}
      </Button>
      {(isActive || hasPassword) && (
        <Button
          type="button"
          size="sm"
          variant={isActive ? "destructive" : "outline"}
          disabled={pending}
          onClick={() =>
            run(() => setPortalActiveAction(partnerId, userId, !isActive))
          }
        >
          {isActive ? "Letiltás" : "Aktiválás"}
        </Button>
      )}
      {roles
        .filter((r) => !rolak.includes(r.key))
        .map((r) => (
          <Button
            key={r.key}
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => setPortalRoleAction(partnerId, userId, r.key))}
          >
            Legyen: {r.nev}
          </Button>
        ))}
    </div>
  );
}

export function PortalMeghivoForm({
  partnerId,
  roles,
  defaultRole,
  defaultEmail,
}: {
  partnerId: string;
  roles: Role[];
  defaultRole: string;
  defaultEmail?: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    invitePortalUserAction.bind(null, partnerId),
    { success: false } as PortalActionState,
  );

  useEffect(() => {
    if (state.success) toast.success(state.message);
    else if (state.message) toast.error(state.message);
    if (state.message) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="flex flex-col gap-3 border-t pt-4">
      <h3 className="text-sm font-semibold">Új portál felhasználó meghívása</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Név" htmlFor="portal-name" required>
          <Input id="portal-name" name="name" required maxLength={120} />
        </Field>
        <Field label="E-mail cím" htmlFor="portal-email" required>
          <Input
            id="portal-email"
            name="email"
            type="email"
            required
            defaultValue={defaultEmail}
          />
        </Field>
      </div>
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="sr-only">Szerepkör</legend>
        {roles.map((r) => (
          <label key={r.key} className="flex items-center gap-2">
            <input
              type="radio"
              name="szerepkor"
              value={r.key}
              defaultChecked={r.key === defaultRole}
            />
            {r.nev}
          </label>
        ))}
      </fieldset>
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          Meghívó küldése
        </Button>
      </div>
    </form>
  );
}
