/** Frasi che potrebbero stare sul sito di chiunque. Ogni riga: cosa cercare, perché no. */
export const VIETATE = [
  [/\ba 360\s?(°|gradi)/i, 'non dice niente'], [/\bsu misura per (te|voi|ogni esigenza)/i, 'non dice niente'], [/\bsoluzion[ei] (innovativ|complet|personalizzat|ideal)/i, 'non dice niente'],
  [/\b(all.avanguardia|di ultima generazione|cutting.edge)\b/i, 'superlativo senza prova'], [/\bleader (di|nel|del|in)\b/i, 'superlativo senza prova'], [/\b(il|la|i|le) miglior[ei]? (azienda|soluzione|scelta|prezz|servizi)/i, 'superlativo senza prova'],
  [/\brivoluzion/i, 'gonfiato'], [/\btrasform(a|iamo|are) (il|la|i|le|in|ogni)\b/i, 'gonfiato'], [/\b(sblocca|potenzia|eleva|massimizza) (il|la|i|le|l.)/i, 'traduzione dall’inglese'],
  [/\bqualità e (professionalità|esperienza|affidabilità)/i, 'lo dicono tutti'], [/\bprofessionalità e /i, 'lo dicono tutti'], [/\bnel mondo di oggi\b|\bnell.era digitale\b/i, 'riempitivo'],
  [/\bnon (è |si tratta )?(solo|soltanto|semplicemente) .{3,60}(ma|è) (anche|molto)/i, 'formula da generatore'], [/\bche tu sia .{2,60} o /i, 'formula da generatore'], [/\bscopri di più(?!\p{L})|\bclicca qui\b/iu, 'il bottone deve dire che cosa succede'],
  [/\b(100%|soddisfatti o rimborsati|risultat[oi] garantit[oi]|garantiamo (il|la|i) )/i, 'promessa da provare'], [/\bbolletta zero\b(?!»)/i, 'falso nella maggior parte dei casi'],
  [/\bultim[ie] (posti|giorni|pezzi)\b|\boffre?ta limitata\b/i, 'urgenza finta'], [/—/, 'lineetta lunga'], [/[\u{1F300}-\u{1FAFF}\u2705\u2728]/u, 'emoji'], [/\b(senza soluzione di continuità|esperienza unica|a portata di clic|fai la differenza)\b/i, 'frase fatta'],
  [/\bpartner (ideale|perfetto|di fiducia|affidabile)\b/i, 'lo dicono tutti'], [/\bcontatta(ci|temi)? (subito |ora )?per un preventivo\b/i, 'non dice che cosa succede dopo'], [/\bpreventivo gratuito\b/i, 'è gratis per tutti: di’ in quanto tempo arriva'],
];
