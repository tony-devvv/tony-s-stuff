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
const hero = (K, value, room, m = M, most = 34) => say(value, heroSize(value, room, most), FontWeight.Bold, K.ink, m, { maxLines: 2 });
const pair = (K, title, meta, size = 15, m = M, lines = 1) => Column(m, { verticalArrangement: Arrangement.spacedBy(size > 13 ? 6 : 4) }, say(title, size, FontWeight.SemiBold, K.ink, M, { maxLines: lines }), meta ? say(meta, size, FontWeight.Normal, K.soft) : null);
const well = (K, m, ...kids) => Column(m.background(K.box, RoundedCornerShape(16)).padding({ horizontal: 14, vertical: 12 }), ...kids);
const tile = (K, icon) => Box(M.size(36).background(K.box, RoundedCornerShape(12)), { contentAlignment: Alignment.Center }, Icon(icon, M.size(20), { tint: K.ink }));
const quiet = (K, text, onClick, size = 15, m = M, high = 32) => OutlinedButton(m.height(high), { onClick, shape: CircleShape, border: BorderStroke(1, K.line), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say(text, size, FontWeight.Medium));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);   // in a toggleable row
const scene = (w, h, ...parts) => Canvas(M.size(w, h), d => paint(d, parts));
const box = (x, y, ...parts) => d => d.translate(x, y, () => paint(d, parts));   // parts with their own top left corner
const pin = (...nodes) => CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Ltr), Box(M.fillMaxSize(), nodes));   // nodes that stand on the scene, in every language at the same place
const at = (x, y, ...nodes) => Box(M.absoluteOffset(x, y), nodes);
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // the same chance at each render
const fade = (color, alpha) => (typeof color === "string" ? Color(color) : color).copy({ alpha });
const draw = (steps, w, h, color, more) => d => d.drawPath({ path: Path(steps.map(([k, ...v]) => k + v.map((n, i) => Math.round(n * (i % 2 ? h : w) * 100) / 100).join(" ")).join("")), color, ...more });   // steps: ["M",x,y] ["L",x,y] ["Q",..4] ["C",..6] ["Z"], from 0 to 1 in w x h
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });   // the last argument of draw, oval and rect: a line in place of a fill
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
// For `timeline`: 1 picture ahead at the start of each of the next n days, by the phone's own clock and zone. No code runs by itself at midnight. With `refreshMinutes: 720` the list is made anew long before it ends, and each entry costs memory and time, so 3 are enough: timeline(ctx) { return midnights(ctx.now); }
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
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

// PARTS, in place of pin() and at(). Copy those that you use, as they are, with those that they call. A color is P(day, night), or 1 value if it is deep.
const P = ColorProvider;
const shell = (O, ...kids) => MaterialTheme({ colorScheme: { primary: O.key, onPrimary: O.onKey } }, Surface({ color: O.shell, contentColor: O.ink }, Column(M.fillMaxSize(), ...kids)));   // the root, with no padding. O: shell (the ground), ink (words on it), key and onKey (checkboxes and charts take them)
const band = (m, ...parts) => Canvas(m.clip(RectangleShape), { autoMirror: true }, d => paint(d, parts));   // parts in dp, cut by the band. m: fillMaxWidth().height(h), width(w).fillMaxHeight(), a weight, or matchParentSize()
const fit = (m, w, h, says, ...parts) => Canvas(m, { viewport: [w, h], contentDescription: says }, d => paint(d, parts));   // a drawing in its own units w x h, as large as the room of m allows. says: for TalkBack, or null
const form = (svg, color) => d => d.drawPath({ path: Path(svg), color });   // a PART, as rect and oval
const onKey = (says, icon, ink, word) => (typeof icon === "string" ? Icon(icon, M.size(20), { tint: ink, bold: true, contentDescription: says }) : Row({ verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon && Icon(icon[0], M.size(18), { tint: ink, bold: true, contentDescription: icon[1] }), word));   // what a key shows. icon: "add" (the icon alone, says is for TalkBack), ["add", "Add"] (icon and word, the second is for TalkBack) or null (the word)
// THE CHARACTER.
const big = (text, most, color, m = M, fontFamily = FontFamily.Default) => Text(String(text), m, { color, fontFamily, fontWeight: FontWeight.Black, letterSpacing: 0, maxLines: 1, autoSize: TextAutoSize.StepBased({ minFontSize: 18, maxFontSize: most }) });   // the hero
const card = (m, fill, ...kids) => Column(m.background(fill, RoundedCornerShape(16)).padding({ horizontal: 12, vertical: 6 }), ...kids);   // a panel for rows or a chart: 14 from the edge
const bubble = (says, icon, onClick, [fill, ink], m = M, enabled = true) => Box((enabled ? m : m.alpha(0.5)).height(42).clip(CircleShape).background(fill).clickable(onClick, { enabled }), { contentAlignment: Alignment.Center }, onKey(says, icon, ink, say(says, 15, FontWeight.Bold, ink)));   // a control. m: its width or weight
// DRAWINGS, as fit(). Fills only: a line keeps its dp and would look thin or fat.
const stand = (m, w, h, says, ...parts) => Box(m.clip(RectangleShape), { contentAlignment: Alignment.BottomCenter }, fit(M.aspectRatio(w / h).clip(RectangleShape), w, h, says, parts));   // on the foot of its room. A smaller h cuts it there: it looks over the card or edge below. Leave it out where its room is under 56 high
const faceOf = (x, y, w, mood, ink, cheek) => { const p = s => s.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => (x + a * w / 100).toFixed(1) + " " + (y + b * w / 100).toFixed(1)), o = (a, b, c, e, color) => oval(x + a * w / 100, y + b * w / 100, c * w / 100, e * w / 100, color), both = f => [-1, 1].map(f);   // x, y: its middle. w: from cheek to cheek. It is about w / 2 high
  const bow = (c, top, r, bend) => form(p("M" + (c - r) + " " + top + "Q" + c + " " + (top + bend * 1.5) + " " + (c + r) + " " + top + "Q" + c + " " + (top + bend * 0.62) + " " + (c - r) + " " + top + "z"), ink), s = mood === "wow" ? 1.2 : 1;
  const eyes = { joy: k => bow(k * 25, -2, 10, -13), sleep: k => bow(k * 25, -9, 10, 11) }[mood] ?? (k => [o(k * 25 - 7 * s, -7 - 9 * s, 14 * s, 18 * s, ink), o(k * 25 - 1, -7 - 6 * s, 5.5, 5.5, "#FFFFFF")]);
  const brow = { cross: 1, sad: -1 }[mood], mouth = { joy: [form(p("M-13 6L13 6Q13 27 0 27Q-13 27 -13 6z"), ink), o(-7, 17, 14, 9, "#FF7B7B")], wow: o(-6, 9, 12, 15, ink), sad: bow(0, 20, 10, -10), cross: bow(0, 18, 9, -6), calm: bow(0, 11, 8, 8), sleep: o(-4, 12, 8, 6, ink) }[mood] ?? bow(0, 8, 13, 14);
  return [both(k => o(k * 42 - 8, 5, 16, 11, cheek)), both(eyes), brow && both(k => form(p("M" + k * 36 + " " + (-24 - 3 * brow) + "L" + k * 16 + " " + (-24 + 3 * brow) + "L" + k * 16 + " " + (-19 + 3 * brow) + "L" + k * 36 + " " + (-19 - 3 * brow) + "z"), ink)), mouth]; };   // moods: happy, joy, calm, wow, sad, cross, sleep
const arms = (x0, x1, y, long, turn, color, t = 7) => [[x0, 1], [x1, -1]].map(([x, k]) => d => d.rotate(k * turn, Offset(x, y), () => paint(d, [rect(x - t / 2, y - t / 2, t, long, color, 99), oval(x - t * 0.8, y + long - t * 1.3, t * 1.6, t * 1.6, color)])));   // from the shoulders x0 and x1, before the body. turn: 25 hangs, 90 is level, 140 cheers
const feet = (x, y, apart, color, w = 20) => [-1, 1].map(k => [rect(x + k * apart / 2 - 3.5, y - 16, 7, 14, color), rect(x + k * apart / 2 - w / 2 + k * 2, y - 8, w, 8, color, 4)]);   // y: the floor. Before the body
const paws = (x0, x1, y, color, w = 16) => [x0, x1].map(x => rect(x - w / 2, y - w * 0.6, w, w, color, w / 2));   // on the rim that it looks over: y is the h of stand()
const drop = (x, y, w, h, color) => form("M" + (x + w / 2) + " " + y + "C" + [x + w * 0.62, y + h * 0.22, x + w, y + h * 0.42, x + w, y + h * 0.68].join(" ") + "A" + w / 2 + " " + h * 0.32 + " 0 0 1 " + x + " " + (y + h * 0.68) + "C" + [x, y + h * 0.42, x + w * 0.38, y + h * 0.22, x + w / 2, y].join(" ") + "z", color);
const blade = (x, y, long, turn, color) => d => d.rotate(turn, Offset(x, y), () => form("M" + x + " " + y + "q" + -long * 0.42 + " " + -long * 0.5 + " 0 " + -long + "q" + long * 0.42 + " " + long * 0.5 + " 0 " + long + "z", color)(d));   // a leaf, an ear, a wing, a flame, from x, y. turn 0 points up
const shine = (x, y, w, h) => rect(x, y, w, h, "#FFFFFF", 99, { alpha: 0.35 });
const floor = (high, color, shade) => band(M.fillMaxWidth().height(high), rect(0, 0, 1200, high, color), shade && rect(0, 0, 1200, 3, shade));   // along the whole foot

// EXAMPLE. "Pages read today, goal 30", then "cute": the book itself. Take its build, never the book or its colors. State and dates are cut short.
const O = { shell: P("#FFD95A", "#2B2350"), ink: P("#2B1A4A", "#FFF3C4"), key: P("#2B1A4A", "#FFD95A"), onKey: P("#FFFFFF", "#2B1A4A") }, COVER = P("#7A4DFF", "#6A42E0"), SPINE = P("#5630D0", "#4524A8"), PAGES = "#FFF6DC", DARK = "#1E1140", CHEEK = "#FF9EC4", GOAL = 30, DAYS = [["Mon", 32], ["Tue", 18], ["Wed", 41]];
widget = {
  initialState: { n: 0 },
  actions: { add(ctx) { ctx.state.n += 5; }, undo(ctx) { ctx.state.n = Math.max(0, ctx.state.n - 5); } },
  render(ctx) {
    const W = ctx.width, H = ctx.height, n = ctx.state.n, k = Math.min(1, n / GOAL), mood = k >= 1 ? "joy" : k >= 0.5 ? "happy" : "calm", rest = M.weight(1).fillMaxSize();
    const book = (m, h) => stand(m, 120, h, null, h > 100 && feet(60, 120, 34, DARK), arms(22, 98, 62, 26, k >= 1 ? 140 : 25, DARK), rect(24, 10, 78, 98, PAGES, 6), rect(18, 6, 80, 98, COVER, 8), rect(18, 6, 14, 98, SPINE, 6), form("M74 6h14v" + (18 + 22 * k) + "l-7 -6l-7 6z", "#FF5C7A"), faceOf(64, 62, 54, mood, DARK, CHEEK), shine(38, 14, 22, 5), h < 100 && paws(14, 106, h, DARK));   // the ribbon grows with the pages
    const head = (m, color, more) => Column(m, say("Pages today", 15, FontWeight.SemiBold, color), big(n + " of " + GOAL, 40, color, M.weight(1, false)), more && say(n >= GOAL ? "Goal met" : GOAL - n + " to go", 15, FontWeight.Normal, color));
    const keys = (m, a, b) => Row(m, { horizontalArrangement: Arrangement.spacedBy(8) }, bubble("+5", null, action("add"), a, M.weight(1)), bubble("Undo", "arrowBendUpLeft", action("undo"), b, M.width(42), n > 0));
    if (W < 250 && H < 280) return shell({ ...O, shell: COVER, ink: "#FFFFFF" }, Row(rest, band(M.width(16).fillMaxHeight(), rect(0, 0, 16, 600, SPINE), [0.2, 0.8].map(y => rect(0, H * y - 4, 16, 8, "#FFD95A"))), Column(rest.padding({ start: 8, end: 14, bottom: 12 }), Row(head(M.weight(1).padding({ top: 14 }).heightIn({ max: 58 * ctx.fontScale }), "#FFFFFF"), W >= 170 && band(M.size(16, 56), form("M0 0h16v" + (30 + 24 * k) + "l-8 -7l-8 7z", "#FF5C7A"))), fit(rest.padding({ vertical: 4 }), 110, 56, null, faceOf(55, 28, 100, mood, DARK, CHEEK)), keys(M, ["#FFF6DC", DARK], [SPINE, "#FFFFFF"]))));   // so close that the cover is the ground
    const pair = [O.key, O.onKey], soft = [P("#F2BE2E", "#453A7A"), O.ink];
    if (H < 160) return shell(O, Row(rest.padding({ horizontal: 18, top: 10 }), { verticalAlignment: Alignment.CenterVertically }, head(M.weight(1), O.ink), keys(M.width(104), pair, soft)), floor(10, soft[0]));
    if (H < 280) return shell(O, Row(rest.padding({ start: 20, end: 12, top: 14 }), Column(rest.padding({ bottom: 8 }), head(M.weight(1), O.ink, H >= 190 * ctx.fontScale), keys(M.widthIn({ max: 190 }), pair, soft)), book(M.weight(0.85).fillMaxHeight(), 120)), floor(12, soft[0]));
    const room = H - 300 * ctx.fontScale, high = room > W ? 120 : 88;   // in a high cell it stands whole on the card
    return shell(O, head(M.padding({ horizontal: 14, top: 16 }).heightIn({ max: (room >= 56 ? 100 : 66) * ctx.fontScale }), O.ink, room >= 56), room >= 56 && book(rest.padding({ horizontal: 14, top: 4 }), high), card((room >= 56 ? M : rest).padding({ horizontal: 14, top: room >= 56 ? 0 : 6 }).fillMaxWidth(), P("#FFF6DC", "#3A3070"), DAYS.map(([day, p]) => Row(room >= 56 ? M.height(36 * ctx.fontScale) : M.weight(1), { verticalAlignment: Alignment.CenterVertically }, say(day, 15, FontWeight.SemiBold, O.ink, M.weight(1)), say(p + (W < 170 ? "" : " pages"), 15, FontWeight.Normal, O.ink)))), Box(M.fillMaxWidth().padding({ top: 10 }).background(soft[0]).padding({ horizontal: 14, vertical: 10 }), keys(M, pair, [P("#FFE79A", "#2B2350"), O.ink])));
  },
};

// 2. THE EXAMPLE for your build, a whole widget that passed these checks. Take its logic and sizes, never its look. Its head holds more of the functions.
// EXAMPLE, level 5. Build: a creature or a toy with moods and a diary. The request: "Home Screen widget: make a tamagotchi kind of pet that gets hungry if i dont feed it, make it cute"
// Level 5, flat and calm: a mint creature of 5 forms stands on a low band at the foot of a deep green ground; its height, ears and eyes are its mood. Learn: the mood word is the hero under the label and the creature the 1 bold move, sized by the room it is given (a Canvas with a viewport); hunger comes from ctx.now, the timeline brings the next moods, the diary is whole rows with the newest in the accent.
// widget.json: "updates": [{"kind": "clock", "origin": "inferred", "every": 120}]
// look: {"level":5,"idea":"How my pet feels and when it eats","hero":"the mood word under the label and its 4 hearts, over a mint creature that stands on a low band","verdict":"Happy / Fine / Hungry / Sulking / Asleep","archetype":"picture","palette":"green: a deep green ground #0E6B4E (dark #0B3B2D), a low band in track #37846C (dark #345C51), a mint accent #A9F0D0","type":"Default, label 15, the mood Bold 34 or 28, rows and facts 15, buttons 15 SemiBold"}

const M = Modifier, P = ColorProvider, middle = Alignment.CenterVertically;
const K = { ground: P("#0E6B4E", "#0B3B2D"), ink: P("#FFFFFF", "#FFFFFF"), soft: P("#CFE1DC", "#B1C0BC"), accent: P("#A9F0D0", "#A9F0D0"), onAccent: P("#0B3B2D", "#0B3B2D"), track: P("#37846C", "#345C51") };
// SYSTEM. K: the colors. E = edge(ctx).
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const label = (K, text, icon, m = M) => Row(m, { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? Icon(icon, M.size(20), { tint: K.ink }) : null, say(text, 15, FontWeight.Normal, K.soft));
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const heroFit = room => Math.min(...["Sulking", "No more!", "Feed me!"].map(w => heroSize(w, room)));   // 1 size for every word that a size can show, with room to spare
const pill = (text, onClick, fill, ink, m = M, high = 40, icon, enabled = true) => Button(m.height(high), { onClick, enabled, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ start: icon ? 12 : 14, end: icon ? 16 : 14 }) }, icon ? [Icon(icon, M.size(20), { bold: true }), Spacer(M.width(6))] : null, say(text, 15, FontWeight.SemiBold));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));   // how many rows show whole in about this room. pitch: 36 to 40 for 1 line, 48 to 52 for 2. These have room for large text
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });   // r 99: a pill
// THE PET. 5 flat forms in an s x s square, feet on its floor: 2 ears, a body, 2 eyes. The mood is its height, its ears and its eyes.
const HEART_H = 3 * 3600000;   // 1 heart lasts 3 hours, 4 hearts half a day
const MOOD = { happy: [0.74, 1, 1.1], fine: [0.66, 1, 1], hungry: [0.6, 1, 1.5], sulk: [0.52, 0, 0.35], sleep: [0.46, 0, 0.18] };   // body height, ears up, eye height
const pet = (mood, hop, m, says) => { const [bh, up, eye] = MOOD[mood], b = 100 * bh, top = 100 - b - (hop ? 6 : 0), e = 11;   // in 100 x 100, fitted to the room that m gives
  return Canvas(m.aspectRatio(1).semantics({ contentDescription: says }), { viewport: [100, 100] }, d => paint(d, [up ? [oval(16, top - 20, 22, 36, K.accent), oval(62, top - 20, 22, 36, K.accent)] : [oval(4, top + 8, 34, 20, K.accent), oval(62, top + 8, 34, 20, K.accent)],
    rect(10, top, 80, b, K.accent, 40), [33, 67].map(p => oval(p - e / 2, top + b * 0.4 - e * eye / 2, e, e * eye, K.onAccent))])); };
const hourOf = ctx => Number(new Intl.DateTimeFormat("en-US", { timeZone: ctx.timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date(ctx.now)));
const level = ctx => Math.max(0, Math.min(4, ctx.state.food - (ctx.now - (ctx.state.at || ctx.now)) / HEART_H));
const hatch = ctx => { const s = ctx.state; if (!s.born) { s.born = ctx.now; s.at = ctx.now; s.food = 1; s.log = [{ k: "meal", t: "First snack", at: ctx.now }, { k: "egg", t: "Hatched", at: ctx.now }, { k: "egg", t: "Egg came", at: ctx.now }]; } };
const note = (ctx, k, t, say) => { const s = ctx.state; if (k) s.log = [{ k, t, at: ctx.now }, ...s.log].slice(0, 12); s.say = say; s.sayAt = ctx.now; };

widget = {
  initialState: { born: 0, food: 1, at: 0, log: [], hop: 0, say: "", sayAt: 0, book: {} }, refreshMinutes: 360,   // book: which low sizes show the diary
  leftOut: { small: ["play"], tall: ["book"], large: ["book"] },   // small: feed alone; tall and large: the diary is always open
  async load(ctx) { hatch(ctx); },
  timeline(ctx) { const s = ctx.state, out = [], d = new Date(ctx.now), day = (n, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, h).getTime() + 1000;
    for (let k = Math.ceil(level(ctx)) - 1; k >= 0; k--) out.push((s.at || ctx.now) + (s.food - k) * HEART_H + 1000);   // each lost heart
    out.push(s.sayAt + 61000, day(0, 7), day(0, 22), day(1, 0), day(1, 7));   // the word goes, morning, night, 1 day older
    return [...new Set(out)].filter(at => at > ctx.now).sort((a, b) => a - b).map(at => ({ at, state: { hop: 0 } })); },
  actions: {
    feed(ctx) { hatch(ctx); const c = level(ctx); ctx.state.book[ctx.size] = 0; if (c > 3) return note(ctx, null, "", ctx.state.say === "Full!" ? "No more!" : "Full!"); ctx.state.food = Math.min(4, c + 1); ctx.state.at = ctx.now; ctx.state.hop = 0; note(ctx, "meal", "Meal", "Yum!"); },
    play(ctx) { hatch(ctx); const c = level(ctx); ctx.state.book[ctx.size] = 0; if (c <= 0) return note(ctx, null, "", ctx.state.say === "Feed me!" ? "Food!" : "Feed me!"); ctx.state.food = Math.max(0, c - 0.25); ctx.state.at = ctx.now; ctx.state.hop = ctx.state.hop ? 0 : 1; note(ctx, "play", "Play", "Whee!"); },
    book(ctx) { hatch(ctx); ctx.state.book[ctx.size] = ctx.state.book[ctx.size] ? 0 : 1; },
  },
  render(ctx) { const W = ctx.width, H = ctx.height, f = ctx.size, s = ctx.state, E = edge(ctx), c = level(ctx), n = Math.ceil(c), hr = hourOf(ctx), night = hr >= 22 || hr < 7;
    const fresh = s.say && ctx.now - s.sayAt < 60000, mood = night && !fresh ? "sleep" : n >= 3 ? "happy" : n === 2 ? "fine" : n === 1 ? "hungry" : "sulk";
    const word = fresh ? s.say : { sleep: "Asleep", happy: "Happy", fine: "Fine", hungry: "Hungry", sulk: "Sulking" }[mood], age = Math.floor((ctx.now - (s.born || ctx.now)) / 86400000);
    const clock = (ms, long) => new Intl.DateTimeFormat(ctx.locale, { ...(long ? { weekday: "short" } : {}), hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }).format(new Date(ms));
    const last = s.log.find(e => e.k === "meal"), food = c <= 0 ? "Out of food" : "Food till " + clock((s.at || ctx.now) + s.food * HEART_H), wide = f === "wide";
    const hero = room => say(word, heroFit(room), FontWeight.Bold, K.ink);   // 1 size for every word of a size
    const hearts = (m = M) => Canvas(m.padding({ vertical: 4 }).width(56).height(8).semantics({ contentDescription: n + " of 4 hearts" }), { viewport: [56, 8] }, d => paint(d, [0, 1, 2, 3].map(i => rect(i * 15, 0, 11, 8, i < n ? K.accent : K.track, 99))));   // 4 hearts: 1 lasts 3 hours
    const head = () => Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(10) }, label(K, "Pet"), hearts());   // the hearts beside the label
    const meta = t => say(t, 15, FontWeight.Normal, K.soft, M, { maxLines: 2 });
    const feed = m => pill("Feed", action("feed"), K.accent, K.onAccent, m, 44), round = name => disc(name === "play" ? "playFilled" : "book", name, action(name), K.track, K.ink, M, 44);
    // The pet stands on a low band that runs from edge to edge.
    const stage = (m, inset = 8, most) => Box(m.fillMaxWidth(), { contentAlignment: Alignment.BottomCenter }, Box(M.fillMaxWidth().height(f === "small" ? 12 : 20).background(K.track)), pet(mood, s.hop, (most ? M.size(most) : M.fillMaxHeight()).padding({ top: inset, bottom: f === "small" ? 6 : 12 }), "The pet, " + word));
    // The diary: whole rows of 1 size, the newest with the accent dot.
    const two = W < 250;   // narrow: the time under the name. The newest name is in the accent.
    const diary = (m, two = W < 250) => LazyColumn(m, items(s.log, e => row(e, s.log.indexOf(e), two)));
    const row = (e, i, two) => ( Row(M.fillMaxWidth().height(two ? (f === "small" ? 48 : 56) : 40), { verticalAlignment: middle },
      (two ? Column : Row)(M.weight(1), two ? { verticalArrangement: Arrangement.spacedBy(4) } : { verticalAlignment: middle }, say(e.t, 15, FontWeight.Medium, i ? K.ink : K.accent, two ? M : M.weight(1)), say(clock(e.at, !two), 15, FontWeight.Normal, K.soft))));
    const root = kids => Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize(), kids));
    const keys = (...more) => Row(M.fillMaxWidth().padding({ horizontal: E, bottom: E, top: 12 }), { horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: middle }, feed(M.weight(1)), round("play"), more);
    if (wide && H < 160) { const side = W < 320 ? 0 : H - 2 * E, mini = side ? null : pet(mood, s.hop, M.size(28), "The pet, " + word);   // narrow: a small pet beside the label
      return root([Row(M.fillMaxSize().padding({ horizontal: E }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, Column(M.weight(1), Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, label(K, "Pet"), mini), hero(W - 2 * E - 126 - side), hearts()), side ? pet(mood, s.hop, M.size(side), "The pet, " + word) : null, feed(M), round("play"))]); }
    if (f === "small") { const open = s.book.small && s.log.length, hs = Math.min(28, heroSize(word, W - 2 * E)), tight = H - 116 - hs * 1.25 < 48, beside = tight;   // no room for the band: the pet stands beside the label, the word is 20
      return root([Row(M.fillMaxWidth().padding({ start: E, end: 12, top: 12 }), { verticalAlignment: middle }, label(K, "Pet", null, M.weight(1).padding({ top: E - 12 })), beside && !open ? pet(mood, s.hop, M.size(28).padding({ end: 8 }), "The pet, " + word) : null, disc("book", "book", action("book"), K.track, K.ink, M, 40)),
        open ? null : Row(M.fillMaxWidth().padding({ horizontal: E, top: 4 }), { verticalAlignment: Alignment.Bottom }, Column(M.weight(1), say(word, beside ? 20 : hs, FontWeight.Bold, K.ink), hearts())),
        open ? diary(M.weight(1).fillMaxWidth().padding({ horizontal: E }), true) : tight ? Spacer(M.weight(1)) : stage(M.weight(1), 4), Row(M.fillMaxWidth().padding({ horizontal: E, bottom: 12, top: open ? 4 : 8 }), pill("Feed", action("feed"), K.accent, K.onAccent, M.fillMaxWidth(), 40))]); }
    if (wide) { const open = s.book.wide && s.log.length, side = Math.round(W * 0.42);
      return root([Row(M.weight(1).fillMaxWidth(), Column(M.weight(1).fillMaxHeight().padding({ start: E, top: E }), head(), hero(W - side - 2 * E), meta(W < 320 ? food.replace("Food till ", "Till ") : food + " \u00B7 age " + age + " d"), Spacer(M.weight(1))),
        open ? diary(M.width(side).fillMaxHeight().padding({ end: E, top: E }), true) : stage(M.width(side).fillMaxHeight(), E, Math.min(side - 16, H - 76 - E - 32))), keys(round("book"))]); }
    // Tall and large: the head, the pet on its band, whole rows of the diary, the keys.
    const big = f === "large", facts = big && W >= 320, room = W - 2 * E - (facts ? 110 : 0), headH = E + (20 + heroFit(room) * 1.25 + 22) * ctx.fontScale;
    const k = Math.max(1, Math.min(s.log.length, fits(H - headH - (W < 170 ? 124 : 76) - 60, two ? 56 : 40, ctx))), shown = H - headH - (W < 170 ? 124 : 76) - k * (two ? 56 : 40) * ctx.fontScale >= 56;   // no room for the pet: the rows take it
    return root([Row(M.fillMaxWidth().padding({ horizontal: E, top: E }), { verticalAlignment: Alignment.Top }, Column(M.weight(1), head(), hero(room), meta(W < 180 ? food.replace("Food till ", "Till ") : food)),
        facts ? Column(M.width(110), { horizontalAlignment: Alignment.End, verticalArrangement: Arrangement.spacedBy(4) }, meta("Last meal"), say(last ? clock(last.at) : "None", 15, FontWeight.SemiBold, K.ink), meta("Age " + age + " d")) : null),
      shown ? stage(M.weight(1)) : null, shown ? null : Spacer(M.height(8)), diary((M.fillMaxWidth().height(k * (two ? 56 : 40) * ctx.fontScale)).padding({ horizontal: E })), shown ? null : Spacer(M.weight(1)), W < 170 ? Column(M.fillMaxWidth().padding({ horizontal: E, bottom: E, top: 8 }), { verticalArrangement: Arrangement.spacedBy(8) }, feed(M.fillMaxWidth()), pill("Play", action("play"), K.track, K.ink, M.fillMaxWidth(), 44)) : keys()]);
  },
};
