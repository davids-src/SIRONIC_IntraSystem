---
title: Cash flow táblázat
description: Heti és havi pénzmozgás nyitó és záró egyenleggel.
order: 90
section: Gazdaság
permissions:
  - penzugy:cashflow:read
---

## Hol találod

- **Oldalsáv → Pénzügy → Cash flow táblázat** (`/penzugy/cashflow`)

## Mit látsz

- **Összesítő**: nyitó egyenleg, bevételek és kiadások kategóriánként, nettó pénzmozgás, záró egyenleg. A záró egyenleg a következő időszak nyitója.
- **Heti nézet** (13 hét) vagy **Havi nézet** (12 hónap). A pénznemek külön táblában vannak, átváltás nincs.
- **Tételek**: egy oszlopfejre kattintva csak annak az időszaknak a tételei látszanak, hivatkozással a forrásra.
- **Ütemezendő összegek**: ami nem tehető napra. Ezek nincsenek benne az egyenlegben.
- **Kiadott ajánlatok**: fedezet, projekt, számlázott és befolyt összeg.
- **Excel**: heti és havi összesítő, tételek, ajánlatok.
- Napi bontásban a [Cash flow naptár](/help/penzugy-naptar) mutatja ugyanezt.

## Honnan jönnek az összegek

1. **Kimenő számla**: a fizetési határidő napján; a kifizetett a fizetés napján. A piszkozat is látszik.
2. **Fizetési ütemterv**: ami még nincs kiszámlázva. A kiszámlázott összeg a legkorábbi részletekből levonódik.
3. **Lezárt munka**: ha az elfogadott ajánlat minden projektje le van zárva és nincs fizetési ütemterv, a ki nem számlázott hátralék **a lezárás napján kifizetettnek** számít, „Feltételezett” jelzéssel. A kezdő egyenleg napján vagy előtte lezárt munka már benne van az egyenlegben, a későbbi hozzáadódik. Ha a pénz más napon érkezett, jelöld kifizetettnek a valós dátummal (lásd lent).
4. **Becslés**: minden más esetben ütemterv nélkül a hátralék az elfogadás után 30 nappal.
5. **Szállítói (NAV) számla**: a fizetési határidő napján (határidő nélkül kiállítás + 8 nap).
6. **Projektköltség**: **bruttó** összeggel (nettó × a költségnél megadott ÁFA-kulcs). A kifizetett a fizetés napján, a még ki nem fizetett a költség napján. A típus adja a kategóriát: anyag → „Projekt anyag”, üzemanyag / parkolás / autópálya / szállás → „Utazás”, egyéb → „Egyéb kiadás”. A régebben, ÁFA-kulcs nélkül rögzített költségnél a rendszer 27 %-ot és a költség napján történt fizetést **feltételez** — ezt a költség szerkesztésével pontosíthatod.
7. **Egyedi és ismétlődő tételek**: lásd [Kiadások és tételek](/help/penzugy-tetelek).
8. **ÁFA becslés**: lásd lent.

A becsült tételek sárga „Becslés (nincs ütemterv)” jelzést kapnak, az összesítőben pedig az **Ebből becslés** sor mutatja, a bevételből mennyi nem biztos.

## Kifizetettnek jelölés

Ha a pénz számla nélkül (vagy a rendszeren kívüli számlára) már megérkezett, nem kell számlát újra kiállítani:

- **elfogadott ajánlatnál** az ajánlat adatlapján, a **Kifizetés** résznél add meg a fizetés napját, majd kattints a **Kifizetve** gombra; a ki nem számlázott hátralék számít befolytnak;
- **ajánlat nélküli projektnél** a projekt adatlapján a nap mellé a kapott **bruttó** összeget is add meg.

A jelölt összeg kikerül az előrejelzésből, a megadott napon befolyt pénz lesz (a fizetési ütemterv helyett), és megjelenik az [Eredménykimutatás](/help/penzugy-eredmeny) árbevételében. A jövőbeli nap nem adható meg; a **Jelölés törlése** visszaállítja az előrejelzést. A kiállított, de még ki nem fizetett számlát ez nem érinti.

Ami le van járva és nincs fizetettnek jelölve, az az első hétben marad, „Lejárt” jelzéssel.

A **függő** (elküldött, meg nem válaszolt) ajánlatok pénze soha nincs benne az egyenlegben, külön soron látszik.

## ÁFA becslés

A becslés **nem bevallás**, a pontos összeget a könyvelő adja. Így számol:

- **Fizetendő ÁFA**: a kimenő (Billingo) számlák ÁFA-ja a **teljesítés napja** szerinti időszakban. Ha a számlán nincs külön teljesítési nap, az aláírt teljesítésigazolás napja, ennek hiányában a kiállítás napja számít.
- **Levonható ÁFA**: a NAV-ból letöltött szállítói számlák ÁFA-ja a teljesítésük napja szerint. Ami a számla adatlapján **„nem vonható le”** jelölést kapott, az kimarad; a **fordított adózású** számla ÁFÁ-ját (nettó × 27 %) a rendszer mindkét oldalra beírja, így levonható esetben nullát ad.
- **Negatív egyenleg**: átkerül a következő időszakra (átvitt követelés), és csökkenti a következő fizetendőt. Visszaigénylést nem számol.
- **Időszak**: havi, negyedéves vagy éves. Havi és negyedéves bevallásnál a fizetés a következő hónap beállított napján (alapból 20.), évesnél a következő év február 25-én esedékes. Ha a nap hétvégére vagy ünnepnapra esik, a következő munkanapra csúszik.
- Ha az adott hónapra kézzel is felviszel „ÁFA” kategóriájú tételt, az váltja ki a becslést.
- Csak a forintos számlák számítanak. A projektre kézzel rögzített költség ÁFÁ-ja nem levonható a becslésben: levonni csak a cég nevére szóló számla alapján lehet, az pedig a NAV-ból jön — kapcsold össze a kettőt.

## Fizetési ütemterv megadása

Az ajánlat adatlapján (ajánlat nélküli projektnél a projekt adatlapján), a **Fizetési ütemterv** résznél. A részlet összege **bruttó**, az időpontja lehet:

- **Fix napon**;
- **Előleg (elfogadás után)**: elfogadás + megadott napok (alapból 8);
- **Projekt fázis után**: a fázis határideje (vagy befejezése) + napok (alapból 8);
- **Teljesítés után**: a projekt határideje (vagy lezárása) + napok (alapból 30).

Az eseményhez kötött részlet együtt mozog a projekttel. Ha a határidő elmúlt, de a fázis vagy a projekt nincs kész, az összeg az **Ütemezendő** listába kerül: nem számítunk rá, amíg a határidőt nem pontosítod.

A felosztás gombok (100, 50–50, 30–70, 30–40–30%) kitöltik az összegeket.

## Eszközbeszerzés

A szállítói számla eszközként könyvelt sorai külön **Eszközbeszerzés** tételként jelennek meg, a számla maradéka a megszokott kategóriában (a kettő összege pontosan a számla összege, a nettó arányában osztva). A kézzel felvett, számlához nem kapcsolt eszköz ára bruttóban, a kifizetés napján (ennek hiányában a beszerzés napján) külön tétel, `Eszközbeszerzés` típussal, az eszköz adatlapjára mutató linkkel. Az ÁFA-becslést ezek nem módosítják. Ha az eszköz sztornózott számlához van kapcsolva, a pénzügyi figyelmeztetések között jelzi, és az ára újra önálló kiadás lesz, amíg a kapcsolatot meg nem szünteted.

## Előleg számlák

Az előleg számla és a végszámla két külön kifizetés: az előleg a saját napján, a végszámla a fennmaradó összegben (a sorok megnevezése mutatja, melyik melyik). Végszámla nélküli előleg esetén figyelmeztetés jelenik meg. Részletek: [Bejövő számlák](/help/bejovo-szamlak).

## Ismétlődő tételek számlákkal

Ha egy ismétlődő tételhez számlázó partner van beállítva, a megérkezett számla a terv helyén jelenik meg (a megnevezésében a tétel nevével). Részletek: [Kiadások és tételek](/help/penzugy-tetelek).

## Kapcsolódó fejezetek

- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Cash flow naptár](/help/penzugy-naptar)
- [Kiadások és tételek](/help/penzugy-tetelek)
- [Ajánlatok](/help/ajanlatok)
- [Számlák](/help/szamlak)
- [Projekt adatlapja](/help/projekt-adatlap)

_Utolsó frissítés: 2026-12_
