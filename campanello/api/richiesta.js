// Riceve le richieste dal sito. Finché RICHIESTE_ATTIVE non è "1" risponde che non salva niente, e la pagina lo dice.
import { randomUUID } from 'node:crypto';
const risposta = (dati, status = 200) => new Response(JSON.stringify(dati), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const CAMPI = { azienda: 120, settore: 60, link: 300, domanda: 600, prezzo: 120, nome: 80, recapito: 120 };
export async function POST(req) {
  const origine = req.headers.get('origin'); if (origine && new URL(origine).host !== req.headers.get('host')) return risposta({ errore: 'origine' }, 403);
  const testo = await req.text(); if (testo.length > 8000) return risposta({ errore: 'troppo lungo' }, 413);
  let x; try { x = JSON.parse(testo); } catch { return risposta({ errore: 'formato' }, 400); }
  if (!x || typeof x !== 'object') return risposta({ errore: 'formato' }, 400);
  // Trappola per i robot: campo invisibile compilato o modulo inviato in meno di tre secondi. Rispondiamo ok e buttiamo via.
  if (x.sito_web || !(x.tempo > 3000)) return risposta({ ok: true });
  const d = {}; for (const [k, max] of Object.entries(CAMPI)) d[k] = typeof x[k] === 'string' ? x[k].trim().slice(0, max) : '';
  if (d.azienda.length < 2 || d.nome.length < 2 || d.recapito.length < 6 || x.consenso !== true) return risposta({ errore: 'campi' }, 422);
  if (process.env.RICHIESTE_ATTIVE !== '1' || !process.env.BLOB_READ_WRITE_TOKEN) return risposta({ prova: true, messaggio: 'Il sito è ancora in anteprima e non salva i dati. Quando sarà attivo arriverebbe questo:' }, 503);
  const id = new Date().toISOString().slice(0, 10) + '-' + randomUUID().slice(0, 8);
  const campagna = Object.fromEntries(Object.entries(x.campagna || {}).filter(([k, v]) => /^utm_[a-z]+$|^fbclid$/.test(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 200)]));
  const { put } = await import('@vercel/blob');
  await put(`richieste/${id}.json`, JSON.stringify({ id, ricevuta: new Date().toISOString(), ...d, campagna }), { access: 'private', contentType: 'application/json', addRandomSuffix: false });
  // Avviso facoltativo (Make, Zapier, Slack): solo che c'è una richiesta, senza dati personali.
  if (process.env.AVVISO_URL) await fetch(process.env.AVVISO_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Hanno suonato: ${d.settore || 'nuova richiesta'} (${id})` }) }).catch(() => {});
  return risposta({ ok: true, id });
}
