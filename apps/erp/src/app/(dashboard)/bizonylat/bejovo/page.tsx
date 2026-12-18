import Link from "next/link";
import { hasPermission, requirePermission } from "@erp/auth";
import { Button, Container, parseDataTableQuery } from "@erp/ui";
import { bejovoApi } from "@erp/bizonylat";
import { BIZONYLAT_PERMISSIONS as P } from "@erp/bizonylat/client";
import { PageHeader } from "@/app/(dashboard)/partner/_components/form-ui";
import { BejovoTabla } from "./_components/bejovo-tabla";
import { LetoltesForm } from "./_components/letoltes-form";

export const dynamic = "force-dynamic";

const nap = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Budapest" });

export default async function BejovoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(P.bejovoRead);
  const [irhat, beallithat, kapcsolat, params] = await Promise.all([
    hasPermission(P.bejovoWrite),
    hasPermission(P.bejovoBeallitas),
    bejovoApi.getKapcsolat(),
    searchParams,
  ]);
  const query = parseDataTableQuery(params);
  const { data, total } = await bejovoApi.listSzamlak(query);
  const most = new Date();
  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <PageHeader
        title="Bejövő számlák"
        subtitle="A beszállítói számlák a NAV Online Számlából: a tételeket készletbe, eszközbe vagy költségnek könyveled."
        actions={
          beallithat && (
            <Button asChild variant="outline">
              <Link href="/bizonylat/bejovo/beallitasok">NAV kapcsolat</Link>
            </Button>
          )
        }
      />
      {!kapcsolat ? (
        <p className="text-muted-foreground text-sm">
          A letöltéshez előbb meg kell adni a NAV technikai felhasználó adatait.
        </p>
      ) : (
        irhat && (
          <LetoltesForm
            tol={nap(new Date(most.getTime() - 30 * 86_400_000))}
            ig={nap(most)}
          />
        )
      )}
      <BejovoTabla data={data} query={query} total={total} />
    </Container>
  );
}
