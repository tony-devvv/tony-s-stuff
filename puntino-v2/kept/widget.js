// Puntino: a dot-matrix blob that trains kickboxing on a bag. Combo of the day by Punch and Kick, feed, play, pet, real trainings, belts.
const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: P("#F2F2F2", "#000000"), ink: P("#111111", "#FFFFFF"), soft: P("#555555", "#A6A6A6"), dim: P("#D2D2D2", "#2A2A2A"), red: P("#D71921", "#FF3B30"), onInk: P("#FFFFFF", "#000000"), line: P("#8A8A8A", "#6A6A6A") };
const BELTS = [["bianca", 0, "#FFFFFF"], ["gialla", 100, "#F5C518"], ["arancione", 250, "#FF8A00"], ["verde", 450, "#2EAD4B"], ["blu", 700, "#2F6BFF"], ["marrone", 1000, "#8B5A2B"], ["nera", 1400, "#111111"]];
const MOVES = [["Jab", "P"], ["Diretto", "P"], ["Gancio", "P"], ["Montante", "P"], ["Low kick", "C"], ["Middle", "C"], ["Circolare", "C"]];
const FOOD_H = 4 * 3600000, FUN_H = 6 * 3600000, COLS = 26, ROWS = 16;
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
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
// SYSTEM, from parts.js
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const band = (m, ...parts) => Canvas(m.clip(RectangleShape), { autoMirror: true }, d => paint(d, parts));
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });
const GLYPHS = { meal: "M4 3L4 7C4 8.4 5.1 9.4 6.5 9.4C7.9 9.4 9 8.4 9 7L9 3M6.5 3L6.5 17M15.6 17L15.6 3C13.2 4.4 12 7.4 12 12L15.6 12", ball: "M17.2 10A7.2 7.2 0 1 1 2.8 10A7.2 7.2 0 1 1 17.2 10ZM4.6 5.2C7.2 7.8 7.2 12.2 4.6 14.8M15.4 5.2C12.8 7.8 12.8 12.2 15.4 14.8" };
const glyph = (name, s, color, filled = false, modifier = M) => Canvas(modifier.size(s), { viewport: [20, 20] }, d => { const path = Path(GLYPHS[name]); if (filled) d.drawPath({ path, color }); d.drawPath({ path, color, ...line(s / 13) }); });
const hourOf = ctx => Number(new Intl.DateTimeFormat("en-US", { timeZone: ctx.timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date(ctx.now)));
// The floor: a row of dots along the whole foot.
const floorDots = W => band(M.fillMaxWidth().height(10), Array.from({ length: Math.ceil(W / 9) }, (_, i) => oval(i * 9 + 2, 2, 5, 5, K.line)));

// The game.
const lvl = (v, at, now, rate) => Math.max(0, Math.min(4, v - (now - (at || now)) / rate));
const stageOf = (s, now) => { if (!s.born) return "egg"; const age = (now - s.born) / DAY; return age < 5 ? "cub" : age < 12 ? "teen" : "adult"; };
const beltOf = xp => { let i = 0; while (i < BELTS.length - 1 && xp >= BELTS[i + 1][1]) i++; return i; };
const comboOf = (day, stage) => { const len = { cub: 3, teen: 4, adult: 5 }[stage] ?? 3; let r = (day * 48271) % 2147483647 || 1; const next = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const out = Array.from({ length: len }, () => MOVES[Math.floor(next() * MOVES.length)]); if (out.every(m => m[1] === out[0][1])) out[len - 1] = MOVES.find(m => m[1] !== out[0][1]); return out; };
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const log = ctx => { const s = ctx.state, t = todayOf(ctx); for (const k of Object.keys(s.days)) if (+k < t - 60) delete s.days[k]; return (s.days[t] ??= { h: 0, c: 0, t: 0, f: 0, p: 0 }); };
const note = (ctx, words, pose = "") => { ctx.state.say = words; ctx.state.pose = pose; ctx.state.sayAt = ctx.now; };
const warm = ctx => { const s = ctx.state; if (s.born) return false; s.warm++; log(ctx);
  if (s.warm >= 3) { s.born = ctx.now; s.food = 3; s.foodAt = ctx.now; s.fun = 3; s.funAt = ctx.now; note(ctx, "È nato!"); } else note(ctx, "Si muove"); return true; };
const setFood = (ctx, v) => { ctx.state.food = Math.max(0, Math.min(4, v)); ctx.state.foodAt = ctx.now; };
const setFun = (ctx, v) => { ctx.state.fun = Math.max(0, Math.min(4, v)); ctx.state.funAt = ctx.now; };
const foodOf = ctx => lvl(ctx.state.food, ctx.state.foodAt, ctx.now, FOOD_H), funOf = ctx => lvl(ctx.state.fun, ctx.state.funAt, ctx.now, FUN_H);
const feed = ctx => { const f = foodOf(ctx); log(ctx).f++; if (f > 3.5) return note(ctx, "Sono pieno"); setFood(ctx, f + 1.5); note(ctx, "Gnam!"); };
const play = ctx => { const f = foodOf(ctx); log(ctx).p++; setFun(ctx, funOf(ctx) + 1.5); setFood(ctx, f - 0.3); note(ctx, "Che bello!"); };
const pet = ctx => { setFun(ctx, funOf(ctx) + 0.5); ctx.state.petAt = ctx.now; note(ctx, "Coccole!"); };

// THE SPRITES, 26 x 16 dots. Body rows by stage: [top row, widths], centered on x 7.5; then the face and the feet.
const BODY = { egg: [8, [3, 5, 7, 7, 7, 7, 5]], cub: [8, [4, 6, 8, 8, 8, 6]], teen: [6, [4, 8, 10, 10, 10, 10, 10, 8]], adult: [4, [4, 8, 10, 12, 12, 12, 12, 12, 10, 8]] };
const FACE = { cub: { ex: [7, 10], er: [9], m: 11, belt: 13, feet: [[5, 6], [9, 10]] }, teen: { ex: [8, 11], er: [8], m: 10, belt: 12, feet: [[5, 6], [9, 10]] }, adult: { ex: [8, 11], er: [7, 8], m: 10, belt: 12, band: 5, feet: [[4, 5], [10, 11]] } };
const HEART = [".R.R.", "RRRRR", ".RRR.", "..R.."], ZED = ["RRR", ".R.", "RRR"];
const sceneData = st => { const g = Array(COLS * ROWS).fill(0), set = (x, y, v) => { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) g[y * COLS + x] = v; }, get = (x, y) => g[y * COLS + x];
  const stamp = (rows, x0, y0) => rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "R") set(x0 + x, y0 + y, K.red); }));
  const hit = st.pose === "P" || st.pose === "C", sw = hit ? 1 : 0;
  // The bag: a chain, a round-cornered bag with 2 bands. A hit swings it away by 1 dot, with red sparks at the contact.
  set(21, 0, 1); set(21, 1, 1); set(21 + sw, 2, 1);
  for (let y = 3; y <= 13; y++) { const edgeRow = y === 3 || y === 13; for (let x = edgeRow ? 20 : 19; x <= (edgeRow ? 22 : 23); x++) set(x + sw, y, y === 5 || y === 11 ? 0 : 1); }
  const [top, widths] = BODY[st.stage], left = w => Math.ceil(7.5 - w / 2), right = y => { const w = widths[y - top]; return w ? left(w) + w - 1 : 13; };
  widths.forEach((w, i) => { for (let x = left(w); x < left(w) + w; x++) set(x, top + i, 1); });
  if (st.stage === "egg") { const cracks = [st.warm >= 1 && [[6, 10], [7, 11], [8, 10]], st.warm >= 2 && [[9, 11], [5, 11], [10, 10]]].filter(Boolean).flat(); cracks.forEach(([x, y]) => set(x, y, 0)); if (st.fresh) { set(3, 8, K.red); set(12, 8, K.red); set(2, 10, K.red); set(13, 10, K.red); } return g; }
  const F = FACE[st.stage], [e1, e2] = F.ex, m = F.m, hole = cells => cells.forEach(([x, y]) => set(x, y, 0));
  F.feet.forEach((xs, i) => { if (!(st.pose === "C" && i === 1)) xs.forEach(x => set(x, 14, 1)); });
  if (F.band) for (let x = 0; x < 16; x++) if (get(x, F.band) === 1) set(x, F.band, K.red);
  for (let x = 0; x < 16; x++) if (get(x, F.belt) === 1) set(x, F.belt, 0);   // the belt: a band through the body
  if (st.mood === "sleep") { const r = F.er[F.er.length - 1]; hole([[e1 - 1, r], [e1, r], [e2, r], [e2 + 1, r], [e1 + 1, m + 1], [e2 - 1, m + 1]]); stamp(ZED, 12, Math.max(0, top - 4)); return g; }
  hole((st.mood === "sad" ? F.er.slice(-1) : F.er).flatMap(r => [[e1, r], [e2, r]]));
  hole({ sad: [[e1 + 1, m], [e2 - 1, m], [e1, m + 1], [e2, m + 1]], calm: [[e1 + 1, m + 1], [e2 - 1, m + 1]] }[st.mood] ?? [[e1, m], [e2, m], [e1 + 1, m + 1], [e2 - 1, m + 1]]);
  if (st.mood === "joy") { set(e1 - 1, m, K.red); set(e2 + 1, m, K.red); }
  if (st.pet) stamp(HEART, 5, Math.max(0, top - 5));
  const g0 = F.er[0] + 1, glove = (x, y) => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].forEach(([a, b]) => set(a, b, K.red));
  if (st.pose === "P") { for (let x = right(g0 + 1) + 1; x <= 16; x++) set(x, g0 + 1, 1); glove(17, g0); set(19, g0 - 1, K.red); set(19, g0 + 2, K.red); }
  else glove(right(g0) + 1, g0);
  if (st.pose === "C") { for (let x = right(12) + 1; x <= 16; x++) set(x, 12, 1); glove(17, 11); set(19, 10, K.red); set(19, 13, K.red); }
  return g; };
const scene = (st, w, h, says, tap = true) => { const p = Math.max(2, Math.min(w / COLS, h / ROWS)), m = M.size(COLS * p, ROWS * p).semantics({ contentDescription: says });
  return Dots(tap ? m.clickable(action("care")) : m, { data: sceneData(st), columns: COLS, gap: 0.2, shape: "circle", color: K.ink, empty: K.dim }); };

widget = {
  initialState: { warm: 0, born: 0, food: 3, foodAt: 0, fun: 3, funAt: 0, xp: 0, step: 0, stepDay: 0, days: {}, say: "", sayAt: 0, pose: "", petAt: 0 }, refreshMinutes: 120,
  leftOut: { small: ["play", "trained", "care"] },
  timeline(ctx) { const s = ctx.state, d = new Date(ctx.now), at = (n, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, h).getTime() + 1000, out = [s.sayAt + 61000, at(0, 7), at(0, 23), at(1, 0), at(1, 7), at(1, 23), at(2, 0)];
    if (s.born) { out.push(s.born + 5 * DAY + 1000, s.born + 12 * DAY + 1000); for (const k of [0, 1, 2, 3]) out.push((s.foodAt || ctx.now) + (s.food - k) * FOOD_H + 1000, (s.funAt || ctx.now) + (s.fun - k) * FUN_H + 1000); }
    return [...new Set(out)].filter(t => t > ctx.now && t < ctx.now + 3 * DAY).sort((a, b) => a - b).map(t => ({ at: t, state: {} })); },
  actions: {
    hit(ctx, a) { if (warm(ctx)) return; const s = ctx.state, t = todayOf(ctx), day = log(ctx), combo = comboOf(t, stageOf(s, ctx.now)), k = a?.k === "C" ? "C" : "P", f = foodOf(ctx);
      if (f < 0.5) return note(ctx, "Ho fame!");
      day.h++; setFood(ctx, f - 0.05); setFun(ctx, funOf(ctx) + 0.15);
      if (s.stepDay !== t) { s.stepDay = t; s.step = 0; }
      if (day.c) { if (day.h <= 40) s.xp += 1; return note(ctx, k === "P" ? "Bel pugno!" : "Bel calcio!", k); }
      if (combo[s.step][1] === k) { s.xp += 2; s.step++; if (s.step >= combo.length) { day.c = 1; s.xp += 30; s.step = 0; return note(ctx, "Combo!", k); } return note(ctx, combo[s.step - 1][0] + "!", k); }
      s.step = combo[0][1] === k ? 1 : 0; note(ctx, "Da capo", k); },
    feed(ctx) { if (!warm(ctx)) feed(ctx); },
    play(ctx) { if (!warm(ctx)) play(ctx); },
    care(ctx) { if (warm(ctx)) return; if (foodOf(ctx) < 2) return feed(ctx); if (funOf(ctx) < 2) return play(ctx); pet(ctx); },
    trained(ctx) { const s = ctx.state, day = log(ctx); if (day.t) { day.t = 0; s.xp = Math.max(0, s.xp - 60); return note(ctx, "Annullato"); } day.t = 1; s.xp += 60; if (!s.born) { s.warm = 2; warm(ctx); } note(ctx, "Grande!"); },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), iw = W - 2 * E, ih = H - 2 * E, fs = Math.min(ctx.fontScale, 1.3), s = ctx.state, t = todayOf(ctx), now = ctx.now;
    const stage = stageOf(s, now), egg = stage === "egg", food = foodOf(ctx), fun = funOf(ctx), hr = hourOf(ctx), night = hr >= 23 || hr < 7, fresh = s.say && now - s.sayAt < 60000, hungry = !egg && food < 1;
    const bi = beltOf(s.xp), [bName, , bColor] = BELTS[bi], nextXp = BELTS[bi + 1]?.[1], day = s.days[t] ?? { h: 0, c: 0, t: 0 }, combo = egg ? [] : comboOf(t, stage), step = s.stepDay === t ? s.step : 0;
    const state = egg ? "" : night ? "sleep" : food < 1 && fun < 1 ? "Triste" : food < 1 ? "Ha fame" : fun < 1 ? "Si annoia" : food >= 2 && fun >= 2 ? "Carico" : "Tranquillo";
    const word = fresh ? s.say : egg ? (s.warm ? "Si muove" : "Un uovo") : state === "sleep" ? "Dorme" : state;
    const mood = fresh ? (["Combo!", "È nato!", "Grande!", "Coccole!"].includes(s.say) ? "joy" : ["Da capo", "Ho fame!", "Annullato"].includes(s.say) ? "sad" : "happy") : state === "sleep" ? "sleep" : ["Triste", "Ha fame", "Si annoia"].includes(state) ? "sad" : state === "Carico" ? "happy" : "calm";
    const st = { stage, mood, pose: fresh ? s.pose : "", warm: s.warm, fresh, pet: fresh && s.petAt === s.sayAt };
    const nameFor = w => (egg ? (w >= 120 * fs ? "Puntino · uovo" : "Uovo") : w >= 24 + 13 * 0.6 * (8 + bName.length) * fs ? "Cintura " + bName : bName[0].toUpperCase() + bName.slice(1)), says = "Puntino, " + word;
    const hero = (most, m = M) => say(word, most, Bold, K.ink, m, { autoSize: TextAutoSize.StepBased({ minFontSize: 13, maxFontSize: most }) });
    const next = egg ? null : combo[step];
    const view = (w, h, tap) => scene(st, w, h, says, tap);
    const swatch = egg ? null : Box(M.size(18, 8).clip(CircleShape).background(bColor).border(1, K.line, CircleShape));
    const nameRow = (w, m = M, more) => Row(m, { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) }, swatch, say(nameFor(w), 13, Normal, K.soft, M.weight(1, false)), more);
    // Keys: Punch and Kick filled, care outlined. All 8 from the edge.
    const key = (text, onClick, m, filled, h = 34, size = 13, icon) => Box(m.height(h).clip(CircleShape).background(filled ? K.ink : Color.Transparent).border(filled ? 0 : 1.5, K.line, CircleShape).clickable(onClick), { contentAlignment: Alignment.Center },
      Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) }, icon, say(text, size, SemiBold, filled ? K.onInk : K.ink)));
    const iconKey = (node, says, onClick, size = 32) => Box(M.size(size).clip(CircleShape).border(1.5, K.line, CircleShape).clickable(onClick).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, node);
    const fight = (h = 34, size = 13) => Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8) }, key("Pugno", action("hit", { k: "P" }), M.weight(1), true, h, size), key("Calcio", action("hit", { k: "C" }), M.weight(1), true, h, size));
    const trainedIcon = () => Icon(day.t ? "checkCircleFilled" : "checkCircle", M.size(20), { tint: day.t ? K.red : K.ink });
    const trainedKey = () => iconKey(trainedIcon(), day.t ? "Allenamento segnato oggi, annulla" : "Mi sono allenato", action("trained"));
    const careIcons = () => [iconKey(glyph("meal", 20, K.ink), "Dai da mangiare", action("feed")), iconKey(glyph("ball", 20, K.ink), "Gioca", action("play")), trainedKey()];
    const week = (w, h) => { const days = weekOf(t, 1), p = Math.min(w / 7, h, 16);
      return Dots(M.size(7 * p, p).semantics({ contentDescription: "Allenamenti della settimana: " + days.filter(d => s.days[d]?.t).length }), { data: days.map(d => (s.days[d]?.t ? K.red : 0)), columns: 7, gap: 0.3, shape: "circle", color: K.ink, empty: K.dim, today: days.indexOf(t) }); };
    const root = content => Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize(), Box(M.weight(1).fillMaxWidth(), content), floorDots(W)));
    // What comes next: the next move of the combo after a red caret, or the taps the egg still needs.
    const nextRow = () => Row(M.fillMaxWidth().height(18 * fs), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(2) }, egg || day.c ? null : Icon("caretRight", M.size(14), { tint: K.red, bold: true, contentDescription: "Prossimo colpo" }),
      say(egg ? (3 - s.warm) + (3 - s.warm === 1 ? " tocco" : " tocchi") : day.c ? "Combo fatta" : next[0], 13, Normal, K.soft, M.weight(1, false)));

    if (f === "small") {   // hungry: the keys give way to Feed, so small alone keeps him alive
      return root(Column(M.fillMaxSize().padding({ horizontal: E, top: 14, bottom: 6 }),
        hero(15), Spacer(M.height(2)), nextRow(),
        Box(M.weight(1).fillMaxWidth().padding({ vertical: 4 }), { contentAlignment: Alignment.Center }, view(iw, ih - 10 - (18 + 17) * fs - 2 - 8 - 32, false)),
        hungry ? key("Mangia", action("feed"), M.fillMaxWidth(), true, 32, 13, glyph("meal", 16, K.onInk)) : fight(32, 13)));
    }
    if (f === "wide") {
      if (H < 160) { const sh = H - 34, room = iw - 144 - 12 - 110 - 12, sw = Math.min(sh * COLS / ROWS, room);
        return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) },
          sw >= 48 ? view(sw, sh) : null, Column(M.weight(1), hero(15), nextRow()), Row(M.width(144), { horizontalArrangement: Arrangement.spacedBy(8) }, key("Pugno", action("hit", { k: "P" }), M.weight(1), true, 32), key("Calcio", action("hit", { k: "C" }), M.weight(1), true, 32)))); }
      const sw = Math.round(iw * 0.42), tall = ih >= 150 * fs;
      return root(Row(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 6 }), { horizontalArrangement: Arrangement.spacedBy(16) },
        Box(M.width(sw).fillMaxHeight(), { contentAlignment: Alignment.Center }, view(sw, ih - 4)),
        Column(M.weight(1).fillMaxHeight(), tall ? nameRow(iw - sw - 16) : null, hero(17), nextRow(), Spacer(M.weight(1)),
          fight(32), Spacer(M.height(8)), Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(iw - sw - 16 >= 120 ? 8 : 4) }, careIcons()))));
    }
    // Tall and large: the head, the scene, the combo, the keys, the week.
    const big = f === "large", wideKeys = iw >= 300 * fs, xl = big && H >= 480, compact = ih - 10 < 300 * fs, hasChips = big && iw >= 280 * fs;
    const chipsFit = combo.reduce((w, m) => w + m[0].length * 0.62 * 13 * fs + 22, 0) <= iw * 0.95;
    const chips = hasChips && combo.length && chipsFit ? Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(6), verticalAlignment: middle }, combo.map((m, i) => { const done = day.c || i < step, now = !day.c && i === step;
      return Box(M.clip(CircleShape).background(done ? K.ink : Color.Transparent).border(now ? 1.5 : 0, now ? K.red : Color.Transparent, CircleShape).padding({ horizontal: 8, vertical: 4 }).semantics({ contentDescription: m[0] + (done ? ", fatto" : now ? ", adesso" : "") }), say(m[0], 13, done ? SemiBold : Normal, done ? K.onInk : now ? K.ink : K.soft)); })) : nextRow();
    const meter = (label, v) => Row(M, { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, say(label, 13, Normal, K.soft, M.width(48)), Dots(M.size(48, 12).semantics({ contentDescription: label + " " + Math.ceil(v) + " su 4" }), { data: [0, 1, 2, 3].map(i => (i < Math.ceil(v) ? 1 : 0)), columns: 4, gap: 0.3, shape: "circle", color: K.ink, empty: K.dim }));
    const slot = (hasChips ? 28 : 18) * fs, fixed = compact ? (18 + 24) * fs + slot + 6 + 8 + 8 + 34 + 8 + 32 + 16 : (18 + 24) * fs + slot + 6 + 8 + 8 + 34 + 8 + 34 + 8 + (xl ? 60 : 34) + 16;
    const stats = big && iw >= 280 ? Column(M.width(124), { verticalArrangement: Arrangement.spacedBy(8) }, meter("Pancia", food), meter("Gioia", fun), say(nextXp ? s.xp + " / " + nextXp + " xp" : s.xp + " xp", 13, Normal, K.soft)) : null;
    const textTrained = big && iw >= 260 * fs, tw = Math.round(150 * fs);
    const trainedWide = () => key(day.t ? "Fatto oggi" : "Mi sono allenato", action("trained"), M.width(tw), false, 34, 13, trainedIcon());
    const history = xl ? (() => { const first = weekOf(t, 1)[0] - 21, ds = daysFrom(first, 28), p = Math.min((iw - (textTrained ? tw : 32) - 24 - 90 * fs) / 7, 14);
      return Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) }, say("4 settimane", 13, Normal, K.soft, M.weight(1)),
        Dots(M.size(7 * p, 4 * p).semantics({ contentDescription: "Allenamenti in 4 settimane: " + ds.filter(d => s.days[d]?.t).length }), { data: ds.map(d => (s.days[d]?.t ? K.red : 0)), columns: 7, gap: 0.3, shape: "circle", color: K.ink, empty: K.dim, today: ds.indexOf(t) }), textTrained ? trainedWide() : trainedKey()); })()
      : Row(M.fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, Box(M.weight(1), { contentAlignment: Alignment.CenterStart }, week(iw - 8 - (textTrained ? tw : 32), 16)), textTrained ? trainedWide() : trainedKey());
    return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom: 6 }),
      nameRow(big && iw >= 280 * fs ? iw - 90 * fs : iw, M.fillMaxWidth(), big && !egg && iw >= 280 * fs ? [Spacer(M.weight(1)), say("giorno " + Math.max(1, Math.floor((now - s.born) / DAY) + 1), 13, Normal, K.soft)] : null),
      Box(M.fillMaxWidth().height(24 * fs), { contentAlignment: Alignment.CenterStart }, hero(20)), Spacer(M.height(6)),
      Row(M.weight(1).fillMaxWidth(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) }, Box(M.weight(1).fillMaxHeight(), { contentAlignment: Alignment.Center }, view(iw - (stats ? 136 : 0), Math.max(24, ih - fixed))), stats),
      Spacer(M.height(8)), Box(M.fillMaxWidth().height(slot), { contentAlignment: Alignment.CenterStart }, chips), Spacer(M.height(8)), fight(34, wideKeys ? 15 : 13), Spacer(M.height(8)),
      compact ? Row(M.fillMaxWidth(), { horizontalArrangement: iw >= 120 ? Arrangement.spacedBy(8) : Arrangement.SpaceBetween }, careIcons())
        : [Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8) }, key("Mangia", action("feed"), M.weight(1), false, 34, 13, (iw - 8) / 2 >= 90 * fs ? glyph("meal", 16, K.ink) : null), key("Gioca", action("play"), M.weight(1), false, 34, 13, (iw - 8) / 2 >= 90 * fs ? glyph("ball", 16, K.ink) : null)), Spacer(M.height(8)), history]));
  },
};
