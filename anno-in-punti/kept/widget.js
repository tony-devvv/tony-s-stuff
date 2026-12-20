// Anno in punti: the days left in the year as dot-matrix digits, the share of the year as a bar of dots, the year as one dot a day, today in red.
const M = Modifier, P = ColorProvider, { Normal, SemiBold } = FontWeight;
const K = { ground: P("#F4F4F4", "#000000"), ink: P("#111111", "#FFFFFF"), soft: P("#555555", "#A6A6A6"), dim: P("#D6D6D6", "#2A2A2A"), red: P("#D71921", "#FF3B30") };
// A 5 x 7 dot font for digits.
const FONT = ["01110 10001 10011 10101 11001 10001 01110", "00100 01100 00100 00100 00100 00100 01110", "01110 10001 00001 00010 00100 01000 11111", "11111 00010 00100 00010 00001 10001 01110", "00010 00110 01010 10010 11111 00010 00010",
  "11111 10000 11110 00001 00001 10001 01110", "00110 01000 10000 11110 10001 10001 01110", "11111 00001 00010 00100 01000 01000 01000", "01110 10001 10001 01110 10001 10001 01110", "01110 10001 10001 01111 00001 00010 01100"].map(g => g.split(" "));

// DATES AND COUNTS, from start.js, as they are
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));
// SYSTEM, from parts.js
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// Dot-matrix digits: lit dots in the ink, the rest of the matrix dim. p: the pitch of a dot.
const digits = (text, p, says) => { const t = String(text), cols = t.length * 6 - 1, data = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < cols; c++) data.push(c % 6 === 5 ? 0 : +FONT[+t[Math.floor(c / 6)]][r][c % 6]);
  return Dots(M.size(cols * p, 7 * p).semantics({ contentDescription: says }), { data, columns: cols, gap: 0.22, shape: "circle", color: K.ink, empty: K.dim }); };
const pitchFor = (text, w, h, most) => Math.max(3, Math.min(most, w / (String(text).length * 6 - 1), h / 7));
// The bar: columns of 3 dots, each column an equal share of the year, the one we are in now in red.
const barN = w => Math.max(10, Math.min(40, Math.round(w / 11))), barP = w => Math.min(w / barN(w), 12);
const bar = (w, done, total, says) => { const n = barN(w), p = barP(w), lit = Math.min(n, Math.floor(done / total * n)), data = [];
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) data.push(i < lit ? 1 : i === lit ? K.red : 0);
  return Dots(M.size(n * p, 3 * p).semantics({ contentDescription: says }), { data, rows: 3, gap: 0.3, shape: "circle", color: K.ink, empty: K.dim }); };
// The year, one dot a day: gone in the ink, today in red, to come dim. Columns that give the largest dots in the room.
const field = (rw, rh, doy, total, says) => { let c = 7, p = 0;
  for (let k = 7; k <= total; k++) { const q = Math.min(rw / k, rh / Math.ceil(total / k), 22); if (q >= p) [c, p] = [k, q]; }
  return Dots(M.size(c * p, Math.ceil(total / c) * p).semantics({ contentDescription: says }), { data: Array.from({ length: total }, (_, i) => (i < doy - 1 ? 1 : i === doy - 1 ? K.red : 0)), columns: c, gap: 0.3, shape: "circle", color: K.ink, empty: K.dim }); };
// This month as one row of dots.
const month = (w, n, today) => { const p = Math.min(w / n, 14); return Dots(M.size(n * p, p), { data: Array.from({ length: n }, (_, i) => (i < today - 1 ? 1 : i === today - 1 ? K.red : 0)), columns: n, gap: 0.3, shape: "circle", color: K.ink, empty: K.dim }); };

widget = {
  initialState: {}, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), iw = W - 2 * E, ih = H - 2 * E, fs = Math.min(ctx.fontScale, 1.3);
    const today = dayOf(ctx.now, ctx.timeZone), { year, month: mo, n: dn } = partsOf(today), doy = dayOfYear(today), total = dayAt(year + 1, 1, 1) - dayAt(year, 1, 1), left = total - doy, pct = share(doy, total), wk = weekNumber(today);
    const unit = left === 1 ? "giorno" : "giorni", label = "Fine " + year, says = left === 0 ? "Ultimo giorno del " + year : left + " " + unit + " alla fine del " + year;
    const meta = left === 0 ? "ultimo giorno" : unit + " · " + pct + "%", barSays = pct + "% del " + year + " passato", fieldSays = "Giorno " + doy + " di " + total;
    const root = content => Surface({ color: K.ground, contentColor: K.ink }, content);
    const head = (w, heroH, most) => Column(M, say(label, 15, SemiBold, K.ink), Spacer(M.height(6)), digits(left, pitchFor(left, w, heroH, most), says), Spacer(M.height(8)), say(meta, 13, Normal, K.soft));
    const barH = w => barP(w) * 3;
    const textH = (18 + 15) * fs + 14;

    if (f === "wide") {
      if (H < 160) {
        const p = pitchFor(left, iw * 0.4, ih, 9);
        return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(16) },
          digits(left, p, says), Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(8) }, say(meta, 13, Normal, K.soft), bar(iw - (String(left).length * 6 - 1) * p - 16, doy, total, barSays))));
      }
      const lw = Math.min(Math.round(iw * 0.48), 200), rw = iw - lw - 20;
      return root(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(20) },
        Column(M.width(lw).fillMaxHeight(), head(lw, Math.min(ih - textH - barH(lw) - 12, 70), 10), Spacer(M.weight(1)), bar(lw, doy, total, barSays)),
        Column(M.weight(1).fillMaxHeight(), say("sett. " + wk, 15, SemiBold, K.ink), Spacer(M.height(4)), say("giorno " + doy, 13, Normal, K.soft), Spacer(M.height(10)),
          Box(M.weight(1).fillMaxWidth(), { contentAlignment: Alignment.BottomStart }, field(rw, ih - 50 * fs, doy, total, fieldSays)))));
    }
    if (f === "small") {
      return root(Column(M.fillMaxSize().padding(E), head(iw, Math.min(ih - textH - barH(iw) - 12, 63), 9), Spacer(M.weight(1)), bar(iw, doy, total, barSays)));
    }
    // tall and large: the head, the bar, then the year as one dot a day; from 480 high this month as a row of its own.
    const big = f === "large", xl = big, heroH = big ? (H >= 480 ? 84 : 56) : 56, mn = daysInMonth(year, mo);
    const side = big ? Column(M, { horizontalAlignment: Alignment.End, verticalArrangement: Arrangement.spacedBy(6) }, say("sett. " + wk, 15, SemiBold, K.ink), say("giorno " + doy, 15, Normal, K.soft)) : null;
    const monthBlock = xl ? Column(M.fillMaxWidth().padding({ top: 16 }), { verticalArrangement: Arrangement.spacedBy(8) },
      Row(M.fillMaxWidth(), say(sayDay(today, "it-IT", { month: "long" }).replace(/^./, c => c.toUpperCase()), 15, SemiBold, K.ink, M.weight(1)), say(dn + " di " + mn, 15, Normal, K.soft)), month(iw, mn, dn)) : null;
    const week = big ? null : Row(M.fillMaxWidth().padding({ bottom: 10 }), { verticalAlignment: Alignment.Bottom }, say("sett. " + wk, 15, SemiBold, K.ink, M.weight(1)), iw >= 150 * fs ? say("giorno " + doy, 13, Normal, K.soft) : null);
    const fh = ih - textH - heroH - 16 - barH(iw) - 16 - (big ? 0 : 28 * fs) - (xl ? 16 + 8 + 18 * fs + Math.min(iw / mn, 14) : 0);
    return root(Column(M.fillMaxSize().padding(E),
      Row(M.fillMaxWidth(), head(big ? iw - 110 : iw, heroH, 12), Spacer(M.weight(1)), side),
      Spacer(M.height(16)), bar(iw, doy, total, barSays), Spacer(M.height(16)), week,
      Box(M.weight(1).fillMaxWidth(), { contentAlignment: Alignment.TopStart }, fh >= 44 ? field(iw, fh, doy, total, fieldSays) : null),
      monthBlock));
  },
};
