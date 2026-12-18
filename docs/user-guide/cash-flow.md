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

## Honnan jönnek az összegek

1. **Kimenő számla**: a fizetési határidő napján; a kifizetett a fizetés napján. A piszkozat is látszik.
2. **Fizetési ütemterv**: ami még nincs kiszámlázva. A kiszámlázott összeg a legkorábbi részletekből levonódik.
3. **Becslés**: ütemterv nélkül a hátralék az elfogadás után 30 nappal.
4. **Szállítói (NAV) számla**: a fizetési határidő napján (határidő nélkül kiállítás + 8 nap).
5. **Projektköltség**: a költség napján (nettó összeg).
6. **Egyedi és ismétlődő tételek**: lásd [Kiadások és tételek](/help/penzugy-tetelek).
7. **ÁFA becslés**: a kimenő és bejövő számlák ÁFA-különbsége, a beállított napon. Ha az adott hónapra kézzel is felviszel „ÁFA” kategóriájú tételt, az váltja ki a becslést.

Ami le van járva és nincs fizetettnek jelölve, az az első hétben marad, „Lejárt” jelzéssel.

A **függő** (elküldött, meg nem válaszolt) ajánlatok pénze soha nincs benne az egyenlegben, külön soron látszik.

## Fizetési ütemterv megadása

Az ajánlat adatlapján (ajánlat nélküli projektnél a projekt adatlapján), a **Fizetési ütemterv** résznél. A részlet összege **bruttó**, az időpontja lehet:

- **Fix napon**;
- **Előleg (elfogadás után)**: elfogadás + megadott napok (alapból 8);
- **Projekt fázis után**: a fázis határideje (vagy befejezése) + napok (alapból 8);
- **Teljesítés után**: a projekt határideje (vagy lezárása) + napok (alapból 30).

Az eseményhez kötött részlet együtt mozog a projekttel. Ha a határidő elmúlt, de a fázis vagy a projekt nincs kész, az összeg az **Ütemezendő** listába kerül: nem számítunk rá, amíg a határidőt nem pontosítod.

A felosztás gombok (100, 50–50, 30–70, 30–40–30%) kitöltik az összegeket.

## Kapcsolódó fejezetek

- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Kiadások és tételek](/help/penzugy-tetelek)
- [Ajánlatok](/help/ajanlatok)
- [Számlák](/help/szamlak)
- [Projekt adatlapja](/help/projekt-adatlap)

_Utolsó frissítés: 2026-12_
