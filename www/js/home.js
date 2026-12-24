'use strict';
/* ============================================================ icons */
const P = {
  check: '<path d="M5 12l5 5L20 7"/>', radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  cards: '<rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v10"/>', bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  test: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>', image: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/>', redo: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', back: '<path d="M15 5l-7 7 7 7"/>', flag: '<path d="M6 21V4h12l-3 4 3 4H6"/>', type: '<path d="M4 18L9 6l5 12M6 14h6M15 18l3-7 3 7M16 16h4"/>', sound: '<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6"/>', undo: '<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>', abc: '<path d="M4 17L8 6l4 11M5.500 13h5M15 6v11M15 12a2.500 2.500 0 1 1 0 4"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
};
const I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const SHORT = { a1: 'A1', a2: 'A2', a3: 'A3', a4: 'A4', a4s: 'A4+', b1s: 'B1', b2: 'B2', b3: 'B3', wcm: '201D' };
const CODE_TIP = { a1: 'Vol A1', a2: 'Vol A2', a3: 'Vol A3', a4: 'Vol A4', b2: 'Vol B2', b3: 'Vol B3', wcm: '201D' };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const mins = w => Math.max(1, Math.round(w / 220));

/* ============================================================ the radar: every lesson is a blip.
   Its bearing is its place in the course, its range is how well it is known (center = ready). */
function radarSVG() {
  const les = LES_ORDER.filter(L => L.words), docs = [...new Set(les.map(L => L.doc))], gap = 0.05, C = 180, R = 150;
  const span = 2 * Math.PI - gap * docs.length, xy = (a, r) => [C + r * Math.sin(a), C - r * Math.cos(a)].map(v => v.toFixed(1)).join(' ');
  let a = 0, sect = '', blips = '', lines = '', labels = '';
  for (const d of docs) {
    const L = les.filter(l => l.doc === d), w = span * L.length / les.length, a1 = a + w, m = a + w / 2;
    sect += `<path class="sect" tabindex="0" role="button" data-sect="${d}" aria-label="${esc(DOC_CODE[d])}: ${esc(docOf(d).sub)}" d="M${C} ${C}L${xy(a, R)}A${R} ${R} 0 ${w > Math.PI ? 1 : 0} 1 ${xy(a1, R)}Z"/>`;
    lines += `<path d="M${xy(a - gap / 2, 14)}L${xy(a - gap / 2, R)}" stroke="var(--deep2)" stroke-width="1.500"/>`;
    const [lx, ly] = xy(m, R + 17).split(' '); labels += `<text x="${lx}" y="${+ly + 4}" text-anchor="middle">${SHORT[d]}</text>`;
    L.forEach((l, i) => {
      const s = lessonStats(l.id).score, jit = ((Math.sin(i * 12.9898 + d.charCodeAt(1)) * 43758.5453) % 1) * 9, r = clamp(24 + (1 - s) * 112 + jit, 18, R - 6);
      blips += s <= 0.001 ? `<circle cx="${xy(a + w * (i + .5) / L.length, r).split(' ')[0]}" cy="${xy(a + w * (i + .5) / L.length, r).split(' ')[1]}" r="2.600" fill="var(--on-deep2)" opacity=".55"/>`
        : `<circle cx="${xy(a + w * (i + .5) / L.length, r).split(' ')[0]}" cy="${xy(a + w * (i + .5) / L.length, r).split(' ')[1]}" r="4" fill="var(${s > .7 ? '--blip' : '--blip-mid'})"/>`;
    });
    a = a1 + gap;
  }
  return `<div class="radar"><div class="sweep"></div><svg viewBox="0 0 360 360" role="group" aria-label="Lesson radar. Lessons move toward the center as you learn them.">
    ${[50, 100, 150].map(r => `<circle cx="180" cy="180" r="${r}" fill="none" stroke="var(--deep2)" stroke-width="1.500"/>`).join('')}${lines}
    <g style="pointer-events:none">${blips}</g><circle cx="180" cy="180" r="4" fill="var(--accent)"/>${labels}${sect}</svg></div>`;
}
function sectorSheet(d) {
  const L = LES_ORDER.filter(l => l.doc === d && l.words), rd = L.filter(l => Store.get('reading').les[l.id]).length, its = allItems().filter(i => i.doc === d && i.k !== 'term');
  const known = its.filter(i => itemMastery(i) >= 1).length, seen = its.filter(rec).length;
  const weak = L.map(l => ({ l, s: lessonStats(l.id) })).filter(x => x.s.n && (x.s.read || x.s.mastery > 0)).sort((a, b) => a.s.score - b.s.score).slice(0, 3);
  dialog(`<div><p class="muted">${esc(DOC_CODE[d])}</p><h2>${esc(docOf(d).sub)}</h2></div>
    <div class="stats"><div><b class="num">${rd}/${L.length}</b><span class="small muted">lessons read</span></div><div><b class="num">${seen}/${its.length}</b><span class="small muted">questions seen</span></div><div><b class="num">${known}</b><span class="small muted">mastered</span></div></div>
    ${weak.length ? `<div><h3>Weakest lessons you’ve started</h3><div class="list">${weak.map(x => `<button data-lid="${x.l.id}"><span class="grow"><b>${esc(lessonLabel(x.l))}</b></span><span class="num muted">${pct(x.s.score)}%</span></button>`).join('')}</div></div>` : ''}
    <div class="row"><button class="btn pri grow" data-drill>Quiz this volume</button><button class="btn grow" data-open>Open volume</button></div>`, (el, close) => { el.onclick = e => {
      const l = e.target.closest('[data-lid]'); if (l) { close(); openLesson(l.dataset.lid); }
      if (e.target.closest('[data-drill]')) { close(); startQuiz({ scope: 'docs', docs: [d], count: 15 }); }
      if (e.target.closest('[data-open]')) { close(); go('read', { read: { doc: d, lid: null } }); } }; });
}
document.addEventListener('click', e => { const s = e.target.closest('[data-sect]'); if (s) sectorSheet(s.dataset.sect); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.sect) { e.preventDefault(); sectorSheet(e.target.dataset.sect); } });

/* ============================================================ today */
function weekStrip() {
  const S = streakInfo(), g = goalReps(), wd = (new Date().getDay() + 6) % 7;
  return `<div class="week">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n, i) => { const k = dayKey(i - wd), r = repsOn(k), st = r >= g ? 'met' : r ? 'some' : S.used[k] ? 'rest' : '';
    return `<div class="${st} ${i === wd ? 'now' : ''}" title="${plural(r, 'rep')}"><i>${st === 'met' ? I('check') : ''}</i>${n}</div>`; }).join('')}</div>`;
}
function missionParts() {
  const g = goalReps(), due = dueList().slice(0, Math.round(g * .7)), fresh = newList().slice(0, Math.max(4, Math.round(g * .3)));
  const used = new Set([...due, ...fresh].map(i => i.id)), weak = weakItems(60).filter(i => !used.has(i.id)).slice(0, Math.max(0, Math.min(Math.round(g * .4), g - due.length - fresh.length)));
  return { due, fresh, weak, n: due.length + fresh.length + weak.length };
}
function viewToday(v) {
  const d = daysToTest(), s = settings(), S = streakInfo(), R = readiness(), done = repsOn(today()), g = goalReps(), mp = missionParts(), plan = readingPlan(7), mis = mistakes().length, saved = savedSession();
  const parts = [mp.due.length && plural(mp.due.length, 'review'), mp.fresh.length && mp.fresh.length + ' new', mp.weak.length && plural(mp.weak.length, 'practice question')].filter(Boolean).join(', ');
  const title = d == null ? 'Set your test date' : d > 0 ? plural(d, 'day') + ' to your SKT' : d === 0 ? 'Test day. Trust your prep.' : 'How did it go?';
  const td = plan.days[0] || [], doneL = (Store.get('stats').days[today()] || {}).l || 0;
  v.innerHTML = `<section class="band deep">
    <div class="head"><b class="grow mobile-brand" style="font:700 22px/1 var(--f-display)">RAWS SKT Prep</b><button class="icon-btn" data-act="settings" aria-label="Settings">${I('gear')}</button></div>
    <div class="hero"><div class="stack" style="gap:18px"><h1>${title}</h1>
      ${d == null ? '<button class="btn on-deep" data-act="settings">Pick the date and get a daily plan</button>' : ''}
      ${weekStrip()}
      <p class="muted">${S.run ? `<b style="color:var(--on-deep)">${S.run}-day streak.</b> ${S.rest ? plural(S.rest, 'rest day') + ' banked, so one missed day won’t break it.' : 'Every 7 days earns a rest day.'}` : 'Answer one question to start a streak.'}</p>
      ${saved ? `<button class="btn pri big" data-act="resume">Resume ${esc(saved.label)}</button><p class="muted small">You stopped at ${saved.i + 1} of ${saved.n}. <button class="btn ghost" style="min-height:0;padding:0;text-decoration:underline" data-act="drop">Discard it</button></p>`
        : `<button class="btn pri big" data-act="mission" ${mp.n ? '' : 'disabled'}>${done >= g ? 'Keep going' : 'Start today’s session'}</button><p class="muted small">${mp.n ? `${parts}. About ${plural(Math.max(1, Math.round(mp.n * .35)), 'minute')}.` : 'Nothing left for today.'} <span class="num">${done} of ${g} reps done.</span></p>`}
    </div><div>${radarSVG()}<p class="muted small" style="text-align:center;margin-top:6px">Each dot is a lesson. Get them to the center. ${pct(R.overall)}% there.</p></div></div></section>
  <section class="band cols"><div><h2>Read today</h2>
      ${td.length ? `<div class="list">${td.slice(0, 4).map(L => `<button data-lid="${L.id}"><span class="grow"><b>${esc(lessonLabel(L))}</b><span class="muted small">${esc(DOC_CODE[L.doc])}</span></span><span class="muted small num">${mins(L.words)} min</span></button>`).join('')}</div>${td.length > 4 ? `<p class="muted small">and ${td.length - 4} more to stay on schedule</p>` : ''}` : '<p class="muted" style="margin-top:10px">Every lesson is read. Spend the time on reviews and practice tests.</p>'}
      ${doneL ? `<p class="small" style="color:var(--good);font-weight:600;margin-top:6px">${plural(doneL, 'lesson')} finished today</p>` : ''}</div>
    <div><h2>Quick hits</h2><div class="list">
      <button data-act="mistakes" ${mis ? '' : 'disabled'}><span style="color:var(--accent)">${I('redo')}</span><span class="grow"><b>Fix your mistakes</b><span class="muted small">${mis ? plural(mis, 'question') + ' you haven’t beaten yet' : 'Questions you miss collect here'}</span></span></button>
      <button data-act="blitz"><span style="color:var(--accent)">${I('bolt')}</span><span class="grow"><b>Acronym blitz</b><span class="muted small">60 seconds${Store.get('stats').best?.blitz ? ', best ' + Store.get('stats').best.blitz : ', how many can you name?'}</span></span></button>
      <button data-act="weak"><span style="color:var(--accent)">${I('target')}</span><span class="grow"><b>Hit your weak spots</b><span class="muted small">10 questions from your lowest lessons</span></span></button></div></div></section>
  ${d > 0 && plan.left ? planBand(plan, d) : ''}`;
  v.onclick = e => {
    const l = e.target.closest('[data-lid]'); if (l) return openLesson(l.dataset.lid);
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'settings') settingsSheet(); if (a === 'mission') startMission(); if (a === 'mistakes') startMistakes(); if (a === 'blitz') startBlitz();
    if (a === 'weak') startQuiz({ scope: 'weak', count: 10 }); if (a === 'resume') resumeSession(); if (a === 'drop') { dropSession(); render(); }
  };
}
function planBand(plan, d) {
  const readD = plan.span, prac = Math.min(7, Math.max(0, d - readD)), rev = Math.max(0, d - readD - prac), f = o => { const x = new Date(); x.setDate(x.getDate() + o); return x; }, sd = x => x.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `<section class="band tint"><h2>Your road to test day</h2><p class="muted" style="margin:6px 0 16px">${plural(plan.left, 'lesson')} left, about ${mins(plan.words / plan.span)} minutes of reading a day. Finish by ${sd(f(readD))}, then review.</p>
    <div class="phase"><span class="a" style="flex:${Math.max(readD, d * .28)}">Read</span>${rev ? `<span class="b" style="flex:${Math.max(rev, d * .22)}">Review</span>` : ''}${prac ? `<span class="c" style="flex:${Math.max(prac, d * .26)}">Tests</span>` : ''}</div>
    <div class="list" style="margin-top:12px">${plan.days.slice(1, 6).map((L, i) => { const x = f(i + 1); return `<div><span class="date">${x.getDate()}<small>${x.toLocaleDateString(undefined, { weekday: 'short' })}</small></span><span class="grow">${L.length ? L.slice(0, 2).map(l => esc(lessonLabel(l))).join('<br>') + (L.length > 2 ? `<br><span class="muted small">and ${L.length - 2} more</span>` : '') : '<span class="muted">Catch-up and review</span>'}</span><span class="muted small num">${L.length ? mins(L.reduce((a, l) => a + l.words, 0)) + ' min' : ''}</span></div>`; }).join('')}</div></section>`;
}

/* ============================================================ progress */
const BADGES = [
  ['first', 'First contact', 'Answer your first question', x => x.ans >= 1], ['week', 'Seven straight', 'Keep a 7-day streak', x => x.best >= 7], ['month', 'Thirty straight', 'Keep a 30-day streak', x => x.best >= 30],
  ['rep500', '500 reps', 'Total up 500 reps', x => x.reps >= 500], ['rep2500', '2,500 reps', 'Total up 2,500 reps', x => x.reps >= 2500], ['vol', 'Volume down', 'Read every lesson in one volume', x => x.vols >= 1], ['all', 'Cover to cover', 'Read every lesson', x => x.vols >= x.nv],
  ['m100', '100 locked in', 'Master 100 questions', x => x.mast >= 100], ['m500', '500 locked in', 'Master 500 questions', x => x.mast >= 500], ['test80', 'On target', 'Score 80% on a 50+ question test', x => x.t80], ['blitz20', 'Alphabet soup', 'Get 20 in an acronym blitz', x => x.blitz >= 20], ['clean', 'Clean slate', 'Clear 25 mistakes for good', x => x.beaten >= 25],
];
function badgeFacts() {
  const st = Store.get('stats'), R = readiness(), rd = Store.get('reading').les, docs = [...new Set(LES_ORDER.filter(L => L.words).map(L => L.doc))];
  return { ans: Object.values(st.days).reduce((a, d) => a + (d.a || 0), 0), reps: Object.keys(st.days).reduce((a, k) => a + repsOn(k), 0), best: streakInfo().best, mast: R.mastered, nv: docs.length, vols: docs.filter(d => LES_ORDER.every(L => L.doc !== d || !L.words || rd[L.id])).length, t80: (st.tests || []).some(t => t.n >= 50 && t.s >= .8), blitz: st.best?.blitz || 0, beaten: allItems().filter(i => { const r = rec(i); return r && r.w > 0 && r.n >= 2; }).length };
}
function checkBadges(quiet) {
  const st = Store.get('stats'), f = badgeFacts(), won = []; st.badges = st.badges || {};
  for (const b of BADGES) if (!st.badges[b[0]] && b[3](f)) { st.badges[b[0]] = Date.now(); won.push(b); }
  if (won.length) { Store.save('stats'); if (!quiet) toast('Milestone: ' + won[0][1]); } return won;
}
const badgeArt = (i, got) => `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="${got ? 'var(--deep2)' : 'var(--line)'}"/><circle cx="30" cy="30" r="19" fill="none" stroke="${got ? 'var(--blip)' : 'var(--muted)'}" stroke-width="2.500" stroke-dasharray="${4 + i * 9} 5"/><path d="M30 30L${30 + 19 * Math.sin(i * .52)} ${30 - 19 * Math.cos(i * .52)}" stroke="${got ? 'var(--accent)' : 'var(--muted)'}" stroke-width="3.500" stroke-linecap="round"/><circle cx="30" cy="30" r="4" fill="${got ? 'var(--accent)' : 'var(--muted)'}"/></svg>`;
function viewProgress(v) {
  const R = readiness(), F = forecast(), S = streakInfo(), st = Store.get('stats'), tests = (st.tests || []).slice(0, 12).reverse(), d = daysToTest(), wd = (new Date().getDay() + 6) % 7;
  const docs = M.docs.filter(D => R.byDoc[D.id]).map(D => ({ D, s: R.byDoc[D.id].s / R.byDoc[D.id].w })).sort((a, b) => a.s - b.s);
  const heat = Array.from({ length: 112 }, (_, i) => { const off = i - 105 - wd; if (off > 0) return '<i style="visibility:hidden"></i>'; const k = dayKey(off), r = repsOn(k), g = goalReps(); return `<i class="${r >= g ? 'l3' : r >= g / 2 ? 'l2' : r ? 'l1' : ''}" title="${k}: ${plural(r, 'rep')}"></i>`; }).join('');
  v.innerHTML = `<section class="band deep"><h1>Progress</h1><div class="hero" style="margin-top:14px"><div class="stack" style="gap:20px"><div><div class="big-n num">${pct(R.overall)}%</div><p class="muted">ready, from what you’ve read (30%) and what you’ve mastered (70%)</p></div>
      <div class="stats"><div><b class="num">${R.read}</b><span class="small muted">of ${R.total} lessons read</span></div><div><b class="num">${R.mastered}</b><span class="small muted">questions and terms mastered</span></div><div><b class="num">${S.best}</b><span class="small muted">day best streak</span></div></div>
      <p class="muted small">Tap a slice of the radar to see that volume.</p></div>${radarSVG()}</div></section>
  <section class="band cols"><div><h2>${d > 0 ? 'What you’ll remember on test day' : 'What you’d remember today'}</h2>
      ${F.seen ? `<div class="big-n num" style="color:var(--good);margin:10px 0 4px">${pct(d > 0 ? F.test : F.now)}%</div><p class="muted">of the ${F.seen} questions you’ve studied, if you ${d > 0 ? 'stopped reviewing now. Keep reviewing and it climbs.' : 'were asked right now.'} You haven’t seen the other ${F.total - F.seen} yet.</p><p class="muted small" style="margin-top:8px">A memory estimate, not a predicted SKT score.</p>` : '<p class="muted" style="margin-top:8px">Answer some questions and this shows how much of it will stick until your test.</p>'}</div>
    <div><h2>Practice test scores</h2>${tests.length ? '<svg class="chart" id="tchart" role="img" aria-label="Practice test scores over time"></svg>' : '<p class="muted" style="margin:8px 0 14px">Take a practice test to start your trend line.</p><button class="btn" data-test>Take a practice test</button>'}</div></section>
  <section class="band tint"><h2 style="margin-bottom:6px">Weakest volume first</h2><p class="muted small" style="margin-bottom:14px">Tap any volume to drill it or open its lessons.</p><div class="brk-list">${docs.map(x => `<button class="brk-row" data-sect="${x.D.id}"><span><b>${esc(CODE_TIP[x.D.id])}</b> ${esc(x.D.sub)}</span><div class="bar ${x.s > .7 ? 'g' : ''}"><span style="width:${pct(x.s)}%"></span></div><span class="num">${pct(x.s)}%</span></button>`).join('')}</div></section>
  <section class="band"><h2>Last 16 weeks</h2><p class="muted" style="margin:6px 0 14px">Solid green squares are days you hit your ${goalReps()}-rep goal.</p><div class="heat" style="max-width:640px">${heat}</div></section>
  <section class="band"><h2 style="margin-bottom:16px">Milestones</h2><div class="badges">${BADGES.map((b, i) => { const got = st.badges?.[b[0]]; return `<div class="bdg ${got ? 'got' : ''}">${badgeArt(i, got)}<b>${b[1]}</b>${got ? 'Earned ' + new Date(got).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : b[2]}</div>`; }).join('')}</div></section>`;
  if (tests.length) {
    const ch = $('#tchart');
    drawTests(ch, tests);
    if (window.ResizeObserver) {
      if (ch._ro) ch._ro.disconnect();
      ch._ro = new ResizeObserver(() => { if (ch.isConnected) drawTests(ch, tests); else ch._ro.disconnect(); });
      ch._ro.observe(ch);
    }
  }
  v.onclick = e => { if (e.target.closest('[data-test]')) go('practice', { sub: 'test' }); };
}
function drawTests(el, T) {
  const W = Math.max(240, Math.round(el.clientWidth || 340)), H = 190, x = i => T.length < 2 ? W / 2 : 40 + i * (W - 66) / (T.length - 1), y = s => 14 + (1 - s) * (H - 44);
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.innerHTML = [0, .5, 1].map(s => `<path d="M38 ${y(s)}H${W}" stroke="var(--line)"/><text x="0" y="${y(s) + 4}">${s * 100}%</text>`).join('') + `<polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" points="${T.map((t, i) => x(i) + ',' + y(t.s)).join(' ')}"/>` +
    T.map((t, i) => `<circle cx="${x(i)}" cy="${y(t.s)}" r="5" fill="var(--accent)"/>${i === T.length - 1 || T.length < 7 ? `<text x="${x(i)}" y="${y(t.s) - 12}" text-anchor="middle" style="fill:var(--ink);font-weight:700">${pct(t.s)}%</text>` : ''}`).join('') + `<text x="${x(0)}" y="${H - 4}" text-anchor="middle">${new Date(T[0].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text>${T.length > 1 ? `<text x="${x(T.length - 1)}" y="${H - 4}" text-anchor="middle">${new Date(T[T.length - 1].t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text>` : ''}`;
}

/* ============================================================ settings */
const LOOKS = [['', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['red', 'Night ops']];
function applyLook() {
  const l = ls.get('look', ''), r = document.documentElement;
  if (l) r.dataset.look = l; else delete r.dataset.look;
  const tc = $('meta[name="theme-color"]');
  if (tc) tc.content = l === 'red' ? '#1C0303' : l === 'dark' ? '#0B2E39' : '#0C3643';
  if (typeof setBars === 'function') setBars();
}
function setS(k, val) { const s = settings(); s[k] = val; s.t = Date.now(); Store.save('settings'); }
function settingsSheet() {
  const s = settings(), st = Store.get('stats'), flags = Object.keys(st.flags || {}), look = ls.get('look', '');
  const mail = (sub, body) => `mailto:${APP.supportEmail}?subject=${encodeURIComponent(sub)}${body ? '&body=' + encodeURIComponent(body) : ''}`;
  dialog(`<div class="head"><h2 class="grow">Settings</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>
    <label class="f">SKT test date<input type="date" id="setDate" value="${esc(s.testDate || '')}"></label>
    <div class="stack" style="gap:6px"><b style="font-size:15px">Daily goal</b><div class="seg" data-seg="goal">${[[20, 'Light', 20], [40, 'Steady', 40], [80, 'Heavy', 80]].map(([n, l]) => `<button data-v="${n}" aria-pressed="${goalReps() === n}">${l}<br><span class="small">${n} reps</span></button>`).join('')}</div><span class="muted small">One rep per answer, five per lesson read.</span></div>
    <div class="stack" style="gap:6px"><b style="font-size:15px">Look</b><div class="seg" data-seg="look">${LOOKS.map(([k, n]) => `<button data-v="${k}" aria-pressed="${look === k}">${n}</button>`).join('')}</div><span class="muted small">Night ops is red on black, to spare your night vision.</span></div>
    <div class="cols" style="gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))"><label class="f">New cards a day<input type="number" id="setNew" min="0" max="200" value="${s.newPerDay ?? 20}"></label><label class="f">Take them from<select id="setFirst"><option value="1" ${s.readFirst ? 'selected' : ''}>Read lessons first</option><option value="0" ${s.readFirst ? '' : 'selected'}>Course order</option></select></label></div>
    <h3>Backup</h3><p class="muted small"><span data-sync></span>. Restoring merges with what’s here, so nothing gets lost.</p>
    <div class="row"><button class="btn grow" data-act="export">Save a backup</button><button class="btn grow" data-act="import">Restore</button><input type="file" id="importFile" accept="application/json,.json" hidden></div>
    ${PREVIEW ? `<div class="row"><button class="btn grow" data-act="demo">${DEMO ? 'Leave sample mode' : 'Try it with sample progress'}</button></div>` : ''}
    <h3>About</h3><p class="note-box"><b>Unofficial study aid.</b> Not affiliated with, endorsed by, or produced by the U.S. Air Force or the Department of Defense. Always study from the current official references for your test cycle.</p>
    <p class="muted small">${esc(APP.name)} ${esc(APP.version)}. Study text comes from the publicly released 1C8X3 CDC volumes (1C853A/B) and AFQTP 1C8X3-201D, available at <a href="${APP.sourceUrl}" target="_blank" rel="noopener" style="color:var(--accent)">studyguides.af.mil</a>. Multiple-choice answers were worked out from that text and are not an official key.</p>
    <p class="muted small">No accounts, ads or tracking. Feedback: ${esc(APP.supportEmail)}</p>
    <div class="row"><a class="btn" href="${mail(APP.name + ' feedback')}">Send feedback</a>${flags.length ? `<a class="btn" href="${esc(mail(APP.name + ' answer key reports', 'Questions I flagged:\n' + flags.join('\n')))}">Send ${plural(flags.length, 'flagged question')}</a>` : ''}</div>`,
  (el, close) => {
    Store.setStatus(Store.status);
    $('#setDate', el).onchange = e => { setS('testDate', e.target.value || null); render(true); };
    $('#setNew', el).onchange = e => { setS('newPerDay', clamp(+e.target.value || 0, 0, 200)); render(true); };
    $('#setFirst', el).onchange = e => { setS('readFirst', e.target.value === '1'); render(true); };
    $('#importFile', el).onchange = e => { const f = e.target.files[0]; if (f) importBackup(f).then(close); };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-seg] button'); if (b) { const seg = b.parentElement; $$('button', seg).forEach(x => x.setAttribute('aria-pressed', x === b)); if (seg.dataset.seg === 'goal') setS('goal', +b.dataset.v); else { ls.set('look', b.dataset.v); applyLook(); } render(true); }
      const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'export') exportBackup(); if (a === 'import') $('#importFile', el).click(); if (a === 'demo') toggleDemo();
    });
  });
}
