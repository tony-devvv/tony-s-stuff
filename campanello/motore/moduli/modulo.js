// Il modulo di contatto, uguale per tutti: controlla, spedisce, e non finge mai di aver spedito.
import { $, $$, params, evento } from './base.js';
export const telefonoValido = (v) => { const n = v.replace(/[^\d+]/g, '').replace(/^(\+|00)39/, ''); return /^(3\d{8,9}|0\d{5,10}|800\d{6})$/.test(n); };
export const emailValida = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
const REGOLE = {
  nome: (v) => v.trim().length > 1 || 'Scrivi il tuo nome.',
  azienda: (v) => v.trim().length > 1 || 'Scrivi il nome dell’azienda.',
  telefono: (v) => telefonoValido(v) || 'Controlla il numero: cellulare o fisso, con prefisso.',
  email: (v) => emailValida(v) || 'Controlla l’indirizzo email.',
  recapito: (v) => telefonoValido(v) || emailValida(v) || 'Serve un telefono o un’email valida.',
  cap: (v) => /^\d{5}$/.test(v.trim()) || 'Il CAP ha cinque cifre.',
  scelta: (v) => !!v || 'Scegli una voce.',
  consenso: (_, c) => c.checked || 'Senza questo consenso non possiamo ricontattarti.',
};
export function modulo(f, { endpoint, extra = () => ({}), riuscita, prova = 'Questa è una pagina dimostrativa e non è collegata a nessuno. In quella vera arriverebbe questo:' }) {
  const esito = $('[data-esito]'), campi = $$('[data-regola]', f), bottone = $('button[type=submit]', f), nome = bottone.textContent, nato = Date.now();
  campi.forEach((c, i) => {
    const e = document.createElement('p'); e.className = 'errore'; e.id = `err-${c.name || i}`; (c.closest('.campo') || c.parentElement).append(e); c.setAttribute('aria-describedby', e.id);
    if (c.type === 'checkbox' || c.tagName === 'SELECT') { c.addEventListener('change', () => controlla(c)); return; }
    // L'errore sparisce mentre si scrive, e compare un attimo dopo l'uscita: se la pagina si spostasse durante un clic, il clic andrebbe a vuoto.
    c.addEventListener('input', () => { if (c.getAttribute('aria-invalid') === 'true') controlla(c); });
    c.addEventListener('blur', () => setTimeout(() => { if (c.value) controlla(c); }, 200));
  });
  const controlla = (c) => { const r = REGOLE[c.dataset.regola](c.value, c), male = r === true ? '' : r; $('#' + c.getAttribute('aria-describedby')).textContent = male; c.setAttribute('aria-invalid', !!male); return !male; };
  const mostra = (titolo, testo, righe, chiudi) => {
    const h = document.createElement('h3'), p = document.createElement('p'); h.textContent = titolo; p.textContent = testo; esito.replaceChildren(h, p);
    if (righe) { const dl = document.createElement('dl'); for (const [k, v] of righe) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; dl.append(a, b); } esito.append(dl); }
    esito.hidden = false; f.hidden = !!chiudi; esito.focus();
  };
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const male = campi.filter((c) => !controlla(c)); if (male.length) return male[0].focus();
    const dati = Object.fromEntries([...new FormData(f)].filter(([k]) => k !== 'consenso')); Object.assign(dati, extra());
    const righe = Object.entries(dati).filter(([k, v]) => v && k !== 'sito_web').map(([k, v]) => [k.replace(/_/g, ' '), String(v)]);
    if (!endpoint) return mostra('La richiesta non è partita', prova, righe);
    bottone.disabled = true; bottone.textContent = 'Invio in corso';
    try {
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...dati, consenso: true, tempo: Date.now() - nato, campagna: Object.fromEntries([...params].filter(([k]) => /^utm_|^fbclid$/.test(k))) }) });
      const x = await r.json().catch(() => ({}));
      if (r.status === 503 && x.prova) mostra('La richiesta non è partita', x.messaggio, righe);
      else if (!r.ok) throw new Error(r.status);
      else { evento('richiesta_inviata'); mostra(...riuscita, null, true); }
    } catch { mostra('La richiesta non è partita', 'C’è stato un problema di collegamento. Quello che hai scritto è ancora qui: riprova tra poco.'); }
    bottone.disabled = false; bottone.textContent = nome;
  });
}
