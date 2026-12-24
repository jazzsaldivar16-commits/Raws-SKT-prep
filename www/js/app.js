'use strict';
/* ============================================================ shell, routing, first run */
const VIEWS = { today: viewToday, read: viewRead, practice: viewPractice, progress: viewProgress };
function badgeCount() { const n = dueList().length, b = $('#dueBadge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }
/* Android status and navigation bar icons: light on the teal header, dark on white screens.
   WebViews before 140 pad the page with the app's teal background, so icons stay light there. */
function setBars() {
  const sb = NATIVE && plugin('SystemBars'); if (!sb) return;
  const old = +(/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] < 140;
  const look = document.documentElement.dataset.look;
  const darkUI = look === 'dark' || look === 'red' || (!look && matchMedia('(prefers-color-scheme:dark)').matches);
  const plain = !!SESSION || (UI.view === 'read' && !!UI.read.lid), put = (bar, light) => sb.setStyle({ bar, style: light ? 'DARK' : 'LIGHT' })?.catch?.(() => {});
  put('StatusBar', old || darkUI || !plain); put('NavigationBar', old || darkUI || !SESSION);
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => setBars());
function go(view, patch) { if (typeof stopSpeak === 'function') stopSpeak(); else if ('speechSynthesis' in window) speechSynthesis.cancel(); UI.view = view; if (patch) Object.assign(UI, patch); ls.set('ui', UI); render(); window.scrollTo(0, 0); }
function render(soft) {
  if (!M) return; if (!VIEWS[UI.view]) UI.view = 'today';
  $$('.nav').forEach(b => b.setAttribute('aria-current', b.dataset.v === UI.view ? 'page' : 'false')); badgeCount();
  if (soft && (SESSION || (UI.view === 'read' && (UI.read.lid || document.activeElement?.id === 'q')))) return;
  document.body.classList.toggle('focus', !!SESSION); const v = $('#view'); v.onclick = null;
  setBars(); if (SESSION) renderSession(v); else VIEWS[UI.view](v);
}
document.addEventListener('click', e => { const n = e.target.closest('.nav'); if (n) { SESSION = null; go(n.dataset.v, { sub: null, ...(n.dataset.v === 'read' ? { read: { doc: null, lid: null } } : {}) }); } });
function goBack() {
  const ov = $$('.overlay, .zoom'); if (ov.length) { ov[ov.length - 1].remove(); return true; }
  if (!$('#selbar').hidden) { window.getSelection()?.removeAllRanges(); $('#selbar').hidden = true; return true; }
  if (SESSION) { leaveSession(); go(UI.view); return true; }
  if (UI.view === 'practice' && UI.sub) { go('practice', { sub: null }); return true; }
  if (UI.view === 'read' && UI.read.lid) { go('read', { read: { doc: UI.read.from === 'search' ? null : UI.read.from || UI.read.doc, lid: null } }); return true; }
  if (UI.view === 'read' && UI.read.doc) { go('read', { read: { doc: null, lid: null } }); return true; }
  if (UI.view !== 'today') { go('today'); return true; } return false;
}
plugin('App')?.addListener('backButton', () => { if (!goBack()) plugin('App').exitApp(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const ov = $$('.overlay, .zoom'); if (ov.length) ov[ov.length - 1].remove(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveSession(); if (typeof stopSpeak === 'function') stopSpeak(); } });

function welcome() {
  if (ls.get('welcomed2', false)) return; const old = Store.get('stats').days && Object.keys(Store.get('stats').days).length;
  if (old) { ls.set('welcomed2', true); return dialog(`<h2>What’s new in 2.0</h2><div class="list">${[['target', 'One daily session', 'Reviews, new cards and weak spots, mixed and sized to your goal'], ['radar', 'Lesson radar', 'See every lesson move to the center as you learn it'], ['redo', 'Mistakes list', 'Everything you miss, until you beat it twice'], ['bolt', 'Three quick games', 'Acronym blitz, Match and Name that figure'], ['image', 'Pause and resume', 'Close the app mid-test and pick up where you were']].map(([i, a, b]) => `<div><span style="color:var(--accent)">${I(i)}</span><span class="grow"><b>${a}</b><span class="muted small">${b}</span></span></div>`).join('')}</div><p class="muted small">Your progress carried over. Cards will be rescheduled with a better memory model as you review them.</p><button class="btn pri big" data-close>Got it</button>`); }
  let goal = 40;
  dialog(`<h1>Get ready for your SKT</h1><p>Read the CDCs, then let the app quiz you on the right things at the right time.</p>
    <label class="f">When is your test?<input type="date" id="wDate" min="${today()}"></label><span class="muted small" style="margin-top:-8px">Not sure? Leave it blank and add it later.</span>
    <div class="stack" style="gap:6px"><b style="font-size:15px">How much a day?</b><div class="seg" id="wGoal">${[[20, 'Light', '7 min'], [40, 'Steady', '15 min'], [80, 'Heavy', '30 min']].map(([n, l, m]) => `<button data-v="${n}" aria-pressed="${n === goal}">${l}<br><span class="small">about ${m}</span></button>`).join('')}</div></div>
    <p class="note-box"><b>Unofficial study aid.</b> Not affiliated with or endorsed by the U.S. Air Force or the DoD. Check the current official references for your test cycle.</p>
    <button class="btn pri big" id="wGo">Start studying</button>${PREVIEW ? '<button class="btn" id="wDemo">Look around with sample progress</button>' : ''}`, (el, close) => {
      el.onclick = e => { const g = e.target.closest('#wGoal button'); if (g) { goal = +g.dataset.v; $$('#wGoal button').forEach(b => b.setAttribute('aria-pressed', b === g)); }
        if (e.target.closest('#wGo')) { const d = $('#wDate').value; if (d) setS('testDate', d); setS('goal', goal); ls.set('welcomed2', true); close(); render(); }
        if (e.target.closest('#wDemo')) toggleDemo(); }; }, { sticky: true });
}

/* ============================================================ sample mode (preview only): made-up progress under separate storage keys */

function toggleDemo() { try { if (DEMO) { localStorage.removeItem('skt-demo'); Object.keys(localStorage).filter(k => k.startsWith('sktdemo:')).forEach(k => localStorage.removeItem(k)); } else localStorage.setItem('skt-demo', '1'); } catch (e) { return toast('This browser blocks storage, so sample mode isn’t available'); } location.reload(); }
function seedDemo() {
  if (ls.get('seeded', false)) return; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, now = Date.now();
  const s = settings(); s.testDate = dayKey(43); s.goal = 40; s.t = now; const st = Store.get('stats');
  for (let i = 0; i < 74; i++) { if (i === 11 || i === 32 || i === 33 || i === 34 || (i > 45 && rnd() < .35)) continue; const a = Math.round(i ? 18 + rnd() * 48 : 14); st.days[dayKey(-i)] = { a, c: Math.round(a * .8), l: rnd() < .6 ? Math.ceil(rnd() * 2) : 0, n: 6 }; }
  st.tests = [.52, .58, .56, .67, .71, .78].map((x, i) => ({ id: 'd' + i, t: now - (50 - i * 9) * DAY, n: i < 3 ? 50 : 100, s: x })).reverse(); st.best = { blitz: 17, match: 21.4, figs: 8 };
  const les = LES_ORDER.filter(L => L.words), rd = Store.get('reading'); les.forEach((L, i) => { if (i < les.length * .58) rd.les[L.id] = { t: now - (70 - i / 2) * DAY }; }); rd.last = { lid: les[Math.floor(les.length * .58)].id, t: now };
  for (const it of allItems()) { const L = LES[it.lid]; if (!L || !rd.les[L.id] || rnd() > .8) continue; const age = 1 - L.order / LES_ORDER.length, w = rnd() < .22 ? 1 + (rnd() < .3) : 0, n = w ? Math.floor(rnd() * 4) : 1 + Math.floor(rnd() * 3 + age), S = n ? Math.min(40, 2.5 * Math.pow(2, n + age) * (.5 + rnd())) : .6, ago = rnd() * S * .9; srsDoc(it.doc)[it.id] = { n, l: w, c: n + 1, w, S, D: 4 + rnd() * 4, i: S, t: now - ago * DAY, d: now + (S - ago) * DAY + (rnd() < .05 ? -S * DAY : 0) }; }
  checkBadges(true); for (const n of Store.names()) Store.save(n); ls.set('welcomed2', true); ls.set('seeded', true);
}

(async function boot() {
  applyLook();
  try { await loadContent(); } catch (e) { $('#view').innerHTML = '<section class="band"><div class="empty">The study content didn’t load. Reload the page to try again.</div></section>'; plugin('SplashScreen')?.hide(); return; }
  Store.initLocal(); rebuildIndex(); if (DEMO) seedDemo();
  if (UI.view === 'home') UI.view = 'today'; if (['cards', 'quiz', 'test'].includes(UI.view)) UI.view = 'practice'; if (UI.view === 'notes') { UI.view = 'read'; UI.read = { doc: 'notes', lid: null }; }
  if (UI.view === 'read' && UI.read?.lid && !LES[UI.read.lid]) UI.read = { doc: null, lid: null };
  if (savedSession()) UI.view = 'today'; // the resume button lives there
  if (DEMO) { const b = document.createElement('div'); b.className = 'demo-bar'; b.innerHTML = '<span>Sample progress, not yours.</span><button class="btn" id="undemo">Start fresh</button>'; document.body.prepend(b); $('#undemo').onclick = toggleDemo; }
  document.documentElement.style.setProperty('--read-size', (UI.size || 18) + 'px'); render(); Store.setStatus('local');
  Store.connect().then(() => { rebuildIndex(); render(true); }); setTimeout(welcome, 600); initAI(); plugin('SplashScreen')?.hide();
})();
