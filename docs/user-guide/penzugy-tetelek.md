---
title: Kiadások és tételek
description: Ismétlődő és egyszeri kiadások, bevételek, szállítói számlák fizetettsége.
order: 91
section: Gazdaság
permissions:
  - penzugy:cashflow:read
---

## Hol találod

- **Oldalsáv → Pénzügy → Kiadások és tételek** (`/penzugy/tetelek`)

A rögzítéshez „Pénzügyi tételek kezelése” jog kell.

## Ismétlődő tételek

Bér, adók és járulékok, bérleti díj, előfizetés, törlesztés. Add meg a megnevezést, a kategóriát (ez dönti el, hogy bevétel vagy kiadás), **bruttó** összeget, a kezdetet, igény szerint a véget, és a gyakoriságot: minden N-edik héten vagy hónapban, a hónap adott napján. A hónap végén túli nap a hónap utolsó napja lesz; a hétvégére vagy ünnepnapra eső nap a következő munkanapra csúszik (a kormány által évente áthelyezett szombati munkanapokat a rendszer nem ismeri).

A **Benne lévő ÁFA** mezőben add meg, mennyi ÁFA van a bruttó összegben (például bérleti díjnál 27 %). Bérnél, adónál, banki tételnél hagyd üresen. Ezzel nettósít az [Eredménykimutatás](/help/penzugy-eredmeny); a cash flow-t nem befolyásolja.

A tételt lenyitva egy-egy alkalom **kihagyható**, más összegre **átírható**, **áttehető** vagy **fizetettnek** jelölhető.

Az utolsó egyenleg napjáig esedékes alkalmakat a rendszer rendezettnek tekinti (benne vannak az egyenlegben).

## Egyedi tételek

Egyszeri kiadás vagy bevétel: anyagelőleg, eszközvásárlás, hitel, tagi kölcsön. Projekthez köthető, így látszik a [Projektek pénzügyében](/help/penzugy-projektek). A „Ma fizetve” gombbal jelöld, ha megtörtént. Ha a tételhez megérkezik a NAV-számla, válaszd ki: onnantól a számla számít helyette.

## Fizetetlen szállítói számlák

A NAV-ból letöltött számlák közül, amelyek még nincsenek fizetve. A készpénzes és kártyás számla magától fizetett. Induláskor a „régebbi határidejűek fizetettek” gombbal egyszerre lezárhatod a korábbiakat. Ha régebbi számláknak nincs összege, az **Összegek pótlása a NAV-ból** gomb tölti le (egyszerre legfeljebb 50).

## Projektköltség és bejövő számla

Ha ugyanaz a pénz projektköltségként és NAV-számlaként is szerepel, kapcsold össze, hogy egyszer számítson. A **Lehetséges duplikációk** lista felajánlja azokat a párokat, ahol a számla bruttója (vagy nettója) egyezik a költséggel, és a két nap legfeljebb 15 napra van egymástól — az **Ugyanaz — összekapcsolás** gombbal egy kattintással összekötheted. Egy NAV-számla a saját adatlapján közvetlenül is projekthez rendelhető.

Törlés helyett **Archiválás** van.

## Eszköz és számla ugyanaz lehet

A *Lehetséges duplikációk* mellett új lista jelzi, ha egy kézzel felvett eszköz ára (azonos összeg, 15 napon belüli nap) egy szállítói számlával egyezik. Az **Ugyanaz — összekapcsolás** gomb beállítja az eszköz számláját, és onnantól csak a számla számít.

## Előfizetések: ismétlődő tétel és a számlája

Az ismétlődő **kiadásnál** megadhatod a **számlázó partnert** (a NAV-ból már letöltött szállítók közül) és a **tételcímet** (elég egy része, hónap és évszám nélkül; üresen a partner minden tétele számít). Innentől:

- ha megérkezik az illeszkedő számla, az adott időszakban **a számla számít a terv helyett**, a tétel kategóriájában és projektjén — nem számít kétszer;
- a tételnél látod a hozzákapcsolt számlákat és az eltérést a tervhez képest;
- a következő időszakok továbbra is a terv szerint szerepelnek az előrejelzésben;
- ha a várt nap után 10 nappal sincs számla, figyelmeztetés jelzi.

A számlát ahhoz az alkalomhoz kapcsoljuk, amelyhez a teljesítés napja a legközelebb van (legfeljebb fél időszaknyira). Új tételt a bejövő számla oldaláról is felvehetsz: **Felvétel ismétlődő tételnek**.

## Kapcsolódó fejezetek

- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Cash flow táblázat](/help/cash-flow)
- [Bankegyenleg](/help/penzugy-egyenleg)
- [Bejövő számlák (NAV)](/help/bejovo-szamlak)
- [Projektköltségek](/help/projekt-koltsegek)
- [Eredménykimutatás és mutatók](/help/penzugy-eredmeny)

_Utolsó frissítés: 2026-12_
