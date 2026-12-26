// How the content machine learns, with plain rules and no AI: it reads what each video did, says which step loses people,
// and works out the next batch. Pure functions, shared by the server (pulse.js) and the page «وين رانا دروك».
const TYPES = { funny: 'موقف مضحك', story: 'قصة قديمة', tip: 'سؤال ونصيحة', clinic: 'كلام للعيادة', off: 'خارج الأسنان' };
const HOOKS = { ask: 'سؤال', number: 'رقم أو تاريخ', twist: 'حاجة غريبة', plain: 'كلام عادي' };
const HOURS = { noon: 'العصر', night: 'السهرة', other: 'وقت آخر' };
const DAY = 864e5;

const DEFAULTS = {
  goals: { skip: 40, watch: 18, talk: 5, answer: 40, finish: 50 },
  weights: { stop: 35, watch: 35, talk: 20, reach: 10 },
  explore: 30, batch: 14, minViews: 100, wait: 72,
  modes: {}, // type -> more | less | off (nothing = the machine decides)
  skipClinic: true, focus: '', checks: {}, checkBatch: '',
  // targets the owner can change, by number of months since `start`. They are aims, not predictions.
  start: '2026-12-27',
  map: [
    { m: 3, views: 100000, answers: 300, clients: 3 }, { m: 6, views: 400000, answers: 1000, clients: 6 },
    { m: 12, views: 1500000, answers: 4000, clients: 15 }, { m: 18, views: 4000000, answers: 9000, clients: 25 }, { m: 24, views: 8000000, answers: 20000, clients: 40 }],
};

/* ---------- what kind of video is it ---------- */
const bare = s => String(s || '').replace(/#\S+/g, ' ').replace(/\s+/g, ' ').trim();
const firstLine = s => String(s || '').split('\n').map(x => x.trim()).find(Boolean) || '';
function typeOf(text) {
  const t = bare(text);
  if (/عطور|عطورك|متجر/.test(t)) return 'off';
  if (/^دكتور|عيادتك|إعلاناتك|ميزاني|أصحاب عيادات|BasmaRise وكالة|فلوس الإعلانات|مكالمة تعارف/i.test(t.replace(/عندك عيادة أسنان.*/, '').slice(0, 170))) return 'clinic'; // our stories end with one line for clinics: it doesn't count
  if (/😅|😂|بفضيحة/.test(t) || /#(كوميديا|مواقف_مضحكة)/.test(text)) return 'funny';
  if (/(^|\D)1[0-9]{3}(\D|$)|\d{3,4} عام|آلاف السنين|مئات السنين|قبل .{0,14}(عام|سنة)|الحكاية|قصة|الصور القديمة/.test(t)) return 'story';
  return 'tip';
}
function hookOf(text) {
  const t = firstLine(text);
  if (/[؟?]/.test(t) || /^(هل|لماذا|ليش|كيف|من|متى)\s/.test(t)) return 'ask';
  if (/\d|[٠-٩]/.test(t)) return 'number';
  if (/…|!|لكن|ورجع|بدل|كلمة واحدة|ميت/.test(t)) return 'twist';
  return 'plain';
}
const riyadh = at => new Date(Date.parse(at) + 3 * 36e5).getUTCHours();
const hourOf = at => { const h = riyadh(at); return h >= 12 && h < 18 ? 'noon' : h >= 18 ? 'night' : 'other'; };
const label = p => ({ ...p, type: p.typeSet || typeOf(p.text), hook: hookOf(p.text), hour: hourOf(p.at) });

/* ---------- judging ---------- */
const cap = (v, a, b) => Math.min(b, Math.max(a, v)), avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const keyOf = p => bare(p.text).replace(/[^\u0621-\u064a0-9 ]/g, '').replace(/ +/g, ' ').trim().slice(0, 34);
const counts = (p, cfg) => p.type !== 'off' && !(cfg.skipClinic && p.type === 'clinic');
// Old enough and seen by enough people to say something. Pictures (no watch time) say nothing about videos.
const ripe = (p, cfg, now = Date.now()) => p.watch > 0 && counts(p, cfg) && p.views >= cfg.minViews && now - Date.parse(p.at) >= cfg.wait * 36e5;
// 50 = exactly what we aim for, 100 = twice as good.
function scoreOf(p, cfg, usual) {
  const g = cfg.goals, w = cfg.weights, parts = {
    stop: p.skip == null ? null : (100 - p.skip) / Math.max(1, 100 - g.skip), watch: p.watch / Math.max(1, g.watch),
    talk: (p.comments * 1000 / Math.max(1, p.views)) / Math.max(.1, g.talk), reach: usual ? p.views / usual : 1 };
  let sum = 0, all = 0;
  for (const k of Object.keys(parts)) if (parts[k] != null && w[k] > 0) { sum += cap(parts[k], 0, 2) * w[k]; all += +w[k]; }
  return all ? Math.round(sum / all * 50) : 0;
}
// One video on three channels is one lesson: its scores are averaged.
function judged(posts, cfg, now) {
  const ok = posts.map(label).filter(p => ripe(p, cfg, now)), usual = {};
  for (const pl of new Set(ok.map(p => p.platform))) usual[pl] = median(ok.filter(p => p.platform === pl).map(p => p.views));
  const by = new Map();
  for (const p of ok) { const k = keyOf(p); if (!by.has(k)) by.set(k, []); by.get(k).push({ ...p, score: scoreOf(p, cfg, usual[p.platform]) }); }
  return [...by.values()].map(v => ({ ...v[0], score: Math.round(avg(v.map(x => x.score))), channels: v.length }));
}
// A few videos can be lucky: each group is pulled towards the general average until it has enough of its own.
const PULL = 4;
function arms(videos, dim, names) {
  const mean = videos.length ? avg(videos.map(v => v.score)) : 50;
  return names.map(k => { const v = videos.filter(x => x[dim] === k); return { k, n: v.length, raw: Math.round(avg(v.map(x => x.score))), est: Math.round((v.reduce((a, x) => a + x.score, 0) + PULL * mean) / (v.length + PULL)), sure: v.length >= 8 ? 2 : v.length >= 3 ? 1 : 0 }; });
}

/* ---------- the next batch ---------- */
function share(total, list) { // [{k, w}] -> whole numbers that add up to total
  const sum = list.reduce((a, x) => a + x.w, 0); if (!sum || total <= 0) return {};
  const parts = list.map(x => ({ k: x.k, v: total * x.w / sum })), out = {}; let left = total;
  parts.forEach(p => { out[p.k] = Math.floor(p.v); left -= out[p.k]; });
  parts.sort((a, b) => (b.v % 1) - (a.v % 1)).slice(0, left).forEach(p => out[p.k]++);
  return out;
}
const MODE = { more: 2, less: .4, off: 0 };
function recipe(videos, cfg) {
  const kinds = ['funny', 'story', 'tip', ...(cfg.skipClinic && !cfg.modes.clinic ? [] : ['clinic'])].filter(k => cfg.modes[k] !== 'off');
  const types = arms(videos, 'type', kinds), hooks = arms(videos, 'hook', Object.keys(HOOKS).filter(k => k !== 'plain')), hours = arms(videos, 'hour', ['noon', 'night']);
  if (!types.length) return { slots: [], mix: {}, types, hooks, hours };
  const mode = k => MODE[cfg.modes[k]] ?? 1, proven = types.filter(t => t.sure > 0), known = proven.length > 0, tries = Math.round(cfg.batch * cfg.explore / 100);
  // sure part: only kinds with 3 judged videos or more, more slots to what works (cube: a small lead stays small). trying part: more slots to what we know least.
  const sure = share(cfg.batch - tries, (known ? proven : types).map(t => ({ k: t.k, w: (known ? (t.est / 50) ** 3 : 1) * mode(t.k) }))), test = share(tries, types.map(t => ({ k: t.k, w: mode(t.k) / (t.n + 1) })));
  const best = a => [...a].sort((x, y) => y.est - x.est || x.n - y.n), least = a => [...a].sort((x, y) => x.n - y.n);
  const bag = [...Object.entries(sure).flatMap(([k, n]) => Array.from({ length: n }, () => ({ type: k, why: known ? 'sure' : 'test' }))), ...Object.entries(test).flatMap(([k, n]) => Array.from({ length: n }, () => ({ type: k, why: 'test' })))];
  const slots = []; let last = '';
  while (bag.length) { // never the same kind twice in a row when it can be avoided; the most frequent first
    const left = {}; bag.forEach(b => { left[b.type] = (left[b.type] || 0) + 1; });
    const i = bag.map((b, x) => ({ x, v: left[b.type] - (b.type === last ? 100 : 0) })).sort((a, b) => b.v - a.v || a.x - b.x)[0].x;
    const s = bag.splice(i, 1)[0], at = slots.length; last = s.type;
    slots.push({ ...s, hook: (s.why === 'sure' ? best(hooks)[at % 2] : least(hooks)[at % hooks.length]).k, hour: at % 2 ? 'night' : 'noon' });
  }
  const mix = {}; slots.forEach(s => { mix[s.type] = (mix[s.type] || 0) + 1; });
  return { slots, mix, types, hooks, hours };
}

/* ---------- one thing at a time ---------- */
// In the order a person lives it: sees, stays, writes, answers, finishes. `result` = what we get when it is right.
const RULES = [
  { k: 'skip', name: 'يخطّو الفيديو', unit: '%', low: true, need: 5, of: 'فيديو', result: '6 من كل 10 يبقاو بعد الثواني الأولى', fix: 'نبدّلو أول جملة وأول صورة برك' },
  { k: 'watch', name: 'يبقاو يتفرجو', unit: 'ثانية', need: 5, of: 'فيديو', result: 'نص الفيديو يتشاف، وإنستغرام يوزعو كثر', fix: 'نقصّرو الوسط ونقدّمو المفاجأة' },
  { k: 'talk', name: 'يكتبو تعليق', unit: 'في كل 1000', need: 1000, of: 'مشاهدة', result: '5 ناس يكتبو من كل 1000 مشاهدة', fix: 'نبدّلو الكلمة والهدية، ونخلّيو الطلب واحد' },
  { k: 'answer', name: 'يجاوبو في الخاص', unit: '%', need: 20, of: 'تعليق', result: '4 من كل 10 معلّقين نعرفو شكون هوما', fix: 'نقصّرو الرسالة الأولى' },
  { k: 'finish', name: 'يكمّلو الأسئلة', unit: '%', need: 20, of: 'شخص', result: 'نص الناس يعطيونا الجواب كامل', fix: 'ننحّيو السؤال اللي يحبسو عنده' },
];
function rules({ posts, people, cfg, now = Date.now() }) {
  const mine = posts.map(label).filter(p => counts(p, cfg) && p.watch > 0), recent = mine.filter(p => ripe(p, cfg, now)).sort((a, b) => b.at.localeCompare(a.at));
  const since = mine.filter(p => p.at >= cfg.start), n = {}, v = {}, ig = recent.filter(p => p.skip != null).slice(0, 14), last = recent.slice(0, 28);
  n.skip = ig.length; v.skip = avg(ig.map(p => p.skip));
  n.watch = new Set(last.map(keyOf)).size; v.watch = avg(last.map(p => p.watch));
  const views = since.reduce((a, p) => a + p.views, 0), said = since.reduce((a, p) => a + p.comments, 0), onIg = since.filter(p => p.platform === 'instagram').reduce((a, p) => a + p.comments, 0);
  n.talk = views; v.talk = views ? said * 1000 / views : 0;
  n.answer = onIg; v.answer = onIg ? Math.min(100, people.all * 100 / onIg) : 0;
  n.finish = people.patients; v.finish = people.patients ? people.done * 100 / people.patients : 0;
  return RULES.map(r => {
    const goal = +cfg.goals[r.k], val = Math.round(v[r.k] * 10) / 10, ratio = r.low ? (100 - val) / Math.max(1, 100 - goal) : val / Math.max(.1, goal), wait = n[r.k] < r.need;
    return { ...r, now: n[r.k] ? val : null, goal, n: n[r.k], ratio: Math.round(ratio * 100) / 100, state: wait ? 'wait' : ratio >= 1 ? 'good' : ratio >= .8 ? 'near' : 'bad' };
  });
}
function focusOf(list, cfg) {
  if (cfg.focus && list.some(r => r.k === cfg.focus)) return { ...list.find(r => r.k === cfg.focus), pinned: true };
  const open = list.filter(r => r.state === 'bad' || r.state === 'near').sort((a, b) => a.ratio - b.ratio)[0];
  return open || null; // null = not enough numbers yet, or everything is on target
}

/* ---------- lessons ---------- */
function lessons(videos) {
  const out = [], pair = (dim, names, say) => {
    const a = arms(videos, dim, Object.keys(names)).filter(x => x.n >= 3).sort((x, y) => y.est - x.est);
    if (a.length > 1 && a[0].est - a.at(-1).est >= 5) out.push({ id: `${dim}-${a[0].k}-${a.at(-1).k}`, text: say(names[a[0].k], names[a.at(-1).k]), n: a[0].n + a.at(-1).n });
  };
  pair('type', TYPES, (x, y) => `«${x}» يخدم خير من «${y}». نكثّرو من الأول.`);
  pair('hook', HOOKS, (x, y) => `البداية بـ«${x}» تحبس الناس خير من «${y}».`);
  pair('hour', HOURS, (x, y) => `النشر في «${x}» خير من «${y}».`);
  return out;
}

/* ---------- before publishing ---------- */
const CHECKS = [
  { k: 'hook', t: 'أول جملة قصيرة وفيها سؤال ولا غرابة', r: 'أقل من 4 من 10 يخطّو' },
  { k: 'frame', t: 'أول صورة: وجه ولا حاجة غريبة، بلا لوغو', r: 'العين تحبس قبل الصوت' },
  { k: 'sound', t: 'ما كانش ثانية ساكتة، والصوت فوق الموسيقى', r: 'يبقاو 18 ثانية وزيد' },
  { k: 'one', t: 'طلب واحد: كلمة وحدة في التعليق', r: '5 تعليقات من كل 1000 مشاهدة' },
  { k: 'gift', t: 'الهدية تستاهل: حاجة يستعملها اليوم', r: 'التعليق يولي سهل عليه' },
  { k: 'reply', t: 'الرسالة الأولى سطر واحد وزوج اختيارات', r: '4 من 10 يجاوبو' },
  { k: 'true', t: 'كل معلومة عندها مصدر، وما كانش وعد طبي', r: 'العيادة تثق فينا' },
];
function hookCheck(s) {
  const t = String(s || '').trim(), words = t.split(/\s+/).filter(Boolean).length;
  return [
    { ok: words > 0 && words <= 9, t: words > 9 ? `طويلة: ${words} كلمات. خليها 9 ولا أقل` : 'قصيرة' },
    { ok: !/^(دكتور|أهلا|أهلاً|مرحبا|مرحباً|السلام|هل تعلم|اليوم سنتكلم)/.test(t), t: /^دكتور/.test(t) ? 'تبدا بـ«دكتور»: الناس العاديين يخطّو' : 'تبدا مباشرة، بلا تحية' },
    { ok: hookOf(t) !== 'plain', t: hookOf(t) === 'plain' ? 'ما فيهاش سؤال ولا رقم ولا غرابة' : `فيها ${HOOKS[hookOf(t)]}` },
    { ok: !/عرض|خصم|احجز|اتصل|أفضل عيادة|سارع/.test(t), t: /عرض|خصم|احجز|اتصل|أفضل عيادة|سارع/.test(t) ? 'تشبه إعلان' : 'ما تشبهش إعلان' },
  ];
}

/* ---------- the owner's settings ---------- */
const n0 = (v, a, b, d) => { const x = Number(v); return Number.isFinite(x) ? cap(x, a, b) : d; };
function config(c = {}) {
  const d = DEFAULTS, g = c.goals || {}, w = c.weights || {};
  return {
    goals: { skip: n0(g.skip, 10, 90, d.goals.skip), watch: n0(g.watch, 3, 90, d.goals.watch), talk: n0(g.talk, .5, 100, d.goals.talk), answer: n0(g.answer, 5, 100, d.goals.answer), finish: n0(g.finish, 5, 100, d.goals.finish) },
    weights: Object.fromEntries(Object.keys(d.weights).map(k => [k, n0(w[k], 0, 100, d.weights[k])])),
    explore: n0(c.explore, 0, 100, d.explore), batch: Math.round(n0(c.batch, 4, 28, d.batch)), minViews: n0(c.minViews, 10, 100000, d.minViews), wait: n0(c.wait, 24, 168, d.wait),
    modes: Object.fromEntries(Object.entries(c.modes || {}).filter(([k, v]) => TYPES[k] && k !== 'off' && v in MODE)),
    skipClinic: c.skipClinic !== false, focus: RULES.some(r => r.k === c.focus) ? c.focus : '',
    checks: Object.fromEntries(CHECKS.filter(x => (c.checks || {})[x.k]).map(x => [x.k, true])), checkBatch: String(c.checkBatch || '').slice(0, 20),
    start: /^\d{4}-\d\d-\d\d$/.test(c.start || '') ? c.start : d.start,
    map: d.map.map((x, i) => { const y = (c.map || [])[i] || {}; return { m: x.m, views: Math.round(n0(y.views, 0, 1e9, x.views)), answers: Math.round(n0(y.answers, 0, 1e7, x.answers)), clients: Math.round(n0(y.clients, 0, 1000, x.clients)) }; }),
  };
}
module.exports = { TYPES, HOOKS, HOURS, RULES, CHECKS, DEFAULTS, DAY, typeOf, hookOf, hourOf, label, ripe, judged, arms, recipe, rules, focusOf, lessons, hookCheck, config, keyOf };
