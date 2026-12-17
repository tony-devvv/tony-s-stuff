// GET /api/stazione?nome=BOLOGNA -> elenco stazioni con il loro codice (es. S05043)
import { vt, json } from "../lib/vt.js";

export default async function handler(req, res) {
  const nome = String(req.query.nome ?? "").trim();
  if (nome.length < 2) return json(res, 400, { errore: "Scrivi almeno 2 lettere in nome" });
  try {
    const testo = await vt(`autocompletaStazione/${encodeURIComponent(nome.toUpperCase())}`, "text");
    const stazioni = testo.trim().split("\n").filter(Boolean).map(r => {
      const [nomeStazione, id] = r.split("|");
      return { nome: nomeStazione?.trim(), id: id?.trim() };
    });
    return json(res, 200, { stazioni }, 86400);
  } catch (e) {
    return json(res, 502, { errore: "ViaggiaTreno non risponde", dettaglio: String(e.message ?? e) });
  }
}
