// GET /api/stazione-info?id=S05043 -> { id, nome, lat, lon }
import { json } from "../lib/vt.js";
import { stationInfo } from "../lib/stations.js";

export default async function handler(req, res) {
  const id = String(req.query.id ?? "").trim();
  if (!/^S\d+$/.test(id)) return json(res, 400, { errore: "Serve il codice stazione id (es. S05043)" });
  try {
    const info = await stationInfo(id);
    if (!info) return json(res, 404, { errore: "Coordinate non disponibili" });
    return json(res, 200, info, 604800);
  } catch (e) {
    return json(res, 502, { errore: "ViaggiaTreno non risponde", dettaglio: String(e.message ?? e) });
  }
}
