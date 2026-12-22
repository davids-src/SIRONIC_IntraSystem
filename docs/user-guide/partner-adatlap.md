---
title: Partner adatlapja
description: Partner adatai, kapcsolattartók, árazási profil, szerkesztés és archiválás.
order: 2
section: Partnerek
permissions:
  - partner:partner:read
---

## Hol találod

**Oldalsáv → Partnerek → Partnerek**, majd kattints egy partnerre (`/partner/[id]`). Szerkesztés: **Szerkesztés** gomb (`/partner/[id]/edit`).

## Mit látsz

- **Alapadatok** — adószám, cégjegyzékszám, bankszámlaszám, telefon, e-mail, székhely és (ha eltér) számlázási cím, megjegyzés.
- **Kapcsolattartók** — több személy is felvehető; egyikük az **elsődleges**, ő jelenik meg a partnerlistában.
- **Árazási profil** — a partner szerepe (ügyfél, alvállalkozó-megbízó, beszállító, vegyes), ügyfélkategória (magánszemély, kkv, nagyvállalat), árazási szerződéstípus (eseti, 6 hónapos, 1 éves, 2 éves), a szerződés kezdete és vége, valamint hány nappal a lejárat előtt kérsz emlékeztetőt. Az Árlista modul ezekből választja ki a partnerre érvényes árszorzót. A szerep dönti el azt is, hogy a partner a [vevők vagy a beszállítók](/help/partner-lista) között jelenik-e meg.
- **Alvállalkozói adatok** — munkaterületek, jelenlét típusa és számlázási ciklus; csak akkor jelenik meg, ha kitöltötted.
- **Ajánlatok** — a partner nem archivált ajánlatai, állapottal és bruttó összeggel (**Ajánlatok megtekintése** jogosultsággal látható).
- **Érdeklődői előzmények** — ha a partner érdeklődőből lett vevő: a kapcsolattartó, a megjegyzés, a forrás adatai és a teljes tevékenységnapló (**Érdeklődők megtekintése** jogosultsággal látható).

- **Szolgáltatások és szerződés** — a partner aktív szolgáltatásai (IT üzemeltetés, hálózatépítés, NIS2 megfelelőség, webfejlesztés, biztonságtechnika) és a szerződés típusa (projekt alapú, folyamatos support, vegyes, egyszeri). Ez nem azonos az árazási szerződéstípussal, és az árakat nem befolyásolja.
- **Portál jogosultságok** — a portál hozzáférés jelölője, valamint a partnerportálon látható és kikapcsolt menük.
- **Portál felhasználók** — a partner fiókjai a partnerportálon; külön jogosultság kell hozzá, lásd [Portál felhasználók](/help/partner-portal-felhasznalok).

## Partner szerkesztése

A **Szerkesztés** gombhoz **Partnerek kezelése** (`partner:partner:write`) jogosultság kell. A kapcsolattartókat soronként adhatod hozzá vagy törölheted; az **Elsődleges** választógombbal jelölöd ki a lista első emberét. A címkéket vesszővel elválasztva add meg. Ha a szerződés vége a kezdete előtt van, a mentés hibaüzenetet ad.

## Portál jogosultságok beállítása

A szerkesztő űrlap **Portál jogosultságok** blokkjában vedd ki a pipát annál a menünél, amelyet a partner nem láthat: **Hibajegyek**, **Munkalapok**, **Teljesítésigazolások**, **Projektek**, **Weboldalak**, **Számlák**, **Csapat**. A kikapcsolt menü eltűnik a partner minden felhasználójának portáljáról (a műszerfalról is), és a közvetlen címe sem nyílik meg. A változás a következő oldalbetöltéskor érvényes. Ahol nincs beállítás, ott minden menü látszik. A **Csapat** menüt csak a partner adminisztrátorai látják, bekapcsolva is. A **Jótállások** menü nem kapcsolható ki.

A **Portál hozzáférés** pipa csak nyilvántartás: meghívó küldésekor magától bekerül, de a kivétele nem tiltja le a belépést. Fiókot a [Portál felhasználók](/help/partner-portal-felhasznalok) blokkban tudsz letiltani. A teljesítésigazolás e-mailben küldött aláíró linkje a menü kikapcsolása után is működik.

## Archiválás és visszaállítás

A partner nem törölhető, csak **archiválható**. Az **Archiválás** blokkban meg kell adnod az okát; ezután a partner eltűnik az alapértelmezett listából, de az adatlapja megmarad, és az **Archiváltak mutatása** nézetben megtalálod. A **Visszaállítás** gombbal újra aktívvá teheted. Mindkettőhöz **Partnerek archiválása** (`partner:partner:delete`) jogosultság kell.

## Kapcsolódó fejezetek

- [Partnerek — lista](/help/partner-lista)
- [Érdeklődők](/help/erdeklodok)

_Utolsó frissítés: 2026-12_
