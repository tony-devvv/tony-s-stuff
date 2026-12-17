# treni-ponte

Piccolo server per Vercel che legge i dati di ViaggiaTreno (API non ufficiali, solo lettura)
e li restituisce in **https** e in JSON semplice, così il widget "Diario tratte" può usarli.

## Endpoint

| Indirizzo | Cosa fa |
|---|---|
| `/api/treno?numero=9512` | Stato del treno di oggi: origine, destinazione, orari, ritardo, ultimo rilevamento, fermate |
| `/api/treno?numero=9512&stazione=BOLOGNA` | Come sopra, più il campo `fermata` con orari e binario di quella stazione |
| `/api/stazione?nome=BOLOGNA` | Elenco stazioni con il loro codice |
| `/api/partenze?stazione=BOLOGNA` | Prossime 15 partenze della stazione |
| `/api/stazione-info?id=S05043` | Nome e coordinate di una stazione |
| `/api/km?da=S05043&a=S05254` | Distanza stimata in km (linea d'aria × 1,2) |
| `/privacy` | Informativa privacy dell'app Tratte |

Esempio di risposta di `/api/treno`:

```json
{
  "numero": 9512, "categoria": "FR", "origine": "NAPOLI CENTRALE", "destinazione": "MILANO CENTRALE",
  "partenza": "06:10", "arrivo": "10:55", "ritardo": 4,
  "nonPartito": false, "arrivato": false, "soppresso": false,
  "ultimoRilevamento": { "stazione": "BOLOGNA C.LE", "ora": "09:41" },
  "fermata": { "stazione": "BOLOGNA CENTRALE", "partenzaProgrammata": "09:38", "binario": "16", "ritardo": 4 },
  "fermate": [ ... ]
}
```

## Deploy su Vercel

**Opzione A, dal sito (senza terminale)**
1. Crea un repository su GitHub (anche privato) e carica dentro questa cartella.
2. Su vercel.com: *Add New → Project → Import* del repository.
3. Lascia le impostazioni predefinite (Framework: *Other*) e premi *Deploy*.

**Opzione B, dal terminale**
```bash
cd treni-ponte
npx vercel        # prima volta: login e collegamento al progetto
npx vercel --prod # deploy in produzione
```

Alla fine Vercel ti dà un indirizzo tipo `https://treni-ponte-tuonome.vercel.app`.
Provalo nel browser: `https://<tuo-indirizzo>/api/treno?numero=9512`

## Note
- Sono API **non ufficiali**: Trenitalia può cambiarle senza avviso. Se smettono di funzionare,
  va aggiornato `lib/vt.js` / `api/treno.js`.
- Le risposte dei treni restano in cache 30 secondi, le stazioni 1 giorno: meno chiamate a ViaggiaTreno.
- Il piano gratuito *Hobby* di Vercel basta per uso personale.
