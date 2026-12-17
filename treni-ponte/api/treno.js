// GET /api/treno?numero=9512            -> stato del treno di oggi
// GET /api/treno?numero=9512&stazione=BOLOGNA -> evidenzia la fermata indicata
import { vt, json, toTime } from "../lib/vt.js";

export default async function handler(req, res) {
  const numero = String(req.query.numero ?? "").replace(/\D/g, "");
  if (!numero) return json(res, 400, { errore: "Manca il parametro numero" });

  try {
    // 1. Trova stazione di origine e data di partenza del treno
    const righe = (await vt(`cercaNumeroTrenoTrenoAutocomplete/${numero}`, "text")).trim().split("\n").filter(Boolean);
    if (!righe.length) return json(res, 404, { errore: "Treno non trovato" });
    // formato riga: "9512 - MILANO CENTRALE - 17/12/26|9512-S01700-1797462000000"
    const [, codice] = righe[0].split("|");
    const [, origineId, dataMs] = (codice ?? "").split("-");
    if (!origineId) return json(res, 502, { errore: "Risposta di ViaggiaTreno non riconosciuta" });

    // 2. Andamento del treno
    const t = await vt(`andamentoTreno/${origineId}/${numero}/${dataMs ?? Date.now()}`, "json");
    if (!t || typeof t !== "object") return json(res, 404, { errore: "Nessun dato per oggi" });

    const cerca = String(req.query.stazione ?? "").trim().toUpperCase();
    const fermate = (t.fermate ?? []).map(f => ({
      stazione: f.stazione,
      id: f.id,
      arrivoProgrammato: toTime(f.arrivo_teorico ?? (f.tipoFermata !== "P" ? f.programmata : null)),
      partenzaProgrammata: toTime(f.partenza_teorica ?? (f.tipoFermata !== "A" ? f.programmata : null)),
      arrivoReale: toTime(f.arrivoReale),
      partenzaReale: toTime(f.partenzaReale),
      ritardo: f.ritardo ?? 0,
      binario: f.binarioEffettivoPartenzaDescrizione ?? f.binarioProgrammatoPartenzaDescrizione
        ?? f.binarioEffettivoArrivoDescrizione ?? f.binarioProgrammatoArrivoDescrizione ?? null,
    }));
    const fermata = cerca ? fermate.find(f => String(f.stazione).toUpperCase().includes(cerca)) ?? null : null;

    return json(res, 200, {
      numero: t.numeroTreno ?? Number(numero),
      categoria: t.categoriaDescrizione?.trim() || t.categoria || String(t.compNumeroTreno ?? "").trim().match(/^[A-Za-z]+/)?.[0] || null,
      origine: t.origine,
      destinazione: t.destinazione,
      partenza: toTime(t.orarioPartenza),
      arrivo: toTime(t.orarioArrivo),
      ritardo: t.ritardo ?? 0,
      nonPartito: !!t.nonPartito,
      arrivato: !!t.arrivato,
      soppresso: (t.provvedimento ?? 0) === 1,
      ultimoRilevamento: t.stazioneUltimoRilevamento && t.stazioneUltimoRilevamento !== "--"
        ? { stazione: t.stazioneUltimoRilevamento, ora: toTime(t.oraUltimoRilevamento) } : null,
      fermata,
      fermate,
      aggiornato: new Date().toISOString(),
    }, 30);
  } catch (e) {
    return json(res, 502, { errore: "ViaggiaTreno non risponde", dettaglio: String(e.message ?? e) });
  }
}
