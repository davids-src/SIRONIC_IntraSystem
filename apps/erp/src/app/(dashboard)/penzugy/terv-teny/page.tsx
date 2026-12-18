import { Container } from "@erp/ui";
import { penzugyApi } from "@erp/penzugy";
import { PageHeader, Section } from "@/app/(dashboard)/partner/_components/form-ui";
import { penz } from "@/lib/penzugy/figyelmeztetesek";

export default async function TervTenyPage() {
  const egyenlegek = await penzugyApi.listEgyenlegek();
  const sorok = egyenlegek
    .map((e) => ({
      ...e,
      // What each earlier entry forecast for the week of this day.
      elorejelzesek: egyenlegek
        .filter((k) => k.penznem === e.penznem && k.nap < e.nap)
        .flatMap((k) => {
          const het = k.elorejelzes.find((h) => h.nap >= e.nap);
          return het ? [{ keszult: k.nap, egyenleg: het.egyenleg }] : [];
        })
        .slice(-3),
    }))
    .reverse();

  return (
    <Container className="flex max-w-4xl flex-col gap-4 md:gap-5">
      <PageHeader
        title="Terv és tény"
        subtitle="A tényleges banki egyenleg a korábbi előrejelzésekhez képest."
      />
      <Section
        title="Rögzített egyenlegek"
        description="A nagy eltérés hiányzó vagy rosszul ütemezett tételre utal."
      >
        {sorok.length === 0 && (
          <p className="text-muted-foreground text-sm">
            Legalább két rögzített egyenleg kell az összevetéshez.
          </p>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="p-1">Nap</th>
                <th className="p-1 text-right">Tény</th>
                <th className="p-1 text-right">Tételek alapján</th>
                <th className="p-1 text-right">Eltérés</th>
                <th className="p-1">Korábbi előrejelzések az adott hét végére</th>
              </tr>
            </thead>
            <tbody>
              {sorok.map((e) => (
                <tr key={e.id} className="border-t align-top">
                  <td className="p-1 whitespace-nowrap">{e.nap}</td>
                  <td className="p-1 text-right whitespace-nowrap">
                    {penz(e.osszeg, e.penznem)}
                  </td>
                  <td className="p-1 text-right whitespace-nowrap">
                    {e.szamitott === undefined ? "–" : penz(e.szamitott, e.penznem)}
                  </td>
                  <td className="p-1 text-right whitespace-nowrap">
                    {e.szamitott === undefined
                      ? "–"
                      : penz(e.osszeg - e.szamitott, e.penznem)}
                  </td>
                  <td className="p-1">
                    {e.elorejelzesek.map((f) => (
                      <div key={f.keszult}>
                        {f.keszult}-i terv: {penz(f.egyenleg, e.penznem)}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </Container>
  );
}
