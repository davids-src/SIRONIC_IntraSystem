import { requirePermission } from "@erp/auth";
import { getTorzslistak } from "@erp/db-core";
import { Container } from "@erp/ui";
import { TorzsadatKezelo } from "./_components/torzsadat-kezelo";

export default async function TorzsadatokPage() {
  await requirePermission("admin:access");
  const listak = await getTorzslistak();

  return (
    <Container className="flex max-w-4xl flex-col gap-4 md:gap-6">
      <div>
        <h1 className="text-2xl font-bold">Törzslisták</h1>
        <p className="text-muted-foreground text-sm">
          Az űrlapokon választható kategóriák, mértékegységek és címkék. Az átnevezés és a
          törlés a már rögzített adatokat nem módosítja. A cégadatok és a logó az{" "}
          <a href="/admin/branding" className="underline">
            Arculat
          </a>{" "}
          oldalon szerkeszthetők.
        </p>
      </div>
      <TorzsadatKezelo listak={listak} />
    </Container>
  );
}
