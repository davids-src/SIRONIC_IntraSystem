import Link from "next/link";
import { Button, Container } from "@erp/ui";
import { KijelentkezesGomb } from "./kijelentkezes-gomb";

/**
 * Shown when a page is not found or the signed-in user lacks the permission for it
 * (`requirePermission` calls `notFound()`). Lets the user sign out or go back, so a
 * restricted account is never stuck on a dead end.
 */
export function NincsJogosultsag({ email }: { email?: string | null }) {
  return (
    <Container className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-bold">Nincs jogosultságod ehhez az oldalhoz</h1>
      <p className="text-muted-foreground max-w-md text-sm">
        Az oldal nem létezik, vagy a fiókodnak nincs hozzá jogosultsága. Ha szükséged van rá,
        kérd a rendszergazdát.
      </p>
      {email ? (
        <p className="text-muted-foreground text-sm" data-testid="bejelentkezve-mint">
          Bejelentkezve mint <strong>{email}</strong>
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/">Vissza a főoldalra</Link>
        </Button>
        {email ? <KijelentkezesGomb variant="outline" className="" /> : null}
      </div>
    </Container>
  );
}
