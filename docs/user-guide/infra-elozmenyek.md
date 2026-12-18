---
title: Korábbi telepítések
description: "A régi Telepítések modul előzményei az élő stackekhez, oldalakhoz és partnerekhez kapcsolva."
order: 7
section: Infrastruktúra
permissions:
  - infra:stack:read
---

## Hol találod

**Infrastruktúra → Korábbi telepítések** (`/infra/elozmenyek`). Ugyanezek a bejegyzések megjelennek a kapcsolódó **stack** és **oldal** adatlapján, valamint a **partner** adatlapján is, ha van hozzájuk tartozó előzmény.

## Mit látsz

A lista a régi rendszerben nyilvántartott telepítéseket mutatja: azonosító, domain, az **akkori állapot**, a mai stack és oldal, a partner és a rögzítés napja. Az előzmények csak olvashatók, és az állapot nem frissül: a mai helyzetet a stack és az oldal adatlapja mutatja.

Egy sorra kattintva látod az akkori beállításokat (DNS, proxy cél, image, sablon, megjegyzés), a telepítési lépéseket és az eseményeket.

A lista alján a **Korábbi stack sablonok** szakasz a régi sablonokat mutatja (ehhez „Stack sablonok megtekintése” jog kell). Új stack ezekből nem hozható létre.

## Hogyan kapcsolódik a mai adatokhoz

- **Stack**: a Portainer azonosító alapján; ha a stacket azóta újra létrehozták, a neve alapján, feltéve hogy csak egy ilyen nevű stack van.
- **Oldal**: a domain alapján (a `www.` előtag nem számít).
- **Partner**: a régi bejegyzésen rögzített partner, ennek hiányában az oldalé, végül a stacké. Ha egy bejegyzés nem jelenik meg a partnernél, rendeld hozzá a partnert az oldalhoz vagy a stackhez.

## Titkos értékek

A régi környezeti változók értékei és a compose fájlok jelszavakat tartalmazhatnak (például adatbázis-címet), ezért csak **Stackek szerkesztése** joggal láthatók. E nélkül legfeljebb a változók neve jelenik meg.

## Kapcsolódó fejezetek

- [Stackek kezelése](/help/infra-stackek)
- [Oldalak, domainek és SSL](/help/infra-oldalak)
- [Stack sablonok](/help/infra-sablonok)
- [Partner adatlap](/help/partner-adatlap)

_Utolsó frissítés: 2026-12_
