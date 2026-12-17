// GET /api/km?da=S05043&a=S05254 -> distanza stimata in km tra due stazioni
// Distanza in linea d'aria x 1,2: stima del percorso sui binari.
import { json } from "../lib/vt.js";
import { stationInfo } from "../lib/stations.js";

export default async function handler(req, res) {
  const da = String(req.query.da ?? "").trim(), a = String(req.query.a ?? "").trim();
  if (!/^S\d+$/.test(da) || !/^S\d+$/.test(a)) return json(res, 400, { errore: "Servono i codici stazione da e a (es. S05043)" });
  try {
    const [p, q] = await Promise.all([stationInfo(da), stationInfo(a)]);
    if (!p || !q) return json(res, 404, { errore: "Coordinate non disponibili" });
    const R = 6371, rad = x => (x * Math.PI) / 180;
    const h = Math.sin(rad(q.lat - p.lat) / 2) ** 2 + Math.cos(rad(p.lat)) * Math.cos(rad(q.lat)) * Math.sin(rad(q.lon - p.lon) / 2) ** 2;
    const aria = 2 * R * Math.asin(Math.sqrt(h));
    return json(res, 200, { km: Math.round(aria * 1.2), lineaAria: Math.round(aria) }, 604800);
  } catch (e) {
    return json(res, 502, { errore: "ViaggiaTreno non risponde", dettaglio: String(e.message ?? e) });
  }
}
