import Link from "next/link";
import { hasPermission, requirePermission } from "@erp/auth";
import { Button, Container, parseDataTableQuery } from "@erp/ui";
import { partnerApi } from "@erp/partner";
import { PARTNER_PERMISSIONS } from "@erp/partner/client";
import { PageHeader } from "./_components/form-ui";
import { PartnerTable } from "./_components/partner-table";

/** The customer and supplier views of the one partner list (`?nezet=`). */
const NEZETEK = {
  vevok: {
    fajta: "vevo",
    cim: "Vevők",
    alcim: "Minden partner, aki nem csak beszállító.",
    uj: "/partner/new",
  },
  beszallitok: {
    fajta: "beszallito",
    cim: "Beszállítók",
    alcim: "Beszállító és vegyes szerepű partnerek.",
    uj: "/partner/new?szerep=beszallito",
  },
} as const;
const MIND = {
  fajta: undefined,
  cim: "Partnerek",
  alcim: "Ügyfelek, alvállalkozók és beszállítók egy helyen.",
  uj: "/partner/new",
} as const;

export default async function PartnerekPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(PARTNER_PERMISSIONS.partnerRead);
  const params = await searchParams;
  const canWrite = await hasPermission(PARTNER_PERMISSIONS.partnerWrite);
  const archivaltakkal = params.archivalt === "1";
  const query = parseDataTableQuery(params);
  const kulcs =
    params.nezet === "vevok" || params.nezet === "beszallitok" ? params.nezet : undefined;
  const nezet = kulcs ? NEZETEK[kulcs] : MIND;
  const { data, total } = await partnerApi.listPartnerek(query, {
    archivaltakkal,
    fajta: nezet.fajta,
  });
  const archivLink = new URLSearchParams();
  if (kulcs) archivLink.set("nezet", kulcs);
  if (!archivaltakkal) archivLink.set("archivalt", "1");

  return (
    <Container className="flex max-w-6xl flex-col gap-4 md:gap-6">
      <PageHeader
        title={nezet.cim}
        subtitle={nezet.alcim}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={archivLink.size ? `/partner?${archivLink}` : "/partner"}>
                {archivaltakkal ? "Archiváltak elrejtése" : "Archiváltak mutatása"}
              </Link>
            </Button>
            {canWrite && (
              <Button asChild>
                <Link href={nezet.uj}>Új partner</Link>
              </Button>
            )}
          </>
        }
      />
      <PartnerTable data={data} query={query} total={total} />
    </Container>
  );
}
