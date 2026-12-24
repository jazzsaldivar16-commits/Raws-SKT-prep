'use strict';
/* ============================================================ AI tutor (viewer's own Claude) */
let SAMPLE = null;
async function initAI() { try { SAMPLE = window.claude?.use ? await claude.use('sample') : null; } catch (e) { SAMPLE = null; } document.body.classList.toggle('no-ai', !SAMPLE); render(true); }
const AI_RULES = 'You are a study coach for a U.S. Air Force 1C8X3 Radar, Airfield & Weather Systems (RAWS) technician preparing for the WAPS Specialty Knowledge Test (SKT). Base every fact strictly on the CDC text provided. If the text does not say something, say so instead of guessing.';
function aiError(e) {
  const c = e?.code;
  if (c === 'not_granted' || c === 'sampling_disabled' || c === 'not_declared' || c === 'capability_disabled' || c === 'capability_removed') { SAMPLE = null; document.body.classList.add('no-ai'); return 'The AI tutor is turned off for this page. You can allow it from the artifact’s permissions menu.'; }
  if (c === 'rate_limited') return 'You’ve hit your Claude usage limit for now. Try again later.';
  if (c === 'session_expired') return 'Sign in to Claude again to use the tutor.';
  if (c === 'cancelled') return '';
  return 'The tutor couldn’t answer just now. Try again.';
}
function mdLite(s) {
  const lines = esc(s).split('\n'); let out = '', inList = false;
  for (let ln of lines) {
    ln = ln.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, '$1<i>$2</i>');
    if (/^\s*[-•*]\s+/.test(ln)) { if (!inList) { out += '<ul>'; inList = true; } out += '<li>' + ln.replace(/^\s*[-•*]\s+/, '') + '</li>'; continue; }
    if (inList) { out += '</ul>'; inList = false; }
    if (/^#{1,4}\s+/.test(ln)) out += '<h4>' + ln.replace(/^#{1,4}\s+/, '') + '</h4>';
    else if (ln.trim()) out += '<p>' + ln + '</p>';
  }
  return out + (inList ? '</ul>' : '');
}
async function aiStream(prompt, outEl, opts = {}) {
  if (!SAMPLE) { outEl.innerHTML = '<p class="muted">The AI tutor isn’t available in this view.</p>'; return null; }
  outEl.innerHTML = '<p class="muted">Thinking…</p>';
  try {
    const r = await SAMPLE(prompt, { onText: ({ text }) => { outEl.innerHTML = mdLite(text); }, ...opts });
    if (r.truncated) outEl.insertAdjacentHTML('beforeend', '<p class="muted">(Answer was cut short.)</p>');
    return r.text;
  } catch (e) { outEl.innerHTML = '<p class="muted">' + esc(e.text ? '' : aiError(e)) + '</p>' + (e.text ? mdLite(e.text) : ''); return null; }
}


/* ============================================================ app state */
const UI = Object.assign({ view: 'today', read: { doc: null, lid: null }, sub: null, size: 18 }, ls.get('ui', {}));
let SESSION = null; // the running session, test or game
