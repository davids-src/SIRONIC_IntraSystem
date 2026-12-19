---
title: Pénzügyi beállítások
description: Biztonsági minimum, ÁFA időszak, a figyelmeztetések címzettjei és a vezérlőpult figyelési határidői.
order: 94
section: Gazdaság
permissions:
  - penzugy:beallitas:write
---

## Hol találod

- **Oldalsáv → Pénzügy → Pénzügyi beállítások** (`/penzugy/beallitasok`)

## Mit állíthatsz

- **Biztonsági minimum**: ha a várható egyenleg ez alá megy, figyelmeztetés jön. Alapból 0 Ft.
- **ÁFA bevallás**: havi, negyedéves, éves, vagy ne becsüljön. Ellenőrizd a könyvelővel. Évesnél a befizetés a következő év február 25-e.
- **ÁFA fizetési napja**: alapból a következő hónap 20-a (havi és negyedéves bevallásnál). Hétvégén és ünnepnapon a következő munkanapra csúszik.
- **Címzettek**: ha senkit nem jelölsz ki, mindenki kapja, aki látja a pénzügyet. Pénzügyi jog nélkül senki nem kap értesítést.

## Figyelési határidők

A [Vezérlőpult](/help/vezerlopult) **Egészségkép** részének szabályai, mindegyikhez egy napszám. **0 = a szabály ki van kapcsolva.**

| Szabály                                         | Alapérték | Mikor jelez                                                                      |
| ----------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| Elavult banki egyenleg                          | 7         | az utolsó egyenleg ennél több napos (a pénzügyi figyelmeztetés is ezt használja) |
| Elküldött ajánlatra nem jött válasz             | 7         | az elküldés óta ennél több nap telt el                                           |
| Utánkövetés napja után                          | 1         | az ajánlat utánkövetési napja után ennyi nappal                                  |
| Piszkozat vagy kész ajánlat nem mozdult         | 14        | ennél több napja ebben az állapotban                                             |
| Elfogadott ajánlat projekt vagy ütemterv nélkül | 7         | ennél több napja elfogadva                                                       |
| Célpont érdeklődőre nem reagáltunk              | 3         | ennél több napja felvéve, nincs ajánlat vagy csak piszkozat                      |
| Következő lépés napja után                      | 1         | az érdeklődő következő lépésének napja után ennyi nappal                         |
| Nyitott érdeklődő állapota nem változott        | 30        | ennél több napja ugyanabban az állapotban                                        |
| Projekt határideje után                         | 1         | a határidő után ennyi nappal, ha nincs lezárva (mindig piros)                    |
| Nyitott projekt nem módosult                    | 30        | ennél több napja nem módosult                                                    |
| Felfüggesztett projekt                          | 30        | ennél több napja felfüggesztve                                                   |
| Lezárt projektről nincs számla                  | 7         | ennél több napja lezárva, kimenő számla nélkül (mindig piros)                    |
| Nyitott projektnek nincs ütemterve              | 14        | ennél több napja nyitott, fizetési ütemterv és számla nélkül                     |

A „nap után” szabályok a megadott napon már jeleznek, a többiek akkor, ha a tétel ennél régebbi. Kétszeres idő után a jelzés piros. A piros tételről a rendszer **egyszer** értesítést küld (jelzés, push, e-mail másolat) a tétel felelősének, ha nincs felelős, a fenti címzetteknek. Ha a tétel rendbe jön, majd újra elakad, újra szól.

## Kapcsolódó fejezetek

- [Pénzügyi áttekintés](/help/penzugy-attekintes)
- [Cash flow táblázat](/help/cash-flow)
- [Vezérlőpult](/help/vezerlopult)

_Utolsó frissítés: 2026-12_
