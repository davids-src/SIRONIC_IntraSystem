import Link from "next/link";
import { Button, Input, Label } from "@erp/ui";
import { ActionForm } from "@/components/action-form";
import { loginAction } from "@/lib/actions";
import { SSO_PATH, ssoBeallitas } from "@/lib/sso";

export const metadata = { title: "Belépés" };
// The SSO button depends on runtime configuration.
export const dynamic = "force-dynamic";

const SSO_HIBA: Record<string, string> = {
  hiba: "A SIRONIC fiókos belépés nem sikerült. Próbálja újra, vagy lépjen be jelszóval.",
  ismeretlen:
    "Ehhez a SIRONIC fiókhoz nem tartozik aktív portál hozzáférés (vagy az e-mail címe nincs megerősítve).",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sso?: string }>;
}) {
  const { sso } = await searchParams;
  return (
    <>
      {sso && SSO_HIBA[sso] && (
        <p role="alert" className="text-destructive mb-4 text-sm">
          {SSO_HIBA[sso]}
        </p>
      )}
      <ActionForm action={loginAction} submitLabel="Belépés" resetOnSuccess={false}>
        <div className="flex flex-col gap-1">
          <Label htmlFor="email">E-mail cím</Label>
          <Input id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="password">Jelszó</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
      </ActionForm>
      {ssoBeallitas() && (
        <Button asChild variant="outline" className="mt-4 w-full">
          <a href={SSO_PATH}>Belépés SIRONIC fiókkal</a>
        </Button>
      )}
      <p className="mt-4 text-sm">
        <Link
          href="/elfelejtett-jelszo"
          className="text-primary underline-offset-2 hover:underline"
        >
          Elfelejtett jelszó
        </Link>
      </p>
    </>
  );
}
