---
title: Bejövő számlák (NAV)
description: A beszállítói számlák letöltése a NAV-tól, tételek bevételezése, eszközfelvétele és automatikus könyvelése.
order: 5
section: Bizonylatok
permissions:
  - bizonylat:bejovo:read
  - bizonylat:bejovo:write
  - bizonylat:bejovo:beallitas
---

## Hol találod

**Oldalsáv → Bizonylatok → Bejövő számlák** (`/bizonylat/bejovo`)

## Mit látsz

A cégnek kiállított számlákat, ahogy a szállítók a NAV Online Számla rendszerbe beküldték. A lista mutatja, melyik számlán hány tétel vár még feldolgozásra.

## Első beállítás

1. Az [Online Számla](https://onlineszamla.nav.gov.hu) portálon hozz létre **technikai felhasználót** (számlák lekérdezése jogosultsággal), és generálj hozzá XML aláírókulcsot. Kipróbáláshoz a teszt portál felhasználója is jó.
2. A **NAV kapcsolat** gombbal (`bizonylat:bejovo:beallitas` jogosultság) add meg a környezetet, a cég adószámát, egy kapcsolattartó e-mail címet, a felhasználónevet, a jelszót és az aláírókulcsot. A cserekulcs nem kell.

A jelszó és az aláírókulcs titkosítva tárolódik, és utána nem jeleníthető meg.

Mentés után a **Kapcsolat tesztelése** gomb egy csak olvasó lekérdezéssel (a mai keltű számlák listája) ellenőrzi, hogy a NAV elfogadja-e az adatokat. Ha hibát ír, nézd meg a környezetet (teszt / éles), az adószámot és a technikai felhasználó jogosultságát.

Az állapotot (beállítva-e, utolsó letöltés, könyvelésre váró és fizetetlen számlák) a [Pénzügyi áttekintés](/help/penzugy-attekintes) is mutatja.

## Letöltés

Add meg, mely napok között kelt számlákat kéred, majd **Letöltés a NAV-tól**.

- Ugyanaz az időszak többször is letölthető: a már meglévő számla nem jön be még egyszer.
- Egyszerre legfeljebb 50 új számla érkezik. Ha az üzenet szerint még van hátra, indítsd el újra.
- Legfeljebb egy évet adhatsz meg egyszerre.

### Napi automatikus letöltés

A NAV kapcsolat oldalán bekapcsolható. Az ütemezett feladat naponta egyszer letölti az utolsó letöltés előtti 10 naptól (első alkalommal az elmúlt 30 naptól) a mai napig kelt új számlákat. **Automatikus könyvelést nem végez** — azt a következő kézi letöltés indítja, így a megjegyzett szabályok nem vesznek el. Az utolsó automatikus letöltés eredménye (új számlák, hiba) a NAV kapcsolat oldalán és a Pénzügyi áttekintésben látszik.

## Tételek könyvelése

A számla adatlapján minden tételnél válaszd ki, hova kerüljön:

| Cél           | Mi történik                                                                                   | Szükséges jogosultság   |
| ------------- | --------------------------------------------------------------------------------------------- | ----------------------- |
| Árukészlet    | Bevételezés a kiválasztott árlista termékre és raktárhelyre, a számla nettó egységárával (Ft) | `keszlet:bevetel:write` |
| Tárgyi eszköz | Darabonként egy új eszköz az eszköznyilvántartásban (legfeljebb 50)                           | `eszkoz:eszkoz:write`   |
| Csak költség  | A tétel elintézettnek számít, nem jön létre semmi; később visszanyitható                      |                         |

A könyveléshez mindig kell a `bizonylat:bejovo:write` jogosultság is. Semmi nem könyvelődik megerősítés nélkül. A készletbe vagy eszközbe könyvelt tétel itt nem vonható vissza: a készletet leltárral lehet javítani, a tévesen felvett eszköz az adatlapján törölhető.

## Ajánlás és automatikus könyvelés

A rendszer megjegyzi a döntést **szállítónként és cikkszámonként** (cikkszám nélkül megnevezés szerint), és legközelebb előre kitölti.

Ha bejelölöd az **ezentúl automatikusan könyvelje** jelölőt, a következő letöltés kérdés nélkül könyveli az ilyen tételt. Nem történik automatikus könyvelés, ha:

- a letöltés nem a mai napig tart, vagy nem fejeződött be hiánytalanul;
- a számla módosító vagy sztornó, illetve ilyen érkezett hozzá;
- a mennyiségi egység eltér a megjegyzettől, vagy a mennyiség nem pozitív;
- a letöltést indító felhasználónak nincs jogosultsága a célmodulban.

Kikapcsolni az érintett tétel kártyáján a **Kikapcsolás** gombbal lehet; az ajánlás megmarad. A döntés a beszállító + tétel párosra érvényes, bármelyik számlájáról kapcsolhatod.

## Fizetés és cash flow

A letöltés a végösszeget, a fizetési határidőt és módot is eltárolja. A kifizetetlen számla a [Cash flow](/help/cash-flow) kiadásai között szerepel; fizetettnek a [Kiadások és tételek](/help/penzugy-tetelek) oldalon jelölheted (a NAV a kifizetést nem tudja). A sztornózott és a sztornó számla nem számít.

A számla adatlapján a **Pénzügy és ÁFA** résznél (`bizonylat:bejovo:write`):

- **Projekt**: a teljes számla ennek a projektnek a költsége lesz (projektnézet, eredménykimutatás).
- **Az ÁFA-ja nem vonható le**: a pénzügyi ÁFA-becslés nem vonja le (pl. személyautó üzemanyaga).
- **Fordított adózású**: az ÁFÁ-t a becslés a nettó 27 %-ával mindkét oldalra beírja.

## Módosító és sztornó számlák

Ezek külön számlaként jelennek meg, és az eredeti számla adatlapja figyelmeztet rájuk. A már bevételezett mennyiséget a rendszer nem vonja vissza magától.

## Eszközként könyvelt tétel ára

Ha egy tételt **eszközként** könyvelsz, a létrejövő eszközök (darabonként) megkapják a tétel nettó egységárát, az ÁFA-kulcsot, a pénznemet, a számla napjait és a számla hivatkozását. A számla oldalán a tétel mellett az eszközök linkje látszik; a számlához kézzel kapcsolt eszközök külön sorban. A pénzügyben a számla eszközös része **Eszközbeszerzés** kategóriába kerül, a többi marad szállítói számla / anyag.

## Előleg számla és végszámla

Ha a szállító előleget számláz (például szerszám vagy anyag előlege), majd a végszámlán minden tétel teljes áron szerepel, az összegből pedig levonódik az előleg, a rendszer így kezeli:

- A NAV adatából az **előleg számla** felismerhető (minden tétele előleg); ha mégsem, a számla oldalán az **Előleg számla ez** gombbal megjelölheted. Az előleg számlán **Előleg** jelzés látszik.
- A végszámla, ha a tételei megnevezik az előleget, **automatikusan** hozzákapcsolódik. Egyébként a végszámla oldalán az **Előleg** blokk ajánlja az ugyanattól a szállítótól kapott, még nem levont előlegeket: **Levonás ebből a számlából**. A levonás a **Levonás visszavonása** gombbal megszüntethető.
- **Költség** csak a végszámlán van, teljes áron — az előleg nem számít még egyszer. Az előleg számla addig sem költség, amíg nincs végszámla; ilyenkor figyelmeztetés jelzi: *Előleg számla végszámla nélkül*.
- **Cash flow:** mindkét kifizetés valódi pénzmozgás, fizetve vagy a határidő napján várhatóan — az előleg és a végszámla fennmaradó összege. Ha a végszámlán az előleg negatív tételként szerepel (ez a szokásos), a végösszege már a maradék; ha a végösszege még a teljes ár, a rendszer vonja le belőle a hozzákapcsolt előleget. Az ÁFA-becslés ugyanígy számol.
- Az előleg számla tétele csak **Csak költség**-ként jelölhető: az árut és az eszközt a végszámláról vedd be. Az eszközök teljes áron, **Eszközbeszerzés** kategóriában szerepelnek, az előleg kifizetése is.
- Sztornózott előleg számla már nem csökkenti a végszámlát.

## Rendszeres (előfizetéses) számlák

A számla oldalán a **Rendszeres tétel** blokk mutatja, melyik ismétlődő tétel tervét váltja ki a számla. Ha még egyikét sem, a tételsorból egy kattintással felveheted ismétlődő tételnek. Lásd: [Kiadások és tételek](/help/penzugy-tetelek).

## Kapcsolódó fejezetek

- [Bevételezés](/help/keszlet-bevetelezes)
- [Eszközök — lista és összesítő](/help/eszkoz-lista)
- [Termék árlista](/help/arlista-termekek)
- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Cash flow táblázat](/help/cash-flow)

_Utolsó frissítés: 2026-12_
