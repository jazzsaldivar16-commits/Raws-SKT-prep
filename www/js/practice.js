'use strict';
/* ============================================================ practice hub */
const CARD_BATCH = 40;
const QZ = Object.assign({ docs: [], count: 20, kind: 'mix' }, ls.get('quizOpts2', {})), TOPT = Object.assign({ n: 100, min: 120 }, ls.get('testOpts', {})), CRAM = Object.assign({ docs: [], filter: 'weak', count: 40, noSrs: true }, ls.get('cramOpts', {}));
const isTerm = i => i.k === 'term';
function viewPractice(v) {
  if (UI.sub === 'quiz') return viewQuizSetup(v); if (UI.sub === 'test') return viewTestSetup(v); if (UI.sub === 'cards') return viewDecks(v); if (UI.sub === 'figs') return viewFigures(v); if (UI.sub === 'cram') return viewCramSetup(v);
  const mis = mistakes().length, due = dueList().length, nl = newList().length, best = Store.get('stats').best || {};
  const t = (id, ic, name, sub, cls = '', dis = '') => `<button class="tile ${cls}" data-go="${id}" ${dis}>${I(ic)}<b>${name}</b><span class="small muted">${sub}</span></button>`;
  const sv = savedSession();
  const dueLine = due ? plural(due, 'review') + ' due' + (due > CARD_BATCH ? ` (${CARD_BATCH} per batch)` : '') : 'No reviews due';
  v.innerHTML = `<section class="band deep"><h1>Practice</h1><p class="muted" style="margin:8px 0 18px">${dueLine}${nl ? `, ${nl} new cards ready` : ''}. Cards come back right before you’d forget them.</p><button class="btn pri big" style="max-width:420px" data-go="due" ${due + nl ? '' : 'disabled'}>${I('cards')} ${due > CARD_BATCH ? `Review next ${CARD_BATCH} flashcards` : 'Review flashcards'}</button>${sv ? `<button class="btn on-deep" style="margin-top:12px;display:flex" data-go="resume">Resume ${esc(sv.label)}, ${sv.i + 1} of ${sv.n}</button>` : ''}</section>
  <section class="band"><h2 style="margin-bottom:14px">Exam style</h2><div class="tiles">${t('quiz', 'target', 'Quiz', 'Pick volumes and length, see answers as you go')}${t('test', 'test', 'Practice test', 'Timed, up to 100 questions, answers at the end')}${t('cram', 'sliders', 'Custom study', 'Cram by volume, weak spots, flagged, or acronyms')}${t('mistakes', 'redo', 'Mistakes', mis ? plural(mis, 'question') + ' to beat. Two right in a row clears one' : 'Nothing to fix yet', '', mis ? '' : 'disabled')}${t('weak', 'chart', 'Weak spots', '20 questions from your lowest lessons')}</div></section>
  <section class="band" style="padding-top:0"><h2 style="margin-bottom:14px">Quick games</h2><div class="tiles">${t('blitz', 'bolt', 'Acronym blitz', best.blitz ? 'Best: ' + best.blitz + ' in 60 seconds' : 'Name as many as you can in 60 seconds', 'dark')}${t('match', 'grid', 'Match', best.match ? 'Best: ' + best.match.toFixed(1) + ' seconds' : 'Pair six acronyms with their meanings, fast', 'dark')}${t('figquiz', 'image', 'Name that figure', best.figs ? 'Best: ' + best.figs + ' of 10' : 'Identify 10 diagrams and photos from the CDCs', 'dark')}</div></section>
  <section class="band" style="padding-top:0"><h2>Browse</h2><div class="list"><button data-go="cards"><span style="color:var(--accent)">${I('cards')}</span><span class="grow"><b>Decks</b><span class="muted small">Flashcards and glossaries by volume, plus your own cards</span></span></button><button data-go="figs"><span style="color:var(--accent)">${I('image')}</span><span class="grow"><b>Figures</b><span class="muted small">Every diagram, photo and foldout in one gallery</span></span></button></div></section>`;
  v.onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; const g = b.dataset.go;
    ({ resume: resumeSession, due: () => startCards({ kind: 'due' }), mistakes: startMistakes, weak: () => startQuiz({ scope: 'weak', count: 20 }), blitz: startBlitz, match: startMatch, figquiz: startFigQuiz }[g] || (() => go('practice', { sub: g })))(); };
}
const subHead = (t, p) => `<section class="band deep"><button class="btn on-deep" data-up style="margin-bottom:14px">${I('back')} Practice</button><h1>${t}</h1>${p ? `<p class="muted" style="margin-top:8px">${p}</p>` : ''}</section>`;
document.addEventListener('click', e => { if (e.target.closest('[data-up]')) go('practice', { sub: null }); });

function viewDecks(v) {
  const all = allItems(), my = all.filter(i => i.src === 'My card' || i.src === 'AI practice');
  const row = (k, d, name, its) => `<button data-k="${k}" data-doc="${d}"><span class="grow"><b>${esc(name)}</b><span class="muted small">${esc(DOC_CODE[d] || 'Made by you')} · ${plural(its.length, k === 'terms' ? 'term' : 'card')}, ${its.filter(rec).length} seen</span></span><span class="num muted small">${its.length ? pct(its.reduce((a, i) => a + itemMastery(i), 0) / its.length) : 0}%</span></button>`;
  const D = f => M.docs.map(d => [d, all.filter(i => i.doc === d.id && f(i))]).filter(x => x[1].length);
  v.innerHTML = subHead('Decks', 'Studying a deck here ignores the daily new-card limit.') + `<section class="band cols"><div><h2>Questions</h2><div class="list">${D(i => !isTerm(i)).map(([d, its]) => row('doc', d.id, d.sub, its)).join('')}${my.length ? row('mine', '', 'My cards and AI questions', my) : ''}</div></div><div><h2>Glossaries</h2><div class="list">${D(isTerm).map(([d, its]) => row('terms', d.id, 'Acronyms and terms', its)).join('')}</div></div></section>`;
  v.onclick = e => { const b = e.target.closest('[data-k]'); if (b) startCards({ kind: b.dataset.k, doc: b.dataset.doc }); };
}
const seg = (id, opts, cur) => `<div class="seg" data-seg="${id}">${opts.map(([k, n]) => `<button data-v="${k}" aria-pressed="${k === cur}">${n}</button>`).join('')}</div>`;
function viewQuizSetup(v) {
  const save = () => { ls.set('quizOpts2', QZ); viewQuizSetup(v); };
  v.innerHTML = subHead('Quiz') + `<section class="band"><div class="stack" style="gap:24px;max-width:640px">
    <div class="stack"><h3>Volumes</h3><div class="chips"><button class="chipb" data-d="" aria-pressed="${!QZ.docs.length}">All</button>${M.docs.filter(D => D.words).map(D => `<button class="chipb" data-d="${D.id}" aria-pressed="${QZ.docs.includes(D.id)}">${CODE_TIP[D.id]}</button>`).join('')}</div></div>
    <div class="stack"><h3>Questions</h3>${seg('count', [[10, '10'], [20, '20'], [50, '50']], QZ.count)}</div>
    <div class="stack"><h3>Type</h3>${seg('kind', [['mix', 'Mixed'], ['mcq', 'Multiple choice'], ['new', 'Unseen only']], QZ.kind)}<span class="muted small">Mixed adds self-test questions you answer in your head.</span></div>
    <button class="btn pri big" data-start>Start quiz</button></div></section>`;
  v.onclick = e => {
    const c = e.target.closest('[data-d]'); if (c) { const d = c.dataset.d; QZ.docs = !d ? [] : QZ.docs.includes(d) ? QZ.docs.filter(x => x !== d) : [...QZ.docs, d]; return save(); }
    const s = e.target.closest('[data-seg] button'); if (s) { const k = s.parentElement.dataset.seg; QZ[k] = k === 'count' ? +s.dataset.v : s.dataset.v; return save(); }
    if (e.target.closest('[data-start]')) startQuiz({ scope: 'docs', docs: QZ.docs, count: QZ.count, recall: QZ.kind !== 'mcq', unseen: QZ.kind === 'new' });
  };
}
function cramPool(opt) {
  let pool = allItems();
  if (opt.docs?.length) pool = pool.filter(i => opt.docs.includes(i.doc));
  if (opt.filter === 'terms') pool = pool.filter(isTerm);
  else {
    pool = pool.filter(i => !isTerm(i));
    if (opt.filter === 'unseen') pool = pool.filter(i => !rec(i));
    else if (opt.filter === 'flagged') { const fl = Store.get('stats').flags || {}; pool = pool.filter(i => fl[i.id]); }
    else if (opt.filter === 'weak') return weakItems(opt.count, pool);
  }
  return shuffle(pool).slice(0, opt.count);
}
function viewCramSetup(v) {
  const save = () => { ls.set('cramOpts', CRAM); viewCramSetup(v); };
  const avail = cramPool({ ...CRAM, count: 9999 }).length, runN = Math.min(CRAM.count, avail);
  v.innerHTML = subHead('Custom study', 'Build a focused flashcard batch by volume, mastery, flags, or acronyms.') + `<section class="band"><div class="stack" style="gap:24px;max-width:640px">
    <div class="stack"><h3>Volumes</h3><div class="chips"><button class="chipb" data-d="" aria-pressed="${!CRAM.docs.length}">All</button>${M.docs.filter(D => D.words).map(D => `<button class="chipb" data-d="${D.id}" aria-pressed="${CRAM.docs.includes(D.id)}">${CODE_TIP[D.id]}</button>`).join('')}</div></div>
    <div class="stack"><h3>Cards to pull</h3><div class="chips">${[['weak', 'Weakest'], ['all', 'All shuffled'], ['unseen', 'Unseen only'], ['flagged', 'Flagged'], ['terms', 'Acronyms']].map(([k, n]) => `<button class="chipb" data-f="${k}" aria-pressed="${CRAM.filter === k}">${n}</button>`).join('')}</div></div>
    <div class="stack"><h3>Batch size</h3>${seg('count', [[20, '20'], [40, '40'], [60, '60'], [100, '100']], CRAM.count)}</div>
    <div class="stack"><h3>Schedule</h3>${seg('noSrs', [['1', 'Cram (keep schedule)'], ['0', 'Update FSRS schedule']], CRAM.noSrs ? '1' : '0')}<span class="muted small">Cram mode re-queues misses in this session without changing your spaced-repetition dates.</span></div>
    <button class="btn pri big" data-start ${runN ? '' : 'disabled'}>${runN ? `Start ${plural(runN, 'card')}` : 'No matching cards'}</button></div></section>`;
  v.onclick = e => {
    const c = e.target.closest('[data-d]'); if (c) { const d = c.dataset.d; CRAM.docs = !d ? [] : CRAM.docs.includes(d) ? CRAM.docs.filter(x => x !== d) : [...CRAM.docs, d]; return save(); }
    const f = e.target.closest('[data-f]'); if (f) { CRAM.filter = f.dataset.f; return save(); }
    const s = e.target.closest('[data-seg] button'); if (s) { const k = s.parentElement.dataset.seg; CRAM[k] = k === 'noSrs' ? s.dataset.v === '1' : +s.dataset.v; return save(); }
    if (e.target.closest('[data-start]')) startCram({ ...CRAM });
  };
}
function startCram(opt) {
  const q = cramPool(opt);
  begin(opt.noSrs ? 'cram session' : 'custom study', q.map(i => step(i, 'card')), { cram: !!opt.noSrs, cramOpt: opt, none: 'No cards match that filter' });
}

/* ============================================================ building question sets */
function quizPool(opt) {
  let pool = allItems().filter(i => i.k === 'mcq' || (i.k === 'card' && opt.recall !== false));
  if (opt.scope === 'lesson') pool = pool.filter(i => i.lid === opt.lid);
  if (opt.scope === 'ids') pool = pool.filter(i => opt.ids.includes(i.id));
  if (opt.docs?.length) pool = pool.filter(i => opt.docs.includes(i.doc));
  if (opt.onlySrc) pool = pool.filter(i => i.src === opt.onlySrc);
  if (opt.unseen) pool = pool.filter(i => !rec(i));
  return pool;
}
function weakItems(n, pool) {
  const les = {}; for (const L of LES_ORDER) les[L.id] = lessonStats(L.id).score; const now = Date.now();
  const sc = i => { const r = rec(i); return (r ? (r.c + 1) / (r.c + r.w + 2) + recallAt(r, now) * .6 : .75) + (les[i.lid] ?? .5) * .5 + Math.random() * .1; };
  return (pool || allItems().filter(i => i.k === 'mcq')).map(i => [sc(i), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
}
const step = (it, mode) => ({ it, mode: mode || (it.k === 'mcq' ? 'mcq' : 'card'), order: it.k === 'mcq' ? shuffle(it.ch.map((_, i) => i)) : null, pick: null, ok: null });
function begin(label, steps, opt = {}) {
  if (!steps.length) return toast(opt.none || 'Nothing here right now');
  SESSION = { type: 'run', label, steps, i: 0, opt, t0: Date.now(), hist: [], hot: 0 }; go('practice');
}
function startMission() {
  const m = missionParts(), a = m.due.concat(m.fresh).map(i => step(i)), w = m.weak.map(i => step(i)), out = [];
  while (a.length || w.length) { out.push(...a.splice(0, 3)); if (w.length) out.push(w.shift()); }
  begin('today’s session', out, { again: 'mission' });
}
function startMistakes() { begin('mistakes', mistakes().slice(0, 25).map(i => step(i)), { again: 'mistakes', none: 'No mistakes to fix. Nice.' }); }
function startCards(opt) {
  let q;
  if (opt.kind === 'due') {
    const due = dueList().slice(0, CARD_BATCH);
    const fresh = due.length < CARD_BATCH ? newList().slice(0, CARD_BATCH - due.length) : [];
    q = due.concat(fresh);
  } else {
    const f = { doc: i => i.doc === opt.doc && !isTerm(i), terms: i => i.doc === opt.doc && isTerm(i), lesson: i => i.lid === opt.lid, ids: i => opt.ids.includes(i.id), mine: i => i.src === 'My card' || i.src === 'AI practice' }[opt.kind];
    const now = Date.now(), pool = allItems().filter(f), fresh = pool.filter(i => !rec(i));
    q = pool.filter(i => rec(i) && rec(i).d <= now).concat(isTerm(pool[0] || {}) ? shuffle(fresh) : fresh, pool.filter(i => rec(i) && rec(i).d > now).sort((a, b) => rec(a).d - rec(b).d)).slice(0, CARD_BATCH);
  }
  begin('flashcards', q.map(i => step(i, 'card')), { cards: opt });
}
function startQuiz(opt) {
  let pool = quizPool(opt); if (opt.scope === 'weak') pool = weakItems(opt.count, pool);
  const mcq = shuffle(pool.filter(i => i.k === 'mcq')), rc = shuffle(pool.filter(i => i.k === 'card')), q = [];
  while (q.length < opt.count && (mcq.length || rc.length)) q.push(mcq.length && (q.length % 3 !== 2 || !rc.length) ? mcq.pop() : rc.pop());
  begin('quiz', q.map(i => step(i)), { quiz: opt, none: 'No questions match that choice' });
}
function againFor(o) { if (o.again === 'mission') return startMission(); if (o.again === 'mistakes') return startMistakes(); if (o.cramOpt) return startCram(o.cramOpt); if (o.cards) return startCards(o.cards); if (o.quiz) return startQuiz(o.quiz); go('practice', { sub: null }); }

/* ============================================================ pause and resume: survives closing the app */
function saveSession() {
  const S = SESSION; if (!S || S.over || !['run', 'test'].includes(S.type)) return;
  ls.set('session', { ...S, hist: [], left: S.end ? S.end - Date.now() : null, t: Date.now(), steps: S.steps.map(q => ({ ...q, it: q.it.id })) });
}
const dropSession = () => { try { localStorage.removeItem(LSP + 'session'); } catch (e) {} };
function savedSession() { const s = ls.get('session', null); if (!s || Date.now() - s.t > 7 * DAY || !s.steps.some(q => ITEM[q.it])) return null; return { ...s, n: s.steps.length }; }
function resumeSession() {
  const s = savedSession(); if (!s) return;
  s.steps = s.steps.filter(q => ITEM[q.it]).map(q => ({ ...q, it: ITEM[q.it] })); s.i = Math.min(s.i, s.steps.length - 1); if (s.end) s.end = Date.now() + Math.max(1000, s.left); SESSION = s; go('practice');
}
function leaveSession() { const S = SESSION; if (S && !S.over && (S.type === 'test' || S.steps?.some(q => q.ok !== null))) { saveSession(); if (S.type) toast('Saved. Pick it up from Today.'); } stopTimers(); SESSION = null; }
const stopTimers = () => { clearTimeout(tickTimer.t); clearInterval(gameT); };

/* ============================================================ the run: cards and questions one at a time */
function renderSession(v) { ({ run: renderRun, test: renderTest, blitz: renderBlitz, match: renderMatch, figs: renderFigs }[SESSION.type])(v); }
const runTop = (S, extra = '') => `<div class="run-top"><button class="icon-btn" data-out aria-label="Pause and leave">${I('x')}</button><div class="bar grow"><span style="width:${pct(S.i / S.steps.length)}%"></span></div><span class="small muted num">${S.i + 1}/${S.steps.length}</span>${extra}</div>`;
const place = it => { const L = LES[it.lid]; return esc(CODE_TIP[it.doc] || DOC_CODE[it.doc]) + (L && !L.n.includes('intro') ? ', lesson ' + esc(L.n) : ''); };
function renderRun(v) {
  const S = SESSION; if (S.i >= S.steps.length) return runDone(v);
  const Q = S.steps[S.i], it = Q.it, L = LES[it.lid], ans = Q.ok !== null, isNew = !rec(it) || (ans && Q.fresh);
  const tags = `<div class="row small muted">${S.opt.cram ? '<span class="tag warn">Cram</span>' : isNew ? '<span class="tag warn">New</span>' : ''}<span>${place(it)}</span></div>`;
  const top = runTop(S, `<button class="icon-btn" data-undo aria-label="Undo last answer" ${S.hist.length ? '' : 'disabled style="opacity:.3"'}>${I('undo')}</button>`);
  if (Q.mode === 'card') {
    const back = it.k === 'mcq' ? it.ch[it.a] + (it.why ? '\n\n' + it.why : '') : it.a, front = it.k === 'mcq' ? it.q + '\n\n' + it.ch.map((c, i) => 'ABCD'[i] + '. ' + c).join('\n') : it.q;
    const gradeBtns = S.opt.cram
      ? `<div class="grades grades-2"><button class="btn g0" data-g="0">Again<small>Re-queue</small></button><button class="btn g2" data-g="2">Got it<small>Keep schedule</small></button></div>`
      : `<div class="grades">${[['Again', 0], ['Hard', 1], ['Good', 2], ['Easy', 3]].map(([n, g]) => `<button class="btn g${g}" data-g="${g}">${n}<small>${previewInterval(it, g)}</small></button>`).join('')}</div>`;
    v.innerHTML = `<div class="run">${top}${tags}<button class="fc" data-flip aria-label="${Q.shown ? 'Card, answer shown' : 'Show the answer'}"><span class="q ${isTerm(it) && it.q.length < 12 ? 'term' : ''}">${esc(front)}</span>${Q.shown ? `<span class="a">${esc(back)}</span>` : '<span class="muted">Answer it in your head, then tap</span>'}</button>
      ${Q.shown ? `${gradeBtns}<p class="muted small" style="text-align:center">Swipe right for ${S.opt.cram ? 'Got it' : 'Good'}, left for Again. ${L ? `<button class="btn ghost" style="min-height:0;padding:0;text-decoration:underline" data-src>See it in the lesson</button>` : ''}</p>` : `<button class="btn pri big" data-flip>Show answer</button>`}</div>`;
    swipe($('.fc', v), dir => Q.shown && gradeStep(dir > 0 ? 2 : 0));
  } else {
    v.innerHTML = `<div class="run">${top}${tags}<div class="qtext">${esc(it.q)}</div>
      <div class="choices">${Q.order.map((ci, k) => `<button class="choice ${ans ? (ci === it.a ? 'right' : ci === Q.pick ? 'wrong' : '') : ''}" data-ci="${ci}" ${ans ? 'disabled' : ''}><span class="k">${'ABCD'[k]}</span><span>${esc(it.ch[ci])}</span></button>`).join('')}</div>
      ${ans ? `<div class="fb ${Q.ok ? 'ok' : 'no'}" role="status"><h3>${Q.ok ? (Q.guess ? 'Good guess. You’ll see it again soon.' : S.hot >= 3 ? `Correct. ${S.hot} in a row` : 'Correct') : 'Not quite'}</h3>${it.why ? `<p>${esc(it.why)}</p>` : ''}<div id="srcBox"></div>
        <div class="row">${L ? '<button class="btn" data-src>Open lesson</button>' : ''}<button class="btn ai-only" data-why>Ask the tutor why</button><button class="btn ghost" data-flag>${I('flag')} Report</button></div><div class="ai-out" id="whyOut"></div></div><div class="sticky"><button class="btn pri big" data-next>Continue</button></div>`
      : `<label class="guess"><input type="checkbox" id="guess" ${Q.guess ? 'checked' : ''}>I’m guessing</label>`}</div>`;
    if (ans) sourcePeek(it, $('#srcBox'));
  }
  v.onclick = e => {
    const t = e.target;
    if (t.closest('[data-out]')) { leaveSession(); return go(UI.view); }
    if (t.closest('[data-undo]')) return undoStep();
    if (t.closest('[data-src]')) { const lid = it.lid; if (Q.ok !== null) S.i++; if (S.i < S.steps.length) leaveSession(); else SESSION = null; return openPassage(it, lid); }
    const zf = t.closest('[data-zsrc]'); if (zf) return zoom(zf.dataset.zsrc, zf.dataset.zcap);
    if (t.closest('[data-g]')) return gradeStep(+t.closest('[data-g]').dataset.g);
    if (t.closest('[data-flip]')) { if (!Q.shown) { Q.shown = true; renderRun(v); } return; }
    const c = t.closest('[data-ci]'); if (c && Q.ok === null) { Q.guess = $('#guess').checked; Q.pick = +c.dataset.ci; return record(Q.pick === it.a ? (Q.guess ? 1 : 2) : 0, true); }
    if (t.closest('[data-next]')) { S.i++; saveSession(); window.scrollTo(0, 0); return renderRun(v); }
    if (t.closest('[data-flag]')) { const st = Store.get('stats'); st.flags = st.flags || {}; st.flags[it.id] = { t: Date.now() }; Store.save('stats'); toast('Flagged. Send your reports from Settings.'); }
    if (t.closest('[data-why]')) aiStream(`${AI_RULES}\n\nQuestion: ${it.q}\nChoices: ${it.ch.join(' / ')}\nCorrect: ${it.ch[it.a]}\nStudent picked: ${it.ch[Q.pick]}\nExplain in under 110 words why the correct answer is right and why the student’s pick or the other choices are not.`, $('#whyOut'));
  };
}
function record(g, stay) {
  const S = SESSION, Q = S.steps[S.i], it = Q.it, prev = rec(it) ? { ...rec(it) } : null, day = { ...(Store.get('stats').days[today()] || {}) };
  S.hist.push({ i: S.i, prev, day, k: today(), len: S.steps.length, hot: S.hot, cram: !!S.opt.cram }); if (S.hist.length > 30) S.hist.shift();
  const before = repsOn(today()); Q.fresh = !prev; Q.ok = g > 0;
  if (S.opt.cram) { bumpDay('a'); if (g > 0) bumpDay('c'); } else grade(it, g);
  S.hot = g > 0 ? S.hot + 1 : 0;
  /* missed ones come back once later in the same session */
  if (!g && (Q.tries || 0) < 2 && S.opt.again !== 'none') { const n = step(it, Q.mode); n.tries = (Q.tries || 0) + 1; S.steps.splice(Math.min(S.steps.length, S.i + 6), 0, n); }
  if (before < goalReps() && repsOn(today()) >= goalReps()) toast('Daily goal reached'); else checkBadges();
  if (!stay) S.i++; saveSession(); renderRun($('#view')); badgeCount();
}
function gradeStep(g) { record(g, false); window.scrollTo(0, 0); }
function undoStep() {
  const S = SESSION, h = S.hist.pop(); if (!h) return; const Q = S.steps[h.i], doc = srsDoc(Q.it.doc);
  if (!h.cram) { if (h.prev) doc[Q.it.id] = { ...h.prev, t: h.prev.t }; else delete doc[Q.it.id]; Store.save('srs-' + Q.it.doc); }
  Store.get('stats').days[h.k] = h.day; Store.save('stats');
  if (S.steps.length > h.len) { const j = S.steps.findIndex((x, k) => k > h.i && x.it === Q.it && x.ok === null && x.tries); if (j > 0) S.steps.splice(j, 1); }
  Object.assign(Q, { ok: null, pick: null, shown: false }); S.i = h.i; S.hot = h.hot; saveSession(); renderRun($('#view')); toast('Undone');
}
function swipe(el, fn) {
  let x = null, y = 0; el.addEventListener('pointerdown', e => { x = e.clientX; y = e.clientY; });
  el.addEventListener('pointermove', e => { if (x !== null && Math.abs(e.clientX - x) > 12 && Math.abs(e.clientX - x) > Math.abs(e.clientY - y)) el.style.transform = `translateX(${(e.clientX - x) * .6}px) rotate(${(e.clientX - x) * .02}deg)`; });
  const end = e => { if (x === null) return; const d = e.clientX - x; x = null; el.style.transform = ''; if (e.type === 'pointerup' && Math.abs(d) > 90 && Math.abs(d) > Math.abs(e.clientY - y) * 1.5) { el.addEventListener('click', c => c.stopPropagation(), { once: true, capture: true }); fn(d); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
/* the passage in the lesson that best supports the answer, by shared words */
const STOP = new Set('the a an of to in is are was and or for on by with that which what when where how does do not from as at be it its this these their used use using system following'.split(' '));
const words = s => [...new Set(String(s).toLowerCase().replace(/[–—]/g, '-').match(/[a-z0-9][a-z0-9\-\/]*/g) || [])].filter(w => w.length > 1 && !STOP.has(w));
async function bestPassage(it) {
  const L = LES[it.lid]; if (!L) return null; const d = await getDoc(L.doc), A = words((it.k === 'mcq' ? it.ch[it.a] : it.a) + ' ' + (it.why || '')), Qw = words(it.q); let best = null;
  d.blocks.forEach((b, bi) => { if (b.les !== L.n || !['p', 'li', 'note'].includes(b.t) || !b.s) return; const w = new Set(words(b.s)), a = A.filter(x => w.has(x)).length / (A.length || 1), q = Qw.filter(x => w.has(x)).length / (Qw.length || 1), s = a * 1.3 + q; if (!best || s > best.s) best = { s, bi, text: b.s }; });
  return best && best.s > .95 ? best : null;
}
const normFigNo = s => String(s || '').toLowerCase().replace(/fig\.?\s*/g, 'figure ').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
async function referencedFigures(it, passageText) {
  const blob = [it.q, it.why, it.k === 'mcq' ? it.ch?.[it.a] : it.a, passageText].filter(Boolean).join(' ');
  const refs = new Set();
  for (const m of blob.matchAll(/\b(figure|fig\.?|foldout)\s*(\d+(?:\s*[–\-]\s*\d+)?)/gi)) {
    const kind = m[1].toLowerCase().startsWith('fold') ? 'foldout' : 'figure';
    refs.add(kind + ' ' + m[2].replace(/\s*[–\-]\s*/g, '-').trim());
  }
  if (!refs.size) return [];
  const all = await figList(), F = await getFigs(it.doc);
  const out = [];
  for (const x of all) {
    if (x.doc !== it.doc || !F[x.id]) continue;
    const key = normFigNo(x.no);
    if (refs.has(key)) out.push({ ...x, src: F[x.id] });
  }
  return out.slice(0, 2);
}
async function sourcePeek(it, box) {
  const p = await bestPassage(it).catch(() => null);
  const figs = await referencedFigures(it, p?.text).catch(() => []);
  if (!box?.isConnected) return;
  let html = '';
  if (p) html += `<div class="src">${esc(p.text.length > 420 ? p.text.slice(0, 420).replace(/\s\S*$/, '') + '…' : p.text)}<div class="small muted" style="font-family:var(--f-ui);margin-top:4px">Closest passage in lesson ${esc(LES[it.lid].n)}</div></div>`;
  if (figs.length) html += `<div class="fb-figs">${figs.map(f => `<button class="fb-fig" data-zsrc="${esc(f.src)}" data-zcap="${esc((f.no ? f.no + ' — ' : '') + f.name)}"><img alt="${esc(f.name)}" src="${f.src}"><span><b>${esc(f.no || 'Figure')}</b><span class="muted small">${esc(f.name)}</span></span></button>`).join('')}</div>`;
  if (html) box.innerHTML = html;
}
async function openPassage(it, lid) { const p = await bestPassage(it).catch(() => null); openLesson(lid, p ? { jumpBi: p.bi } : {}); }

function ringSVG(f) { const c = 2 * Math.PI * 60; return `<svg viewBox="0 0 148 148"><circle cx="74" cy="74" r="60" stroke="color-mix(in srgb,var(--ink) 12%,transparent)"/><circle cx="74" cy="74" r="60" stroke="var(--good)" stroke-dasharray="${c * Math.min(1, f)} ${c}"/></svg>`; }
const missCard = (it, pick) => `<div class="stack" style="gap:6px;padding:16px 0;border-top:1px solid var(--line)"><b class="pre">${esc(it.q)}</b>${pick != null ? `<span style="color:var(--bad)">You said: ${esc(it.ch[pick])}</span>` : ''}<span class="pre" style="color:var(--good);font-weight:600">${esc(it.k === 'mcq' ? it.ch[it.a] : it.a)}</span>${it.why ? `<span class="muted small">${esc(it.why)}</span>` : ''}${LES[it.lid] ? `<button class="btn" style="align-self:flex-start" data-les="${it.id}">Read lesson ${esc(LES[it.lid].n.includes('intro') ? 'overview' : LES[it.lid].n)}</button>` : ''}</div>`;
function runDone(v) {
  const S = SESSION, first = S.steps.filter(q => !q.tries && q.ok !== null), right = first.filter(q => q.ok).length, missed = first.filter(q => !q.ok), done = repsOn(today()), g = goalReps(), k = streakInfo();
  if (!S.over) { S.over = true; dropSession(); } const won = checkBadges(true);
  const remDue = S.opt.cards?.kind === 'due' ? dueList().length : 0;
  const againLbl = remDue ? `Next ${Math.min(CARD_BATCH, remDue)} due` : 'Keep going';
  v.innerHTML = `<div class="run"><div class="run-top"><span class="grow"></span><button class="icon-btn" data-out aria-label="Close">${I('x')}</button></div><div class="ring">${ringSVG(done / g)}<div><b class="num">${done}</b><span class="small muted">of ${g} reps</span></div></div>
    <h1 style="text-align:center">${done >= g ? 'Goal met for today' : 'Session done'}</h1><p class="muted" style="text-align:center">${first.length ? `${right} of ${first.length} right the first time. ` : ''}${plural(Math.max(1, Math.round((Date.now() - S.t0) / 6e4)), 'minute')}. ${k.run ? k.run + '-day streak.' : ''}${remDue ? ` ${plural(remDue, 'review')} still due.` : ''}</p>
    ${won.map(b => `<div class="note-box row nw"><span style="width:52px;flex:none">${badgeArt(BADGES.indexOf(b), 1)}</span><span><b>${b[1]}</b><br>${b[2]}</span></div>`).join('')}
    <div class="row">${missed.length ? `<button class="btn pri grow" data-drill>Drill the ${missed.length} I missed</button>` : ''}<button class="btn grow ${missed.length ? '' : 'pri'}" data-again>${againLbl}</button><button class="btn grow" data-out>Done</button></div>
    ${missed.length ? `<div><h2>What you missed</h2>${missed.map(q => missCard(q.it, q.pick)).join('')}</div>` : ''}</div>`;
  v.onclick = e => { const l = e.target.closest('[data-les]'); if (l) { SESSION = null; return openPassage(ITEM[l.dataset.les], ITEM[l.dataset.les].lid); }
    if (e.target.closest('[data-drill]')) return begin('missed questions', missed.map(q => step(q.it, q.mode)), S.opt); if (e.target.closest('[data-again]')) return againFor(S.opt); if (e.target.closest('[data-out]')) { SESSION = null; go('today'); } };
}
document.addEventListener('keydown', e => {
  if (e.target.closest('input:not([type=checkbox]),textarea,select') || $('.overlay')) return; const S = SESSION; if (!S) return; const k = e.key.toLowerCase();
  if (S.type === 'run' && S.i < S.steps.length && S.steps[S.i].mode === 'card') { const Q = S.steps[S.i]; if (k === ' ' && !Q.shown) { e.preventDefault(); Q.shown = true; renderRun($('#view')); } else if (Q.shown && '1234'.includes(k)) gradeStep(+k - 1); return; }
  if ('abcd1234'.includes(k)) $$('.choice:not(:disabled)')['abcd1234'.indexOf(k) % 4]?.click(); else if (k === 'enter' && !e.target.closest('button')) $('[data-next]')?.click();
});

/* ============================================================ practice test */
function viewTestSetup(v) {
  const tests = Store.get('stats').tests || [], save = () => { ls.set('testOpts', TOPT); viewTestSetup(v); };
  v.innerHTML = subHead('Practice test', 'Drawn from every volume in proportion to its length. No answers until you submit.') + `<section class="band"><div class="stack" style="gap:24px;max-width:640px"><div class="stack"><h3>Questions</h3>${seg('n', [[25, '25'], [50, '50'], [100, '100']], TOPT.n)}</div><div class="stack"><h3>Time limit</h3>${seg('min', [[0, 'None'], [30, '30 min'], [60, '60 min'], [120, '2 hours']], TOPT.min)}</div><button class="btn pri big" data-start>Start test</button><p class="muted small">You can cross out choices, flag questions, and pause. The clock stops while you’re away.</p></div></section>
    ${tests.length ? `<section class="band" style="padding-top:0"><h2 style="margin-bottom:12px">Past tests</h2><div class="brk">${tests.map(t => `<span>${new Date(t.t).toLocaleDateString()}, ${t.n} questions</span><div class="bar ${t.s >= .8 ? 'g' : ''}"><span style="width:${pct(t.s)}%"></span></div><span class="num">${pct(t.s)}%</span>`).join('')}</div></section>` : ''}`;
  v.onclick = e => { const s = e.target.closest('[data-seg] button'); if (s) { TOPT[s.parentElement.dataset.seg] = +s.dataset.v; return save(); } if (e.target.closest('[data-start]')) startTest(TOPT); };
}
function startTest(opts) {
  const mcq = allItems().filter(i => i.k === 'mcq' && i.src !== 'AI practice'), by = {}; mcq.forEach(i => (by[i.doc] = by[i.doc] || []).push(i));
  const docs = Object.keys(by), W = docs.reduce((a, d) => a + docOf(d).words, 0); let q = docs.flatMap(d => shuffle(by[d]).slice(0, Math.round(opts.n * docOf(d).words / W)));
  q = shuffle(q.concat(shuffle(mcq.filter(i => !q.includes(i))).slice(0, Math.max(0, opts.n - q.length)))).slice(0, opts.n);
  SESSION = { type: 'test', label: 'practice test', steps: q.map(i => ({ ...step(i), out: [], flag: false })), i: 0, t0: Date.now(), end: opts.min ? Date.now() + opts.min * 6e4 : null }; saveSession(); go('practice');
}
function renderTest(v) {
  const S = SESSION; if (S.over) return testResults(v); const Q = S.steps[S.i], it = Q.it, n = S.steps.filter(x => x.pick !== null).length;
  v.innerHTML = `<div class="run"><div class="run-top"><button class="icon-btn" data-out aria-label="Pause and leave">${I('x')}</button><button class="btn grow" data-map><span class="num">Question ${S.i + 1} of ${S.steps.length}</span></button><span class="num" id="timer" style="font-weight:700;min-width:58px;text-align:right"></span><button class="icon-btn" data-fl aria-pressed="${Q.flag}" aria-label="Flag for review" style="color:${Q.flag ? 'var(--accent)' : 'inherit'}">${I('flag')}</button></div>
    <div class="bar"><span style="width:${pct(n / S.steps.length)}%"></span></div><div class="qtext">${esc(it.q)}</div>
    <div class="choices">${Q.order.map((ci, k) => `<div class="opt"><button class="choice ${Q.pick === ci ? 'sel' : ''} ${Q.out.includes(ci) ? 'out' : ''}" data-ci="${ci}"><span class="k">${'ABCD'[k]}</span><span>${esc(it.ch[ci])}</span></button><button class="icon-btn muted" data-x="${ci}" aria-label="${Q.out.includes(ci) ? 'Restore' : 'Cross out'} choice ${'ABCD'[k]}">${I(Q.out.includes(ci) ? 'undo' : 'x')}</button></div>`).join('')}</div>
    <div class="sticky row nw"><button class="btn" style="min-height:56px" data-p ${S.i ? '' : 'disabled'}>Back</button><button class="btn pri big" data-n>${S.i + 1 < S.steps.length ? 'Next' : 'Finish'}</button></div></div>`;
  tickTimer();
  v.onclick = e => {
    const t = e.target, c = t.closest('[data-ci]'), x = t.closest('[data-x]'), re = () => { saveSession(); renderTest(v); };
    if (t.closest('[data-out]')) { leaveSession(); return go('today'); } if (t.closest('[data-map]')) return testMap();
    if (x) { const ci = +x.dataset.x; if (Q.out.includes(ci)) Q.out = Q.out.filter(o => o !== ci); else { Q.out.push(ci); if (Q.pick === ci) Q.pick = null; } return re(); }
    if (c) { Q.pick = +c.dataset.ci; Q.out = Q.out.filter(o => o !== Q.pick); return re(); } if (t.closest('[data-fl]')) { Q.flag = !Q.flag; return re(); }
    if (t.closest('[data-p]')) { S.i--; return re(); } if (t.closest('[data-n]')) { if (S.i + 1 < S.steps.length) { S.i++; window.scrollTo(0, 0); return re(); } testMap(); }
  };
}
function testMap() {
  const S = SESSION, open = S.steps.filter(x => x.pick === null).length, fl = S.steps.filter(x => x.flag).length;
  dialog(`<h2>${open ? plural(open, 'question') + ' left to answer' : 'All answered'}</h2><p class="muted">${fl ? plural(fl, 'question') + ' flagged. ' : ''}Tap a number to jump. Unanswered questions count as wrong.</p><div class="qnav">${S.steps.map((x, i) => `<button class="${x.pick !== null ? 'ans' : ''} ${i === S.i ? 'cur' : ''} ${x.flag ? 'flag' : ''}" data-j="${i}" aria-label="Question ${i + 1}${x.pick !== null ? ', answered' : ''}${x.flag ? ', flagged' : ''}">${i + 1}</button>`).join('')}</div><div class="row"><button class="btn grow" data-close>Keep working</button><button class="btn pri grow" data-yes>Submit test</button></div>`,
    (el, close) => { el.onclick = e => { const j = e.target.closest('[data-j]'); if (j) { S.i = +j.dataset.j; close(); renderTest($('#view')); } if (e.target.closest('[data-yes]')) { close(); finishTest(); } }; });
}
function tickTimer() {
  clearTimeout(tickTimer.t); const S = SESSION, el = $('#timer'); if (!S || S.type !== 'test' || S.over || !el || !S.end) return;
  const left = S.end - Date.now(); if (left <= 0) { $$('.overlay').forEach(o => o.remove()); toast('Time is up'); return finishTest(); }
  const s = Math.ceil(left / 1e3); el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); el.style.color = s < 300 ? 'var(--bad)' : ''; tickTimer.t = setTimeout(tickTimer, 500);
}
function finishTest() {
  const S = SESSION; if (!S || S.over) return; S.over = true; stopTimers(); dropSession(); let r = 0;
  S.steps.forEach(x => { x.ok = x.pick === x.it.a; if (x.ok) r++; if (x.pick !== null) grade(x.it, x.ok ? 2 : 0); });
  const st = Store.get('stats'); S.last = (st.tests || []).find(t => t.n >= 25); st.tests = [{ id: uid(), t: Date.now(), n: S.steps.length, s: r / S.steps.length }, ...(st.tests || [])].slice(0, 30); Store.save('stats'); S.won = checkBadges(true); window.scrollTo(0, 0); renderTest($('#view'));
}
function testReviewCard(x, idx) {
  const it = x.it, stTag = x.ok ? '<span class="tag good">Correct</span>' : x.pick === null ? '<span class="tag warn">Unanswered</span>' : '<span class="tag bad">Missed</span>';
  return `<div class="stack" style="gap:6px;padding:16px 0;border-top:1px solid var(--line)">
    <div class="row small muted"><span class="num" style="font-weight:700">#${idx + 1}</span>${stTag}${x.flag ? '<span class="tag warn">Flagged</span>' : ''}<span>${place(it)}</span></div>
    <b class="pre">${esc(it.q)}</b>
    ${!x.ok && x.pick != null ? `<span style="color:var(--bad)">You said: ${esc(it.ch[x.pick])}</span>` : ''}
    <span class="pre" style="color:var(--good);font-weight:600">${esc(it.ch[it.a])}</span>
    ${it.why ? `<span class="muted small">${esc(it.why)}</span>` : ''}
    ${LES[it.lid] ? `<button class="btn" style="align-self:flex-start" data-les="${it.id}">Read lesson ${esc(LES[it.lid].n.includes('intro') ? 'overview' : LES[it.lid].n)}</button>` : ''}
  </div>`;
}
function testResults(v) {
  const S = SESSION, r = S.steps.filter(x => x.ok).length, s = r / S.steps.length, by = {}, miss = S.steps.filter(x => !x.ok), flagged = S.steps.filter(x => x.flag);
  S.filter = S.filter || (miss.length ? 'missed' : 'all');
  S.docFilter = S.docFilter || '';
  S.steps.forEach(x => { const b = by[x.it.doc] = by[x.it.doc] || { r: 0, n: 0 }; b.n++; if (x.ok) b.r++; });
  const ord = Object.entries(by).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n), diff = S.last ? pct(s) - pct(S.last.s) : null;
  const shown = S.steps.map((x, idx) => ({ x, idx })).filter(({ x }) => (!S.docFilter || x.it.doc === S.docFilter) && (S.filter === 'all' || (S.filter === 'missed' && !x.ok) || (S.filter === 'flagged' && x.flag)));
  v.innerHTML = `<div class="run"><div class="run-top"><span class="grow"></span><button class="icon-btn" data-out aria-label="Close">${I('x')}</button></div><div><div class="big-n num">${pct(s)}%</div><p class="muted">${r} of ${S.steps.length} correct${diff == null ? '' : diff > 0 ? `, up ${plural(diff, 'point')} from last time` : diff < 0 ? `, down ${plural(-diff, 'point')} from last time` : ', same as last time'}. Weakest: ${esc(CODE_TIP[ord[0][0]])}.</p></div>
    ${(S.won || []).map(b => `<div class="note-box"><b>${b[1]}.</b> ${b[2]}</div>`).join('')}
    <div><p class="muted small" style="margin-bottom:8px">Tap a volume to filter results below.</p><div class="brk-list">${ord.map(([d, x]) => `<button class="brk-row" data-vdoc="${d}" aria-pressed="${S.docFilter === d}"><span><b>${CODE_TIP[d]}</b> ${esc(docOf(d).sub)}</span><div class="bar ${x.r / x.n > .7 ? 'g' : ''}"><span style="width:${pct(x.r / x.n)}%"></span></div><span class="num">${x.r}/${x.n}</span></button>`).join('')}</div></div>
    <div class="row">${miss.length ? `<button class="btn pri grow" data-drill>Drill the ${miss.length} I missed</button>` : ''}${S.docFilter ? `<button class="btn grow" data-qdoc="${S.docFilter}">Quiz ${esc(CODE_TIP[S.docFilter])}</button>` : ''}<button class="btn grow" data-out>Done</button></div>
    <div class="stack" style="gap:12px">
      <div class="row nw" style="justify-content:space-between"><h2>Review questions</h2>${S.docFilter ? `<button class="chipb" aria-pressed="true" data-vdoc="">${esc(CODE_TIP[S.docFilter])} ×</button>` : ''}</div>
      <div class="seg" data-tflt>
        <button data-f="missed" aria-pressed="${S.filter === 'missed'}">Missed (${miss.length})</button>
        <button data-f="flagged" aria-pressed="${S.filter === 'flagged'}">Flagged (${flagged.length})</button>
        <button data-f="all" aria-pressed="${S.filter === 'all'}">All (${S.steps.length})</button>
      </div>
      ${shown.length ? `<div>${shown.map(({ x, idx }) => testReviewCard(x, idx)).join('')}</div>` : '<div class="empty">No questions match this filter.</div>'}
    </div></div>`;
  v.onclick = e => {
    const l = e.target.closest('[data-les]'); if (l) { SESSION = null; return openPassage(ITEM[l.dataset.les], ITEM[l.dataset.les].lid); }
    const fl = e.target.closest('[data-tflt] [data-f]'); if (fl) { S.filter = fl.dataset.f; return testResults(v); }
    const vd = e.target.closest('[data-vdoc]'); if (vd) { const d = vd.dataset.vdoc; S.docFilter = !d || S.docFilter === d ? '' : d; return testResults(v); }
    const qd = e.target.closest('[data-qdoc]'); if (qd) return startQuiz({ scope: 'docs', docs: [qd.dataset.qdoc], count: 20 });
    if (e.target.closest('[data-drill]')) begin('missed questions', miss.map(q => step(q.it)), { again: 'mistakes' });
    if (e.target.closest('[data-out]')) { SESSION = null; go('today'); }
  };
}

/* ============================================================ games: count toward the daily goal, never change the card schedule */
let gameT = null;
const terms = () => { const seen = new Set(); return BANK.filter(i => isTerm(i) && i.q.length <= 9 && /[A-Z]{2}/.test(i.q) && i.a.length > 5 && i.a.length <= 58 && !seen.has(i.q) && seen.add(i.q)); };
function setBest(k, val, low) { const st = Store.get('stats'); st.best = st.best || {}; const b = st.best[k]; if (b == null || (low ? val < b : val > b)) { st.best[k] = val; Store.save('stats'); return b != null || val > 0; } return false; }
const countdown = (S, fn) => { clearInterval(gameT); gameT = setInterval(() => { if (SESSION !== S) return clearInterval(gameT); fn(); }, 100); };
function startBlitz() { const pool = shuffle(terms()); SESSION = { type: 'blitz', pool, all: pool.slice(), i: 0, score: 0, miss: [], end: Date.now() + 60e3 }; nextBlitz(); go('practice'); }
function nextBlitz() {
  const S = SESSION; if (S.i >= S.pool.length) S.i = 0; const it = S.pool[S.i], near = shuffle(S.all.filter(x => x !== it && x.a.toLowerCase() !== it.a.toLowerCase())), same = near.filter(x => x.a[0].toLowerCase() === it.a[0].toLowerCase());
  const ds = [], used = new Set([it.a.toLowerCase()]); for (const x of same.concat(near)) { if (ds.length === 3) break; if (!used.has(x.a.toLowerCase())) { used.add(x.a.toLowerCase()); ds.push(x); } } S.opts = shuffle([it, ...ds]); S.pick = null;
}
function renderBlitz(v) {
  const S = SESSION; if (S.over) return gameOver(v, S.score, 'right in 60 seconds', S.nb, S.miss, startBlitz); const it = S.pool[S.i];
  v.innerHTML = `<div class="run"><div class="run-top"><button class="icon-btn" data-out aria-label="Quit">${I('x')}</button><div class="bar grow"><span id="tb" style="transition:none"></span></div><b class="num" style="font-size:22px;min-width:34px;text-align:right">${S.score}</b></div><div class="fc" style="flex:none;min-height:190px;justify-content:center;align-items:center"><span class="q term">${esc(it.q)}</span></div><div class="choices">${S.opts.map((o, k) => `<button class="choice ${S.pick ? (o === it ? 'right' : o === S.pick ? 'wrong' : '') : ''}" data-b="${k}" ${S.pick ? 'disabled' : ''}><span class="k">${'ABCD'[k]}</span><span>${esc(o.a)}</span></button>`).join('')}</div></div>`;
  const tick = () => { const l = S.end - Date.now(), b = $('#tb'); if (b) b.style.width = Math.max(0, l / 600) + '%'; if (l <= 0 && !S.over) { S.over = true; clearInterval(gameT); S.nb = setBest('blitz', S.score); checkBadges(true); renderBlitz(v); } }; tick(); if (!S.over) countdown(S, tick);
  v.onclick = e => { if (e.target.closest('[data-out]')) { stopTimers(); SESSION = null; return go('practice'); } const b = e.target.closest('[data-b]'); if (!b || S.pick) return; S.pick = S.opts[+b.dataset.b]; const ok = S.pick === it; if (ok) { S.score++; bumpDay('a'); bumpDay('c'); } else S.miss.push(it); renderBlitz(v); setTimeout(() => { if (SESSION !== S || S.over) return; S.i++; nextBlitz(); renderBlitz(v); }, ok ? 220 : 1100); };
}
function gameOver(v, big, unit, nb, miss, again) {
  v.innerHTML = `<div class="run" style="text-align:center;justify-content:center"><div class="big-n num">${big}</div><p class="muted">${unit}</p>${nb ? '<h2 style="color:var(--good)">New personal best</h2>' : ''}<div class="row"><button class="btn pri grow" data-again>Play again</button><button class="btn grow" data-out>Done</button></div>${miss.length ? `<div style="text-align:left"><h2>Worth another look</h2><div class="list">${miss.map(i => `<div><b style="width:96px;flex:none;color:var(--accent)">${esc(i.q)}</b><span>${esc(i.a)}</span></div>`).join('')}</div></div>` : ''}</div>`;
  v.onclick = e => { if (e.target.closest('[data-again]')) again(); if (e.target.closest('[data-out]')) { SESSION = null; go('practice', { sub: null }); } };
}
function startMatch() {
  const used = new Set(), six = shuffle(terms().filter(i => i.a.length <= 40)).filter(i => !used.has(i.a.toLowerCase()) && used.add(i.a.toLowerCase())).slice(0, 6);
  SESSION = { type: 'match', tiles: shuffle(six.flatMap(i => [{ i, t: 1 }, { i, t: 0 }])), sel: null, bad: null, left: 6, t0: Date.now(), pen: 0 }; go('practice');
}
function renderMatch(v) {
  const S = SESSION; if (S.over) return gameOver(v, S.time.toFixed(1), 'seconds', S.nb, [], startMatch);
  v.innerHTML = `<div class="run"><div class="run-top"><button class="icon-btn" data-out aria-label="Quit">${I('x')}</button><span class="grow muted">Pair each acronym with its meaning</span><b class="num" id="mt" style="font-size:22px">0.0</b></div><div class="match">${S.tiles.map((t, k) => `<button class="${t.t ? 't' : ''} ${t.gone ? 'gone' : ''} ${S.sel === k ? 'sel' : ''} ${S.bad?.includes(k) ? 'no' : ''}" data-m="${k}">${esc(t.t ? t.i.q : t.i.a)}</button>`).join('')}</div><p class="muted small" style="text-align:center">A wrong pair adds one second.</p></div>`;
  countdown(S, () => { const e = $('#mt'); if (e) e.textContent = ((Date.now() - S.t0) / 1e3 + S.pen).toFixed(1); });
  v.onclick = e => { if (e.target.closest('[data-out]')) { stopTimers(); SESSION = null; return go('practice'); } const b = e.target.closest('[data-m]'); if (!b || S.bad) return; const k = +b.dataset.m; if (S.sel === null) S.sel = k; else if (S.sel === k) S.sel = null; else { const a = S.tiles[S.sel], c = S.tiles[k];
      if (a.i === c.i) { a.gone = c.gone = 1; S.sel = null; S.left--; bumpDay('a'); bumpDay('c'); if (!S.left) { S.over = true; stopTimers(); S.time = (Date.now() - S.t0) / 1e3 + S.pen; S.nb = setBest('match', Math.round(S.time * 10) / 10, true); checkBadges(true); } }
      else { S.pen++; S.bad = [S.sel, k]; S.sel = null; setTimeout(() => { S.bad = null; if (SESSION === S) renderMatch(v); }, 500); } } renderMatch(v); };
}

/* ============================================================ figures */
let FIGS = null;
async function figList() {
  if (FIGS) return FIGS; const out = []; for (const D of M.docs) { const d = await getDoc(D.id); for (const b of d.blocks) if (b.t === 'fig' && b.id) { const m = /^(Figure|Foldout)\s*([\d–\- ]+)[.,]\s*(.+)$/.exec(b.cap || ''), name = (m ? m[3] : b.cap || '').replace(/\.$/, '').trim(); if (name && !/Figure \d/.test(name)) out.push({ id: b.id, doc: D.id, lid: D.id + '-' + b.les, name, no: m ? m[1] + ' ' + m[2].trim().replace(/\s+/, '–') : '' }); } }
  return (FIGS = out);
}
async function viewFigures(v) {
  const f = UI.figDoc || 'a2'; v.innerHTML = subHead('Figures', 'Tap one to zoom in. Good for blocks, waveforms and equipment you need to recognize.') + `<section class="band"><div class="chips" style="margin-bottom:20px">${M.docs.filter(D => D.figs).map(D => `<button class="chipb" data-f="${D.id}" aria-pressed="${D.id === f}">${SHORT[D.id]}</button>`).join('')}</div><div class="gal" id="gal"><p class="muted">Loading figures…</p></div></section>`;
  v.onclick = e => { const c = e.target.closest('[data-f]'); if (c) { UI.figDoc = c.dataset.f; ls.set('ui', UI); return viewFigures(v); } const g = e.target.closest('[data-g]'); if (g) figSheet(g.dataset.g); };
  const all = (await figList()).filter(x => x.doc === f), F = await getFigs(f), box = $('#gal'); if (box && (UI.figDoc || 'a2') === f) box.innerHTML = all.filter(x => F[x.id]).map(x => `<button data-g="${x.id}"><span class="p"><img alt="" loading="lazy" src="${F[x.id]}"></span><b>${esc(x.name)}</b><span class="muted">${esc(x.no)}</span></button>`).join('');
}
async function figSheet(id) { const x = (await figList()).find(f => f.id === id), F = await getFigs(x.doc), cap = (x.no ? x.no + ' — ' : '') + x.name; dialog(`<button class="figimg" data-z><img alt="${esc(x.name)}" src="${F[id]}"></button><h2>${esc(x.name)}</h2><p class="muted">${esc(DOC_CODE[x.doc])}, ${esc(x.no)}</p><div class="row">${LES[x.lid] && LES[x.lid].words ? '<button class="btn pri grow" data-l>Open lesson</button>' : ''}<button class="btn grow" data-close>Close</button></div>`, (el, close) => { el.onclick = e => { if (e.target.closest('[data-z]')) zoom(F[id], cap); if (e.target.closest('[data-l]')) { close(); openLesson(x.lid); } }; }); }
async function startFigQuiz() {
  const all = await figList(), pics = {}, used = new Set(), q = [];
  for (const x of shuffle(all.filter(f => f.name.length < 70))) { if (q.length === 10) break; const F = await getFigs(x.doc); if (!F[x.id] || used.has(x.name)) continue; used.add(x.name); pics[x.id] = F[x.id]; const names = [...new Set(shuffle(all.filter(y => y.doc === x.doc && y.name !== x.name).concat(all.filter(y => y.doc !== x.doc))).map(y => y.name))].filter(n => n !== x.name && n.length < 70); q.push({ x, src: F[x.id], opts: shuffle([x.name, ...names.slice(0, 3)]), pick: null }); }
  SESSION = { type: 'figs', steps: q, i: 0, score: 0 }; go('practice');
}
function renderFigs(v) {
  const S = SESSION; if (S.i >= S.steps.length) { if (!S.over) { S.over = true; S.nb = setBest('figs', S.score); checkBadges(true); } return gameOver(v, S.score + '/' + S.steps.length, 'figures named', S.nb, S.steps.filter(q => q.pick !== q.x.name).map(q => ({ q: SHORT[q.x.doc] + ' ' + q.x.no.replace(/^\w+ /, ''), a: q.x.name })), startFigQuiz); }
  const Q = S.steps[S.i]; v.innerHTML = `<div class="run">${runTop(S)}<button class="figimg" data-z aria-label="Zoom the figure"><img alt="Figure to identify" src="${Q.src}"></button><div class="qtext">What does this figure show?</div><div class="choices">${Q.opts.map((o, k) => `<button class="choice ${Q.pick ? (o === Q.x.name ? 'right' : o === Q.pick ? 'wrong' : '') : ''}" data-o="${k}" ${Q.pick ? 'disabled' : ''}><span class="k">${'ABCD'[k]}</span><span>${esc(o)}</span></button>`).join('')}</div>${Q.pick ? '<div class="sticky"><button class="btn pri big" data-next>Continue</button></div>' : ''}</div>`;
  v.onclick = e => { if (e.target.closest('[data-out]')) { SESSION = null; return go('practice'); } if (e.target.closest('[data-z]')) return zoom(Q.src, Q.pick ? (Q.x.no ? Q.x.no + ' — ' : '') + Q.x.name : ''); const o = e.target.closest('[data-o]'); if (o && !Q.pick) { Q.pick = Q.opts[+o.dataset.o]; bumpDay('a'); if (Q.pick === Q.x.name) { S.score++; bumpDay('c'); } return renderFigs(v); } if (e.target.closest('[data-next]')) { S.i++; window.scrollTo(0, 0); renderFigs(v); } };
}
