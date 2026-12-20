import '../common.js';

document.querySelectorAll('.tile [data-k]').forEach(el => el.dataset.n = WN.get()[el.dataset.k]);
document.querySelectorAll('.tile [data-n]').forEach(el => {
  const to = +el.dataset.n, t0 = performance.now();
  (function tick(t) { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); })(t0);
});
document.getElementById('ring').style.setProperty('--p', Math.round(94 / 120 * 100));

// bars: height follows the space the card has, so everything stays on one screen
function bars() {
  const wrap = document.getElementById('bars'), H = wrap.clientHeight - 52;
  wrap.querySelectorAll('.bar').forEach(b => { b.querySelector('i').style.height = Math.max(8, H * b.dataset.h / 100) + 'px'; });
}
requestAnimationFrame(bars); window.addEventListener('resize', bars);

// recent reports from the records page (or a few samples)
const now = Date.now(), m = 60000;
const recs = JSON.parse(localStorage.getItem('wn-reports') || '[]').filter(r => r.id > 3);
const LV = { 1: 'Cold', 2: 'Freezing', 3: 'Urgent' };
const ago = ts => { const x = Math.round((Date.now() - ts) / m); return x < 1 ? 'just now' : x < 60 ? x + ' min ago' : Math.round(x / 60) + ' h ago'; };
document.getElementById('list').innerHTML = !recs.length ? '<p style="color:var(--mut);font-weight:600;text-align:center">No reports yet.</p>' : recs.slice().sort((a, b) => b.ts - a.ts).slice(0, 5).map(r =>
  '<div class="item"><div class="ic">' + WNI('paw', 20) + '</div><div class="t">' + ({ dog: 'Dog', cat: 'Cat' }[r.t] || 'Animal') + ' · ' + LV[r.l] + '<small>' + ago(r.ts) + '</small></div><span class="st ' + (r.done ? 'done' : 'open') + '">' + (r.done ? 'Sheltered' : 'Waiting') + '</span></div>').join('');
