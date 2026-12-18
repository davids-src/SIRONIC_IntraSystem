---
title: Cash flow — 13 hét
description: Mikor mennyi pénz várható, mennyi belőle a fedezet, és melyik ajánlatból mi lett.
order: 90
section: Gazdaság
permissions:
  - ertekesites:cashflow:read
---

## Hol találod

- **Oldalsáv → Értékesítés → Cash flow (13 hét)** (`/penzugy/cashflow`)

## Mit látsz

- **Heti összesítő**: 13 hét az aktuális hét hétfőjétől. Hetenként a várható bruttó bevétel, ebből a fedezet (nettó nyereség), az ismeretlen fedezetű és a lejárt rész. A pénznemek külön táblában vannak, nem adódnak össze.
- **Függő ajánlatok**: az elküldött, még meg nem válaszolt ajánlatok külön soron látszanak, a várható bevételben nincsenek benne.
- **Tételek**: a hét dátumára kattintva csak az adott hét tételei látszanak, hivatkozással az ajánlatra vagy számlára.
- **Ütemezendő összegek**: ami nem tehető hétre (nincs ütemterv és a becsült nap már elmúlt, vagy az ütemterv nem fedi le a teljes összeget). Ezek nincsenek benne a heti összegekben.
- **Kiadott ajánlatok**: mikor adtuk ki, mekkora fedezettel, elfogadták vagy elutasították, lett-e belőle projekt, mennyit számláztunk ki és mennyi folyt be.
- **Excel**: a heti összesítő, a tételek és az ajánlatok letöltése.

Az oldal a mindenkori állapotot mutatja; korábbi hetek pillanatképét nem őrzi meg. Ha heti állapotot akarsz eltenni, töltsd le az Excelt.

## Honnan jönnek az összegek

1. **Számla**: a kifizetetlen számla a fizetési határidejének hetébe kerül, a lejárt az első hétbe. A számlapiszkozat is látszik; határidő nélkül a mai nap + 8 nappal. A sztornó és az archivált számla nem számít. A kifizetett számla a fizetés hetében „Beérkezett”, ha az a 13 héten belül van.
2. **Fizetési ütemterv**: ami még nincs kiszámlázva, az az ütemterv szerint érkezik. A kiszámlázott összeg a legkorábbi részletekből levonódik, így nem számoljuk kétszer.
3. **Becslés**: ütemterv nélkül a teljes hátralék az elfogadás (függőnél a kiküldés) után 30 nappal.

A **fedezet** az ajánlat tételeinek költségadataiból számolt fedezet, a beérkező összeggel arányosan. Költségadat nélküli ajánlatnál, illetve ajánlathoz nem köthető számlánál a fedezet ismeretlen.

## Fizetési ütemterv megadása

Az ajánlat adatlapján, a **Fizetési ütemterv** résznél (ajánlatkezelési jog kell): add meg a várható napot és a **bruttó** összeget, vagy válassz felosztást (100, 50–50, 30–70, 30–40–30%), töltsd ki a dátumokat, majd **Ütemterv mentése**. Az ütemterv az ajánlat elfogadása után is módosítható.

Ajánlat nélküli projektnél ugyanez a projekt adatlapján van; ott a fedezet ismeretlen.

## Ajánlatból projekt

Az ajánlat adatlapján a **Projekt** résznél kapcsolhatod a partner meglévő projektjét, vagy elfogadott ajánlatnál létrehozhatsz belőle újat (projektkezelési jog kell).

A számla akkor kötődik az ajánlathoz, ha a teljesítésigazolásán szerepel az ajánlat vagy az ajánlathoz kapcsolt projekt. A kapcsolat nélküli számla is benne van a heti bevételben, de az ajánlat ütemtervéből nem vonódik le.

## Ami még nincs benne

A kiadások (bejövő számlák, projektköltségek) még nem szerepelnek: ez bevételi oldali cash flow.

## Kapcsolódó fejezetek

- [Ajánlatok](/help/ajanlatok)
- [Számlák](/help/szamlak)
- [Projekt adatlapja](/help/projekt-adatlap)

*Utolsó frissítés: 2026-12*
