// Tutto quello che cambia da un'azienda all'altra.
export const CONFIG = {
  dimostrazione: true,
  telefono: '', ragioneSociale: '', privacyUrl: '',
  endpoint: '', // dove arrivano le richieste (POST JSON). Vuoto = non parte, e la pagina lo dice.
  // Fasce in euro per finestra in PVC, montata, IVA inclusa al 22%, arrotondate ai 50 € sopra. In casa una parte può scendere al 10%.
  tipi: [
    { id: 'una', nome: 'Un’anta', plurale: 'a un’anta', misura: 'bagno, cucina', prezzo: [750, 1100], inizio: 1 },
    { id: 'due', nome: 'Due ante', plurale: 'a due ante', misura: 'camera, soggiorno', prezzo: [1250, 1850], inizio: 3 },
    { id: 'porta', nome: 'Portafinestra', plurale: 'portefinestre', misura: 'balcone, terrazzo', prezzo: [1850, 2700], inizio: 1 },
  ],
  telaio: { pvc: 1, alluminio: 1.3 },
  vetri: { singolo: 25, doppio: 31, acustico: 40 }, // decibel tipici di laboratorio
  detrazioni: [{ dal: 2025, al: 2026, casa: 0.5, altro: 0.36 }, { dal: 2027, al: 2027, casa: 0.36, altro: 0.3 }, { dal: 2028, al: 2033, casa: 0.3, altro: 0.3 }],
  avvisoNorma: { finoAl: '2026-12-31', testo: 'La Camera ha votato il 50% anche per il 2027. Manca il Senato: finché non è legge vale il 36%.' },
};
