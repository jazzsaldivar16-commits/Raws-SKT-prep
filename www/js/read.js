'use strict';
/* ---------------------------------------------------------------- read */
function openLesson(lid, extra) { const L = LES[lid]; go('read', { read: { doc: L.doc, lid, ...(extra || {}) } }); }
function viewRead(v) {
  const { doc, lid } = UI.read;
  if (!doc) return viewVolumes(v);
  if (!lid && doc === 'notes') return viewNotes(v);
  if (!lid && doc.startsWith('topic:')) return topicOf(doc.slice(6)) ? viewTopic(v, topicOf(doc.slice(6))) : viewVolumes(v);
  if (!lid) return viewTOC(v, doc);
  return viewLesson(v, lid);
}
/* full-text search across every volume (built once, on first search) */
let SEARCH_IX = null;
async function searchIndex() {
  if (SEARCH_IX) return SEARCH_IX;
  const out = [];
  const docs = await Promise.all(M.docs.filter(D => D.words).map(D => getDoc(D.id).then(d => [D.id, d]).catch(() => [D.id, null])));
  for (const [id, d] of docs) {
    if (!d) continue;
    d.blocks.forEach((b, bi) => {
      if (!b.les) return; const lid = id + '-' + b.les; if (!LES[lid]) return;
      const text = b.t === 'table' ? b.rows.map(r => r.join(' | ')).join(' / ') : b.t === 'fig' ? (b.cap || '') : (b.s || '');
      if (text.trim()) out.push({ lid, bi, text, low: text.toLowerCase(), head: b.t === 'h4' || b.t === 'h5' });
    });
  }
  return (SEARCH_IX = out);
}
const searchTerms = q => q.toLowerCase().split(/\s+/).map(t => t.replace(/[^\w\-–\/.]/g, '')).filter(t => t.length > 1);
function snippet(text, terms) {
  const low = text.toLowerCase(); let at = low.indexOf(terms[0]); if (at < 0) at = 0;
  const a = Math.max(0, at - 70), b = Math.min(text.length, at + 150);
  let sn = (a ? '…' : '') + text.slice(a, b) + (b < text.length ? '…' : '');
  sn = esc(sn);
  for (const t of terms) sn = sn.replace(new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark class="find">$1</mark>');
  return sn;
}
async function runSearch(q, box) {
  const terms = searchTerms(q);
  if (!terms.length) { box.innerHTML = ''; return; }
  if (!box.children.length) box.innerHTML = '<p class="muted">Searching…</p>';
  const ix = await searchIndex();
  if ((UI.search || '') !== q) return; // a newer search started
  const hits = [];
  for (const e of ix) if (terms.every(t => e.low.includes(t))) hits.push(e);
  for (const L of LES_ORDER) { const tl = L.title.toLowerCase(); if (terms.every(t => tl.includes(t)) && !hits.some(h => h.lid === L.id && h.head)) hits.unshift({ lid: L.id, bi: null, text: L.title, title: true }); }
  hits.sort((a, b) => (b.title ? 2 : b.head ? 1 : 0) - (a.title ? 2 : a.head ? 1 : 0) || LES[a.lid].order - LES[b.lid].order || (a.bi || 0) - (b.bi || 0));
  const shown = hits.slice(0, 60);
  const gl = [...glossary()].filter(([k, a]) => terms.every(t => k.toLowerCase().includes(t) || a.toLowerCase().includes(t))).sort((x, y) => (y[0].toLowerCase() === terms[0]) - (x[0].toLowerCase() === terms[0]) || x[0].length - y[0].length).slice(0, 4);
  box.innerHTML = (gl.length ? `<h3>Acronyms</h3><div class="list" style="margin-bottom:18px">${gl.map(([k, a]) => `<div><b style="width:110px;flex:none;color:var(--accent)">${esc(k)}</b><span>${esc(a)}</span></div>`).join('')}</div>` : '') + (hits.length
    ? `<h3>Lessons</h3><p class="muted" style="font-size:13px">${hits.length} match${hits.length > 1 ? 'es' : ''}${hits.length > shown.length ? ', showing the first ' + shown.length : ''}</p><div class="list">${shown.map((h, i) => { const L = LES[h.lid];
        return `<button class="hit" data-hit="${i}"><span class="muted small">${esc(DOC_CODE[L.doc])}${L.n.includes('intro') ? '' : ' · ' + esc(L.n)}</span><b>${esc(L.title)}</b>${h.title ? '' : `<span class="snip">${snippet(h.text, terms)}</span>`}</button>`; }).join('')}</div>`
    : `<div class="empty">No matches for “${esc(q)}”. Try fewer words or a different spelling.</div>`);
  box.onclick = e => { const b = e.target.closest('[data-hit]'); if (!b) return; const h = shown[+b.dataset.hit]; openLesson(h.lid, { from: 'search', jumpBi: h.bi, find: q }); };
}
function markTerms(root, terms) {
  if (!terms.length) return;
  const re = new RegExp('(' + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.les-head, figcaption, mark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    if (!re.test(n.data)) continue; re.lastIndex = 0;
    const f = document.createDocumentFragment(); let last = 0;
    n.data.replace(re, (m, _g, i) => { f.append(n.data.slice(last, i)); const mk = document.createElement('mark'); mk.className = 'find'; mk.textContent = m; f.append(mk); last = i + m.length; return m; });
    f.append(n.data.slice(last)); n.replaceWith(f);
  }
}

function topicMeta(T) { const p = topicProgress(T); return `<button class="vol" data-topic="${T.id}"><span class="code">TE</span><span><b>${esc(T.title)}</b><span class="muted small">Gathered from all volumes · ${p.lessons} lessons, ${p.n} questions</span></span><span class="num muted small">${pct(p.read)}%</span></button>`; }
function viewVolumes(v) {
  const R = readiness(), last = Store.get('reading').last, nh = DOC_IDS.reduce((a, d) => a + Object.values(Store.get('hl-' + d).items).filter(h => !h.del).length, 0);
  v.innerHTML = `<section class="band deep"><h1>Read</h1><label class="search-box" style="margin-top:16px;max-width:640px">${I('search')}<input type="search" id="q" placeholder="Search lessons and acronyms" value="${esc(UI.search || '')}" autocomplete="off" enterkeyhint="search" aria-label="Search lessons and acronyms"></label></section>
    <section class="band" style="padding-block:0" id="qWrap" ${UI.search ? '' : 'hidden'}><div id="qOut" style="padding-top:20px"></div></section>
    ${last && LES[last.lid] ? `<section class="band tint"><div class="row nw"><div class="grow"><p class="muted small">Pick up where you left off</p><b>${esc(lessonLabel(LES[last.lid]))}</b></div><button class="btn pri" data-lid="${last.lid}">Continue</button></div></section>` : ''}
    <section class="band"><h2>Volumes</h2><div style="margin-top:8px">${M.docs.map(D => { const b = R.byDoc[D.id];
      return `<button class="vol" data-doc="${D.id}"><span class="code">${SHORT[D.id]}</span><span><b>${esc(D.sub)}</b><span class="muted small">${esc(DOC_CODE[D.id])}${D.words ? ` · ${Math.round(D.words / 220 / 60 * 10) / 10} hours` : ''} · ${plural(D.figs, 'figure')}</span>${b ? `<span class="bar" style="display:block;margin-top:8px"><span style="width:${pct(b.rw / b.w)}%"></span></span>` : ''}</span><span class="num muted small">${b ? pct(b.rw / b.w) + '%' : ''}</span></button>`; }).join('')}${TOPICS.map(topicMeta).join('')}</div>
    <p class="muted small" style="margin-top:14px">The text of 1C853B Volume 1 isn’t included, only its foldout diagrams.</p></section>
    <section class="band tint"><div class="row nw"><div class="grow"><b>Highlights and notes</b><p class="muted small">${nh ? plural(nh, 'highlight') + ' saved' : 'Select text in any lesson to highlight it'}</p></div><button class="btn" data-notes>Open</button></div></section>`;
  const qi = $('#q'), qo = $('#qOut'), qw = $('#qWrap'); let qt;
  qi.oninput = () => { UI.search = qi.value; ls.set('ui', UI); qw.hidden = !qi.value; clearTimeout(qt); qt = setTimeout(() => runSearch(qi.value, qo), 250); };
  qi.onkeydown = e => { if (e.key === 'Enter') { clearTimeout(qt); runSearch(qi.value, qo); qi.blur(); } };
  if (UI.search) runSearch(UI.search, qo);
  v.onclick = e => {
    if (e.target.closest('#qOut')) return; if (e.target.closest('[data-notes]')) return go('read', { read: { doc: 'notes', lid: null } });
    const tp = e.target.closest('[data-topic]'); if (tp) return go('read', { read: { doc: 'topic:' + tp.dataset.topic, lid: null } });
    const b = e.target.closest('[data-doc],[data-lid]'); if (!b) return; if (b.dataset.lid) openLesson(b.dataset.lid); else go('read', { read: { doc: b.dataset.doc, lid: null } });
  };
}
const readHead = (t, p, btns) => `<section class="band deep"><button class="btn on-deep" data-back style="margin-bottom:14px">${I('back')} Volumes</button><h1>${esc(t)}</h1><p class="muted" style="margin-top:8px;max-width:64ch">${esc(p)}</p>${btns ? `<div class="row" style="margin-top:16px">${btns}</div>` : ''}</section>`;
const lesRow = (attr, n, t, sub, m, rd) => `<button class="les" ${attr}><span class="n">${esc(n)}</span><span class="grow"><b style="font-weight:500">${esc(t)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ''}</span>${m ? `<span class="tag ${m > .7 ? 'good' : 'warn'} num">${pct(m)}%</span>` : ''}<span class="tick ${rd ? 'on' : ''}" ${rd ? 'aria-label="Read"' : ''}>${rd ? I('check') : ''}</span></button>`;
function viewTOC(v, docId) {
  const D = docOf(docId), rd = Store.get('reading').les, has = allItems().some(i => i.doc === docId);
  const row = l => { const st = lessonStats(l.id); return lesRow(`data-lid="${l.id}"`, l.n.includes('intro') ? '' : l.n, l.n.includes('intro') ? 'Overview' : l.title, l.words ? mins(l.words) + ' min' : '', st.mastery, rd[l.id]); };
  v.innerHTML = readHead(D.sub, DOC_CODE[docId], has ? '<button class="btn on-deep" data-q>Quiz</button><button class="btn on-deep" data-c>Flashcards</button><button class="btn on-deep" data-g>Acronyms</button>' : '') + `<section class="band">${D.units.filter(u => u.lessons.length || u.sections.length).map(u => `<div class="toc-unit"><h2>${esc(u.title)}</h2><div class="list">${u.lessons.map(row).join('')}</div>${u.sections.map(s => `<div class="toc-sect">${esc(s.title)}</div><div class="list">${s.lessons.map(row).join('')}</div>`).join('')}</div>`).join('')}</section>`;
  v.onclick = e => {
    if (e.target.closest('[data-back]')) return go('read', { read: { doc: null, lid: null } });
    if (e.target.closest('[data-q]')) return startQuiz({ scope: 'docs', docs: [docId], count: 20 });
    if (e.target.closest('[data-c]')) return startCards({ kind: 'doc', doc: docId });
    if (e.target.closest('[data-g]')) return startCards({ kind: 'terms', doc: docId });
    const b = e.target.closest('[data-lid]'); if (b) openLesson(b.dataset.lid);
  };
}
function viewTopic(v, T) {
  const rd = Store.get('reading').les, p = topicProgress(T), rows = [];
  const row = r => { const L = LES[r.lid]; if (!L) return ''; rows.push(r); const its = topicItems({ groups: [{ rows: [r] }] }), m = its.length ? its.reduce((a, it) => a + itemMastery(it), 0) / its.length : null; return lesRow(`data-ri="${rows.length - 1}"`, SHORT[L.doc], L.title, r.focus, m, rd[L.id]); };
  v.innerHTML = readHead(T.title, T.blurb, `<button class="btn on-deep" data-q>Quiz</button><button class="btn on-deep" data-c>Flashcards</button><span class="muted small">${p.n} questions</span>`) + `<section class="band">${T.groups.map(g => `<div class="toc-unit"><h2>${esc(g.title)}</h2><div class="list">${g.rows.map(row).join('')}</div></div>`).join('')}</section>`;
  v.onclick = e => {
    if (e.target.closest('[data-back]')) return go('read', { read: { doc: null, lid: null } });
    if (e.target.closest('[data-q]')) return startQuiz({ scope: 'ids', ids: topicItems(T).map(i => i.id), count: 20 });
    if (e.target.closest('[data-c]')) return startCards({ kind: 'ids', ids: topicItems(T).map(i => i.id) });
    const b = e.target.closest('[data-ri]'); if (b) { const r = rows[+b.dataset.ri]; openLesson(r.lid, { from: 'topic:' + T.id, jump: r.jump || null }); }
  };
}
function viewNotes(v) {
  const all = DOC_IDS.flatMap(d => Object.values(Store.get('hl-' + d).items).filter(h => !h.del).map(h => ({ ...h, doc: d }))).sort((a, b) => (LES[a.lid]?.order ?? 0) - (LES[b.lid]?.order ?? 0) || a.bi - b.bi || a.s - b.s);
  const f = UI.noteColor || '', list = all.filter(h => !f || h.c === f);
  v.innerHTML = readHead('Highlights and notes', plural(all.length, 'highlight')) + `<section class="band"><div class="chips" style="margin-bottom:20px">${[['', 'All'], ['y', 'Yellow'], ['g', 'Green'], ['b', 'Blue'], ['p', 'Pink']].map(([c, n]) => `<button class="chipb" aria-pressed="${f === c}" data-f="${c}">${n}</button>`).join('')}</div>
    ${list.length ? list.map(h => { const L = LES[h.lid]; return `<div class="stack" style="padding:18px 0;border-top:1px solid var(--line)"><div class="hlq c-${esc(h.c)}">${esc(h.text)}</div>${h.note ? `<p class="pre">${esc(h.note)}</p>` : ''}<p class="muted small">${esc(DOC_CODE[h.doc])}${L ? ', ' + esc(lessonLabel(L)) : ''}</p><div class="row"><button class="btn" data-open="${esc(h.lid)}" data-bi="${+h.bi}">Open in lesson</button><button class="btn ghost" data-edit="${esc(h.id)}" data-doc="${h.doc}">Edit</button></div></div>`; }).join('') : '<div class="empty">Select text while reading to highlight it, add a note, or turn it into a flashcard.</div>'}</section>`;
  v.onclick = e => {
    if (e.target.closest('[data-back]')) return go('read', { read: { doc: null, lid: null } });
    const fb = e.target.closest('[data-f]'); if (fb) { UI.noteColor = fb.dataset.f; ls.set('ui', UI); return viewNotes(v); }
    const o = e.target.closest('[data-open]'); if (o) return openLesson(o.dataset.open, { jumpBi: +o.dataset.bi });
    const ed = e.target.closest('[data-edit]'); if (ed) editHighlight(ed.dataset.doc, ed.dataset.edit);
  };
}
/* dotted acronyms in the text: tap for the meaning (first use of each per lesson) */
function markAcronyms(root) {
  const G = glossary(), seen = new Set(), re = /[A-Z][A-Z0-9\/&]{1,9}s?\b/g, walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.les-head,figcaption,h4,h5,.acr') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) { let m, last = 0, f = null; re.lastIndex = 0; while ((m = re.exec(n.data))) { const k = G.has(m[0]) ? m[0] : m[0].replace(/s$/, ''); if (!G.has(k) || seen.has(k)) continue; seen.add(k); f = f || document.createDocumentFragment(); f.append(n.data.slice(last, m.index)); const s = document.createElement('span'); s.className = 'acr'; s.dataset.ac = k; s.textContent = m[0]; f.append(s); last = m.index + m[0].length; } if (f) { f.append(n.data.slice(last)); n.replaceWith(f); } }
}
function lessonNeighbors(lid) { const i = LES[lid].order; const f = j => { while (j >= 0 && j < LES_ORDER.length) { if (LES_ORDER[j].doc === LES[lid].doc) return LES_ORDER[j]; return null; } return null; }; return { prev: f(i - 1), next: f(i + 1) }; }
async function viewLesson(v, lid) {
  const L = LES[lid]; if (!L) return go('read', { read: { doc: null, lid: null } });
  const r = Store.get('reading'); r.last = { lid, t: Date.now() }; Store.save('reading');
  const nb = lessonNeighbors(lid), isRead = !!r.les[lid];
  const fromT = UI.read.from && UI.read.from.startsWith('topic:') ? topicOf(UI.read.from.slice(6)) : null, fromS = UI.read.from === 'search';
  v.innerHTML = `<div class="reader-top"><button class="icon-btn" data-toc aria-label="Back to ${esc(fromT ? fromT.title : fromS ? 'search results' : 'contents')}">${I('back')}</button><span class="crumb grow">${esc(SHORT[L.doc])}${L.n.includes('intro') ? '' : ' · ' + esc(L.n)} · ${esc(L.title)}</span>
      <button class="icon-btn" id="outlineBtn" data-outline aria-label="Jump to section" hidden>${I('list')}</button><button class="icon-btn" data-type aria-label="Text size">${I('type')}</button>${'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? `<button class="icon-btn" data-speak aria-label="Listen" aria-pressed="false">${I('sound')}</button>` : ''}<div class="rp"><span id="rp"></span></div></div>
    <article class="reading" id="article"><div class="les-head"><h1>${esc(L.n.includes('intro') ? (L.sect || L.unit).title : L.title)}</h1><p class="muted">${L.n.includes('intro') ? 'Overview' : 'Lesson ' + esc(L.n)} · ${mins(L.words || 1)} min${isRead ? ' · read' : ''}</p></div><p class="muted">Loading…</p></article>
    <div class="les-foot" id="lesFoot"></div>`;
  document.documentElement.style.setProperty('--read-size', (UI.size || 18) + 'px');
  const D = await getDoc(L.doc); if (UI.read.lid !== lid) return;
  const hls = Object.values(Store.get('hl-' + L.doc).items).filter(h => !h.del);
  const art = $('#article'); let html = '', listOpen = false;
  D.blocks.forEach((b, bi) => {
    if (b.les !== L.n) return;
    if (b.t !== 'li' && listOpen) { html += '</ul>'; listOpen = false; }
    const tx = () => hlText(b.s, hls.filter(h => h.bi === bi));
    if (b.t === 'h3') return;
    if (b.t === 'p') html += `<p data-bi="${bi}">${tx()}</p>`;
    else if (b.t === 'li') { if (!listOpen) { html += '<ul>'; listOpen = true; } html += `<li data-bi="${bi}">${tx()}</li>`; }
    else if (b.t === 'h4') html += `<h4 data-bi="${bi}">${tx()}</h4>`;
    else if (b.t === 'h5') html += `<h5 data-bi="${bi}">${tx()}</h5>`;
    else if (b.t === 'note') html += `<div class="note"><b>${esc(b.k)}</b><span data-bi="${bi}">${tx()}</span></div>`;
    else if (b.t === 'cap') html += `<div class="tcap">${esc(b.s)}</div>`;
    else if (b.t === 'table') html += `<div class="tbl"><table>${b.rows.map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('')}</table></div>`;
    else if (b.t === 'fig') html += `<figure>${b.id ? `<div class="img" data-fig="${b.id}"><span class="muted">Loading figure…</span></div>` : ''}<figcaption>${esc(b.cap)}${b.page ? ` <span class="mono">· p. ${b.page}</span>` : ''}</figcaption></figure>`;
  });
  if (listOpen) html += '</ul>';
  art.innerHTML = art.querySelector('.les-head').outerHTML + (html || '<p class="muted">No text in this part.</p>');
  markAcronyms(art);
  const heads = $$('h4, h5', art);
  const scrollToHeading = el => { const y = el.getBoundingClientRect().top + window.scrollY - ($('.reader-top')?.offsetHeight || 0) - 12; window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); };
  if (heads.length >= 2) {
    const ob = $('#outlineBtn'); if (ob) ob.hidden = false;
    const navHtml = `<details class="toc-jump" id="tocJump"><summary>Jump to section (${heads.length})</summary><div class="toc-jump-list">${heads.map((h, i) => `<button class="${h.tagName === 'H5' ? 'sub' : ''}" data-jh="${i}">${esc(h.textContent.trim())}</button>`).join('')}</div></details>`;
    art.querySelector('.les-head').insertAdjacentHTML('afterend', navHtml);
  }
  // opened from a topic: scroll to the part of the lesson that topic is about (again once figures above it have loaded)
  const jump = UI.read.jump; let jumpEl = null;
  if (jump) { jumpEl = $$('h4,h5', art).find(h => h.textContent.trim() === jump); UI.read.jump = null; ls.set('ui', UI); }
  if (UI.read.find) { markTerms(art, searchTerms(UI.read.find)); }
  if (UI.read.jumpBi != null) { const el = art.querySelector(`[data-bi="${UI.read.jumpBi}"]`); if (el) { jumpEl = el.closest('.note') || el; jumpEl.classList.add('found'); } UI.read.jumpBi = null; ls.set('ui', UI); }
  const toJump = () => { if (jumpEl && UI.read.lid === lid) { const y = jumpEl.getBoundingClientRect().top + window.scrollY - ($('.reader-top')?.offsetHeight || 0) - 12; window.scrollTo(0, Math.max(0, y)); } };
  if (jumpEl) { if (!jumpEl.classList.contains('found')) { jumpEl.style.background = 'var(--accent-soft)'; jumpEl.style.borderRadius = '6px'; jumpEl.style.padding = '2px 6px'; } toJump(); }
  getFigs(L.doc).then(F => { $$('[data-fig]', art).forEach(el => { const src = F[el.dataset.fig]; el.innerHTML = src ? `<img alt="" src="${src}">` : '<span class="muted">Figure not available</span>'; });
    if (jumpEl) Promise.all($$('img', art).map(im => im.decode ? im.decode().catch(() => {}) : null)).then(toJump); });
  const st = lessonStats(lid);
  const quickN = Math.min(5, st.n);
  $('#lesFoot').innerHTML = `
    <div class="stack">${st.n ? `<button class="btn pri big" data-check>${isRead ? `Quick check: ${plural(quickN, 'question')}` : `Finish and answer ${plural(quickN, 'question')}`}</button>` : ''}
      <div class="row"><button class="btn grow" data-mark>${isRead ? 'Mark as unread' : 'Mark as read'}</button>${nb.next ? `<button class="btn grow" data-next>Next lesson</button>` : ''}</div>
      ${st.n ? `<p class="muted small">Answering right after you read is one of the best ways to make it stick. ${plural(st.n, 'question')} here${st.mastery ? `, ${pct(st.mastery)}% mastered` : ''}.</p>` : ''}</div>
    <div class="stack ai-only" style="background:var(--sunk);border-radius:var(--r);padding:18px"><h3>AI tutor</h3><p class="muted small">Uses your Claude account and only this lesson’s text.</p>
      <div class="chips"><button class="chipb" data-ai="explain">Explain simply</button><button class="chipb" data-ai="mnem">Memory aids</button><button class="chipb" data-ai="gen">Write 5 questions</button><button class="chipb" data-ai="teach">Teach it back</button></div>
      <div id="teachBox" hidden><label class="f">Explain this lesson in your own words. The tutor checks it against the CDC.<textarea id="teachTxt"></textarea></label><button class="btn pri" style="margin-top:8px" data-ai="grade">Check my explanation</button></div>
      <div class="ai-out" id="aiOut"></div></div>
    ${nb.prev ? '<button class="btn ghost" data-prev style="align-self:flex-start">Previous lesson</button>' : ''}`;
  v.onclick = async e => {
    const t = e.target;
    if (t.closest('[data-toc]')) return go('read', { read: { doc: fromS ? null : fromT ? UI.read.from : L.doc, lid: null } });
    if (t.closest('[data-type]')) return typeSheet();
    if (t.closest('[data-outline]')) {
      const topOff = ($('.reader-top')?.offsetHeight || 0) + 28;
      let activeIdx = 0; heads.forEach((h, i) => { if (h.getBoundingClientRect().top <= topOff) activeIdx = i; });
      return dialog(`<div class="head"><h2 class="grow">In this lesson</h2><button class="icon-btn" data-close aria-label="Close">${I('x')}</button></div><div class="list">${heads.map((h, i) => `<button data-jh="${i}" class="${h.tagName === 'H5' ? 'sub-h' : ''} ${i === activeIdx ? 'active-h' : ''}"><span class="grow"><b>${esc(h.textContent.trim())}</b></span></button>`).join('')}</div>`, (el, close) => {
        el.onclick = ev => { const j = ev.target.closest('[data-jh]'); if (j) { close(); scrollToHeading(heads[+j.dataset.jh]); } };
      });
    }
    const jh = t.closest('[data-jh]'); if (jh) { const det = $('#tocJump'); if (det) det.open = false; return scrollToHeading(heads[+jh.dataset.jh]); }
    const mk = t.closest('mark.hl'), ac = t.closest('[data-ac]');
    if (mk) return editHighlight(L.doc, mk.dataset.hid, ac ? ac.dataset.ac : null);
    if (ac) return toast(ac.dataset.ac + ': ' + glossary().get(ac.dataset.ac));
    if (t.closest('[data-check]')) { markRead(lid); return startQuiz({ scope: 'lesson', lid, count: 5 }); }
    if (t.closest('[data-speak]')) return speak(t.closest('[data-speak]'));
    if (t.closest('[data-mark]')) { const r = Store.get('reading'); if (r.les[lid]) delete r.les[lid]; else { r.les[lid] = { t: Date.now() }; bumpDay('l'); } Store.save('reading'); checkBadges(); toast(r.les[lid] ? 'Marked as read' : 'Marked as unread'); const y = window.scrollY; return viewLesson(v, lid).then(() => window.scrollTo(0, y)); }
    if (t.closest('[data-next]')) { markRead(lid); return openLesson(nb.next.id); }
    if (t.closest('[data-prev]')) return openLesson(nb.prev.id);
    const fig = t.closest('[data-fig] img'); if (fig) { const cap = fig.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || ''; return zoom(fig.src, cap); }
    const ai = t.closest('[data-ai]'); if (ai) return lessonAI(ai.dataset.ai, lid);
  };
}
function hlText(s, hls) {
  if (!hls.length) return esc(s);
  hls = hls.slice().sort((a, b) => a.s - b.s); let out = '', pos = 0;
  for (const h of hls) { if (h.s < pos || h.s >= s.length) continue; const e = Math.min(h.e, s.length); out += esc(s.slice(pos, h.s)) + `<mark class="hl hl-${h.c}${h.note ? ' has-note' : ''}" data-hid="${h.id}" title="${esc(h.note || '')}">${esc(s.slice(h.s, e))}</mark>`; pos = e; }
  return out + esc(s.slice(pos));
}
async function lessonAI(kind, lid) {
  const L = LES[lid], out = $('#aiOut'), text = (await lessonText(lid)).slice(0, 14000);
  const head = `${AI_RULES}\n\nLESSON: ${L.n} ${L.title} (${DOC_CODE[L.doc]})\n\nCDC TEXT:\n"""\n${text}\n"""\n\n`;
  if (kind === 'teach') { $('#teachBox').hidden = false; $('#teachTxt').focus(); return; }
  if (kind === 'explain') return aiStream(head + 'Explain this lesson for someone reviewing it before the SKT. Start with "Key facts" as 5–8 bullets, keeping exact numbers, intervals, forms, frequencies and who is responsible. Then "In plain words" (one short paragraph, an analogy if it helps). Under 300 words.', out);
  if (kind === 'mnem') return aiStream(head + 'Give 3–5 memory aids (acronyms, rhymes, vivid associations or comparisons) for the facts in this lesson most likely to be tested. For each: the fact, then the memory aid. Under 220 words.', out);
  if (kind === 'grade') {
    const mine = $('#teachTxt').value.trim(); if (mine.length < 20) return toast('Write a few sentences first');
    return aiStream(head + `The student explained the lesson like this:\n"""\n${mine}\n"""\nGrade it against the CDC text. Give: a score out of 10; "What you got right" (bullets); "Missing or wrong" (bullets, with the correct fact from the text); one tip. Be direct and specific. Under 250 words.`, out, { cache: false });
  }
  if (kind === 'gen') {
    if (!SAMPLE) return;
    out.innerHTML = '<p class="muted">Writing questions…</p>';
    try {
      const qs = await SAMPLE.json(head + 'Write 5 new multiple-choice questions in the style of an Air Force SKT that test specific facts from this text (not trivia about the CDC itself). Each has 4 plausible choices and exactly one correct answer. Reply with only a JSON array: [{"q": "...", "choices": ["...","...","...","..."], "answer": 0, "why": "one sentence citing the text"}]', { cache: false });
      const c = Store.get('custom'); let n = 0;
      for (const q of Array.isArray(qs) ? qs : []) {
        if (!q || !q.q || !Array.isArray(q.choices) || q.choices.length < 2 || !(q.answer >= 0 && q.answer < q.choices.length)) continue;
        const id = 'ai:' + uid(); c.items[id] = { id, doc: L.doc, les: L.n, k: 'mcq', src: 'AI practice', q: String(q.q), ch: q.choices.map(String), a: +q.answer, why: String(q.why || ''), t: Date.now() }; n++;
      }
      Store.save('custom'); rebuildIndex();
      out.innerHTML = n ? `<p>Added ${n} questions to this lesson. They’ll show up in its quiz and in your card reviews.</p><div class="row"><button class="btn pri sm" id="tryNow">Try them now</button></div>` : '<p class="muted">The tutor’s questions couldn’t be read. Try again.</p>';
      $('#tryNow')?.addEventListener('click', () => startQuiz({ scope: 'lesson', lid, count: 15, onlySrc: 'AI practice' }));
    } catch (e) { out.innerHTML = '<p class="muted">' + esc(aiError(e) || 'Stopped.') + '</p>'; }
  }
}
let TTS_RUN = 0, TTS_ACTIVE = false, TTS_BTN = null;
function stopSpeak() {
  TTS_RUN++; TTS_ACTIVE = false;
  $$('.speaking').forEach(el => el.classList.remove('speaking'));
  if (TTS_BTN) { TTS_BTN.setAttribute('aria-pressed', 'false'); TTS_BTN.style.color = ''; TTS_BTN = null; }
  if ('speechSynthesis' in window) try { speechSynthesis.cancel(); } catch (e) {}
}
function chunkText(s) {
  const clean = s.replace(/\s+/g, ' ').trim(); if (!clean) return [];
  if (clean.length <= 220) return [clean];
  const out = [], parts = clean.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [clean];
  let cur = '';
  for (const p of parts) {
    if ((cur + p).length > 220 && cur) { out.push(cur.trim()); cur = p; }
    else cur += p;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function speak(btn) {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return toast('Read aloud isn’t supported on this device');
  const ss = window.speechSynthesis;
  if (TTS_ACTIVE || ss.speaking) { stopSpeak(); toast('Stopped reading'); return; }
  const els = $$('#article h1, #article [data-bi]').filter(el => el.textContent.trim());
  const queue = [];
  for (const el of els) for (const txt of chunkText(el.textContent)) queue.push({ el, txt });
  if (!queue.length) return;
  try { ss.cancel(); } catch (e) {}
  const run = ++TTS_RUN; TTS_ACTIVE = true; TTS_BTN = btn;
  btn.setAttribute('aria-pressed', 'true'); btn.style.color = 'var(--accent)';
  toast('Reading aloud');
  let i = 0, started = false;
  const voices = ss.getVoices?.() || [];
  const voice = voices.find(v => /^en[-_]US/i.test(v.lang) && v.localService) || voices.find(v => /^en/i.test(v.lang)) || null;
  const next = () => {
    if (run !== TTS_RUN) return;
    if (i >= queue.length) { stopSpeak(); return; }
    const item = queue[i++];
    $$('.speaking').forEach(el => el.classList.remove('speaking'));
    if (item.el.isConnected) item.el.classList.add('speaking');
    const u = new SpeechSynthesisUtterance(item.txt);
    u.rate = 1.02; u.lang = voice?.lang || 'en-US'; if (voice) u.voice = voice;
    u.onstart = () => { started = true; };
    u.onend = () => { if (run === TTS_RUN) setTimeout(next, 60); };
    u.onerror = ev => {
      if (run !== TTS_RUN) return;
      if (ev?.error === 'canceled' || ev?.error === 'interrupted') return;
      stopSpeak();
      toast(started ? 'Read aloud paused due to an audio error' : 'Speech engine isn’t available in this WebView');
    };
    try { ss.speak(u); } catch (e) { stopSpeak(); toast('Speech engine isn’t available on this device'); }
  };
  next();
}
function markRead(lid) { const r = Store.get('reading'); if (!r.les[lid]) { r.les[lid] = { t: Date.now() }; bumpDay('l'); Store.save('reading'); checkBadges(); } }
function typeSheet() {
  dialog(`<h2>Text size</h2><p style="font:400 var(--read-size)/1.6 var(--f-read)">The pulse travels out, hits the target and returns as an echo.</p><input type="range" id="tsz" min="14" max="28" value="${UI.size || 18}" aria-label="Text size" style="padding:0;accent-color:var(--accent)"><button class="btn pri" data-close>Done</button>`, el => { $('#tsz', el).oninput = e => { UI.size = +e.target.value; ls.set('ui', UI); document.documentElement.style.setProperty('--read-size', UI.size + 'px'); }; });
}
addEventListener('scroll', () => { const b = $('#rp'), a = $('#article'); if (b && a) b.style.width = clamp((scrollY + innerHeight * .8 - a.offsetTop) / a.offsetHeight * 100, 0, 100) + '%'; }, { passive: true });
function zoom(src, cap) {
  let scale = 1, pinchDist = 0, pinchStart = 1, lastTap = 0;
  const z = document.createElement('div'); z.className = 'zoom';
  z.innerHTML = `<div class="zoom-bar"><button class="btn" data-zm="-" aria-label="Zoom out">−</button><button class="btn num" data-zm="fit" id="zmPct">Fit</button><button class="btn" data-zm="+" aria-label="Zoom in">+</button><span class="grow"></span><button class="btn pri x" data-close>Close</button></div>
    <div class="zoom-stage" id="zmStage"><img alt="${esc(cap || '')}" src="${src}" id="zmImg"></div>
    ${cap ? `<div class="zoom-cap">${esc(cap)}</div>` : ''}`;
  const img = $('#zmImg', z), stage = $('#zmStage', z), pctEl = $('#zmPct', z);
  const apply = (next, smooth = true) => {
    scale = clamp(Math.round(next * 100) / 100, 1, 4);
    img.style.transition = smooth ? 'width .18s ease' : 'none';
    if (scale <= 1.01) { scale = 1; img.style.width = ''; img.classList.remove('zoomed'); pctEl.textContent = 'Fit'; }
    else { img.classList.add('zoomed'); img.style.width = Math.round(scale * 100) + '%'; pctEl.textContent = Math.round(scale * 100) + '%'; }
  };
  z.onclick = e => {
    if (e.target.closest('[data-close]') || e.target === z) return z.remove();
    const b = e.target.closest('[data-zm]'); if (!b) return;
    const act = b.dataset.zm;
    if (act === 'fit') apply(1);
    else if (act === '+') apply(scale < 1.5 ? 1.5 : scale < 2 ? 2 : scale + 0.5);
    else if (act === '-') apply(scale > 2 ? scale - 0.5 : scale > 1.5 ? 1.5 : 1);
  };
  img.addEventListener('click', e => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTap < 320) { apply(scale > 1.1 ? 1 : 2); lastTap = 0; } else lastTap = now;
  });
  stage.addEventListener('touchstart', e => {
    if (e.touches.length === 2) { pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); pinchStart = scale; }
  }, { passive: true });
  stage.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && pinchDist > 0) {
      e.preventDefault();
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      apply(pinchStart * (d / pinchDist), false);
    }
  }, { passive: false });
  stage.addEventListener('touchend', () => { pinchDist = 0; }, { passive: true });
  document.body.appendChild(z);
}

/* highlights: selection → toolbar */
let SEL = null;
function selectionInfo() {
  const s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null;
  const r = s.getRangeAt(0), art = $('#article'); if (!art || !art.contains(r.commonAncestorContainer)) return null;
  const startEl = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).closest('[data-bi]');
  if (!startEl) return null;
  const pre = document.createRange(); pre.selectNodeContents(startEl); pre.setEnd(r.startContainer, r.startOffset);
  const sOff = pre.toString().length; const full = startEl.textContent;
  let eOff; if (startEl.contains(r.endContainer)) { const p2 = document.createRange(); p2.selectNodeContents(startEl); p2.setEnd(r.endContainer, r.endOffset); eOff = p2.toString().length; } else eOff = full.length;
  if (eOff - sOff < 2) return null;
  return { bi: +startEl.dataset.bi, s: sOff, e: eOff, text: full.slice(sOff, eOff), rect: r.getBoundingClientRect() };
}
function showSelbar() {
  const info = UI.view === 'read' && UI.read.lid ? selectionInfo() : null, bar = $('#selbar');
  if (!info) { bar.hidden = true; SEL = null; return; }
  SEL = info; bar.hidden = false;
  const w = bar.offsetWidth, x = Math.max(8, Math.min(window.innerWidth - w - 8, info.rect.left + info.rect.width / 2 - w / 2));
  let y = info.rect.top - bar.offsetHeight - 10; if (y < 60) y = info.rect.bottom + 10;
  bar.style.left = x + 'px'; bar.style.top = y + 'px';
}
document.addEventListener('selectionchange', () => { clearTimeout(showSelbar.t); showSelbar.t = setTimeout(showSelbar, 250); });
$('#selbar').addEventListener('mousedown', e => e.preventDefault());
$('#selbar').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !SEL) return;
  const L = LES[UI.read.lid], info = SEL; window.getSelection().removeAllRanges(); $('#selbar').hidden = true;
  if (b.dataset.c || b.dataset.a === 'note') {
    const h = { id: uid(), bi: info.bi, s: info.s, e: info.e, c: b.dataset.c || 'y', text: info.text, lid: L.id, note: '', t: Date.now() };
    Store.get('hl-' + L.doc).items[h.id] = h; Store.save('hl-' + L.doc);
    viewLesson($('#view'), L.id).then(() => { if (b.dataset.a === 'note') editHighlight(L.doc, h.id); });
  } else if (b.dataset.a === 'card') makeCardDialog(L, info.text);
  else if (b.dataset.a === 'explain') explainSelection(L, info.text);
});
function dialog(html, onMount, opts = {}) {
  const o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { o.remove(); opts.onClose && opts.onClose(); }; o.addEventListener('click', e => { if ((e.target === o && !opts.sticky) || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(o); onMount && onMount(o.firstElementChild, close); return close;
}
function editHighlight(doc, hid, acrKey) {
  const h = Store.get('hl-' + doc).items[hid]; if (!h) return;
  const acrDef = acrKey && glossary().has(acrKey) ? `<div class="note-box"><b>${esc(acrKey)}:</b> ${esc(glossary().get(acrKey))}</div>` : '';
  dialog(`<h2>Highlight</h2>${acrDef}<q style="font-family:var(--f-read);font-size:16px">${esc(h.text)}</q>
    <div class="row">${['y', 'g', 'b', 'p'].map(c => `<button class="icon-btn" data-col="${c}" aria-label="Color"><span class="dot ${c}"></span></button>`).join('')}</div>
    <label class="f">Note<textarea id="hlNote">${esc(h.note || '')}</textarea></label>
    <div class="row"><button class="btn pri" data-save>Save</button><button class="btn" data-card>Make flashcard</button><button class="btn ghost" data-del>Delete</button><span class="grow"></span><button class="btn ghost" data-close>Cancel</button></div>`,
    (d, close) => {
      d.onclick = e => {
        const it = Store.get('hl-' + doc).items[hid];
        if (e.target.closest('[data-col]')) { it.c = e.target.closest('[data-col]').dataset.col; it.t = Date.now(); Store.save('hl-' + doc); toast('Color changed'); }
        if (e.target.closest('[data-save]')) { it.note = $('#hlNote').value; it.t = Date.now(); Store.save('hl-' + doc); close(); refreshAfterNote(); }
        if (e.target.closest('[data-del]')) { it.del = 1; it.t = Date.now(); Store.save('hl-' + doc); close(); refreshAfterNote(); toast('Highlight deleted'); }
        if (e.target.closest('[data-card]')) { close(); makeCardDialog(LES[it.lid], it.text); }
      };
    });
}
function refreshAfterNote() { if (UI.view === 'read' && UI.read.lid) viewLesson($('#view'), UI.read.lid); else render(); }
function makeCardDialog(L, text) {
  dialog(`<h2>New flashcard</h2><label class="f">Front (question)<textarea id="cfQ" placeholder="What does the passage tell you? Ask it as a question."></textarea></label>
    <label class="f">Back (answer)<textarea id="cfA">${esc(text)}</textarea></label>
    <div class="row"><button class="btn pri" data-save>Add card</button>${SAMPLE ? '<button class="btn" data-aiq>Write the question for me</button>' : ''}<span class="grow"></span><button class="btn ghost" data-close>Cancel</button></div>`,
    (d, close) => {
      d.onclick = async e => {
        if (e.target.closest('[data-aiq]')) {
          const b = e.target.closest('[data-aiq]'); b.disabled = true; b.textContent = 'Writing…';
          try { const r = await SAMPLE(`${AI_RULES}\n\nWrite one short flashcard question whose answer is this passage from lesson "${L.title}":\n"""${text}"""\nReply with only the question.`, { modelTier: 'quick', cache: false }); $('#cfQ').value = r.text.trim(); }
          catch (er) { toast(aiError(er) || 'Stopped'); }
          b.disabled = false; b.textContent = 'Write the question for me'; return;
        }
        if (e.target.closest('[data-save]')) {
          const q = $('#cfQ').value.trim(), a = $('#cfA').value.trim(); if (!q || !a) return toast('Fill in both sides');
          const id = 'my:' + uid(); Store.get('custom').items[id] = { id, doc: L.doc, les: L.n, k: 'card', src: 'My card', q, a, t: Date.now() };
          Store.save('custom'); rebuildIndex(); close(); toast('Card added');
        }
      };
    });
}
function explainSelection(L, text) {
  dialog(`<h2>Explain</h2><q style="font-family:var(--f-read)">${esc(text)}</q><div class="ai-out" id="selOut"></div><div class="row"><span class="grow"></span><button class="btn" data-close>Close</button></div>`, async () => {
    const ctx = (await lessonText(L.id)).slice(0, 9000);
    aiStream(`${AI_RULES}\n\nLesson: ${L.title}\nContext from the CDC:\n"""${ctx}"""\n\nExplain this passage simply, define any acronyms, and say why it matters on the job. Under 160 words.\nPASSAGE: """${text}"""`, $('#selOut'));
  });
}

