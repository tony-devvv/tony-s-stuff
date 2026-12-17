# Tratte — note per Claude Code

App Android (Kotlin, Compose, Material 3) per il diario dei viaggi. Leggi `docs/ARCHITECTURE.md` prima di modificare.

## Stato
Il codice è stato scritto senza poter compilare (nessun accesso a Gradle/Maven nell'ambiente di origine). **Il primo compito è portarlo a una build verde senza cambiare il comportamento.**

## Primo avvio
1. Se manca `gradle/wrapper/gradle-wrapper.jar`: `gradle wrapper --gradle-version 8.11.1` (o la versione stabile richiesta dall'AGP in uso).
2. `./gradlew testDebugUnitTest` → correggi gli errori di compilazione e i test che falliscono. I test in `app/src/test` descrivono il comportamento voluto: se un test fallisce, correggi il codice, non il test, salvo errore evidente nel test.
3. `./gradlew lintDebug assembleDebug`.
4. Aggiorna `gradle/libs.versions.toml` alle versioni stabili correnti solo se una versione non si risolve o è incompatibile; poi ripeti 2–3.
5. Installa su emulatore/dispositivo e prova i flussi del README.

## Regole
- Dominio (`domain/`) senza dipendenze Android; ogni regola nuova lì ha il suo test.
- Una sola porta per le tratte: `TripRepository`. La UI non chiama Room o Retrofit direttamente.
- Nessuna libreria nuova senza un motivo concreto. Niente Hilt: `AppContainer` basta.
- Testi utente in `res/values/strings.xml` (italiano). Il widget Glance fa eccezione per semplicità.
- Orari dei treni sempre in `RAIL_ZONE` (Europe/Rome).
- Modifiche allo schema Room: aumenta `version`, scrivi la `Migration`, mantieni `app/schemas/`.
- Il server è un progetto separato (`treni-ponte`, Vercel). Contratto in `docs/API.md`: non cambiare i campi esistenti.

## Comandi
```bash
./gradlew testDebugUnitTest
./gradlew lintDebug
./gradlew assembleDebug
./gradlew bundleRelease   # richiede keystore.properties, vedi docs/RELEASE.md
```

## Prossimi passi possibili (non fatti)
- Test strumentali (Room DAO, schermate Compose) in `app/src/androidTest`.
- Baseline Profile per l'avvio.
- Traduzione inglese (`values-en`).
- Monitoraggio errori lato server.
