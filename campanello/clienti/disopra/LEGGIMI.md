# Disopra

Demo per montascale a poltroncina: la prima, da cui è nato il metodo. Segue la struttura comune descritta in `campanello/LEGGIMI.md`.

- `analisi.html`: lettura di 27 annunci nella Libreria inserzioni di Meta, 22 dicembre 2026. Online è a `/demo/disopra/analisi/`
- `4-pagina/js/config.js`: prezzi, misure, detrazioni, recapiti
- `4-pagina/js/calc.js`: il conto, provato in `prove/calc.test.js`
- `scena3d/`: la scala e la poltrona, da rigenerare con Blender (`pip install bpy`)

`?scala=curva` (o `dritta`, `piani`) apre la pagina con la risposta già scelta: serve per gli annunci. I parametri `utm_*` e `fbclid` viaggiano con la richiesta. La pagina emette eventi `disopra` su `window`, da collegare al pixel solo dopo il consenso.

Quando esce la legge di bilancio 2027 vanno aggiornati `detrazioni` e `avvisoNorma`. A legge vigente dal 1° gennaio 2027 il 50% scende al 36%, e la pagina cambia da sola. Lo stesso vale per Mezzogiorno e Battente.
