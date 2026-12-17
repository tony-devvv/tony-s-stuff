// GET /api/partenze?stazione=BOLOGNA -> prossimi treni in partenza da quella stazione
import { vt, json, toTime } from "../lib/vt.js";

export default async function handler(req, res) {
  const nome = String(req.query.stazione ?? "").trim();
  if (nome.length < 2) return json(res, 400, { errore: "Scrivi almeno 2 lettere in stazione" });
  try {
    const righe = (await vt(`autocompletaStazione/${encodeURIComponent(nome.toUpperCase())}`, "text")).trim().split("\n").filter(Boolean);
    if (!righe.length) return json(res, 404, { errore: "Stazione non trovata" });
    const [stazione, id] = righe[0].split("|").map(s => s.trim());
    const quando = encodeURIComponent(new Date().toString().replace(/\s*\(.*\)$/, ""));
    const lista = (await vt(`partenze/${id}/${quando}`, "json")) ?? [];
    const treni = (Array.isArray(lista) ? lista : []).slice(0, 15).map(t => ({
      numero: t.numeroTreno,
      categoria: (t.categoriaDescrizione ?? "").trim() || String(t.compNumeroTreno ?? "").trim().match(/^[A-Za-z]+/)?.[0] || null,
      destinazione: t.destinazione,
      ora: t.compOrarioPartenza || toTime(t.orarioPartenza),
      ritardo: t.ritardo ?? 0,
      binario: (t.binarioEffettivoPartenzaDescrizione ?? t.binarioProgrammatoPartenzaDescrizione ?? "").trim() || null,
      soppresso: (t.provvedimento ?? 0) === 1,
    }));
    return json(res, 200, { stazione, id, treni, aggiornato: new Date().toISOString() }, 60);
  } catch (e) {
    return json(res, 502, { errore: "ViaggiaTreno non risponde", dettaglio: String(e.message ?? e) });
  }
}
