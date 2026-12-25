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

Nel repository entrano solo le demo inventate. Le cartelle delle aziende vere e `consegna/` restano fuori da git (`.gitignore`): conserva lo zip che `npm run esporta` prepara.

L'agenzia segue le stesse regole: `marchio/` (1, 2, 3) e `sito/`.

## Che cosa ferma il controllo

Frasi fatte (`motore/moduli/frasi.js`), numeri senza fonte nel brief, contrasti sotto 4,5, titoli lunghi, sezioni senza una domanda, immagini senza descrizione, più di un titolo principale. Per i clienti veri anche: ragione sociale, privacy, destinazione dei contatti e le due approvazioni.

## Da richiesta a pagina

1. Il modulo del sito chiama `api/richiesta.js`. **Adesso è staccato**: quello che si scrive non esce dal browser, e la pagina lo dice.
2. `npm run coda` scarica le richieste e prepara una cartella per ognuna. Nome e recapito vanno in `riservato.json`, che git ignora.
3. La skill `nuova-landing` (in `.claude/skills/`) fa il resto: brief, linee guida, si ferma per l'approvazione, copione, pagina, controlli.
4. Ogni cliente vero ha il suo progetto Vercel sullo stesso repository, con la variabile `CLIENTE=<slug>` e il suo dominio.

## Proporre una pagina a chi non l'ha chiesta

In `1-brief.json` si scrive `"tipo": "proposta"`. La pagina porta in cima la scritta «Bozza, non è il loro sito», non raccoglie dati e su Vercel la costruzione si ferma: si consegna a mano.

    npm run esporta -- <slug>   # un solo file HTML, le linee guida e lo zip della cartella
    npm run kit -- <slug>       # traccia della telefonata (per te) e prova di 30 giorni (per loro), in PDF
    npm run video -- <slug>     # un giro della pagina sul telefono, mp4 per WhatsApp

La prova di 30 giorni è gratuita. Se l'azienda dice sì, `tipo` diventa `"cliente"` e valgono tutti i controlli.

## Prima di vendere

1. Partita IVA: il canone mensile è un'attività continuativa. Finché non c'è, solo prove gratuite.
2. `marchio/legale.json`: titolare, sede, partita IVA, recapito, regola sui rimborsi, poi `"attivo": true`. Privacy, condizioni e piede di pagina si riempiono da soli. In `sito/js/config.js` metti `endpoint: '/api/richiesta/'`. Se manca qualcosa la pubblicazione si ferma. I testi legali vanno riletti da un professionista.
3. Su Vercel: piano Pro (l'Hobby è solo per uso personale), un archivio Blob privato, `RICHIESTE_ATTIVE=1`. `AVVISO_URL` è facoltativo: riceve «hanno suonato», senza dati personali.
4. Repository privato, ma **dopo** Vercel Pro: con il piano Hobby un repository privato si pubblica solo se il commit è del proprietario del team. Fino ad allora le aziende vere restano fuori da git.
5. Verifica del nome Campanello come marchio, poi il dominio. Per farsi trovare: `"indicizza": true` in `marchio/3-copione.json`.

## Dati, cookie, licenze

- Nessuna pagina usa cookie o chiama altri siti: lo verificano `controlla` e `prova:pagine`. Per questo non c'è un banner. Se un cliente vuole statistiche o pixel va scritto in `terzi` nel brief, e allora il banner serve.
- `npm run caratteri -- <slug>` scarica i caratteri nella cartella del marchio, con la licenza.
- `npm run cancella -- mario@esempio.it` trova i dati di una persona, `-- --scaduti` quelli oltre i mesi dichiarati. Cancella solo con `--conferma`.
- Immagini e suoni sono fatti qui. Foto e recensioni di un cliente entrano solo se ha il diritto di usarle.

## Scene 3D

`scene3d/` (citofono, casa, finestra) e `clienti/disopra/scena3d/`. Servono `pip install bpy` e un po' di pazienza: `python citofono.py -- out=citofono.png acceso=1`.
