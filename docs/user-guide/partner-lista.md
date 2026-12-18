---
title: Partnerek — lista
description: Ügyfelek, alvállalkozók és beszállítók keresése, szűrése és új partner felvétele.
order: 1
section: Partnerek
permissions:
  - partner:partner:read
---

## Hol találod

**Oldalsáv → Partnerek → Partnerek** (`/partner`)

## Mit látsz

Egyetlen lista minden üzleti partnerről: ügyfelekről, alvállalkozó-megbízókról és beszállítókról. Az oszlopok: azonosító (pl. `P-000042`), név, típus (cég, magánszemély, eseti), szerep, adószám és az elsődleges kapcsolattartó. Látszik még az **Aktív szolgáltatások**, a **Szerződés típusa** és a **Portál hozzáférés** is. A **Város**, **Telefon**, **E-mail**, **Kikapcsolt portál menük** és **Felvéve** oszlopot az oszlopválasztóval kapcsolhatod be.

A táblázat használata (keresés, szűrés, rendezés, oldalméret) ugyanúgy működik, mint minden más listában — lásd [Listák és táblázatok használata](/help/tablazatok).

## Keresés és szűrés

- A keresőmező a névben, azonosítóban, adószámban, városban, kapcsolattartóban, telefonban és e-mailben keres.
- A **Típus** és a **Szerep** oszlopra egyszerre több értékre is szűrhetsz.
- Szűrhetsz az **Aktív szolgáltatások** (bármelyik kiválasztott szolgáltatás), a **Szerződés típusa** és a **Portál hozzáférés** (igen/nem) szerint.
- A **Kikapcsolt portál menük** szűrő azokat a partnereket mutatja, akiknél a kiválasztott menük valamelyike ki van kapcsolva. Az oszlopot előbb kapcsold be az oszlopválasztóval.
- Az **Archiváltak mutatása** gombbal az archivált partnerek is megjelennek a listában; alapból el vannak rejtve.

## Új partner felvétele

Az **Új partner** gomb (`/partner/new`) csak akkor látszik, ha van **Partnerek kezelése** (`partner:partner:write`) jogosultságod. Csak a típus és a név kötelező, minden más később is kiegészíthető. Ha már van ugyanilyen nevű (ékezet- és kisbetű-függetlenül azonos) aktív partner, a rendszer nem engedi a mentést.

Egy sorra kattintva megnyílik a partner adatlapja.

## Vevők és beszállítók külön

Az oldalsávon a **Partnerek** alatt két szűrt nézet is van:

- **Vevők** (`/partner?nezet=vevok`): minden partner, aki nem csak beszállító — ügyfelek, alvállalkozó-megbízók, vegyes és a szerep nélküli partnerek.
- **Beszállítók** (`/partner?nezet=beszallitok`): a **Beszállító** és a **Vegyes** szerepű partnerek. Az itt indított **Új partner** űrlapon a szerep előre Beszállító.

Hogy ki hova tartozik, azt a partner adatlapján a **Partner szerepe** mező dönti el. Aki vevő is és beszállító is, annak a **Vegyes** szerepet add meg. A szerep nélküli partner vevőnek számít.

## Partner kiválasztása az űrlapokon

A partner mezők egy ablakot nyitnak meg, amelyben névre, rövid névre, adószámra vagy városra kereshetsz (ékezet nélkül is), és szűrhetsz **Típus** szerint. Minden sorban látszik a partner típusa és szerepe.

- **Vevőt kér** az ajánlat, a teljesítésigazolás, a jótállási jegy, a szerviz (hibajegy, munkalap, karbantartás), a projekt, az RMA és a telepítések mezője: a csak beszállító partnerek itt nem jelennek meg.
- **Beszállítót kér** a megrendelőlap és a projekt anyagigénye: csak a Beszállító és a Vegyes szerepű partnerek látszanak. Ha valaki hiányzik, állítsd be a szerepét az adatlapján.
- **Bármelyik partnert** elfogadja a szerződés, a szállítólevél és a titoktár mezője; itt **Szerep** szerint is szűrhetsz (a vegyes és a szerep nélküli partnerek minden szerepszűrő alatt megjelennek).

## Kapcsolódó fejezetek

- [Partner adatlapja](/help/partner-adatlap)
- [Érdeklődők](/help/erdeklodok)
- [Listák és táblázatok használata](/help/tablazatok)
- [Exportálás és nyomtatás](/help/exportalas-nyomtatas)

_Utolsó frissítés: 2026-12_
