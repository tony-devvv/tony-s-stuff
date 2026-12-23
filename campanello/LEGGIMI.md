# Campanello

Un piccolo studio che vende landing page a chi installa cose nelle case. Qui dentro ci sono il sito, tre demo, e il motore che produce una pagina nuova a partire da una cartella.

    npm install
    npm run vedi            # costruisce e apre http://localhost:8080
    npm run controlla       # il cancello: se non passa, non si pubblica
    npm run prova           # conti, motore, API
    npm run prova:pagine    # tutte le pagine in un browser vero (serve Playwright)
                            # SITO=https://… node prove/pagine.mjs prova il sito già pubblicato

## Una cartella per cliente

    clienti/<slug>/
      1-brief.json        fatti con la fonte, domanda principale, approvazioni
      2-marchio.json      linee guida: colori, caratteri, forma, voce
      3-copione.json      ordine delle sezioni; ognuna risponde a una domanda
      4-pagina/           sezioni, stile, conti, immagini
      5-confronto.json    pagina vecchia contro nuova

- **Cambiare un colore o un carattere**: una riga in `2-marchio.json`. Cambiano la pagina e la pagina delle linee guida (`/marchio/`), e se il testo non si legge più la pubblicazione si ferma.
- **Cambiare la disposizione**: si spostano le righe in `3-copione.json`.
- **Cambiare un prezzo**: `4-pagina/js/config.js`.
- **Cliente nuovo**: `npm run nuovo -- rossi-infissi "Rossi Infissi" "Finestre"`.

L'agenzia segue le stesse regole: `marchio/` (1, 2, 3) e `sito/`.

## Che cosa ferma il controllo

Frasi fatte (`motore/moduli/frasi.js`), numeri senza fonte nel brief, contrasti sotto 4,5, titoli lunghi, sezioni senza una domanda, immagini senza descrizione, più di un titolo principale. Per i clienti veri anche: ragione sociale, privacy, destinazione dei contatti e le due approvazioni.

## Da richiesta a pagina

1. Il modulo del sito chiama `api/richiesta.js`. **Adesso è in prova**: controlla i dati, non salva niente e lo dice.
2. `npm run coda` scarica le richieste e prepara una cartella per ognuna. Nome e recapito vanno in `riservato.json`, che git ignora.
3. La skill `nuova-landing` (in `.claude/skills/`) fa il resto: brief, linee guida, si ferma per l'approvazione, copione, pagina, controlli.
4. Ogni cliente vero ha il suo progetto Vercel sullo stesso repository, con la variabile `CLIENTE=<slug>` e il suo dominio.

## Prima di vendere

1. Partita IVA, poi `ragioneSociale` e `privacyUrl` in `sito/js/config.js`, e `anteprima: false`.
2. Su Vercel: piano Pro (l'Hobby è solo per uso personale), un archivio Blob privato, `RICHIESTE_ATTIVE=1`. `AVVISO_URL` è facoltativo: riceve «hanno suonato», senza dati personali.
3. Repository privato: i brief dei clienti non vanno in un repository pubblico.
4. Verifica del nome Campanello come marchio, poi il dominio. Per farsi trovare: `"indicizza": true` in `marchio/3-copione.json`.
5. I prezzi in `sito/sezioni/prezzo.html` sono una proposta.
6. I caratteri arrivano da Google Fonts: per non passare a Google l'indirizzo dei visitatori vanno scaricati e serviti dal sito.

## Scene 3D

`scene3d/` (citofono, casa, finestra) e `clienti/disopra/scena3d/`. Servono `pip install bpy` e un po' di pazienza: `python citofono.py -- out=citofono.png acceso=1`.
