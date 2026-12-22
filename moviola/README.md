# Moviola

Un debugger C++ che viaggia nel tempo, nel browser. Scrivi un programma: Moviola lo compila, lo esegue e registra ogni istante su una pellicola che puoi scorrere avanti e indietro. Tocchi un valore e ti spiega **perché** vale così, risalendo di riga in riga fino all'origine.

Zero dipendenze, zero build, nessun server: compilatore, macchina virtuale e interfaccia sono scritti da zero in JavaScript.

```sh
npm start            # http://localhost:8080
npm test             # suite completa (confronta con g++ se è installato)
npm run fuzz         # 300 programmi C++ casuali contro g++
node test/ui.mjs     # prova l'interfaccia in Chromium (serve Playwright)
```

## Come funziona

```
sorgente → lexer.js → parser.js → compiler.js → vm.js → debug.js → main.js / film.js / stage.js
           token      albero      tipi+bytecode  esegue   spiega     disegna
```

**Viaggio nel tempo.** La VM è deterministica: input, `rand()` e `time()` sono fissati. Non serve quindi salvare ogni istante: bastano dei fotogrammi chiave (al massimo 600, che si diradano da soli) e per arrivare a un passo qualunque si ripristina il precedente e si rivive il breve tratto che manca.

**"Perché?"** È uno *slicing dinamico all'indietro*. Durante l'esecuzione non si registra quali letture hanno prodotto ogni scrittura, sarebbe costoso. Quando chiedi una spiegazione si rivive soltanto l'istruzione coinvolta, annotando le letture.

**Errori di memoria.** Ogni puntatore porta con sé l'identità del blocco a cui appartiene (`blocco · 2³² + indirizzo`). Così la VM riconosce indici fuori dall'array anche attraverso i parametri, puntatori a variabili morte, `delete` doppi, memoria mai liberata, variabili mai inizializzate e overflow: tutte cose che `g++` lascia passare in silenzio.

**Quanto è fedele?** `test/fuzz.js` genera programmi casuali (promozioni, conversioni, segni misti, virgola mobile, `switch`, cicli) e pretende lo stesso output di `g++`, byte per byte.

## Che C++ capisce

Tipi numerici, `bool`, `char`, `string`, `vector`, array anche a più dimensioni, puntatori, riferimenti, `struct`, `enum`, funzioni con overload e parametri predefiniti, ricorsione, `new`/`delete`, `iostream` e `iomanip`, le funzioni comuni di `cmath`, `cctype`, `cstring` e `algorithm`.

Non ancora: classi e metodi, template, lambda, eccezioni, `map`/`set`, file. In questi casi lo dice chiaramente.

Differenze volute: lo stack cresce verso l'alto, `rand()` ha una sua sequenza, e la registrazione si ferma dopo 3 milioni di passi.
