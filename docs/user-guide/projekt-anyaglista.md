---
title: Projekt anyagigénye — bevásárlólista, foglalás, megrendelés
description: A projekthez szükséges anyagok listája, készletfoglalás a projektre és megrendelőlap-piszkozatok a hiányzó tételekről.
order: 3
section: Projektek
permissions:
  - projekt:projekt:read
---

## Hol találod

**Oldalsáv → Projektek → Projektek**, majd a projekt sorára kattintva: az adatlap **Anyagigény** szekciója (`/projekt/<azonosító>`).

## Mit látsz

Tételenként a **szükséges** és a **lefoglalt** mennyiséget, a még meg nem érkezett **megrendelés alatti** mennyiséget, és — készlet jogosultsággal — a **szabad készletet**. A címke mutatja az állapotot:

- **Lefoglalva** — a teljes szükséges mennyiség a projektre van foglalva;
- **Megrendelve** — ami nincs lefoglalva, az piszkozat vagy elküldött megrendelőlapon szerepel;
- **Hiányzik** — ennyit még le kell foglalni vagy meg kell rendelni.

## A lista szerkesztése

`projekt:projekt:write` jogosultsággal:

- **Hozzáadás** — válassz terméket az árlistából (ehhez termék-árlista olvasási jog kell), és add meg a mennyiséget. Egy termék csak egyszer szerepelhet.
- **Mennyiség módosítása** — írd át a számot, majd **Mentés**. A szükséges mennyiség nem lehet kisebb a lefoglaltnál.
- **Törlés** — csak foglalás nélküli tétel törölhető; előbb oldd fel a foglalást.

## Készletfoglalás

`keszlet:foglalas:write` jogosultsággal írd be a mennyiséget, majd **Lefoglalás** vagy **Feloldás**. A rendszer a legtöbb szabad készlettel rendelkező raktárhelyről foglal (szükség esetén többről). Nem foglalhatsz többet a szükségesnél, sem a szabad készletnél. A foglalás a [készlet](/help/keszlet-lista) mozgásnaplójában **Projekt** hivatkozással jelenik meg.

A foglalás a projekt lezárásakor vagy archiválásakor nem oldódik fel magától, és a szállítólevélen vagy munkalapon kiadott anyag nem csökkenti a projekt lefoglalt mennyiségét: ilyenkor oldd fel kézzel. Lefoglalt anyaggal rendelkező projekt nem törölhető.

## Megrendelőlap a hiányzó tételekről

[Megrendelőlap-kezelési](/help/megrendelolapok) jogosultsággal a **Megrendelőlap a hiányzó tételekről** gombbal:

1. Tételenként válassz beszállítót. Ahol a termék előnyös beszállítója ismert (és láthatod a beszerzési adatokat), előre ki van töltve.
2. **Piszkozatok létrehozása** — beszállítónként (és pénznemenként) egy piszkozat készül. Beszállító nélkül hagyott tétel kimarad.

A megrendelt mennyiség a szükséges mínusz a lefoglalt és a már megrendelés alatti. Egységárként az utolsó beszerzési ár kerül a piszkozatra, ha láthatod a beszerzési adatokat, különben a listaár — küldés előtt ellenőrizd. A megrendelés teljesítése a készletet növeli, de nem foglal: a megérkezett árut itt foglald le a projektre. A nem lefoglalt, már teljesített megrendelés tételei ismét hiányzónak számítanak.

## Kapcsolódó fejezetek

- [Projekt adatlapja](/help/projekt-adatlap)
- [Készletlista és adatlap — foglalás](/help/keszlet-lista)
- [Megrendelőlapok](/help/megrendelolapok)

_Utolsó frissítés: 2026-12_
