---
title: Projektek — lista és összesítő
description: A projektek keresése, szűrése állapot szerint, összesítő csempék és új projekt felvétele.
order: 1
section: Projektek
permissions:
  - projekt:projekt:read
---

## Hol találod

**Oldalsáv → Projektek → Projektek** (`/projekt`)

## Mit látsz

A lap tetején négy csempe mutatja a helyzetet:

- **Nyitott** — folyamatban lévő projektek;
- **Felfüggesztett** — megállított projektek;
- **Lezárt** — befejezett projektek;
- **Lejárt határidejű** — nyitott projektek, amelyek határideje elmúlt.

Egy csempére kattintva a táblázat az adott projektekre szűkül.

Alatta a projektek táblázata: azonosító (`PRJ-000001`), név, partner, **állapot**, felelős, határidő, készültség százalékban és az, hogy látható-e a partnernek. A keresés, szűrés és az oszlopbeállítás a többi listáéval azonos. A sorra kattintva megnyílik a projekt adatlapja.

Az **Archiváltak mutatása** gombbal az archivált projektek is megjelennek; alapból el vannak rejtve.

## Új projekt felvétele

Az **Új projekt** gombbal (`projekt:projekt:write` jogosultsággal) add meg a projekt nevét (kötelező), a partnert, a felelőst, a kategóriát, a tervezett órákat, a kezdetet és a határidőt. A partner nevét a rendszer a mentéskor eltárolja, így a lista akkor is a régi nevet mutatja, ha a partner később átnevezésre kerül. A **Látható a partnernek** jelölőnégyzet dönti el, hogy a projekt megjelenhet-e a (későbbi) partnerportálon; a **belső jegyzetet** a partner soha nem látja.

### Projekt ajánlatból

Az űrlap tetején (ha látod az ajánlatokat) válassz egy **elfogadott ajánlatot**, majd **Átvétel**. Ugyanez nyílik meg az ajánlat adatlapján a **Projekt létrehozása az ajánlatból** gombbal. Az űrlapra átkerül:

- a név (az ajánlat címe), a partner, a felelős (az ajánlat felelőse), a leírás (ajánlatszám és megjegyzés), a kategória (az ajánlat üzleti egysége);
- **tervezett órák**: az ajánlat órában megadott munkadíj-sorainak összege;
- **anyaglista**: az ajánlat árlistás termékei a mennyiségükkel (kikapcsolható jelölővel); az opcionális tételek és a csomagok fejsora nem jön át.

Mentés előtt minden átírható. Mentéskor a projekt az ajánlathoz kapcsolódik, így az ajánlat fizetési ütemterve, számlái és fedezete a projektnél is számít. Ha az ajánlatból már van projekt, az űrlap figyelmeztet (és linkeli), de újat is felvehetsz.

Az új projekt **nyitott** állapotban jön létre. Fázisokat és ellenőrzőlistát az adatlapon vehetsz fel.

## Kapcsolódó fejezetek

- [Projekt adatlapja — fázisok, ellenőrzőlista, staging linkek](/help/projekt-adatlap)
- [Projektköltségek](/help/projekt-koltsegek)
- [Listák és táblázatok használata](/help/tablazatok)

_Utolsó frissítés: 2026-12_
