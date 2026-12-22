# Disopra

Landing page per montascale a poltroncina, con il lavoro che ci sta sotto: analisi degli annunci, linee guida, hero in 3D, pagina completa.

- `index.html`: la landing page
- `brand.html`: analisi della Libreria inserzioni di Meta e linee guida del marchio
- `js/config.js`: **l'unico file da cambiare** per usarla davvero
- `js/calc.js`: calcolo di prezzo, detrazione e misure
- `scena/`: la scena 3D della hero, da rigenerare con Blender (`pip install bpy`)

HTML, CSS e JavaScript senza dipendenze né compilazione. Si pubblica copiando la cartella su qualunque hosting.

    npm start        # http://localhost:8080
    npm test         # calcolo
    npm run test:ui  # pagina in un browser vero (serve Playwright)

## Prima di spenderci soldi in annunci

1. In `js/config.js` metti i **tuoi** prezzi, le misure del **tuo** modello, telefono, ragione sociale e informativa privacy.
2. Metti in `endpoint` l'indirizzo che riceve le richieste (POST in JSON). Finché è vuoto la pagina dice a chi compila che la richiesta non è partita.
3. Metti `dimostrazione: false`.
4. Rileggi in `index.html` le frasi che ti impegnano: preventivo voce per voce, misura della scala, orari in cui richiami, "circa quattro ore" di montaggio.
5. Aggiorna `detrazioni` e `avvisoNorma` quando esce la legge di bilancio 2027. A legge vigente dal 1° gennaio 2027 il 50% scende al 36%, e la pagina cambia da sola.
6. Fai fare una ricerca di anteriorità sul nome.
7. I caratteri arrivano da Google Fonts: per non passare l'indirizzo IP dei visitatori a Google, scaricali e servili tu.

## Annunci e statistiche

`?scala=curva` (o `dritta`, `piani`) apre la pagina con la risposta già scelta. I parametri `utm_*` e `fbclid` viaggiano con la richiesta.
La pagina emette eventi `disopra` su `window` (`hero_cta`, `calcolo`, `conto_cta`, `richiesta_inviata`): collegali al pixel solo dopo il consenso ai cookie.

`?oggi=2027-01-10` mostra la pagina come sarà in quella data.
