# Architettura

## Principi

1. **Locale prima di tutto.** Il diario vive sul telefono (Room). Nessun account, nessun dato personale sul server. Funziona offline; la rete serve solo ad arricchire i treni.
2. **Il dominio non conosce Android.** Parser, stato delle tratte e statistiche sono Kotlin puro in `domain/` e hanno test unitari.
3. **Poche dipendenze, nessun framework superfluo.** Iniezione manuale in `AppContainer` (una decina di oggetti), niente Hilt.
4. **Nessuna richiesta inutile.** Il worker contatta il server solo se oggi c'è un treno non ancora concluso; le risposte sono in cache lato server (30 s treni, 60 s partenze, 7 giorni coordinate e km).

## Moduli e pacchetti

```
it.tratte
├── domain/        Trip, Mode, LiveInfo, TripParser, TripStatusResolver, MonthlyStats   (Kotlin puro, testato)
├── data/
│   ├── local/     Room (TripEntity, TripDao, TratteDatabase), DataStore (SettingsStore)
│   ├── remote/    Retrofit TreniApi + DTO kotlinx.serialization
│   ├── TrainRepository   accesso di rete; 404 → null, altri errori → eccezione
│   ├── TrainMatcher      fonde i dati del treno nella tratta (testato)
│   └── TripRepository    unica porta d'ingresso per le tratte: inserimento, arricchimento, refresh, CSV
├── ui/            Compose: diary, board, stats, settings, components, theme
├── work/          TrainWatchWorker (WorkManager), Notifier
├── geo/           StationGeofencer, GeofenceReceiver, BootReceiver
└── widget/        TripsWidget (Glance)
```

## Flussi

### Inserimento
`AddTripSheet` → `TripParser.parse` (anteprima live) → `TripRepository.addFromText` salva subito la riga → se c'è un numero di treno e serve (percorso/orari mancanti o viaggio di oggi) chiama `/api/treno`, applica `TrainMatcher`, chiede `/api/km` per la distanza → aggiorna la riga. Un errore di rete non perde nulla: la riga resta con `needs_lookup = 1` e verrà completata al refresh successivo.

### Stato di una tratta
`TripStatusResolver.resolve(trip, now)` è una funzione pura: futuro → *in programma*; oggi → in base a orari + ritardo (partenza/arrivo spostati del ritardo, arrivo dopo mezzanotte sul giorno dopo), `arrived`/`notRunning` → *Passato*, `cancelled` → *Soppresso*; giorni passati → nessuna etichetta. La UI ricalcola ogni 30 s.

### Avvisi
`TrainWatchWorker` (periodico 15 min, rete richiesta) → `TripRepository.refresh()` restituisce le coppie prima/dopo → `Notifier.describe` decide se vale una notifica (ritardo +5 min a scatti, rientro in orario, binario nuovo/cambiato, soppressione) → notifica sul canale *Ritardi e binari*. Il widget viene ridisegnato a ogni ciclo.

### Riconoscimento stazioni
Opt-in con permesso posizione in background. `StationGeofencer` registra fino a 10 geofence (stazione di casa + stazioni di partenza più frequenti, coordinate da `/api/stazione-info`), raggio 250 m, transizione DWELL dopo 2 minuti. `GeofenceReceiver` non notifica se una tratta da quella stazione è già registrata entro ±90 minuti. `BootReceiver` le registra di nuovo dopo il riavvio.

## Database

Tabella unica `trips`. Date come epoch day, orari come minuti del giorno: ordinamento e query su interi. I campi `live_*` valgono solo per il giorno corrente. Lo schema è esportato in `app/schemas/`: ogni modifica futura richiede una `Migration` e il bump di `version`.

## Fuso orario

Tutti gli orari dei treni sono in `Europe/Rome` (`RAIL_ZONE`), indipendentemente dal fuso del dispositivo.

## Rischi noti

- **API non ufficiale.** ViaggiaTreno può cambiare formato o bloccare richieste. Tutto il parsing è concentrato nel server (`treni-ponte`) e in `TrainMatcher`: un cambiamento si corregge lì senza toccare il resto. L'app degrada senza rompersi (le tratte restano, mancano i dati live).
- **Posizione in background.** Il Play Store richiede una dichiarazione e un video dimostrativo (vedi RELEASE.md). La funzione è isolata in `geo/` e può essere rimossa da una build senza effetti sul resto.
