---
title: Webes érdeklődők
description: A weboldalak űrlapjairól automatikusan beérkező érdeklődők és azok feldolgozása.
order: 4
section: Partnerek
permissions:
  - partner:erdeklodo:read
---

## Hol találod

**Oldalsáv → Partnerek → Érdeklődők** (`/partner/erdeklodok`). A weboldalról érkezők ugyanitt jelennek meg, külön felület nincs hozzájuk.

## Mit látsz

Amikor valaki kitölti a weboldalaink (pl. kamerafehervar.hu, itfehervar.hu) kapcsolati, ajánlatkérő vagy visszahívás űrlapját, a rendszer automatikusan létrehoz egy érdeklődőt:

- **Forrás**: `web:<oldal>/<űrlap>` (pl. `web:kamerafehervar.hu/quote`).
- **Üzletág**: a weboldal márkájából (Sirotech, Siroved, Sirosoft, Sirovill, Sironic, ITFehérvár, Egyedi ERP).
- **Állapot**: az **ajánlatkérésből** érkező érdeklődő **Árajánlat szükséges** állapotban indul, minden más **Célpont** állapotban.
- **Létrehozó**: a „Weboldal” rendszerfelhasználó; az első tevékenységnapló-bejegyzés is tőle származik.
- **Megjegyzés**: a látogató üzenete, az űrlap további mezői, a település és a kampányadatok (utm forrás/médium/kampány, landing oldal).

Az űrlap teljes, beérkezéskori tartalma az érdeklődőhöz mentve marad. Ugyanaz a beküldés kétszer sem hoz létre új érdeklődőt, akkor sem, ha az oldal újraküldi.

## Értesítés

Új webes érdeklődőről mindenki értesítést kap a fejléc csengőjénél, aki kezelhet érdeklődőket (asztali értesítés, illetve e-mail a saját beállításai szerint). Az újraküldött űrlapról nem jön újabb értesítés.

## Honnan jött?

Az [Érdeklődők](/help/erdeklodok) listájában a **Forrás** (oldal és űrlap) és az **Üzletág** (márka) oszlopra szűrni és rendezni lehet: a Forrás szűrőjébe elég az oldal nevét írni (pl. `kamerafehervar`). Az érdeklődőből készült ajánlat adatlapján link mutat vissza az érdeklődőre és a forrására.

## Mit tegyél vele

1. Nézd át az új érdeklődőt, és kattints az **Én leszek a felelős** gombra.
2. Vedd fel a kapcsolatot, és rögzítsd a tevékenységet.
3. Ha a látogató már ügyfelünk, válaszd ki a **Már ügyfelünk?** mezőben, és kattints a **Partnerhez kapcsolás** gombra — így nem jön létre második partner.
4. Ajánlatkérésnél kattints az **Ajánlat készítése** gombra (ha még nincs partner: **Partner felvétele és ajánlat készítése**, ami egyben partnerré alakítja, tehát **Megnyert** állapotba teszi az érdeklődőt). Az ajánlat űrlapján a partner és az üzleti egység már ki van töltve, a mentett ajánlat pedig az érdeklődőhöz kapcsolódik.

## Beállítás (adminisztrátoroknak)

Minden weboldalhoz egy **Titoktár** bejegyzés kell `web-leads:<oldal azonosító>` névvel (pl. `web-leads:kamerafehervar`), amelynek értéke megegyezik az oldal `ERP_LEADS_SECRET` kulcsával. Ha a bejegyzés hiányzik, az ERP elutasítja az oldal kéréseit, az oldal pedig később újrapróbálja.

## Kapcsolódó fejezetek

- [Érdeklődők](/help/erdeklodok)
- [Titoktár](/help/titoktar)
- [Ajánlatok](/help/ajanlatok)

*Utolsó frissítés: 2026-12*
