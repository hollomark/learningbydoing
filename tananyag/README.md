# Tananyag – formátumleírás

Minden tétel / témakör egy `.md` fájl. A weboldal ezekből generálja a játékokat.
Módosítás vagy új fájl után futtasd a gyökérben: `powershell -ExecutionPolicy Bypass -File .\build.ps1`

## Mappák

| Mappa | Tantárgy | Forrás |
|---|---|---|
| `eu-jog/` | Európai uniós jog (1–23. tétel) | `1.tétel.docx` … `23.tétel.docx` |
| `polgari-eljarasjog/` | Polgári eljárásjog I. (60 minimumkérdés, 8 témakörbe csoportosítva) | `Polgari_eljarasjog_I_minimumkerdesek_kidolgozva.docx` |
| `polgari-jog/` | Polgári jog I. (40 tétel: A/1–20 általános rész és személyek joga, B/1–20 dologi jog és öröklési jog) | `Polgárjog 1/A tételsor/*.docx`, `Polgárjog 1/B tételsor/*.docx` |

Ha egy tantárgynak több tételsora van (pl. A és B), a fejlécben add meg a `tetelsor: A` mezőt is. Ekkor a tétel „A/1. tétel” címkét kap, és a tételválasztóban megjelenik a „Csak „A” tételsor” gomb.

> **Figyelem:** a `15.tétel.docx` tartalma bájtra azonos a `16.tétel.docx`-szel (mindkettő „16. Az Európai Unió Bírósága I.”), ezért a 15. tétel hiányzik. A helyes fájl birtokában készíts `eu-jog/15-tetel.md`-t.

## Fájlszerkezet

```markdown
---
tantargy: eu-jog
tantargy_nev: Európai uniós jog
tetel: 7
cim: Az Európai Tanács
forras: 7.tétel.docx
---

# 7. tétel – Az Európai Tanács

## Összefoglaló
- egy tanulókártya-sor egy pont

## Kvíz
? Kérdés szövege?
+ helyes válasz
- rossz válasz
- rossz válasz
> magyarázat (nem kötelező)

## Igaz-hamis
I | igaz állítás
H | hamis állítás | a helyes változat

## Párosítás
### Párosítsd a fogalmat a jelentésével!
- bal oldal :: jobb oldal

## Kiegészítés
- A mondatban a [hiányzó] szavak szögletes zárójelben vannak.

## Sorrend
### Állítsd sorrendbe!
1. első lépés
2. második lépés

## Találós
? A találós kérdés leírása.
= válasz | elfogadott változat | másik változat
```

- A párosításnál a jobb oldali érték ismétlődhet; a játék legfeljebb 6 párt kér egyszerre, a 3-nál kevesebb párból álló készleteket összevonja.
- A találós kérdés válaszát kis/nagybetűtől és ékezettől függetlenül fogadja el.
- A kiegészítésnél a szótárba a többi mondat hiányzó szavaiból kerülnek „csali” szavak.
