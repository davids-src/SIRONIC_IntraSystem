---
title: Cash flow naptár
description: Havi naptár minden várható bevétellel és kiadással, és hogy egy adott napon mennyi pénznek kell lennie a számlán.
order: 90.5
section: Gazdaság
permissions:
  - penzugy:cashflow:read
---

## Hol találod

- **Oldalsáv → Pénzügy → Cash flow naptár** (`/penzugy/naptar`)
- A [Vezérlőpult](/help/vezerlopult) Egészségképében az „Első várható fedezethiány” linkje erre a napra nyitja.

## Mit látsz

Egy hónap naptára. Minden napon:

- **zöld +összeg**: aznap várható bevétel;
- **piros −összeg**: aznap várható kiadás;
- **függő +összeg**: elküldött, de meg nem válaszolt ajánlat pénze — ez **nincs benne** az egyenlegben;
- alul **félkövéren**: a nap végén várható egyenleg.

A cella **piros**, ha az egyenleg negatív, **sárga**, ha a [biztonsági minimum](/help/penzugy-beallitasok) alatt van. A mai nap keretezett.

A múltbeli napok halványak: ott a rögzített kifizetések látszanak, az egyenleg pedig a legutóbbi rögzített banki egyenlegből van visszaszámolva (a legelső rögzítés előtti napokra nincs egyenleg). A lejárt, de ki nem fizetett tétel a mai napon szerepel, „Lejárt” jelöléssel.

## Egy nap részletei

Egy napra kattintva alul megjelennek a tételei: megnevezés, partner, kategória, forrás (ütemterv, számla, szállítói számla, ismétlődő tétel…), összeg, és hogy mennyi pénznek kell lennie aznap a számlán. A tétel nevére kattintva a forrása nyílik meg (ajánlat, számla, NAV-számla, projektköltség, tétel).

## Lapozás és pénznem

- A nyilakkal hónapot lépsz: egy évet vissza, előre a 12 hónapos előrejelzés végéig.
- Ha van EUR vagy USD egyenleg vagy tétel, a fejlécben pénznemet válthatsz. A pénznemeket a rendszer nem váltja át és nem adja össze.
- Telefonon a naptár helyett a tételes napok listája látszik.

## Honnan jönnek a számok

Ugyanazokból, mint a [Cash flow táblázat](/help/cash-flow): kimenő számlák, fizetési ütemtervek, NAV-ból jött szállítói számlák, projektköltségek, egyedi és ismétlődő tételek, ÁFA becslés. Ami ott nincs, az itt sincs.

## Kapcsolódó fejezetek

- [Cash flow táblázat](/help/cash-flow)
- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Bankegyenleg](/help/penzugy-egyenleg)
- [Kiadások és tételek](/help/penzugy-tetelek)

_Utolsó frissítés: 2026-12_
