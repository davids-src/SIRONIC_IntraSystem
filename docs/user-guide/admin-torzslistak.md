---
title: Törzslisták
description: A termék-, projekt-, munkalap-, hibajegy- és szerződés-kategóriák, mértékegységek és partner címkék karbantartása.
order: 7
section: Adminisztráció
permissions:
  - admin:access
---

## Hol találod

**Oldalsáv → Adminisztráció → Törzslisták** (`/admin/torzsadatok`)

## Mit látsz itt

Minden lista egy külön kártyán van. A lista elemei jelennek meg választható értékként az űrlapokon:

| Lista                | Hol választható                                                   |
| -------------------- | ----------------------------------------------------------------- |
| Termékkategóriák     | termék űrlapja (kategóriánként kódelőtag is megadható)            |
| Hibajegy kategóriák  | hibajegy és karbantartási terv                                    |
| Munkalap kategóriák  | munkalap                                                          |
| Projekt kategóriák   | projekt és ellenőrzőlista-sablon                                  |
| Szerződés kategóriák | szerződés és szerződés-sablon                                     |
| Mértékegységek       | munkalap tételei (javaslatként, más egység is beírható)           |
| Partner címkék       | partner adatlap (egy kattintással; saját címke is beírható mellé) |

Az **Érdeklődő források** lista az érdeklődő „Honnan jött?” mezőjét tölti; amíg üres, egy alap lista látszik.

## Mit tehetsz itt

- **Hozzáadás** — írd be az új elemet, majd **Hozzáadás**.
- **Átnevezés** — írd át a nevet, és lépj ki a mezőből; azonnal mentődik.
- **Sorrend** — a nyilakkal; az űrlapok ebben a sorrendben kínálják az elemeket.
- **Törlés** — a kuka ikonnal.

Az átnevezés és a törlés **a már rögzített adatokat nem módosítja**: a régi érték az adott rekordon megmarad, és szerkesztéskor továbbra is kiválasztva látszik.

Ha egy lista üres, az űrlapon az érték szabad szövegként írható be.

## Termékkód előtag

Új termék felvételekor, ha a **Kódelőtag** mezőt üresen hagyod, a kód a választott kategória előtagjával kezdődik (pl. `BZT-0001`). Ha a kategóriának nincs előtagja, a terméktípus alapértelmezett előtagja érvényes. Meglévő termék kódja nem változik.

## Kapcsolódó fejezetek

- [Arculat és cégadatok](/help/admin-arculat)
- [Termék árlista](/help/arlista-termekek)
- [Feladat kategóriák](/help/admin-feladat-kategoriak)

_Utolsó frissítés: 2026-12_
