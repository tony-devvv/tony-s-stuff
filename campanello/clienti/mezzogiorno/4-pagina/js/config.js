// Tutto quello che cambia da un'azienda all'altra.
export const CONFIG = {
  dimostrazione: true,
  telefono: '', ragioneSociale: '', privacyUrl: '',
  endpoint: '', // dove arrivano le richieste (POST JSON). Vuoto = non parte, e la pagina lo dice.
  energia: 0.30,        // € per kWh che non compri più. Prudente: la media ARERA 2026 è circa 0,33 con le quote fisse.
  vendita: 0.0475,      // € per kWh venduto. GSE, prezzo minimo garantito 2026.
  resa: { nord: 1150, centro: 1350, sud: 1550 }, // kWh all'anno per ogni kW installato
  uso: { nessuno: [0.25, 0.60], qualcuno: [0.35, 0.65], spesso: [0.45, 0.70] }, // quota di produzione usata in casa [senza, con batteria]
  tettoUso: [0.50, 0.75],  // quota massima dei consumi che si riesce a coprire [senza, con batteria]
  taglia: { min: 3, max: 6 },
  costo: { da: [2000, 1000], a: [3000, 1667] }, // [fisso, per kW]: a 6 kW fa 8.000 – 13.000 €
  batteria: { da: 4000, a: 6000, vita: 12 },    // 10 kWh; oltre "vita" anni diciamo che non conviene
  detrazioni: [{ dal: 2025, al: 2026, casa: 0.5, altro: 0.36 }, { dal: 2027, al: 2027, casa: 0.36, altro: 0.3 }, { dal: 2028, al: 2033, casa: 0.3, altro: 0.3 }],
  avvisoNorma: { finoAl: '2026-12-31', testo: 'La manovra in discussione propone di tenere il 50% anche nel 2027. Finché non è legge vale il 36%.' },
};
