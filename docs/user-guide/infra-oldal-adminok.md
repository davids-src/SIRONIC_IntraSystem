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
- **Az oldal partnerének aktív (vagy meghívott) portál adminisztrátorai**, automatikusan.
- **A partner többi munkatársa csak akkor**, ha a partner a portálon (**Weboldalak** menü) hozzáférést adott neki az adott oldalhoz: adminisztrátor, szerkesztő vagy megtekintő szerepkörrel.

A partner emberei megjelennek az oldal admin listáján. A partner az oldalé, ennek hiányában a stacké. Az ERP adminisztrátor jogosultságát a partner beállítása nem csökkentheti.

## Partner hozzáférések az oldal adatlapján

Az oldal adatlapján (`/infra/oldalak/[id]`) a **Partner hozzáférések** blokk mutatja, kinek adott a partner külön hozzáférést, és mikor volt az utolsó sikeres szinkron. Oldalkezelési joggal a **Visszavonás** gombbal elvehető. A blokk akkor jelenik meg, ha az oldalnak van partnere, és a szinkron már SIRONIC admin felületűnek találta.

Az oldalon helyben felvett adminokhoz az ERP nem nyúl. Akit az ERP vett fel, de már nem tartozik a fenti körbe, a következő szinkronnál lekerül az oldalról.

## SIRONIC fiók és jelszó

Akinek még nincs fiókja a központi belépésben, annak a rendszer létrehozza.

- **Partner emberei** nem kapnak külön levelet: a SIRONIC fiók a portál jelszavukat veszi át, és követi a portálon történő jelszócserét. Ha valaki a központi belépési oldalon saját jelszót állított be, azt a rendszer nem írja felül.
- **ERP adminisztrátorok** e-mailben kapnak jelszóbeállító hivatkozást (7 napig érvényes, egy fiók csak egyszer). Lejárt hivatkozás esetén a bejelentkezési oldalon az **Elfelejtett jelszó** gombbal kérhető új.

## Mikor frissül

- Azonnal, ha oldalt veszel fel vagy módosítasz, stack partnert állítasz, ERP felhasználót vagy szerepkört módosítasz, illetve portál felhasználót hívsz meg vagy tiltasz le.
- Azonnal, ha a partner a portálon hozzáférést ad vagy visszavon, munkatársat hív meg, tilt le, szerepkört módosít, vagy valaki portál jelszót állít be.
- Óránként az időzített feladattal (például ha az azonnali küldés nem sikerült).
- Kézzel az **Adminok szinkronizálása** gombbal. A meglévő oldalakat az óránkénti feladat magától is feltölti, amint a szinkron be van állítva (az ERP adminok meghívó levelei is ekkor mennek ki); a gombbal nem kell megvárni.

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
