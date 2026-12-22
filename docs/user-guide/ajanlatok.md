---
title: Ajánlatok — lista és állapotok
description: Árajánlatok listája, állapotváltások, kiküldés, utánkövetés, archiválás és PDF.
order: 1
section: Értékesítés
permissions:
  - ertekesites:ajanlat:read
---

## Hol találod

**Oldalsáv → Értékesítés → Ajánlatok** (`/ertekesites/ajanlatok`)

## Mit látsz

Táblázat az ajánlatokról: azonosító (`AJ-000042`), cím, partner, állapot, bruttó összeg, érvényesség és utánkövetés dátuma. A táblázat felett kereséssel, szűrőkkel és oszlopválasztóval finomíthatod a listát. Az archivált ajánlatok alapból rejtve vannak; az **Archiváltak mutatása** gombbal előhozhatók.

Az **Új ajánlat** gomb az **Ajánlatok kezelése** (`ertekesites:ajanlat:write`) jogosultsággal látszik.

## Állapotok

| Állapot    | Jelentése                               | Innen hova léphet       |
| ---------- | --------------------------------------- | ----------------------- |
| Piszkozat  | Készül, szerkeszthető                   | Kész, Elküldve          |
| Kész       | Átnézve, kiküldésre vár                 | Piszkozat, Elküldve     |
| Elküldve   | Az ügyfélnek kiment                     | Elfogadva, Elutasítva   |
| Elfogadva  | Az ügyfél elfogadta                     | —                       |
| Elutasítva | Az ügyfél elutasította (az ok kötelező) | Piszkozat (újraajánlás) |

A **Kiküldés** (Elküldve állapotba állítás) külön jogosultság: **Ajánlat kiküldése** (`ertekesites:ajanlat:kuld`). Üres ajánlat nem küldhető ki. Kiküldéskor a rendszer automatikusan beállít egy utánkövetési dátumot 3 munkanappal későbbre; ezt az adatlapon módosíthatod.

Az állapotváltások az adatlap **Állapot-előzmények** részében visszakereshetők (ki, mikor).

## Szerkesztés csak piszkozatban

Az ajánlat tartalma (cím, partner, tételek, kedvezmény) **csak Piszkozat állapotban** szerkeszthető. Kiküldés után a tartalom zárolt — ha módosítani kell, utasítsd el, majd állítsd vissza Piszkozatba, vagy készíts új ajánlatot.

**Kész** ajánlat módosításához az adatlap **Állapot módosítása** részénél állítsd vissza **Piszkozat** állapotba, utána megjelenik a **Szerkesztés** gomb.

A régi rendszerből átvett ajánlatok árlistás tételeinek nincs befagyasztott árlista-adata: a tárolt egységár marad érvényben, és szerkesztéskor átírható.

## Árak és összegek

Az árlistából felvett tételek ára a felvétel pillanatában **befagyasztott** (az árlista későbbi változása nem érinti). A nettó, ÁFA és bruttó összegeket mindig a szerver számolja újra mentéskor. A **Fedezet** (belső költség és árrés) csak az **Ajánlatok kezelése** jogosultsággal látszik.

## Opcionális tételek

Az ajánlatra termék és szolgáltatás is felvehető **opcionális** tételként ([Új ajánlat készítése](/help/ajanlat-varazslo)). Az ilyen tétel:

- **nem számít bele** a nettó, ÁFA és bruttó végösszegbe, sem a fedezetbe;
- az adatlapon **Opcionális** jelölést kap, az összegük külön sorban látszik;
- a PDF-en külön **Opcionális tételek** részben, saját összesítéssel jelenik meg;
- nem kerül át, ha az ajánlatból [bizonylatot](/help/teljesitesigazolas) töltesz ki.

Ha az ügyfél kéri az opciót, az ajánlatot Piszkozat állapotban szerkesztve vedd ki a jelölést: a tétel bekerül a végösszegbe. **Elfogadva** állapotú ajánlat már nem módosítható, ezért ezt az elfogadás rögzítése előtt tedd meg.

## PDF

Az adatlap **PDF** gombja új lapon nyitja meg az ajánlat PDF fájlját, ahonnan letöltheted vagy kinyomtathatod. A fájlban nincs rajta a rendszer webcíme. A tételek és árak kizárólag az ajánlatba mentett értékekből származnak; a fejléc cégadatait és a logót az **Adminisztráció → [Arculat](/help/admin-arculat)** oldalon állíthatod be (a PNG, JPG és SVG logó jelenik meg).

## Fizetés

Elfogadott ajánlatnál a **Kifizetés** résznél megadhatod, mikor érkezett meg a pénz — számlát nem kell újra kiállítani. Részletek: [Cash flow](/help/cash-flow).

## Archiválás

Az ajánlat nem törölhető, csak **archiválható**, az **ok megadásával**. Az archivált ajánlat nem szerkeszthető; a **Visszaállítás** az **Ajánlat archiválás visszaállítása** (`ertekesites:ajanlat:delete`) jogosultságot kéri.

## Kapcsolódó fejezetek

- [Új ajánlat készítése](/help/ajanlat-varazslo)
- [Ajánlat publikus link](/help/ajanlat-publikus-link)
- [Ajánlat felmérése](/help/ajanlat-felmeres)
- [Szerződések](/help/szerzodesek)
- [Termék árlista](/help/arlista-termekek)
- [Listák és táblázatok használata](/help/tablazatok)

_Utolsó frissítés: 2026-12_
