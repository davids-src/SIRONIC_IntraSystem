---
title: Oldalak adminjai és partnerfiókok
description: "Ki tud belépni az oldalak admin felületére, hogyan kap fiókot és hogyan szinkronizálható a lista."
order: 4
section: Infrastruktúra
permissions:
  - infra:oldal:read
---

## Hol találod

**Oldalsáv → Infrastruktúra → Oldalak** (`/infra/oldalak`), az **Adminok szinkronizálása** gomb (oldalkezelési joggal).

## Ki tud belépni egy oldalra

- **Minden aktív ERP adminisztrátor** (Admin szerepkör), minden oldalra. Az oldal saját admin listáján **nem jelennek meg**, a partner nem látja őket.
- **Az oldal partnerének aktív (vagy meghívott) portál felhasználói.** Ők megjelennek az oldal admin listáján. A partner az oldalé, ennek hiányában a stacké.

Az oldalon helyben felvett adminokhoz az ERP nem nyúl. Akit az ERP vett fel, de már nem tartozik a fenti körbe, a következő szinkronnál lekerül az oldalról.

## SIRONIC fiók és jelszó

Akinek még nincs fiókja a központi belépésben, annak a rendszer létrehozza, és e-mailt küld egy jelszóbeállító hivatkozással (7 napig érvényes). Egy fiók csak egyszer kap meghívót. Ha a hivatkozás lejárt, a bejelentkezési oldalon az **Elfelejtett jelszó** gombbal kérhető új. A portál jelszava és a SIRONIC fiók jelszava külön jelszó.

## Mikor frissül

- Azonnal, ha oldalt veszel fel vagy módosítasz, stack partnert állítasz, ERP felhasználót vagy szerepkört módosítasz, illetve portál felhasználót hívsz meg vagy tiltasz le.
- Óránként az időzített feladattal (például ha a partner a portálon maga tilt le egy kollégát).
- Kézzel az **Adminok szinkronizálása** gombbal. A meglévő oldalakat az óránkénti feladat magától is feltölti, amint a szinkron be van állítva (a meghívó e-mailek is ekkor mennek ki); a gombbal nem kell megvárni.

Minden küldés bekerül az [előzményekbe](/help/infra-elozmenyek).

## Ha valami hiányzik

- **„Nincs beállítva”**: a szerveren hiányzik az `SSO_URL` vagy az `AUTH_PROVISION_TOKEN`.
- **„Frissítendő oldal”**: az oldal régebbi verzión fut, ezért az ERP adminok még nem kerülnek fel rá (különben a partner látná őket). Frissítsd az oldalt, majd szinkronizálj újra.
- **Egy oldal kimarad**: a stackben nincs `SIRONIC_PROVISION_TOKEN`, vagy az oldal nem SIRONIC admin felületű (pl. WordPress).

## Kapcsolódó fejezetek

- [Oldalak, domainek és SSL](/help/infra-oldalak)
- [Partner portál felhasználók](/help/partner-portal-felhasznalok)
- [Felhasználók kezelése](/help/admin-felhasznalok)

_Utolsó frissítés: 2026-12_
