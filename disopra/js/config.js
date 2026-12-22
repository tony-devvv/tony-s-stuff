// Tutto quello che cambia da un'azienda all'altra sta qui. Il resto del sito legge questi valori.
export const CONFIG = {
  // Finché è true la pagina dichiara di essere una dimostrazione. Mettilo a false quando i dati qui sotto sono i tuoi.
  dimostrazione: true,

  // Recapiti: quelli vuoti non compaiono nella pagina.
  telefono: '',      // es. '800 123 456'
  whatsapp: '',      // solo cifre con prefisso, es. '393331234567'
  ragioneSociale: '', // ragione sociale, sede e partita IVA: obbligatorie sul sito di un'azienda
  privacyUrl: '',    // informativa privacy: serve prima di raccogliere contatti veri

  // Dove arrivano le richieste: un indirizzo che accetta POST in JSON (gestionale, Make, Zapier, funzione serverless).
  // Vuoto = la richiesta NON parte, e la pagina lo dice a chi compila.
  endpoint: '',

  // Fasce in euro [da, a]. a = null vuol dire "in su".
  // Valori di partenza presi dai prezzi pubblicati nel 2026 da due operatori italiani: sostituiscili con i tuoi.
  prezzi: {
    dritta: [3000, 5000],
    curva: [7000, 9500],
    piani: [9500, null],
  },

  // Misure in centimetri: verificale sulla scheda tecnica del modello che vendi.
  misure: { chiuso: 35, aperto: 65, minimaDritta: 70, minimaCurva: 78 },

  // Detrazione IRPEF per anno in cui si paga. Fonte: Agenzia delle Entrate, guida "Ristrutturazioni edilizie", febbraio 2026.
  // casa = chi paga è titolare e la casa è abitazione principale (sua o di un parente stretto); altro = tutti gli altri casi.
  detrazioni: [
    { dal: 2025, al: 2026, casa: 0.5, altro: 0.36, tetto: 96000 },
    { dal: 2027, al: 2027, casa: 0.36, altro: 0.3, tetto: 96000 },
    { dal: 2028, al: 2033, casa: 0.3, altro: 0.3, tetto: 48000 },
  ],
  rate: 10,

  // Avviso sulla norma: sparisce da solo dopo la data. Aggiornalo quando esce la legge di bilancio 2027.
  avvisoNorma: {
    finoAl: '2026-12-31',
    testo: 'La manovra in discussione propone di tenere il 50% anche nel 2027, ma finché non è legge vale il 36%.',
  },
};
