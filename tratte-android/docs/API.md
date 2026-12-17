# API treni-ponte

Base: `https://treni-ponte.vercel.app/` · progetto Vercel `treni-ponte` · sorgente in `../treni-ponte` (fuori da questo repository).

Tutte le risposte sono JSON UTF-8 con `Access-Control-Allow-Origin: *`. Errori: `{ "errore": "...", "dettaglio"?: "..." }` con 400 (parametri), 404 (non trovato), 502 (ViaggiaTreno non risponde). Orari `HH:MM` in ora italiana.

## `GET /api/treno?numero={n}[&stazione={nome}]`
Stato del treno nella corsa di oggi. Cache 30 s.

```json
{
  "numero": 9512, "categoria": "FR",
  "origine": "ROMA TERMINI", "destinazione": "MILANO CENTRALE",
  "partenza": "07:04", "arrivo": "10:51", "ritardo": 5,
  "nonPartito": false, "arrivato": true, "soppresso": false,
  "ultimoRilevamento": { "stazione": "MILANO CENTRALE", "ora": "10:55" },
  "fermata": { ... } | null,
  "fermate": [
    { "stazione": "BOLOGNA C.LE/AV", "id": "S05046",
      "arrivoProgrammato": "09:33", "partenzaProgrammata": "09:36",
      "arrivoReale": "09:37", "partenzaReale": "09:43", "ritardo": 7, "binario": "16" }
  ]
}
```
404 se il numero non esiste o non circola oggi.

## `GET /api/partenze?stazione={nome}`
Prossime 15 partenze. Cache 60 s.
```json
{ "stazione": "BOLOGNA CENTRALE", "id": "S05043",
  "treni": [ { "numero": 9411, "categoria": "FR", "destinazione": "ROMA TERMINI", "ora": "11:02", "ritardo": 18, "binario": "19 AV", "soppresso": false } ] }
```

## `GET /api/stazione?nome={testo}`
Ricerca per prefisso. Cache 1 giorno.
```json
{ "stazioni": [ { "nome": "BOLOGNA CENTRALE", "id": "S05043" } ] }
```

## `GET /api/stazione-info?id={S.....}`
Nome e coordinate. Cache 7 giorni.
```json
{ "id": "S05043", "nome": "BOLOGNA CENTRALE", "lat": 44.50626, "lon": 11.342267 }
```

## `GET /api/km?da={S.....}&a={S.....}`
Distanza stimata: linea d'aria × 1,2. Cache 7 giorni.
```json
{ "km": 68, "lineaAria": 56 }
```

## `GET /privacy`
Informativa privacy (pagina statica, link richiesto dal Play Store).

## Evoluzioni consigliate prima di un grande pubblico
- Limite di richieste per IP (Vercel Firewall o middleware) per proteggere la quota e ViaggiaTreno.
- Versione nel percorso (`/api/v1/...`) prima di cambiare formati usati da app già installate.
- Monitoraggio degli errori 502 per accorgersi subito se ViaggiaTreno cambia.
