import '../common.js';
import qrcode from 'qrcode-generator';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const get = k => JSON.parse(localStorage.getItem(k) || '[]');
const modal = document.getElementById('modal');
const map = {};
const SEV = { 1: 'Urgent', 2: 'Freezing', 3: 'Cold' }, KIND = { dog: 'Dog', cat: 'Cat' };
const ago = ts => { const d = Math.round((Date.now() - ts) / 3600000); return d < 1 ? 'just now' : d < 48 ? d + ' h ago' : Math.round(d / 24) + ' days ago'; };
const hero = n => n ? (map[n] = map[n] || { name: n, rep: 0, off: 0, shel: 0, fund: 0, area: '' }) : null;
get('wn-reports').filter(r => r.id > 3).forEach(r => {
  const a = hero(r.by && r.by.name); if (a) a.rep++;
  const b = hero(r.shelter && r.shelter.by); if (b) b.shel++;
});
get('wn-offers').forEach(o => { const h = hero(o.name); if (h) { h.off++; h.phone = h.phone || o.phone || ''; h.area = h.area || o.area || ''; } });
get('wn-funds').forEach(f => { const h = hero(f.by); if (h && f.by !== 'You') h.fund++; });
const list = Object.values(map).sort((a, b) => (b.rep + b.off * 2 + b.shel * 3) - (a.rep + a.off * 2 + a.shel * 3));
// demo figure: volunteer nights (no real volunteer log exists yet)
const vol = n => 2 + [...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 9;
const ini = n => n.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

document.getElementById('grid').innerHTML = list.map((h, i) => '<article class="hc" data-p="' + i + '"><div class="hav">' + esc(ini(h.name)) + '</div><div class="hn"><h3>' + esc(h.name) + '</h3>' + (h.area ? '<small>' + esc(h.area) + '</small>' : '') + '</div>' +
  '<div class="hs"><div><b>' + h.rep + '</b><span>REPORTS</span></div><div><b>' + h.off + '</b><span>OFFERS</span></div><div><b>' + h.shel + '</b><span>SHELTERED</span></div><div><b>' + vol(h.name) + '</b><span>VOLUNTEERED</span></div></div>' +
  '<div class="hb"><button class="btn p" data-d="' + i + '" type="button">Donate</button></div></article>').join('') || '<p style="color:var(--mut)">No heroes yet. Report or help an animal to be the first.</p>';

const shell = html => { modal.innerHTML = '<div class="mbox"><button class="mx" data-x aria-label="Close">' + WNI('close', 18) + '</button>' + html + '</div>'; modal.classList.add('show'); };
modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-x]')) modal.classList.remove('show'); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') modal.classList.remove('show'); });

const row = (img, kind, title, sub, chip, cls) => '<div class="it"><div class="th">' + (img ? '<img src="' + img + '" alt="">' : WNI('paw', 26)) + '</div><div class="in"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div><span class="ch ' + cls + '">' + esc(chip) + '</span></div>';
function profile(h) {
  const all = get('wn-reports').filter(r => r.id > 3);
  const rep = all.filter(r => r.by && r.by.name === h.name), sh = all.filter(r => r.shelter && r.shelter.by === h.name), of = get('wn-offers').filter(o => o.name === h.name);
  const pet = r => { const p = r.pet || {}; return [KIND[r.t] || 'Animal', p.breed, p.age].filter(Boolean).join(' · '); };
  const sec = (t, a) => a.length ? '<h4>' + t + '</h4>' + a.join('') : '';
  shell('<div class="ph"><div class="hav big">' + esc(ini(h.name)) + '</div><div><h3>' + esc(h.name) + '</h3><small>' + esc([h.area, h.phone].filter(Boolean).join(' · ')) + '</small></div></div>' +
    '<div class="hs wide"><div><b>' + h.rep + '</b><span>REPORTS</span></div><div><b>' + h.off + '</b><span>OFFERS</span></div><div><b>' + h.shel + '</b><span>SHELTERED</span></div><div><b>' + vol(h.name) + '</b><span>VOLUNTEERED</span></div></div>' +
    '<div class="plist">' +
    sec('Reported', rep.map(r => row(r.photo || r.portrait, '', (r.pet && r.pet.name) || KIND[r.t] || 'Animal', pet(r) + ' · ' + (r.area || '') + ' · ' + ago(r.ts), r.done ? 'Sheltered' : SEV[r.l] || 'Cold', r.done ? 'ok' : 'l' + r.l))) +
    sec('Sheltered', sh.map(r => row(r.portrait || r.photo, '', (r.pet && r.pet.name) || KIND[r.t] || 'Animal', pet(r) + (r.pet && r.pet.condition ? ' · ' + r.pet.condition : '') + ' · ' + (r.shelter ? ago(r.shelter.ts) : ''), 'Safe now', 'ok'))) +
    sec('Offers', of.map(o => row(null, '', 'Offer of help', Object.keys(o.items || {}).filter(k => o.items[k]).map(k => k + (o.items[k] > 1 ? ' x' + o.items[k] : '')).join(', ') + ' · ' + ago(o.ts), 'Active', 'ok'))) +
    (rep.length + sh.length + of.length ? '' : '<p style="color:var(--mut)">Nothing recorded yet.</p>') + '</div>' +
    '<button class="btn p" data-pd="1" type="button">Donate</button>');
  modal.querySelector('[data-pd]').addEventListener('click', () => donate(h));
}
document.getElementById('grid').addEventListener('click', e => {
  if (e.target.closest('[data-d]')) return;
  const c = e.target.closest('[data-p]'); if (c) profile(list[+c.dataset.p]);
});
function qr(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); }
function donate(h) {
  let amt = 10;
  const paint = () => { modal.querySelector('.qr').innerHTML = qr('winternest:donate?to=' + encodeURIComponent(h.name) + '&amount=' + amt); modal.querySelector('.qa').textContent = amt + ' WNT'; };
  shell('<h3>Donate to ' + esc(h.name) + '</h3><p>Choose an amount and scan the code.</p>' +
    '<div class="amts">' + [10, 25, 50, 100].map(n => '<button type="button" class="chipbtn' + (n === 10 ? ' on' : '') + '" data-a="' + n + '">' + n + '</button>').join('') + '</div>' +
    '<div class="qrw"><div class="qr"></div><b class="qa"></b><small>' + esc(h.name) + '</small></div>');
  paint();
  modal.querySelector('.amts').addEventListener('click', ev => { const a = ev.target.closest('[data-a]'); if (!a) return; amt = +a.dataset.a; modal.querySelectorAll('.chipbtn').forEach(x => x.classList.toggle('on', x === a)); paint(); });
}
document.getElementById('grid').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) donate(list[+b.dataset.d]); });
