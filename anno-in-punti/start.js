// ICONS. `Icon(name)` draws Claude's own line icons, in 1 color (`tint`), 24 dp unless `Modifier.size` says more, heavier with `bold: true`. No Material or SF names. The drawing is smaller than its square: give all of a widget 1 size, 20. A name with * also has a filled twin: starFilled.
// Actions: add minus x check checkDouble addCircle xCircle checkCircle* circle stop* (a box) play* pause* playCircle* stopCircle fastforward shuffle arrowClockwise (refresh) arrowCounterClockwise (reset) arrowBendUpLeft (undo) arrowsClockwise (swap) edit* trash copy share download upload search filter sort sliders settings link press dotsHorizontal
// Arrows: arrowUp arrowDown arrowLeft arrowRight arrowUpRight arrowDownRight arrowUpLeft arrowDownLeft arrowUpCircle arrowDownCircle arrowLeftCircle arrowRightCircle arrowOutSquare caretUp caretDown caretLeft caretRight caretUpDown
// State: warning warningCircle info help prohibit verified trust lock lockOpen eye eyeSlash notification notificationSlash cloudSlash (offline) star* heart flag bookmark* pin* thumbsUp* thumbsDown* smiley pro (a crown) goal lightning lightbulb
// Time, sky, place: clock timer alarm history calendar sun* sunHorizon sunset moon* moonStars cloud* temperature globe orbit location locationSlash mapPin signpost home organization bank
// Things: email chat* chats* phone user users id hand handWave handHeart book bookClosed library graduationCap note file folder* clipboard checklist listBullet grid box archive gift ticket key coffeeCup concierge (a dish) creditCard dollarSign percentSign token (a coin) chart chartLine activity usageGaugeHigh scale ruler camera image recording microphone* speaker voice computer laptop* mobilePhone paperPlane bullhorn palette* brush hammer wrench* broom beaker atom dna memory (a brain) bug owl ghost* binoculars quote code gitBranch. All names: `check.mjs --icons`.
// What they lack is in parts.js: `glyph` (drop flame leaf sparkle meal paw die trophy car plane bag note pill umbrella weight bike bed walk wave wind snow fish ball cake heart) and `skyGlyph` (partly cloudy, fog, rain, snow, storm). Else draw the thing, say it in a word, or leave it out: no icon of another meaning, no emoji in its place. A thin icon over 48 dp is no hero: draw it.

// 1. FUNCTIONS. Copy into widget.js only those that you use, as they are, with those that they call. x, y, w, h, d, r are dp from the top left. A part goes into scene(w, h, ...), one Canvas. Nodes go over it with pin(at(x, y, node)).
// SCENE PARTS. Copy the ones that you need, as they are. x, y, w, h, d, r are dp from the top left of the scene. A part is no node: all parts go into scene(w, h, ...), which is ONE Canvas, far ones first. Words and nodes go over it: Box(scene(...), pin(at(x, y, node))).
const M = Modifier;
const label = (K, text, icon, m = M) => Row(m, { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? Icon(icon, M.size(20), { tint: K.ink }) : null, say(text, 15, FontWeight.Normal, K.soft));
const hero = (K, value, room, m = M, most = 34) => say(value, heroSize(value, room, most), FontWeight.Bold, K.ink, m, { maxLines: 2 });
const tile = (K, icon) => Box(M.size(36).background(K.box, RoundedCornerShape(12)), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { tint: K.ink }));
const pill = (text, onClick, fill, ink, m = M, high = 40, icon, enabled = true) => Button(m.height(high), { onClick, enabled, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ start: icon ? 12 : 14, end: icon ? 16 : 14 }) }, icon ? [Icon(icon, M.size(20), { bold: true }), Spacer(M.width(6))] : null, say(text, 15, FontWeight.SemiBold));
const quiet = (K, text, onClick, size = 15, m = M, high = 32) => OutlinedButton(m.height(high), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say(text, size, FontWeight.Medium));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);   // in a toggleable row
// DRAWING.
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const scene = (w, h, ...parts) => Canvas(M.size(w, h), d => paint(d, parts));
const box = (x, y, ...parts) => d => d.translate(x, y, () => paint(d, parts));   // parts with their own top left corner
const pin = (...nodes) => CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Ltr), Box(M.fillMaxSize(), nodes));   // nodes that stand on the scene, in every language at the same place
const at = (x, y, ...nodes) => Box(M.absoluteOffset(x, y), nodes);
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // the same chance at each render
const fade = (color, alpha) => (typeof color === "string" ? Color(color) : color).copy({ alpha });
const draw = (steps, w, h, color, more) => d => d.drawPath({ path: Path(steps.map(([k, ...v]) => k + v.map((n, i) => Math.round(n * (i % 2 ? h : w) * 100) / 100).join(" ")).join("")), color, ...more });   // steps: ["M",x,y] ["L",x,y] ["Q",..4] ["C",..6] ["Z"], from 0 to 1 in w x h
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });   // r 99: a pill
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });   // the last argument of draw, oval and rect: a line in place of a fill
// GLYPHS: small signs that the icons lack, in their manner, s dp wide as an Icon. Plain nodes. Keep only the lines of GLYPHS that you use.
const GLYPHS = {
  drop: "M10 2.6C10 2.6 4.6 8.2 4.6 12.2C4.6 15.2 7 17.4 10 17.4C13 17.4 15.4 15.2 15.4 12.2C15.4 8.2 10 2.6 10 2.6Z",
  flame: "M10.4 2.6C11 6 15.6 8 15.6 12.2C15.6 15.2 13.1 17.4 10 17.4C6.9 17.4 4.4 15.2 4.4 12.2C4.4 10.2 5.4 8.6 6.6 7.4C6.9 8.6 7.5 9.3 8.3 9.6C8.1 6.8 8.9 4.4 10.4 2.6Z",
  leaf: "M16.6 3.4C17.2 11.4 13.6 15.6 9 15.6C6.2 15.6 4.4 13.8 4.4 11C4.4 6.4 8.6 2.8 16.6 3.4ZM3 17L11.4 8.6",
  sparkle: "M9 4C9.6 8.2 11.3 9.9 15.5 10.5C11.3 11.1 9.6 12.8 9 17C8.4 12.8 6.7 11.1 2.5 10.5C6.7 9.9 8.4 8.2 9 4ZM15.4 2.6L15.4 6.2M13.6 4.4L17.2 4.4",
  meal: "M4 3L4 7C4 8.4 5.1 9.4 6.5 9.4C7.9 9.4 9 8.4 9 7L9 3M6.5 3L6.5 17M15.6 17L15.6 3C13.2 4.4 12 7.4 12 12L15.6 12",
  paw: "M10 10C12.4 10 14.6 12.8 14.6 15C14.6 16.6 13.2 17.2 11.8 16.8C10.6 16.4 9.4 16.4 8.2 16.8C6.8 17.2 5.4 16.6 5.4 15C5.4 12.8 7.6 10 10 10ZM5.3 8.9A1.4 1.4 0 1 1 2.5 8.9A1.4 1.4 0 1 1 5.3 8.9ZM9 5.1A1.4 1.4 0 1 1 6.2 5.1A1.4 1.4 0 1 1 9 5.1ZM13.8 5.1A1.4 1.4 0 1 1 11 5.1A1.4 1.4 0 1 1 13.8 5.1ZM17.5 8.9A1.4 1.4 0 1 1 14.7 8.9A1.4 1.4 0 1 1 17.5 8.9Z",
  die: "M6 3.2L14 3.2Q16.8 3.2 16.8 6L16.8 14Q16.8 16.8 14 16.8L6 16.8Q3.2 16.8 3.2 14L3.2 6Q3.2 3.2 6 3.2ZM6.8 7L7.2 7M7 6.8L7 7.2M12.8 7L13.2 7M13 6.8L13 7.2M9.8 10L10.2 10M10 9.8L10 10.2M6.8 13L7.2 13M7 12.8L7 13.2M12.8 13L13.2 13M13 12.8L13 13.2",
  trophy: "M6 3.2L14 3.2L14 8.4C14 10.8 12.2 12.6 10 12.6C7.8 12.6 6 10.8 6 8.4ZM6 4.8L3 4.8C3 7.6 4.2 9.2 6.1 9.4M14 4.8L17 4.8C17 7.6 15.8 9.2 13.9 9.4M10 12.6L10 16.8M6.8 16.8L13.2 16.8",
  car: "M3 10L4.8 5.4Q5.3 4.2 6.6 4.2L13.4 4.2Q14.7 4.2 15.2 5.4L17 10L17 16L14 16L14 14.4L6 14.4L6 16L3 16ZM2 10L18 10M5.8 12.2L6.6 12.2M13.4 12.2L14.2 12.2",
  plane: "M10 2.6C10.9 2.6 11.4 3.4 11.4 4.4L11.4 7.8L17.4 11.2L17.4 13L11.4 11.4L11.4 14.4L13 15.8L13 17.4L10 16.6L7 17.4L7 15.8L8.6 14.4L8.6 11.4L2.6 13L2.6 11.2L8.6 7.8L8.6 4.4C8.6 3.4 9.1 2.6 10 2.6Z",
  bag: "M4.4 6.8L15.6 6.8L16.6 17L3.4 17ZM7 9L7 5.8C7 4.1 8.3 2.8 10 2.8C11.7 2.8 13 4.1 13 5.8L13 9",
  note: "M7.6 14.6A2.3 2.3 0 1 1 3 14.6A2.3 2.3 0 1 1 7.6 14.6ZM16.6 12.6A2.3 2.3 0 1 1 12 12.6A2.3 2.3 0 1 1 16.6 12.6ZM7.6 14.6L7.6 5L16.6 3L16.6 12.6M7.6 8.4L16.6 6.4",
  pill: "M4 11L11 4C12.4 2.6 14.6 2.6 16 4C17.4 5.4 17.4 7.6 16 9L9 16C7.6 17.4 5.4 17.4 4 16C2.6 14.6 2.6 12.4 4 11ZM7.5 7.5L12.5 12.5",
  umbrella: "M2.8 10.4C3 6.2 6 3.2 10 3.2C14 3.2 17 6.2 17.2 10.4ZM10 10.4L10 15.2C10 16.3 10.8 17 11.8 17C12.8 17 13.6 16.3 13.6 15.2",
  weight: "M4.6 5.6L7 5.6L7 14.4L4.6 14.4ZM13 5.6L15.4 5.6L15.4 14.4L13 14.4ZM7 10L13 10M2.4 8L2.4 12M17.6 8L17.6 12",
  bike: "M7.8 13.4A2.9 2.9 0 1 1 2 13.4A2.9 2.9 0 1 1 7.8 13.4ZM18 13.4A2.9 2.9 0 1 1 12.2 13.4A2.9 2.9 0 1 1 18 13.4ZM4.9 13.4L8 7.8L13.3 7.8L9.9 13.4ZM9.9 13.4L7.2 5.8M6 5.8L8.6 5.8M15.1 13.4L12.4 4.6L14.6 4.6",
  bed: "M2.8 4.4L2.8 16M2.8 13.4L17.2 13.4M17.2 16L17.2 10C17.2 8.6 16.2 7.6 14.8 7.6L9.2 7.6L9.2 13.4M7.4 9.6A1.4 1.4 0 1 1 4.6 9.6A1.4 1.4 0 1 1 7.4 9.6Z",
  walk: "M12.4 3.6A1.2 1.2 0 1 1 10 3.6A1.2 1.2 0 1 1 12.4 3.6ZM5.6 10.4L7 7.6L10.2 6.8L12.2 9.6L14.6 10.4M10.2 6.8L9 11.4L11.8 13.6L12.4 17.4M9 11.4L8.2 14.4L6 17.2",
  wave: "M2.6 7C4.6 4.6 7 4.6 10 6.4C13 8.2 15.4 8.2 17.4 5.8M2.6 11C4.6 8.6 7 8.6 10 10.4C13 12.2 15.4 12.2 17.4 9.8M2.6 15C4.6 12.6 7 12.6 10 14.4C13 16.2 15.4 16.2 17.4 13.8",
  wind: "M2.6 8L12 8C13.4 8 14.4 7 14.4 5.6C14.4 4.2 13.4 3.2 12 3.2C11 3.2 10.2 3.8 9.8 4.6M2.6 11L15 11C16.4 11 17.4 12 17.4 13.4C17.4 14.8 16.4 15.8 15 15.8C14.2 15.8 13.6 15.4 13.2 14.8M2.6 14L8 14C9 14 9.8 14.8 9.8 15.6C9.8 16.6 9 17.2 8.2 17.2",
  snow: "M10 2.6L10 17.4M3.6 6.3L16.4 13.7M3.6 13.7L16.4 6.3M8 3.8L10 5.6L12 3.8M8 16.2L10 14.4L12 16.2M3.6 8.6L6.2 7.8L5.6 5.2M14.4 14.8L13.8 12.2L16.4 11.4M5.6 14.8L6.2 12.2L3.6 11.4M16.4 8.6L13.8 7.8L14.4 5.2",
  fish: "M2.6 10C4.6 6.6 7.4 5 10 5C12.4 5 14 7.4 14.6 10C14 12.6 12.4 15 10 15C7.4 15 4.6 13.4 2.6 10ZM14.6 10L17.4 6.6L17.4 13.4ZM6.2 9.2L6.6 9.2M6.4 9L6.4 9.4",
  ball: "M17.2 10A7.2 7.2 0 1 1 2.8 10A7.2 7.2 0 1 1 17.2 10ZM4.6 5.2C7.2 7.8 7.2 12.2 4.6 14.8M15.4 5.2C12.8 7.8 12.8 12.2 15.4 14.8",
  cake: "M3.4 17L3.4 11C3.4 9.8 4.2 9 5.4 9L14.6 9C15.8 9 16.6 9.8 16.6 11L16.6 17ZM3.4 12.6C5.6 14.2 7.8 14.2 10 12.6C12.2 14.2 14.4 14.2 16.6 12.6M10 9L10 6.4M10 3L10 3.8",
  heart: "M10 16.8C10 16.8 2.8 12.8 2.8 7.8C2.8 5.6 4.5 3.8 6.7 3.8C8.1 3.8 9.3 4.6 10 5.8C10.7 4.6 11.9 3.8 13.3 3.8C15.5 3.8 17.2 5.6 17.2 7.8C17.2 12.8 10 16.8 10 16.8Z",
};
const glyph = (name, s, color, filled = false, modifier = M) => Canvas(modifier.size(s), { viewport: [20, 20] }, d => { const path = Path(GLYPHS[name]); if (filled) d.drawPath({ path, color }); d.drawPath({ path, color, ...line(s / 13) }); });   // filled: for drop, flame, heart, leaf, paw, plane, sparkle. Its name for TalkBack: M.semantics({ contentDescription })
// DATES AND COUNTS. Do not work out a date, a count of days, a streak or the moon anew: copy these, as they are. The first 5 (DAY, dayAt, FORMATS and formatOf, dayOf, partsOf) go with each of the others.
// A day is a whole number here: the count of calendar days since Jan 1 1970. Days add and subtract as numbers, with no hours, no zone and no change of the clocks between them. dayAt, dayOf, nextOccurrence and nextWeekday give such a day.
// now is ctx.now and zone is ctx.timeZone, each time. when: ms, seconds (as many APIs send them), a Date, a day, or a text of an API ("2026-11-30", "2026-11-30T18:00": the day as it stands there. With "Z" or "+01:00" at its end: that moment, in the zone).
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;                                           // month: 1 to 12. dayAt(2026, 11, 31) is Dec 1
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };   // each format is made 1 time: to make one is slow
const dayOf = (when, zone) => {   // NaN when there is no date: null, "", a text that is no date. Guard it, and show a dash
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;   // a day already
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};   // 1e9 to 4e9 are the seconds of 2001 to 2096. As ms they would be 5 weeks of 1970
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };   // weekday: 0 is Sunday
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));   // the weekday and the date from 1 number: "Sat, Nov 14"
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);                                        // calendar days: 0 is today, 1 is tomorrow, below 0 is past
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);                                       // "1 day", "2 days", "0 days"
const nextOccurrence = (month, n, now, zone) => { const today = dayOf(now, zone), year = partsOf(today).year; for (let y = year; y <= year + 8; y++) { const day = dayAt(y, +month, +n); if (day >= today && partsOf(day).n === +n) return day; } return undefined; };   // a birthday, a holiday: today counts. Feb 29 waits for a leap year. Feb 30: undefined
const nextWeekday = (weekday, now, zone) => { const today = dayOf(now, zone); return today + (weekday - partsOf(today).weekday + 7) % 7; };   // today counts
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);                                      // a forecast: daysFrom(dayOf(now, zone), 5)
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);         // the 7 days of the week that holds the day. firstWeekday: 0 Sunday, 1 Monday
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };   // ISO 8601
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };   // rows of 7 cells. Leave a cell empty, or faint, when inMonth is false
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));   // the head of the grid, in the same order
// markOf(day): true (or 1, or a time) when the day is done, false when it has failed, undefined when it has no mark. Today with no mark is still open and does not end the streak. Today failed gives 0. The count stops at the first day that is not done, and after 10 years.
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const bestStreak = (markOf, first, today) => { let best = 0, run = 0; for (let day = first; day <= today; day++) { run = markOf(day) ? run + 1 : 0; best = Math.max(best, run); } return best; };
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));   // the % for the words, rounded. 100 only when all is done, 0 only when nothing is. The bar takes part / whole
// ---- materials ----
// tube: PART. A neon tube along the steps d. 2 wide pale strokes are its glow, then the tube. On a near-black ground. lw: the tube's width.
const tube = (d, w, h, color, lw = 3.5) => [[lw + 14, 0.1], [lw + 6, 0.25], [lw, 1]].map(([k, alpha]) => draw(d, w, h, color, { alpha, ...line(k) }));
// halo: PART. A soft light with no rim, behind a neon word or a lamp. x, y: its top left corner.
const halo = (x, y, w, h, color) => oval(x, y, w, h, Brush.radialGradient([fade(color, 0.35), fade(color, 0.15), fade(color, 0)], { center: Offset(x + w / 2, y + h / 2), radius: Math.max(w, h) / 2 }));
// planks: PART. Wood in level bands, one for each tone, with dark seams and a few grain lines at 11%, so words can lie on it. Words stay inside 1 band: band i goes from h * i / n to h * (i + 1) / n. For a rim, lay 4 strips around the panel, not 1 large planks under it.
const planks = (w, h, tones, seed = 5) => { const r = dice(seed), n = tones.length, b = h / n, g = [], s = [];
  for (let i = 0; i < n; i++) { if (i) s.push(["M", 0, i / n], ["L", 1, i / n]); for (let k = 0; k < 3; k++) { const y = (i + 0.2 + k * 0.3 + (r() - 0.5) * 0.12) / n, x0 = r() * 0.5, x1 = x0 + 0.3 + r() * (0.7 - x0), m = (r() - 0.5) * 0.22 / n; g.push(["M", x0, y], ["C", x0 + (x1 - x0) * 0.3, y + m, x0 + (x1 - x0) * 0.7, y - m, x1, y + m * 0.4]); } }
  return [tones.map((tone, i) => rect(0, i * b, w, i < n - 1 ? b + 0.5 : b, tone)), draw(g, w, h, "#000000", { alpha: 0.11, ...line(2.5) }), n > 1 ? draw(s, w, h, "#000000", { alpha: 0.45, ...line(2.5, null, StrokeCap.Butt) }) : null]; };

// 2. THE EXAMPLE for your build, a whole widget that passed these checks. Take its logic and sizes, never its look. Its head holds more of the functions.
// EXAMPLE, level 2. Build: dates to come: a huge number of days, then rows. The request: "i'd like a widget. show the next US public holidays and how many days until each"
// Level 2: a count: the holiday's name, the days large beside its calendar leaf on an accent plate, a field of dots, then the next dates in 1 box, each on a small leaf. Learn: one dot per day since the last holiday, the days left in the accent; the dates are worked out in code.
// widget.json: "updates": [{"kind": "clock", "origin": "inferred", "every": 1440}]
// look: {"level":2,"idea":"Which public holiday comes next, and in how many days","hero":"The days to the next holiday, 34, under its name, beside its date as a calendar leaf on an accent plate, over a field of dots whose lit ones are the days left; each later date on a leaf before its row","verdict":"none","archetype":"dots","palette":"brick: a deep red ground, a darker box and a pale peach accent; deeper in dark mode","type":"default, the hero 34 bold, the label 15, rows 15 semibold over 15 soft"}
const M = Modifier, P = ColorProvider, { Normal, Medium, SemiBold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: P("#A93F26", "#551D15"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#F1E0DC", "#CDBDBB"), box: P("#84311E", "#64312A"), accent: P("#FFDCCB", "#FFC9B0"), onAccent: P("#551D15", "#551D15"), track: P("#B8604B", "#72433D") };
// The 11 federal holidays of a year. nth(y, month, weekday, n): the n-th such weekday of the month. last: the last one. Months from 0, Sunday is 0.
const nth = (y, m, wd, n) => new Date(y, m, 1 + (wd - new Date(y, m, 1).getDay() + 7) % 7 + (n - 1) * 7);
const last = (y, m, wd) => { const end = new Date(y, m + 1, 0); return new Date(y, m, end.getDate() - (end.getDay() - wd + 7) % 7); };
const year = y => [["New Year's Day", new Date(y, 0, 1)], ["Martin Luther King Jr. Day", nth(y, 0, 1, 3), "MLK Day"], ["Washington's Birthday", nth(y, 1, 1, 3), "Presidents' Day"], ["Memorial Day", last(y, 4, 1)], ["Juneteenth", new Date(y, 5, 19)], ["Independence Day", new Date(y, 6, 4), "July 4th"],
  ["Labor Day", nth(y, 8, 1, 1)], ["Columbus Day", nth(y, 9, 1, 2)], ["Veterans Day", new Date(y, 10, 11)], ["Thanksgiving", nth(y, 10, 4, 4)], ["Christmas Day", new Date(y, 11, 25)]];


// SYSTEM, from parts.js, as it is
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const pair = (K, title, meta, size = 15, m = M, lines = 1) => Column(m, { verticalArrangement: Arrangement.spacedBy(size > 13 ? 6 : 4) }, say(title, size, FontWeight.SemiBold, K.ink, M, { maxLines: lines }), meta ? say(meta, size, FontWeight.Normal, K.soft) : null);
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));   // how many rows show whole in about this room. pitch: 36 to 40 for 1 line, 48 to 52 for 2. These have room for large text
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

widget = {
  initialState: {}, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },   // the count goes down at midnight, with no code that runs then
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), B = E - 4, now = new Date(ctx.now), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), y = today.getFullYear();
    const days = at => Math.round((at - today) / 86400000), day = (at, o = { weekday: "short", month: "short", day: "numeric" }) => new Intl.DateTimeFormat(ctx.locale, o).format(at);
    // A fixed date on a Saturday gives the Friday off, one on a Sunday the Monday.
    const all = [...year(y - 1), ...year(y), ...year(y + 1)].map(([name, at, short]) => ({ name, short: short || name, at, left: days(at), off: [1, 0, 0, 0, 0, 0, -1][at.getDay()] }));
    const list = all.filter(h => h.left >= 0).slice(0, 11), next = list[0], prev = all.filter(h => h.left < 0).pop(), gap = -prev.left + next.left;
    const wide = f === "wide", flat = H < 160, bw = Math.round(W * (W < 300 ? 0.58 : 0.54)), w = (wide ? W - bw : W) - 2 * E;
    const rw = (wide ? bw : W) - 2 * B - 28, narrow = rw < 200, tiny = rw < 112, dated = !flat && (f !== "small" || H >= 190), xl = f === "large" && H >= 480, one = flat || f === "small";
    const md = { month: "short", day: "numeric" }, meta = h => h.off && !narrow ? day(h.at, md) + " · off " + day(new Date(+h.at + h.off * 864e5), { weekday: "short" }) : day(h.at, narrow ? md : undefined);
    const plated = w >= 200 && (f !== "small" || H >= 190), count = next.left ? next.left + (next.left === 1 ? " day" : " days") : "Today", big = heroSize(count, plated ? w - 84 : w);
    const lines = f !== "large" && next.short.length * 9 > (plated ? w - 84 : w) ? 2 : 1, headH = Math.max(20 * lines + 4 + big * 1.2 + (dated ? 24 : 0), plated ? 84 : 0);
    // A calendar leaf: the month over the day. The next holiday's is a plate in the accent beside the head, the others a chip before their row.
    const mon = h => day(h.at, { month: "short" }), lw = Math.max(narrow ? 32 : 44, Math.ceil((Math.max(...Array.from({ length: 12 }, (_, i) => day(new Date(y, i, 1), { month: "short" }).length)) * 13 * 0.6 + 8) * ctx.fontScale)), dn = h => day(h.at, { day: "numeric" });
    const leaf = (h, bg) => Column(M.width(lw).background(bg, RoundedCornerShape(10)).padding({ vertical: 5 }), { horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) }, say(mon(h), 13, SemiBold, K.ink), say(dn(h), 15, FontWeight.Bold, K.ink));
    const plate = () => Column(M.width(72).background(K.accent, RoundedCornerShape(16)).padding({ vertical: 10 }), { horizontalAlignment: Alignment.CenterHorizontally }, say(mon(next), 15, SemiBold, K.onAccent), say(dn(next), 28, FontWeight.Bold, K.onAccent));
    // The head: the holiday's name, the days, its date.
    const name = m => Column(m, { verticalArrangement: Arrangement.spacedBy(4) }, say(next.short, 15, Normal, K.soft, M, { maxLines: 2 }), say(count, big, FontWeight.Bold, K.ink), dated ? say(plated ? day(next.at, { weekday: "long" }) + (next.off ? " · off " + day(new Date(+next.at + next.off * 864e5), { weekday: "short" }) : "") : meta(next), 15, Normal, K.soft) : null);
    const head = m => plated ? Row(m.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(12) }, name(M.weight(1)), plate()) : name(m);
    // One dot for each day since the last holiday: the days gone in the track, the days left in the accent. Columns that give the largest dots in the room.
    const field = (rw, rh, m) => { let c = 4, p = 0; for (let k = 4; k <= gap; k++) { const q = Math.min(rw / k, rh / Math.ceil(gap / k), 26); if (q >= p) [c, p] = [k, q]; }
      return Box(m, { contentAlignment: Alignment.BottomStart }, Dots(M.size(c * p, Math.ceil(gap / c) * p).semantics({ contentDescription: next.left + " of " + gap + " days to " + next.name + " left" }),
        { data: Array.from({ length: gap }, (_, i) => (i < gap - next.left ? 0 : 1)), columns: c, gap: 0.3, shape: "circle", color: K.accent, empty: K.track })); };
    // A fact of the year, for the high cell.
    const facts = Row(M.fillMaxWidth().padding({ horizontal: E, top: 16 }), pair(K, list.filter(h => [1, 5].includes((h.at.getDay() + h.off + 7) % 7)).length, "long weekends", 15, M.weight(1)), pair(K, list.filter(h => h.at.getFullYear() === y).length, "left in " + y, 15, M.weight(1)));
    // The next dates in 1 box (in small on the ground, where a box leaves no room): the name, its date, and the days at the end; each on its leaf; where it is narrow, the days under the name at 13.
    const lf = !tiny && !flat && (!narrow || rw - lw - 8 >= 76 * ctx.fontScale) && (f !== "small" || H - E - headH - 12 - 8 >= 48 * ctx.fontScale), wk = h => day(h.at, { weekday: "short" }) + (h.off ? " · off " + day(new Date(+h.at + h.off * 864e5), { weekday: "short" }) : ""), pitch = tiny ? (one ? 58 : 72) : narrow ? (lf ? 60 : 54) : one && !lf ? 40 : one ? 50 : 54, ds = h => say(h.left + " d", 15, SemiBold, K.ink);
    const row = k => h => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(narrow ? 8 : 10) },
      lf ? leaf(h, f === "small" ? K.box : K.ground) : null, tiny || narrow && lf ? Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say(h.short, 13, SemiBold, K.ink, M, { maxLines: 2 }), say(h.left + " d" + (tiny && !one ? " · " + day(h.at, md) : ""), 13, Normal, K.soft, M, { maxLines: 2 }))
        : pair(K, h.short, narrow ? h.left + " d" + (one ? "" : " · " + day(h.at, md)) : one ? null : lf ? wk(h) : meta(h), 15, M.weight(1)), narrow ? null : ds(h));
    const rows = (m, k) => LazyColumn(m, items(list.slice(1), { key: h => h.name + h.left }, row(k)));
    const box = (m, k) => well(K, m, LazyColumn(M.fillMaxSize(), items(list.slice(1), { key: h => h.name + h.left }, row(k))));
    const root = content => Surface({ color: K.ground, contentColor: K.ink }, content);
    if (wide) return root(Row(M.fillMaxSize(), Column(M.weight(1).fillMaxHeight().padding({ start: E, top: E, bottom: E, end: 12 }), head(M),
      flat ? null : field(w - 12, H - 2 * E - headH - 12, M.weight(1).fillMaxWidth().padding({ top: 12 }))),
      box(M.width(bw - B).fillMaxHeight().padding({ vertical: B, end: B }), fits(H - 2 * B - 24, pitch, ctx))));
    const k = Math.min(f === "large" ? 4 : 3, fits(H - E - headH - 12 - 30 - 12 - B - 24 - (xl ? 64 : 0), pitch, ctx)), fh = H - E - headH - 12 - 12 - B - k * pitch * Math.min(ctx.fontScale, 1.15) - 24 - (xl ? 64 : 0);
    if (one) return root(Column(M.fillMaxSize().padding({ top: E }), head(M.padding({ horizontal: E })), Spacer(M.height(12)),
      f === "small" ? rows(M.weight(1).fillMaxWidth().padding({ horizontal: E, bottom: 8 }), fits(H - E - headH - 12 - 8, pitch, ctx)) : box(M.weight(1).fillMaxWidth().padding({ horizontal: B, bottom: B }), fits(H - E - headH - 12 - B - 24, pitch, ctx))));
    return root(Column(M.fillMaxSize().padding({ top: E }), head(M.padding({ horizontal: E })), field(w, fh, M.weight(1).fillMaxWidth().padding({ horizontal: E, top: 12 })), xl ? facts : null,
      Spacer(M.height(12)), box(M.height(k * pitch * Math.min(ctx.fontScale, 1.15) + 24).fillMaxWidth().padding({ horizontal: B }), k), Spacer(M.height(B))));
  },
};
