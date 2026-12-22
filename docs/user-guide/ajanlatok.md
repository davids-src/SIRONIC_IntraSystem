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

| Állapot    | Jelentése                               | Innen hova léphet                 |
| ---------- | --------------------------------------- | --------------------------------- |
| Piszkozat  | Készül, szerkeszthető                   | Kész, Elküldve                    |
| Kész       | Átnézve, kiküldésre vár                 | Piszkozat, Elküldve, Leváltva     |
| Elküldve   | Az ügyfélnek kiment                     | Elfogadva, Elutasítva, Leváltva   |
| Elfogadva  | Az ügyfél elfogadta                     | —                                 |
| Elutasítva | Az ügyfél elutasította (az ok kötelező) | Piszkozat (újraajánlás), Leváltva |
| Leváltva   | Egy újabb ajánlat lépett a helyébe      | —                                 |

A **Kiküldés** (Elküldve állapotba állítás) külön jogosultság: **Ajánlat kiküldése** (`ertekesites:ajanlat:kuld`). Üres ajánlat nem küldhető ki. Kiküldéskor a rendszer automatikusan beállít egy utánkövetési dátumot 3 munkanappal későbbre; ezt az adatlapon módosíthatod.

Az állapotváltások az adatlap **Állapot-előzmények** részében visszakereshetők (mikor, milyen megjegyzéssel).

### Valós dátum rögzítése

Az **Elküldve**, **Elfogadva** és **Elutasítva** gomb mellett megadhatod, melyik napon történt valójában (például múlt héten küldted ki, de ma rögzíted). Üresen hagyva a mai nap számít. Jövőbeli dátum, illetve a kiküldésnél korábbi döntés nem adható meg. Az előzményekben a rögzítés időpontja és a megadott nap is látszik.

### Leváltás újabb ajánlattal

Ha egy ajánlat helyett újat adtál, állítsd **Leváltva** állapotba. Megadhatod, melyik ajánlat váltja le (ugyanannak a partnernek az ajánlatai közül); az adatlapon erre link jelenik meg.

### Téves állapot visszavonása

Az **Ajánlat állapot visszavonása** (`ertekesites:ajanlat:visszavonas`) jogosultsággal az adatlap **Téves állapot visszavonása** részében egy lépést visszaléphetsz, például Elfogadva állapotból Elküldve állapotba. Az **indok megadása kötelező**, és bekerül az előzményekbe. Többször egymás után használva lépésenként halad visszafelé.

- A visszavont lépés adatai törlődnek: a kiküldés dátuma (az automatikusan beállított utánkövetéssel együtt), a döntés dátuma, az elutasítás oka, illetve a leváltó ajánlat.
- Ha elfogadást vonsz vissza, a még nyitott **Szerződés előkészítése** feladat **Visszavonva** állapotba kerül, az indokkal. A már lezárt feladat nem változik.
- Archivált ajánlatot előbb vissza kell állítani.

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

Ha az ajánlatban termék és más jellegű tétel is van, a PDF két külön listában mutatja őket: **Termékek**, illetve **Szolgáltatások és díjak** (szolgáltatás, munkadíj – például telepítés –, egyéb). Mindkét lista alatt nettó részösszeg áll (a globális kedvezmény előtt), és mindkettő benne van a végösszegben. A besorolást a tétel **Típus** mezője adja: a kézzel felvett tétel alapból **Termék**, ezért díj rögzítésekor állítsd át.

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
