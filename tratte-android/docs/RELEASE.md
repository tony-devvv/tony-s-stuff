# Pubblicazione sul Play Store

## 1. Prima di tutto
- [ ] **Package name definitivo.** `it.tratte` è un segnaposto: il nome deve essere unico sul Play Store e non si cambia dopo la prima pubblicazione. Se hai un dominio usa quello rovesciato (es. `dev.tuonome.tratte`). Cambialo in `app/build.gradle.kts` (`namespace`, `applicationId`) e sposta i pacchetti.
- [ ] **Nome dell'app.** Verifica che "Tratte" sia libero sul Play Store e non confondibile con marchi esistenti. Non usare "Trenitalia", "Frecciarossa", "Italo" o loghi FS nel nome, nell'icona o negli screenshot.
- [ ] **Termini di ViaggiaTreno.** Le interfacce usate non sono documentate né concesse ufficialmente. Per un'app pubblica valuta di contattare il Gruppo FS o di prevedere una fonte alternativa; dichiara sempre la fonte (già presente in Impostazioni e nella scheda).

## 2. Firma
```bash
keytool -genkeypair -v -keystore tratte-release.jks -alias tratte -keyalg RSA -keysize 4096 -validity 10000
```
Crea `keystore.properties` nella radice (è in `.gitignore`, non va mai committato):
```
storeFile=tratte-release.jks
storePassword=...
keyAlias=tratte
keyPassword=...
```
Attiva **Play App Signing** in Play Console: la chiave sopra diventa la *upload key*. Conserva il file `.jks` e le password in un posto sicuro e con backup.

## 3. Build
```bash
./gradlew clean testDebugUnitTest bundleRelease
```
Output: `app/build/outputs/bundle/release/app-release.aab`. Prima di caricare, installa una build release su un telefono vero e prova: inserimento con solo numero, partenze, notifiche (Android 13+ chiede il permesso), widget, riconoscimento stazioni.

## 4. Play Console
1. Account sviluppatore (verifica identità; per account personali nuovi Google richiede un **test chiuso con almeno 12 tester per 14 giorni** prima della produzione — controlla i requisiti attuali in Play Console).
2. Crea l'app, carica l'AAB in *Test interno*, poi *Test chiuso*.
3. **Scheda dello store**: testi in `docs/STORE_LISTING.md`, icona 512×512, grafica in evidenza 1024×500, almeno 2 screenshot telefono.
4. **Contenuti dell'app**:
   - Informativa privacy: `https://treni-ponte.vercel.app/privacy`
   - Sicurezza dei dati: nessun dato raccolto né condiviso (i dati restano sul dispositivo; le richieste al server non contengono dati personali). Posizione: trattata solo sul dispositivo.
   - **Autorizzazioni di accesso alla posizione in background**: dichiarazione obbligatoria. Spiega la funzione ("proporre di registrare il viaggio quando l'utente è in una delle sue stazioni, anche ad app chiusa"), allega un video breve che mostra l'attivazione dall'app, la spiegazione prima della richiesta e la notifica in stazione. Se la dichiarazione viene respinta, pubblica senza la funzione: rimuovi `ACCESS_BACKGROUND_LOCATION` dal manifest e il toggle in Impostazioni.
   - Classificazione contenuti, pubblico di destinazione (18+ non necessario; nessun contenuto per bambini), annunci: no.
5. Paesi: Italia. Prezzo: gratuita.

## 5. Dopo il lancio
- Monitora *Android vitals* (crash, ANR) e gli errori 502 del server su Vercel.
- Ogni aggiornamento: `versionCode` +1, `versionName` semantico, note di rilascio.
- Modifiche al database: nuova `Migration` Room + test.
