---
title: Vezérlőpult (kezdőoldal)
description: A bejelentkezés utáni nyitóoldal — mutatók, teendők, figyelmeztetések és legutóbbi tevékenység a jogosultságaid szerint.
order: 3
section: Áttekintés
---

## Hol találod

**Oldalsáv → Vezérlőpult** (`/`) — bejelentkezés után ez az első oldal.

## Mit látsz

Az oldal fentről lefelé: **Egészségkép**, **Teendőim**, **Rád vár**, modulonként egy-egy blokk, végül a tevékenység és a rendszeradatok. A köszöntés a keresztneveden szólít.

**Színek:** piros = sürgős, sárga = figyelmet kér, kék = folyamatban, zöld = rendben. A modulblokkok közül az van elöl, amelyikben a legsürgősebb mutató van, a blokkon belül pedig a sürgős csempék állnak elöl; a blokk fejléce felveszi ezt a színt.

Az oldal tartalma **a jogosultságaidtól függ**: csak azokat a modulokat látod, amelyekhez megtekintési joggal rendelkezel, így mindenki a saját munkájához releváns információt kapja. Ha egy modul nem tud válaszolni, a többi attól még megjelenik.

- **Egészségkép** — egy pillantással látod, rendben van-e minden. Blokkonként csak az látszik, amelyik modulhoz megtekintési jogod van:
  - **Cash flow** (Pénzügy megtekintése jog) — a következő 12 hónap egy-egy cellában: **zöld** = pozitív hónap, **sárga** = a hónap mínuszos vagy a biztonsági minimum alá megy, **piros** = negatív egyenleg várható. A cellára víve a nettó, a legalacsonyabb és a záró egyenleg látszik. Alatta az első várható fedezethiány napja, és figyelmeztetés, ha a banki egyenleg elavult.
  - **Ajánlatok** — elküldött ajánlat, amire nem jött válasz; elmaradt utánkövetés; régóta piszkozat vagy kész, de el nem küldött ajánlat; elfogadott ajánlat projekt vagy fizetési ütemterv nélkül. Az elutasított és az archivált (visszavont) ajánlat soha nem jelenik meg.
  - **Érdeklődők** — „Célpont” állapotú érdeklődő, akire nem reagáltunk (nincs ajánlat, vagy csak piszkozat); elmaradt következő lépés; régóta változatlan nyitott állapot. A megnyert, elveszett, nem releváns, „nincs válasz” és „később” állapotúak kimaradnak.
  - **Projektek** — lejárt határidő; régóta nem módosult nyitott projekt; régóta felfüggesztett projekt; lezárt, de nem számlázott projekt; nyitott projekt fizetési ütemterv nélkül.

  Minden sor a tétel adatlapjára visz, a blokk fejlécében lévő link az előszűrt listára. Hogy hány nap után jelezzen egy-egy szabály, azt a [Pénzügyi beállítások](/help/penzugy-beallitasok) **Figyelési határidők** részében lehet állítani. Kétszeres idő után (határidőnél és számlázatlan projektnél azonnal) a jelzés **piros**, és a piros tételről a rendszer egyszer értesítést küld a tétel felelősének — ha nincs felelős, a pénzügyi figyelmeztetések címzettjeinek.

- **Teendőim** — a rád váró tételek (a hat legsürgősebb), az **Összes** linkre a teljes [Feladatok → Teendőim](/feladatok) lista nyílik.
- **Rád vár** — kérések, amelyek a válaszodra várnak (új érdeklődő, elutasított feladatod). Ezek itt jelennek meg, nem a Teendőim blokkban. Mellette, Pénzügy megtekintése joggal, az öt legsürgősebb **pénzügyi figyelmeztetés**.
- **Modulblokkok** — mutatócsempék modulonként. A csempére kattintva a lista **ugyanarra szűrve** nyílik, amit a szám számolt; a blokk **Megnyitás** linkje a modul oldalára visz. Jelenleg ilyenek:
  - **Partner** — a partnerek száma.
  - **Árlista** — az aktív árlistatételek száma.
  - **Készlet** — a minimum szintet elérő tételek és a nyitott RMA-ügyek.
  - **Értékesítés** — az elküldött, még válaszra váró ajánlatok.
  - **Szerviz** — nyitott és kritikus hibajegyek, sikertelen készletkiadású munkalapok.
  - **Bizonylatok** — lejárt számlák, aláírásra váró teljesítésigazolások.
  - **Projektek** — nyitott és lejárt határidejű projektek.
  - **Eszközök** — kiadott, szervizben lévő és elveszett eszközök.
  - **Pénzügy** — a legalacsonyabb várható egyenleg és a figyelmeztetések száma.
  - **Infrastruktúra** — a stackek száma.
- **Legutóbbi tevékenység** — a hozzáférhető modulok legutóbbi állapotváltozásai időrendben: mi változott, ki változtatta, milyen állapotba került és mikor (az időpontra víve a pontos dátum látszik). A sorra kattintva az adott tétel adatlapja nyílik. Jelenleg az ajánlatok, hibajegyek és számlák állapotváltozásait mutatja.
- **Rendszer** — aktív és inaktív felhasználók száma, csak a Felhasználók megtekintése jogosultsággal.

Ha egyik modulhoz sincs megtekintési jogosultságod, az oldal ezt kiírja; a hozzáférést a rendszergazda állítja be a [Szerepkörök és jogosultságok](/help/admin-szerepkorok) menüben.

## Automatikus teendők és jelzések

A vezérlőpult mellett a rendszer néhány eseményre magától is szól:

- **Elfogadott ajánlat** — az elfogadó kap egy kapcsolt feladatot („Szerződés előkészítése”, 7 napos határidővel) és egy jelzést, hogy készítsen szerződést.
- **Aláírt teljesítésigazolás** — a rendszer számlapiszkozatot készít az igazolás tételeiből, és jelzést küld a számlákat kezelő kollégáknak. A piszkozatot ellenőrizd, majd állítsd ki.
- **Minimum alá csökkenő készlet** — egy kiadás után, ha egy tétel elérte a minimum szintet, jelzést kapnak a készletet kezelők.

Ezek a háttérben, a mentést nem akasztva fut; ha valamelyik nem sikerül, a művelet maga attól még rendben lezárul.

## Kapcsolódó fejezetek

- [Áttekintés és első lépések](/help)
- [Keresés az egész rendszerben](/help/kereses)
- [Feladatok — teendőim, saját és csoportos feladatok](/help/feladatok)
- [Értesítési központ — jelzések](/help/jelzesek)
- [Fiókod és jogosultságaid](/help/fiok)
- [Pénzügyi beállítások](/help/penzugy-beallitasok)
- [Cash flow táblázat](/help/cash-flow)

_Utolsó frissítés: 2026-12_
