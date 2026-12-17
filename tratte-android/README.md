# Tratte

Diario dei viaggi per Android. Scrivi una tratta in una riga — o solo il numero del treno — e Tratte ricava percorso, orari, binario e ritardo, ti avvisa dei cambi e tiene le statistiche del mese.

## Funzioni

- **Inserimento in una riga**: `9810`, `Bologna 7:12 - Reggio Emilia 7:45 FR 9512 €8,40`, `Bologna - Catania aereo lun 22/12`. Riconosce mezzo, codice, orari, data e prezzo in qualsiasi ordine.
- **Treni in tempo reale** (dati ViaggiaTreno): orari della tua fermata, ritardo in partenza e all'arrivo, binari, ultima stazione di passaggio, soppressioni. A orario superato la tratta diventa *Passato*.
- **Avvisi**: ritardo che cresce di 5 minuti o più, binario assegnato o cambiato, soppressione. Controllo ogni ~15 minuti, solo se ci sono treni di oggi ancora da fare.
- **Partenze**: tabellone di una stazione; un tocco aggiunge il treno al diario.
- **Riconoscimento stazioni** (facoltativo): quando sei in una delle tue stazioni ti propone di registrare il viaggio.
- **Statistiche**: viaggi per mezzo, tempo in viaggio, durata media, km stimati, spesa, puntualità, ultimi 6 mesi.
- **Widget** per la schermata Home, **esportazione CSV**, tema chiaro/scuro.

## Architettura in breve

App Kotlin, Jetpack Compose, Material 3. Dati locali (Room + DataStore), nessun account. Un piccolo server su Vercel ([`treni-ponte`](docs/API.md)) fa da ponte https verso ViaggiaTreno. Dettagli in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Requisiti

- Android Studio Ladybug (2024.2) o successivo, JDK 17
- Android 8.0 (API 26) o successivo sul dispositivo

## Compilare

```bash
./gradlew testDebugUnitTest      # test del dominio
./gradlew assembleDebug          # APK di debug
./gradlew bundleRelease          # AAB firmato per il Play Store (vedi docs/RELEASE.md)
```

Se manca `gradle/wrapper/gradle-wrapper.jar`, generalo una volta con `gradle wrapper --gradle-version 8.11.1`.

## Documenti

| File | Contenuto |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Struttura, flussi dei dati, scelte tecniche |
| [docs/API.md](docs/API.md) | Contratto del server treni-ponte |
| [docs/RELEASE.md](docs/RELEASE.md) | Firma, Play Console, checklist di pubblicazione |
| [docs/STORE_LISTING.md](docs/STORE_LISTING.md) | Testi per la scheda del Play Store |
| [docs/privacy.html](docs/privacy.html) | Informativa privacy (pubblicata su treni-ponte.vercel.app/privacy) |

## Fonte dei dati

Orari e ritardi provengono da ViaggiaTreno tramite interfacce non ufficiali. Tratte non è affiliata a Trenitalia, RFI o al Gruppo FS.
