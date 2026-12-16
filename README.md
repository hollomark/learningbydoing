# Learning by Doing – játékos tanulás

Statikus weboldal, amellyel az egyetemi tananyag játékosan gyakorolható.

## Indítás

Nyisd meg az `index.html`-t böngészőben (dupla kattintás) – szerver nem kell.

## Játékok

| Típus | Mit kell csinálni |
|---|---|
| ❓ Kvíz | Feleletválasztás (billentyű: A–D / 1–4) |
| ⚖️ Igaz vagy hamis | Döntés az állításról (billentyű: I / H) |
| 🔗 Párosítás | Bal oldali elem, majd a hozzá tartozó jobb oldali |
| ✏️ Szövegkiegészítés | Szavak a hiányzó helyekre a szóbankból |
| 🔢 Sorrend | Elemek kattintása a helyes sorrendben |
| 🧩 Találós kérdés | A fogalom beírása (betűszám-segítséggel) |

Tantárgyak: Európai uniós jog (22 tétel), Polgári eljárásjog I. (8 témakör), Polgári jog I. (A és B tételsor, 40 tétel).

Játszhatsz egy tételből, több kijelölt tételből, egy teljes tételsorból vagy az összesből; választhatsz egy játéktípust vagy **Vegyes** módot. Minden témakörhöz van **Összefoglaló** is.

## Villanykörte (segítség)

- Kezdetben **1** villanykörte, legfeljebb **3**.
- Minden 3, segítség nélkül, hibátlanul megoldott feladat után **+1**.
- Használatakor a feladat megoldása **zölden** jelenik meg (a feladat ilyenkor 0 pontot ér).
- A haladás a böngészőben (localStorage) tárolódik; a láblécben törölhető.

## Fájlok

- `index.html`, `css/style.css` – az oldal
- `js/parser.js` – a `.md` tananyag feldolgozása
- `js/app.js` – a játékmotor
- `js/tananyag.js` – **generált** fájl, a `tananyag/**/*.md` tartalma
- `tananyag/` – a tananyag feladványtípusok szerint, formátum: `tananyag/README.md`
- `build.ps1` – a `js/tananyag.js` újragenerálása

## Tananyag módosítása

1. Szerkeszd vagy add hozzá a `.md` fájlt a `tananyag/` megfelelő mappájában.
2. Futtasd: `powershell -ExecutionPolicy Bypass -File .\build.ps1`
3. Frissítsd az oldalt.
