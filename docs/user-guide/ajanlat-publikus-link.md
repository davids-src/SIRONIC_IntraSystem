---
title: Ajánlat publikus link (ügyfél megtekintés)
description: A régi rendszerből kiküldött ajánlat-linkek, amelyekkel az ügyfél belépés nélkül megnyithatja a PDF-et.
order: 5
section: Értékesítés
permissions:
  - ertekesites:ajanlat:read
---

## Hol találod

Az ERP-ben nincs hozzá külön oldal: ez az a link, amelyet a **régi rendszer** küldött ki az ügyfélnek az ajánlat e-mailben. A link a partnerportál címén nyílik meg (`…/public/offers/…/pdf?token=…`).

## Mit látsz

Az ügyfél a linkre kattintva **belépés nélkül** megkapja az ajánlat PDF fájlját. A PDF az ERP-ben tárolt ajánlatból készül, ezért az új arculattal jelenik meg, és az ajánlat jelenlegi tartalmát mutatja (ugyanaz, mint az adatlap **PDF** gombja). Belső adat (fedezet, beszerzési ár, utánkövetés) nincs benne.

A link **nem érhető el**, az ügyfél „érvénytelen” üzenetet lát, ha:

- az ajánlat **Piszkozat** állapotú (például újraajánlás miatt visszaállítottad) — a Kész vagy Elküldve állapotba állítás után újra működik;
- az ajánlat **archivált** — így tudsz egy linket visszavonni, a visszaállítás után újra működik.

A lejárt érvényesség a linket nem tiltja le: a PDF-en látszik az érvényesség dátuma.

Az **új** (az ERP-ben készült) ajánlatokhoz nincs publikus link: azokat a [PDF](/help/ajanlatok) letöltésével küldd el.

A link birtokában bárki megnyithatja a PDF-et, ezért csak az ügyfélnek továbbítsd.

## Kapcsolódó fejezetek

- [Ajánlatok — lista és állapotok](/help/ajanlatok)
- [Új ajánlat készítése](/help/ajanlat-varazslo)

_Utolsó frissítés: 2026-12_
