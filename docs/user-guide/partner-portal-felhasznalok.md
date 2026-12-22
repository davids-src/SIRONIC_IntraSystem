---
title: Portál felhasználók
description: Ügyfelek meghívása a partnerportálra, átvett fiókok aktiválása, letiltás és szerepkörök.
order: 4
section: Partnerek
permissions:
  - partner:portal:manage
---

## Hol találod

- **Oldalsáv → Partnerek → Portál felhasználók** (`/partner/portal`) — minden partner minden fiókja egy helyen.
- A partner adatlapján (`/partner/[id]`) a **Portál felhasználók** blokk — csak az adott partner fiókjai, és itt lehet újat meghívni.

Mindkettőhöz **Partnerportál felhasználók kezelése** (`partner:portal:manage`) jogosultság kell.

## Mit látsz

Fiókonként a nevet, az e-mail címet, a szerepkört, az utolsó belépést és az állapotot:

- **Aktív** — van jelszava, be tud lépni.
- **Meghívva** — kapott meghívót, de még nem állított be jelszót.
- **Inaktív** — nem tud belépni. A régi rendszerből átvett fiókok így érkeztek, amíg valaki nem aktiválja őket.

## Új felhasználó meghívása

A partner adatlapján add meg a nevet és az e-mail címet, válassz szerepkört, majd **Meghívó küldése**. A levélben lévő link 7 napig érvényes, azon állítja be a jelszavát. Egy e-mail cím egyetlen fiók, de több partnerhez is tartozhat: ha egy már ismert címet hívsz meg, a fiók **új partnerrel bővül** (saját szerepkörrel és saját tiltással), a jelszava és a neve marad, és új levél nem megy ki. Ilyenkor a fiók neve alatt megjelenik a **További partnerei** lista. Archivált partnerhez nem küldhető meghívó.

## Átvett fiók aktiválása

- **Aktiválás** — a fiók a régi jelszavával azonnal beléphet. Levél nem megy ki.
- **Jelszó-beállító link küldése** — aktiválja a fiókot, és levélben linket küld új jelszó megadásához. A régi jelszó a link felhasználásáig is működik.
- **Meghívó küldése** — akkor látod, ha a fióknak nincs használható jelszava; ez aktiválja a fiókot és elküldi a meghívót.

## Letiltás

A **Letiltás** partnerenként érvényes: ha a fióknak más partnere is van, ott tovább beléphet. A letiltás azonnal megszünteti a hozzáférést (a már bejelentkezett felhasználónak is), és a még fel nem használt linkeket is érvényteleníti. A fiók nem törlődik, az **Aktiválás** gombbal visszaállítható.

## Szerepkörök

- **Partner adminisztrátor** — mindent lát, hibajegyet nyit és hozzászól, teljesítésigazolásról dönt, hozzáféréseket kezel, és a portál **Csapat** oldalán meghívhatja a kollégáit.
- **Partner megtekintő** — csak olvas.

Partnerenként legalább egy adminisztrátort érdemes hagyni, különben a partner nem tudja maga kezelni a csapatát.

## Több partner egy e-mail címmel

Aki több partnernél is szerepel, egyetlen jelszóval lép be. Belépés után a portál **Partnereim** oldalára kerül, ahol partnerenként látja a folyamatban lévő projekteket, az aláírásra váró igazolásokat, a lejárt számlákat és a nyitott hibajegyeket; egy csempére kattintva az adott partnerre vált és megnyílik a megfelelő lista. A fejlécben bármikor átválthat másik partnerre. Minden oldal mindig csak az **aktív** partner adatait mutatja, a másik partnerét soha.

## Melyik menüt látja a partner

Azt, hogy a partner felhasználói melyik portál menüket látják, a partner adatlapjának **Portál jogosultságok** beállítása dönti el (lásd [Partner adatlapja](/help/partner-adatlap)).

## Belépés a partner weboldalának admin felületére

Ha a partnernek van SIRONIC felületű oldala, a partner adminisztrátorai automatikusan hozzáférnek az admin felületéhez, a többi munkatársnak pedig ők adhatnak hozzáférést a portál **Weboldalak** menüjében. Külön regisztráció nincs: a SIRONIC fiók a portál jelszavát használja. A fiók letiltása ezt a hozzáférést is megszünteti. Részletek: [Oldalak adminjai és partnerfiókok](/help/infra-oldal-adminok).

## Kapcsolódó fejezetek

- [Oldalak adminjai és partnerfiókok](/help/infra-oldal-adminok)

- [Partner adatlapja](/help/partner-adatlap)
- [Partnerek — lista](/help/partner-lista)

_Utolsó frissítés: 2026-12_
