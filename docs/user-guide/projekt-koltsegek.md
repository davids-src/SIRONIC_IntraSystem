---
title: Projektköltségek
description: Üzemanyag, parkolás, autópálya, szállás és anyagköltségek rögzítése projektenként, bizonylattal.
order: 3
section: Projektek
permissions:
  - projekt:koltseg:read
---

## Hol találod

**Oldalsáv → Projektek → Költségek** (`/projekt/koltsegek`), vagy a projekt adatlapján a **Költségek** gombbal (az adott projektre szűrve).

## Mit látsz

Az összes rögzített költség táblázata: dátum, típus (üzemanyag, parkolás, autópálya, szállás, anyag, egyéb), leírás, **nettó összeg**, pénznem és a rögzítő neve. Az **Archiváltak mutatása** gombbal az archivált tételek is megjelennek.

## Költség rögzítése

Az **Új költség** gombbal (`projekt:koltseg:write` jogosultsággal) válassz projektet, típust, dátumot és add meg a nettó összeget; opcionálisan feltölthetsz bizonylatot (kép vagy PDF). Archivált projekthez nem rögzíthető költség.

- **ÁFA-kulcs** (27 / 18 / 5 / 0 %): ebből számolja a [Cash flow](/help/cash-flow) a bruttó kifizetést. Alapból 27 %.
- **Kifizetve**: a fizetés napja, alapból a mai nap. Üresen hagyva a költség még fizetendő, a cash flow a költség dátumán várja.

A régebben, ÁFA-kulcs nélkül rögzített költségnél a pénzügy 27 %-ot és a költség napján történt fizetést feltételez („feltételezett”), amíg a költséget meg nem nyitod és el nem mented.

## Kapcsolat a pénzügyhöz

A költség a pénzügyi kimutatásokban a típusa szerinti kategóriában jelenik meg (anyag, utazás, egyéb). Ha ugyanaz a vásárlás a NAV-ból bejövő számlaként is megvan, a [Kiadások és tételek](/help/penzugy-tetelek) oldalon kapcsold össze a kettőt, különben kétszer számít. A rendszer az azonos összegű, közeli napú párokat „Lehetséges duplikáció” néven felajánlja. Egy bejövő számla közvetlenül is projekthez rendelhető a számla adatlapján.

A táblázat sorára kattintva szerkesztheted a költséget, itt archiválhatod is — az **ok megadása kötelező**, és később visszaállítható. Végleges törlés külön jogosultsággal (`projekt:koltseg:delete`) lehetséges.

A költségeket a partner soha nem látja.

## Kapcsolódó fejezetek

- [Projekt adatlapja](/help/projekt-adatlap)
- [Listák és táblázatok használata](/help/tablazatok)
- [Cash flow táblázat](/help/cash-flow)
- [Bejövő számlák (NAV)](/help/bejovo-szamlak)

_Utolsó frissítés: 2026-12_
