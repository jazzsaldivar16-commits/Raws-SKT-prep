'use strict';
/* ============================================================ utilities */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const pct = x => Math.round(x * 100);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* sample mode keeps its own keys, so trying the app out never touches real progress */
let DEMO = false; try { DEMO = localStorage.getItem('skt-demo') === '1'; } catch (e) {}
const LSP = DEMO ? 'sktdemo:' : 'skt:';
const ls = { get(k, d) { try { const v = localStorage.getItem(LSP + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
             set(k, v) { try { localStorage.setItem(LSP + k, JSON.stringify(v)); } catch (e) {} } };
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
const ICON = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5L20 7"/></svg>',
  cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v10"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/></svg>',
  quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6"/></svg>',
};

/* ============================================================ sync store
   Each named document lives in localStorage (always) and, when the viewer is
   signed in, in this artifact's private per-user db at data/users/<id>/<name>.
   Merges are per-entry by timestamp so two devices never clobber each other. */
const MERGE = {
  best: (a = {}, b = {}) => { const o = { ...a }; for (const k in b) { const lo = k.startsWith('match'); if (o[k] == null || (lo ? b[k] < o[k] : b[k] > o[k])) o[k] = b[k]; } return o; },
  first: (a = {}, b = {}) => { const o = { ...a }; for (const k in b) o[k] = o[k] ? Math.min(o[k], b[k]) : b[k]; return o; },
  map: (a = {}, b = {}) => { const o = { ...a }; for (const k in b) if (!o[k] || (b[k].t || 0) > (o[k].t || 0)) o[k] = b[k]; return o; },
  days: (a = {}, b = {}) => { const o = { ...a }; for (const k in b) { const x = o[k] || {}, y = b[k]; const m = {}; for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) m[f] = Math.max(x[f] || 0, y[f] || 0); o[k] = m; } return o; },
};
function mergeDoc(name, a, b) {
  if (!a) return b; if (!b) return a;
  if (name.startsWith('srs-') || name.startsWith('hl-')) return { items: MERGE.map(a.items, b.items) };
  if (name === 'reading') return { les: MERGE.map(a.les, b.les), last: (a.last?.t || 0) > (b.last?.t || 0) ? a.last : b.last };
  if (name === 'stats') return { days: MERGE.days(a.days, b.days), tests: [...new Map([...(a.tests || []), ...(b.tests || [])].map(t => [t.id, t])).values()].sort((x, y) => y.t - x.t).slice(0, 30), flags: MERGE.map(a.flags, b.flags), best: MERGE.best(a.best, b.best), badges: MERGE.first(a.badges, b.badges) };
  if (name === 'custom') return { items: MERGE.map(a.items, b.items) };
  return (a.t || 0) >= (b.t || 0) ? a : b; // settings
}
const Store = {
  db: null, uid: null, docs: {}, timers: {}, inflight: {}, again: {}, status: 'local',
  names() { return ['settings', 'stats', 'reading', 'custom', ...DOC_IDS.map(d => 'srs-' + d), ...DOC_IDS.map(d => 'hl-' + d)]; },
  initLocal() { for (const n of this.names()) this.docs[n] = ls.get('doc:' + n, null) || this.blank(n); },
  blank(n) { return n === 'settings' ? { t: 0, newPerDay: 20, readFirst: true, goal: 40 } : n === 'stats' ? { days: {}, tests: [], flags: {}, best: {}, badges: {} } : n === 'reading' ? { les: {}, last: null } : { items: {} }; },
  get(n) { return this.docs[n] || (this.docs[n] = this.blank(n)); },
  ref(n) { return this.db.collection('data/users/' + this.uid).doc(n); },
  async connect() {
    if (DEMO || !window.claude?.use) { this.setStatus('local'); return; }
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      const id = user ? await user.id() : null;
      if (!db || !id) { this.setStatus('local'); return; }
      this.db = db; this.uid = id;
      await this.pull();
      this.setStatus('on');
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.pull().then(() => render(true)); });
    } catch (e) { this.setStatus('local'); }
  },
  async pull() {
    if (!this.db) return;
    this.setStatus('busy');
    const names = this.names();
    const snaps = await Promise.all(names.map(n => this.ref(n).get().catch(() => null)));
    names.forEach((n, i) => {
      const remote = snaps[i]?.exists ? snaps[i].data() : null;
      const local = this.docs[n];
      const merged = mergeDoc(n, local, remote ? JSON.parse(JSON.stringify(remote)) : null) || this.blank(n);
      this.docs[n] = merged; ls.set('doc:' + n, merged);
      // push local-only changes up
      if (JSON.stringify(merged) !== JSON.stringify(remote) && (remote || !isBlank(n, merged))) this.save(n);
    });
    this.setStatus('on');
  },
  save(n) { // debounce, then one write at a time per document
    ls.set('doc:' + n, this.docs[n]);
    if (!this.db) return;
    clearTimeout(this.timers[n]);
    this.timers[n] = setTimeout(() => this.flush(n), 1500);
  },
  async flush(n) {
    if (this.inflight[n]) { this.again[n] = true; return; }
    this.inflight[n] = true; this.setStatus('busy');
    try { await this.ref(n).set(JSON.parse(JSON.stringify(this.docs[n]))); }
    catch (e) { if (e?.code === 'unavailable') setTimeout(() => this.flush(n), 3000 + Math.random() * 2000); else if (e?.code === 'quota_exceeded') toast('Sync storage is full'); }
    this.inflight[n] = false;
    if (this.again[n]) { this.again[n] = false; this.flush(n); } else if (!Object.values(this.inflight).some(Boolean)) this.setStatus('on');
  },
  setStatus(s) {
    this.status = s;
    $$('[data-sync]').forEach(e => { e.textContent = s === 'on' ? 'Synced to your account' : s === 'busy' ? 'Syncing…' : 'Saved on this device'; });
  },
};
function isBlank(n, d) { return JSON.stringify(d) === JSON.stringify(Store.blank(n)); }

/* ============================================================ app config (community edition) */
const APP = {
  name: 'RAWS SKT Prep', version: '2.1.0',
  sourceUrl: 'https://www.studyguides.af.mil/eWorld/',
  supportEmail: 'skolin37@yahoo.com', // contact address to turn on "Send feedback" and flagged-question reports
};
const NATIVE = window.Capacitor?.isNativePlatform?.() || false;
const PREVIEW = !NATIVE && document.documentElement.dataset.preview === '1';
const plugin = n => window.Capacitor?.Plugins?.[n] || null;

/* backup / restore: every progress document plus a version tag */
async function exportBackup() {
  const data = JSON.stringify({ app: 'raws-skt-prep', v: 1, t: Date.now(), docs: Store.docs });
  const name = 'raws-skt-backup-' + today() + '.json';
  try {
    if (NATIVE && plugin('Filesystem') && plugin('Share')) {
      const r = await plugin('Filesystem').writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' });
      await plugin('Share').share({ title: 'RAWS SKT Prep backup', text: 'My RAWS SKT Prep progress backup', files: [r.uri], dialogTitle: 'Save or send your backup' });
    } else if (window.claude?.use) {
      const dl = await claude.use('downloads'); if (!dl) return toast('Saving files isn’t available in this view');
      await dl.save({ filename: name, data });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('The backup couldn’t be saved'); }
}
async function importBackup(file) {
  try {
    const j = JSON.parse(await file.text());
    if (j?.app !== 'raws-skt-prep' || !j.docs) return toast('That file isn’t a RAWS SKT Prep backup');
    for (const n of Store.names()) if (j.docs[n]) { Store.docs[n] = mergeDoc(n, Store.get(n), j.docs[n]); Store.save(n); }
    rebuildIndex(); render(); toast('Backup restored');
  } catch (e) { toast('That backup file couldn’t be read'); }
}
/* ============================================================ content */
let M = null, BANK = [], ITEM = {}, LES = {}, LES_ORDER = [], DOC_IDS = [], KEYS = {};
const cache = { doc: {}, figs: {} };
const getDoc = id => cache.doc[id] || (cache.doc[id] = fetch('content/' + id + '.json').then(r => r.json()));
const getFigs = id => cache.figs[id] || (cache.figs[id] = fetch('content/' + id + '.figs.json').then(r => r.json()).catch(() => ({})));
const DOC_CODE = { a1: '1C853A · Vol 1', a2: '1C853A · Vol 2', a3: '1C853A · Vol 3', a4: '1C853A · Vol 4', a4s: '1C853A · Vol 4 Supp', b1s: '1C853B · Vol 1 Supp', b2: '1C853B · Vol 2', b3: '1C853B · Vol 3', wcm: 'AFQTP 1C8X3-201D' };
const docOf = id => M.docs.find(d => d.id === id);

/* Cross-volume topics: point at existing lessons (and the part of each lesson
   that matters) so reading progress and card schedules stay shared. `q` is the
   questions that belong to the topic: 'all' for the whole lesson, or item ids. */
const TOPICS = [{
  id: 'te', code: 'Across all volumes', title: 'Test Equipment',
  blurb: 'The test equipment material from your CDCs and the 201D, gathered in one place. Lessons open in their volume, and your progress counts in both places.',
  groups: [
    { title: 'Managing TMDE', rows: [
      { lid: 'wcm-204', focus: 'Calibration, PMEL, TMDE labels and authorizations', q: 'all' } ] },
    { title: 'Meters and troubleshooting', rows: [
      { lid: 'b3-404', focus: 'Troubleshooting methods and multimeter / continuity readings', q: 'all' } ] },
    { title: 'Radar and IFF test sets', rows: [
      { lid: 'a2-213', focus: 'The seven functions of the AN/UPM–155 test set', q: 'all' },
      { lid: 'a4-609', focus: 'AN/UPM–145 radar test set: controls and modes', jump: 'AN/UPM–145 radar test set', q: ['a4:st:609:9', 'a4:st:609:10', 'a4:ure:30', 'a4:ure:31'] },
      { lid: 'a2-216', focus: 'Built-in performance monitoring and fault indicators', jump: 'Performance monitoring', q: ['a2:st:216:3'] } ] },
    { title: 'RF test points and measurements', rows: [
      { lid: 'a2-215', focus: 'Directional couplers: sampling and injecting test signals', jump: 'Directional coupler', q: ['a2:st:215:8', 'a2:st:215:9'] },
      { lid: 'b2-203', focus: 'Localizer RF measurement function: thru lines and detectors', jump: 'Radio frequency measurement function', q: ['b2:st:203:31', 'b2:st:203:34'] },
      { lid: 'b2-203', focus: 'Localizer ground checks and measurement areas', jump: 'Ground checks', q: ['b2:st:203:36', 'b2:st:203:37', 'b2:ure:24'] } ] },
    { title: 'Calibration and flight checks', rows: [
      { lid: 'b2-219', focus: 'Ground calibration before a flight check, and the flight check equipment', jump: 'Workcenter supervisor responsibilities', q: ['b2:st:219:9'] } ] },
  ],
}];
const topicOf = id => TOPICS.find(t => t.id === id);
const topicRows = T => T.groups.flatMap(g => g.rows).filter(r => LES[r.lid]);
const topicLids = T => [...new Set(topicRows(T).map(r => r.lid))];
function topicItems(T) {
  const out = new Set();
  for (const r of topicRows(T)) for (const it of allItems()) if (it.lid === r.lid && (r.q === 'all' || r.q.includes(it.id))) out.add(it);
  return [...out];
}
function topicProgress(T) {
  const lids = topicLids(T), rd = Store.get('reading').les, its = topicItems(T);
  const w = lids.reduce((a, l) => a + (LES[l].words || 1), 0), rw = lids.reduce((a, l) => a + (rd[l] ? LES[l].words || 1 : 0), 0);
  return { read: w ? rw / w : 0, mastery: its.length ? its.reduce((a, i) => a + itemMastery(i), 0) / its.length : 0, n: its.length, lessons: lids.length };
}
/* questions whose stem was cut off in the source file, restored from the lesson text */
const QFIX = { 'b3:ure:21': 'Bonds in the earth electrode subsystem normally are direct permanent bonds and do not exceed a resistance of how many milliohms?' };
async function loadContent() {
  const [m, b, k] = await Promise.all([
    fetch('content/manifest.json').then(r => r.json()),
    fetch('content/bank.json').then(r => r.json()),
    fetch('content/keys.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
  ]);
  M = m; KEYS = k.keys || k; DOC_IDS = M.docs.map(d => d.id);
  for (const d of M.docs) for (const u of d.units) {
    const add = (l, s) => { const L = { ...l, doc: d.id, unit: u, sect: s, order: LES_ORDER.length }; LES[l.id] = L; LES_ORDER.push(L); };
    u.lessons.forEach(l => add(l, null)); u.sections.forEach(s => s.lessons.forEach(l => add(l, s)));
  }
  // generated question sets live in their own files (gen-<doc>.json); missing files are fine
  const gens = await Promise.all(DOC_IDS.map(d => fetch('content/gen-' + d + '.json').then(r => r.ok ? r.json() : null).catch(() => null)));
  BANK = b.items.concat(...gens.filter(Boolean).map(g => g.items));
  rebuildIndex();
}
function rebuildIndex() {
  ITEM = {};
  for (const it of BANK) {
    if (QFIX[it.id]) it.q = QFIX[it.id];
    if (it.ch) it.ch = it.ch.map(c => c.replace(/\s*Please read the unit menu.*$/, '').replace(/\s+\d[–-]$/, ''));
    if (it.k === 'mcq' && it.a == null) { const key = KEYS[it.id]; if (key) { it.a = key.a; it.why = key.e || it.why; } }
    it.lid = it.les ? it.doc + '-' + it.les : null;
    ITEM[it.id] = it;
  }
  for (const it of Object.values(Store.get('custom').items)) if (!it.del) { const c = { ...it, lid: it.les ? it.doc + '-' + it.les : null }; ITEM[c.id] = c; }
}
const allItems = () => Object.values(ITEM).filter(it => !(it.k === 'mcq' && it.a == null));
const lessonText = async lid => {
  const L = LES[lid]; const d = await getDoc(L.doc);
  return d.blocks.filter(b => b.les === L.n).map(b => b.t === 'table' ? b.rows.map(r => r.join(' | ')).join('\n') : b.t === 'fig' ? '[' + b.cap + ']' : b.s).filter(Boolean).join('\n');
};

/* ============================================================ progress model */
const srsDoc = docId => Store.get('srs-' + docId).items;
const rec = it => srsDoc(it.doc)[it.id];
function settings() { return Store.get('settings'); }
function daysToTest() { const s = settings(); if (!s.testDate) return null; return Math.ceil((new Date(s.testDate + 'T08:00:00') - Date.now()) / DAY); }
function capDays() { const d = daysToTest(); return d && d > 0 ? Math.max(2, d / 2) : 60; }
/* Scheduling uses the open FSRS-5 memory model: every card has a stability S
   (days until recall drops to 90%) and a difficulty D from 1 to 10. Cards
   scheduled by older versions of the app are converted on their next review. */
const FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const recallAt = (r, when) => { const S = r.S ?? Math.max(0.4, r.i || 0.4); return Math.pow(1 + (19 / 81) * Math.max(0, (when - (r.t || when)) / DAY) / S, -0.5); };
const initD = g => clamp(FW[4] - Math.exp(FW[5] * (g - 1)) + 1, 1, 10);
function schedule(old, g) {
  const now = Date.now(), G = g + 1, r = { n: 0, l: 0, c: 0, w: 0, ...(old || {}) };
  if (!old) { r.S = FW[G - 1]; r.D = initD(G); }
  else {
    const S = r.S ?? Math.max(0.4, r.i || 0.4), D = r.D ?? clamp(5 + (2.5 - (r.e || 2.5)) * 4, 1, 10), R = recallAt(old, now);
    if ((now - r.t) / DAY < 0.5) r.S = Math.max(0.1, S * (G >= 3 ? Math.max(1, Math.exp(FW[17] * (G - 3 + FW[18]))) : Math.exp(FW[17] * (G - 3 + FW[18]))));
    else if (G === 1) r.S = Math.max(0.1, Math.min(S, FW[11] * Math.pow(D, -FW[12]) * (Math.pow(S + 1, FW[13]) - 1) * Math.exp(FW[14] * (1 - R))));
    else r.S = S * (1 + Math.exp(FW[8]) * (11 - D) * Math.pow(S, -FW[9]) * (Math.exp(FW[10] * (1 - R)) - 1) * (G === 2 ? FW[15] : G === 4 ? FW[16] : 1));
    r.D = clamp(FW[7] * initD(4) + (1 - FW[7]) * (D - FW[6] * (G - 3) * (10 - D) / 9), 1, 10);
  }
  delete r.e;
  if (g === 0) { r.l++; r.w++; r.n = 0; r.i = 0; r.d = now + 10 * 60e3; }
  else { r.c++; r.n++; r.i = Math.min(Math.max(g === 1 ? 0.5 : 1, r.S), capDays()); r.d = now + r.i * DAY; }
  r.t = now; return r;
}
function previewInterval(it, g) { const r = schedule(rec(it), g); return g === 0 ? '10m' : r.i < 1 ? '12h' : r.i < 30 ? Math.round(r.i) + 'd' : Math.round(r.i / 30) + 'mo'; }
function bumpDay(f, n = 1) { const s = Store.get('stats'); const d = s.days[today()] || (s.days[today()] = {}); d[f] = (d[f] || 0) + n; Store.save('stats'); }
function grade(it, g) {
  const isNew = !rec(it);
  srsDoc(it.doc)[it.id] = schedule(rec(it), g); Store.save('srs-' + it.doc);
  bumpDay('a'); if (g > 0) bumpDay('c'); if (isNew) bumpDay('n');
}
/* mastered = remembered at least twice, with a memory strong enough to last a week */
const itemMastery = it => { const r = rec(it); return r ? Math.min((r.n || 0) >= 2 ? 1 : 0.5, (r.S ?? r.i ?? 0) / 7) : 0; };
function lessonStats(lid) {
  const items = allItems().filter(i => i.lid === lid);
  const read = Store.get('reading').les[lid] ? 1 : 0;
  const m = items.length ? items.reduce((a, i) => a + itemMastery(i), 0) / items.length : null;
  return { read, mastery: m, n: items.length, score: m == null ? read : 0.3 * read + 0.7 * m };
}
function readiness() {
  let w = 0, s = 0, read = 0, total = 0; const byDoc = {};
  for (const L of LES_ORDER) {
    if (!L.words) continue;
    const st = lessonStats(L.id);
    w += L.words; s += st.score * L.words; total++; read += st.read;
    const b = byDoc[L.doc] || (byDoc[L.doc] = { w: 0, s: 0, rw: 0, mw: 0, mN: 0 });
    b.w += L.words; b.s += st.score * L.words; b.rw += st.read * L.words; if (st.mastery != null) { b.mw += st.mastery * L.words; b.mN += L.words; }
  }
  const mastered = allItems().filter(i => itemMastery(i) >= 1).length;
  return { overall: w ? s / w : 0, read, total, byDoc, mastered, items: allItems().length };
}
function dueList() {
  const now = Date.now(), out = [];
  for (const it of allItems()) { const r = rec(it); if (r && r.d <= now) out.push(it); }
  return out.sort((a, b) => rec(a).d - rec(b).d);
}
function newList(pool) {
  const st = settings(), introduced = (Store.get('stats').days[today()] || {}).n || 0;
  const room = Math.max(0, (st.newPerDay ?? 20) - introduced);
  const readSet = Store.get('reading').les;
  let fresh = (pool || allItems()).filter(it => !rec(it) && it.k !== 'term');
  if (st.readFirst) { const r = fresh.filter(it => it.lid && readSet[it.lid]); if (r.length) fresh = r.concat(fresh.filter(it => !(it.lid && readSet[it.lid]))); }
  fresh.sort((a, b) => (LES[a.lid]?.order ?? 1e9) - (LES[b.lid]?.order ?? 1e9));
  return fresh.slice(0, room);
}
function nextLesson() {
  const r = Store.get('reading');
  const startAt = r.last && LES[r.last.lid] ? LES[r.last.lid].order : 0;
  return LES_ORDER.slice(startAt).concat(LES_ORDER.slice(0, startAt)).find(L => L.words && !r.les[L.id]);
}


/* cards you got wrong and have not yet answered right twice in a row */
const mistakes = () => allItems().filter(it => { const r = rec(it); return r && r.w > 0 && r.n < 2; }).sort((a, b) => rec(b).w - rec(a).w || rec(b).t - rec(a).t);
const dayKey = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/* reps: one per answer, five per lesson read */
const repsOn = k => { const x = Store.get('stats').days[k]; return x ? (x.a || 0) + (x.l || 0) * 5 : 0; };
const goalReps = () => settings().goal || 40;
/* a streak earns one rest day per seven days studied (two at most), and spends them on missed days */
function streakInfo() {
  const days = Object.keys(Store.get('stats').days).filter(k => repsOn(k) > 0).sort(); if (!days.length) return { run: 0, rest: 0, best: 0, used: {} };
  let run = 0, rest = 0, best = 0; const used = {}, d = new Date(days[0] + 'T12:00:00'), end = today();
  for (let i = 0; i < 4000; i++) {
    const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (k > end) break;
    if (repsOn(k) > 0) { run++; if (run % 7 === 0) rest = Math.min(2, rest + 1); }
    else if (k < end) { if (rest > 0 && run) { rest--; used[k] = 1; } else { run = 0; rest = 0; } }
    best = Math.max(best, run); d.setDate(d.getDate() + 1);
  }
  return { run, rest, best, used };
}
/* chance of recalling the cards seen so far on test day if nothing more is reviewed */
function forecast() {
  const s = settings(), when = s.testDate ? Math.max(Date.now(), new Date(s.testDate + 'T08:00:00').getTime()) : Date.now();
  const its = allItems().filter(i => i.k !== 'term'), seen = its.filter(rec);
  return { seen: seen.length, total: its.length, now: seen.length ? seen.reduce((a, i) => a + recallAt(rec(i), Date.now()), 0) / seen.length : 0, test: seen.length ? seen.reduce((a, i) => a + recallAt(rec(i), when), 0) / seen.length : 0 };
}
/* spread unread lessons over the days left, keeping the last two weeks for review */
function readingPlan(nDays = 7) {
  const rd = Store.get('reading'), un = LES_ORDER.filter(L => L.words && !rd.les[L.id]), d = daysToTest();
  const last = rd.last && LES[rd.last.lid] ? LES[rd.last.lid].order : 0, q = un.filter(L => L.order >= last).concat(un.filter(L => L.order < last));
  const span = d && d > 0 ? Math.max(1, d > 21 ? d - 14 : Math.ceil(d * 0.6)) : 60, total = q.reduce((a, L) => a + L.words, 0), out = []; let i = 0, acc = 0;
  for (let k = 0; k < Math.min(nDays, span); k++) { const lim = total * (k + 1) / span, day = []; while (i < q.length && (acc + q[i].words / 2 <= lim || (!day.length && k === 0))) { acc += q[i].words; day.push(q[i++]); } out.push(day); }
  return { days: out, span, left: q.length, words: total };
}
/* glossary lookups for the reader and search */
let GLOS = null;
function glossary() { if (GLOS) return GLOS; GLOS = new Map(); for (const it of BANK) if (it.k === 'term') { const k = it.q.trim(); if (!GLOS.has(k)) GLOS.set(k, it.a); } return GLOS; }
const lessonLabel = L => (L.n.includes('intro') ? '' : L.n + ' ') + (L.n.includes('intro') ? (L.sect || L.unit).title + ' (overview)' : L.title);
