---
title: Eredménykimutatás és mutatók
description: Havi, negyedéves és éves vezetői eredménykimutatás, projektenkénti eredmény a tervvel szemben, és a fontos értékesítési és pénzügyi mutatók.
order: 93.5
section: Gazdaság
permissions:
  - penzugy:cashflow:read
---

# Eredménykimutatás és mutatók

Megmutatja, mennyit keres a cég: mennyi a nettó árbevétel, mennyibe kerültek a projektek, mennyi a rezsi, és mennyi marad. Mellette a legfontosabb mutatók: mennyi munka van a csőben, milyen gyorsan fizetnek a vevők, és hány hónapra elég a pénz.

Ez **vezetői kimutatás, nem könyvelés**: a mai napig rögzített adatokból számol, készletérték, értékcsökkenés és időbeli elhatárolás nélkül. A hivatalos eredményt a könyvelő adja.

## Hol találod

- **Oldalsáv → Pénzügy → Eredmény és mutatók** (`/penzugy/eredmeny`)
- A [Pénzügyi áttekintés](/help/penzugy-attekintes) fejlécében az **Eredmény** gomb.

## Mutatók

A csempék a mai állapotot mutatják; rájuk kattintva a megfelelő lista nyílik.

- **Árbevétel, utolsó 12 hónap**: a kimenő számlák nettója.
- **Ajánlati pipeline**: az elküldött, még megválaszolatlan ajánlatok nettó értéke és száma.
- **Rendelésállomány (backlog)**: az elfogadott ajánlatokból még nem számlázott nettó összeg.
- **Nyerési arány**: az elmúlt 12 hónapban eldőlt ajánlatok közül a nyertesek aránya, és az elküldéstől a döntésig eltelt átlagos napok száma. Érdeklődő forrásonként az [Érdeklődő források](/help/erdeklodo-forrasok) oldal bontja.
- **Kintlévőség** és **Szállítói tartozás**, a lejárt résszel.
- **Vevői fizetési idő (DSO)**: a kintlévőség osztva az utolsó 90 nap bruttó számlázásával, szorozva 90-nel. Alatta a **szállítói fizetési idő (DPO)** ugyanígy a bejövő számlákból. Ha a vevők lassabban fizetnek, mint ahogy te a szállítókat, a csempe sárga.
- **Átlagos havi kiadás**: az utolsó 3 hónapban fizetettnek jelölt kiadások havi átlaga.
- **Ennyi hónapra elég a pénz**: a mai egyenleg osztva az átlagos havi kiadással (2 hónap alatt piros, 4 alatt sárga).
- **Projektekben lekötött pénz**: projektenként az eddig kiadott és a befolyt pénz különbsége, ha pozitív.

## Eredmény időszakonként

Válaszd ki fent: **Havi**, **Negyedéves** vagy **Éves** (az év és az előző kettő). A nyilakkal lapozhatsz az évek között. A diagram oszlopai az árbevétel, a közvetlen költség és a rezsi, a vonal az üzemi eredmény; alatta a táblázat soronként:

| Sor                  | Mit tartalmaz                                                                                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Árbevétel            | A kimenő számlák nettója a teljesítés napján (piszkozat nélkül, csak forint), és a számla nélkül rendezett munkák nettója a fizetés (vagy lezárás) napján — lásd lent.                                                                                          |
| Közvetlen költség    | A projekthez kötött költségek: a projekt Költségek fülén rögzített tételek nettója, a projekthez rendelt NAV-számlák, a projekthez kötött egyedi és ismétlődő tételek. |
| Fedezet és fedezet % | Árbevétel − közvetlen költség, és ennek aránya az árbevételhez.                                                                                                        |
| Rezsi                | Minden más kiadás kategóriánként: bér, adók, fix költségek, a projekthez nem rendelt szállítói számlák.                                                                |
| Egyéb bevétel        | A számlán kívüli bevétel tételek (például támogatás), a hitel nélkül.                                                                                                  |
| Üzemi eredmény       | Árbevétel + egyéb bevétel − minden költség.                                                                                                                            |
| Munkadíj bevétel     | Az adott időszakban elfogadott ajánlatok munkadíj-sorainak nettója.                                                                                                    |
| Bér és járulék       | A bér és az adó kategóriájú tételek az adott időszakban.                                                                                                               |

Mire figyel a számítás, hogy semmi ne számítson kétszer:

- A NAV-számlával összekapcsolt projektköltség és az egyedi tétel helyett a számla számít (lásd [Kiadások és tételek](/help/penzugy-tetelek)).
- Az ÁFA-befizetés, a hitel és a törlesztés nem eredménytétel, kimarad.
- A NAV-számla a nettójával számít; ha a számlán jelölted, hogy az ÁFA nem vonható le, az ÁFA is költség.
- Az egyedi és ismétlődő tételek bruttóját a **Benne lévő ÁFA** mezővel nettósítja; ha üres, a teljes összeg költség.
- A jövőbeli tételek kimaradnak: a kimutatás a mai napig tart.

Az **Excel** gomb az időszakos és a projektenkénti táblázatot tölti le.

## Projektenkénti eredmény

Projektenként az eddigi árbevétel, a költség típusonként (anyag, utazás, egyéb), az eredmény és a margin. Ha a projekt ajánlatból készült, mellette a terv: az ajánlat nettó értéke és tervezett költsége (nettó − fedezet, ha az ajánlat sorain van beszerzési ár). A **Költség a terv %-ában** pirossal jelzi, ha a projekt többe került a tervezettnél.

A bérköltség projektenként nem látszik: ehhez munkaidő-nyilvántartás kellene, ami még nincs a rendszerben.

## Eszközbeszerzés költségcsoport

Az eredményben új költségcsoport az **Eszközbeszerzés** (grafikon, táblázat és Excel is): a könyvelt eszköztételek nettója és a kézzel felvett, számlához nem kötött eszközök nettó ára a beszerzés napján. Értékcsökkenést nem számolunk — a teljes ár a vásárláskor költség.

## Előleg számlák

Az előleg számla nem költség: a költség a végszámlán jelenik meg teljes áron, így egyszer számít. Kifizetett, még végszámla nélküli előleg addig nem terheli az eredményt (a cash flow-ban viszont már kiadás); ezeket az oldal a kimutatás fölött fel is sorolja. Lásd: [Bejövő számlák](/help/bejovo-szamlak).

## Számla nélkül rendezett munkák

Az árbevételbe a kimenő számlákon felül bekerül az elfogadott ajánlat ki nem számlázott része, ha az ajánlatot vagy az ajánlat nélküli projektet [kifizetettnek jelölted](/help/cash-flow), vagy ha a munka le van zárva és nincs fizetési ütemterve. A nettó az ajánlat nettó–bruttó arányával, ajánlat nélküli projektnél 27 % ÁFÁ-val számol.

Ha egy ilyen munkáról mégis van kimenő számla a rendszerben, az csak akkor vonódik le, ha a számla az ajánlathoz vagy a projekthez van kapcsolva — a nem kapcsolt számla kétszer számítana.

## Kapcsolódó fejezetek

- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Projektek pénzügye](/help/penzugy-projektek)
- [Terv és tény](/help/penzugy-terv-teny)
- [Kiadások és tételek](/help/penzugy-tetelek)
- [Érdeklődő források](/help/erdeklodo-forrasok)
- [Projekt költségek](/help/projekt-koltsegek)

_Utolsó frissítés: 2026-12_
