import '../common.js';
import L from 'leaflet';
import { reward, walletSync } from '../chain.js';
import 'leaflet/dist/leaflet.css';

const KEY = 'wn-reports', OKEY = 'wn-offers', COL = { 1: '#4b9bff', 2: '#ff9a3c', 3: '#ff5a6e' };
const LVTXT = { 1: 'Cold', 2: 'Freezing', 3: 'Urgent' };
const KIND = { dog: 'Dog', cat: 'Cat' };
const ITEM = { shelter: ['home', 'Shelter space'], mattress: ['bed', 'Mattress'], blanket: ['layers', 'Blankets'], meal: ['cup', 'Hot meals'], heater: ['flame', 'Heater'], ride: ['truck', 'Transport'] };

let recs = JSON.parse(localStorage.getItem(KEY) || '[]').filter(r => r.id > 3);
const save = () => localStorage.setItem(KEY, JSON.stringify(recs));
const offers = () => JSON.parse(localStorage.getItem(OKEY) || '[]');
save();

const map = L.map('map', { zoomControl: false }).setView([19.392, 74.649], 14);
L.control.zoom({ position: 'bottomright' }).addTo(map);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
  maxZoom: 16, attribution: 'Tiles &copy; Esri'
}).addTo(map);

const pinSvg = (c, glyph) => '<svg class="pinic" width="36" height="46" viewBox="-18 -46 36 46"><path d="M0 0C-26-26-26-46 0-46S26-26 0 0Z" transform="scale(.8 1)" fill="' + c + '"/>' +
  (glyph ? '<path d="M-7-26l7-6 7 6v7h-14z" fill="#fff"/>' : '<circle cy="-30" r="9" fill="#fff"/>') + '</svg>';
const pinIcon = (c, g) => L.divIcon({ className: '', html: pinSvg(c, g), iconSize: [36, 46], iconAnchor: [18, 46] });
const markers = {};
let me = null, myPos = null, moved = false, tab = 'r';
map.on('dragstart zoomstart', () => { moved = true; });

const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
function dist(a, b, c, d) {
  const R = 6371000, p = Math.PI / 180, x = (c - a) * p, y = (d - b) * p;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmt = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km';
const link = r => location.href.split('?')[0].split('#')[0] + '?lat=' + r.lat.toFixed(5) + '&lng=' + r.lng.toFixed(5) + '&id=' + r.id;
const kind = r => KIND[r.t] || 'Animal';
const away = o => (myPos && o.lat != null) ? '<span>' + WNI('pin', 14) + fmt(dist(myPos[0], myPos[1], o.lat, o.lng)) + '</span>' : '';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function render() {
  const list = document.getElementById('list');
  document.getElementById('nr').textContent = recs.length;
  document.getElementById('np').textContent = offers().length;
  if (tab === 'r') {
    const sorted = recs.slice().sort((a, b) => b.ts - a.ts);
    list.innerHTML = !sorted.length
      ? '<div class="empty">' + WNI('list', 48) + '<p>No reports yet.</p><a class="btn p" href="report.html">Make a report</a></div>'
      : sorted.map(r => {
        const lv = '<span class="lv l' + r.l + '">' + WNI(r.l === 3 ? 'alert' : 'snow', 16) + LVTXT[r.l] + '</span>';
        const thumb = r.done ? WNI('home', 30) : (r.photo ? '<img src="' + r.photo + '" alt="">' : WNI('paw', 30));
        return '<article class="rc' + (r.done ? ' done' : '') + '" data-k="r" data-id="' + r.id + '" tabindex="0">' +
          '<div class="ph' + (r.done ? ' ok' : '') + '">' + thumb + '</div>' +
          '<div class="meta"><div class="row">' + esc(r.pet && r.pet.name || kind(r)) + lv + '</div>' +
          '<div class="sub"><span>' + WNI('pin', 14) + esc(r.area || 'Location shared') + '</span>' + away(r) + '</div>' +
          '<div class="sub"><span>' + WNI('person', 14) + esc(r.by && r.by.name || 'Anonymous') + '</span><span>' + WNI('clock', 14) + ago(r.ts) + '</span></div></div>' +
          '<span class="tagst ' + (r.done ? 'ok' : '') + '">' + (r.done ? 'Sheltered' : 'Waiting') + '</span></article>';
      }).join('');
  } else {
    const os = offers().sort((a, b) => b.ts - a.ts);
    list.innerHTML = !os.length
      ? '<div class="empty">' + WNI('store', 48) + '<p>No providers yet.</p><a class="btn p" href="providers.html">Become a provider</a></div>'
      : os.map(o => '<article class="rc" data-k="p" data-id="' + o.id + '" tabindex="0">' +
        '<div class="ph prov">' + WNI('store', 28) + '</div>' +
        '<div class="meta"><div class="row">' + esc(o.name || 'Provider') + '</div>' +
        '<div class="sub"><span>' + WNI('pin', 14) + esc(o.area || 'Location shared') + '</span>' + away(o) + '</div>' +
        '<div class="chips">' + Object.keys(o.items).map(k => '<span title="' + ITEM[k][1] + '">' + WNI(ITEM[k][0], 14) + o.items[k] + '</span>').join('') + '</div></div>' +
        '<span class="tagst prov">Provider</span></article>').join('');
  }
  Object.values(markers).forEach(m => map.removeLayer(m)); for (const k in markers) delete markers[k];
  recs.filter(r => r.lat != null).forEach(r => {
    markers['r' + r.id] = L.marker([r.lat, r.lng], { icon: pinIcon(r.done ? '#2bb673' : COL[r.l]) }).addTo(map).on('click', () => openReport(r.id));
  });
  offers().filter(o => o.lat != null).forEach(o => {
    markers['p' + o.id] = L.marker([o.lat, o.lng], { icon: pinIcon('#14284b', true) }).addTo(map).on('click', () => openProvider(o.id));
  });
}

/* ---------- detail pop-ups ---------- */
const modal = document.getElementById('modal');
const closeModal = () => modal.classList.remove('show');
const dl = rows => '<dl class="info">' + rows.filter(r => r[1]).map(r => '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl>';
const shell = (id, kindKey, inner) => { modal.innerHTML = '<div class="mbox" data-k="' + kindKey + '" data-id="' + id + '"><button class="mx" data-a="close" aria-label="Close">' + WNI('close', 18) + '</button>' + inner + '</div>'; modal.classList.add('show'); };

function openReport(id) {
  const r = recs.find(x => x.id === id); if (!r) return;
  const pet = r.pet || {}, by = r.by || {};
  const big = r.done
    ? '<div class="big ok">' + WNI('home', 64) + '</div>'
    : '<div class="big">' + (r.photo ? '<img src="' + r.photo + '" alt="Photo of the reported animal">' : WNI('paw', 64)) + '</div>';
  const where = (r.area ? r.area + ' · ' : '') + (r.lat == null ? 'location not shared' : (myPos ? fmt(dist(myPos[0], myPos[1], r.lat, r.lng)) + ' from you' : r.lat.toFixed(4) + ', ' + r.lng.toFixed(4)));
  let shelter;
  if (r.done) {
    shelter = '<div class="banner ok">' + WNI('check', 20) + '<span>Shelter provided' + (r.shelter && r.shelter.by ? ' by <b>' + esc(r.shelter.by) + '</b>' : '') + '</span></div>';
  } else {
    const os = offers().filter(o => o.items && o.items.shelter > 0);
    shelter = '<h4>Provide shelter</h4>' + (os.length
      ? '<div class="offers">' + os.map(o => '<button class="off" data-o="' + o.id + '">' + WNI('home', 20) + '<span>' + esc(o.name || 'Provider') + '</span><em>' + o.items.shelter + ' space' + (o.items.shelter > 1 ? 's' : '') + (myPos && o.lat != null ? ' · ' + fmt(dist(myPos[0], myPos[1], o.lat, o.lng)) : '') + '</em></button>').join('') + '</div>'
      : '<p class="none">No provider has offered shelter space yet.</p><a class="btn" href="providers.html" style="margin:0 10px 0 0">Offer space</a>') +
      '<button class="btn p" data-a="manual" style="margin:10px 0 0;border:0;cursor:pointer;font:inherit;font-weight:700">Mark as sheltered</button>';
  }
  shell(id, 'r', big +
    '<div class="mt"><h3>' + esc(pet.name || kind(r)) + '</h3><span class="lv l' + r.l + '">' + WNI(r.l === 3 ? 'alert' : 'snow', 16) + LVTXT[r.l] + '</span></div>' +
    '<div class="mm"><span>' + WNI('clock', 16) + ago(r.ts) + '</span><span>' + WNI('pin', 16) + esc(where) + '</span></div>' +
    dl([['Animal', kind(r)], ['Breed', pet.breed], ['Age', pet.age], ['Colour', pet.colour], ['Condition', pet.condition], ['Notes', pet.notes],
        ['Reported by', by.name], ['Contact', by.phone]]) + shelter +
    '<div class="macts"><button data-a="go"' + (r.lat == null ? ' disabled' : '') + '>' + WNI('pin', 18) + 'Show on map</button>' +
    '<button data-a="link"' + (r.lat == null ? ' disabled' : '') + '>' + WNI('link', 18) + 'Copy link</button>' +
    '<button data-a="del" class="danger">' + WNI('trash', 18) + 'Delete</button></div>');
}
function openProvider(id) {
  const o = offers().find(x => x.id === id); if (!o) return;
  const items = Object.keys(o.items).map(k => '<span class="it">' + WNI(ITEM[k][0], 20) + '<b>' + o.items[k] + '</b>' + ITEM[k][1] + '</span>').join('');
  shell(id, 'p', '<div class="big prov">' + WNI('store', 64) + '</div>' +
    '<div class="mt"><h3>' + esc(o.name || 'Provider') + '</h3><span class="tagst prov">Provider</span></div>' +
    '<div class="mm"><span>' + WNI('clock', 16) + 'Offered ' + ago(o.ts) + '</span><span>' + WNI('pin', 16) + esc(o.area || 'Location shared') + (myPos && o.lat != null ? ' · ' + fmt(dist(myPos[0], myPos[1], o.lat, o.lng)) + ' from you' : '') + '</span></div>' +
    '<h4>Can provide</h4><div class="items">' + items + '</div>' + dl([['Contact', o.phone]]) +
    '<div class="macts"><button data-a="go"' + (o.lat == null ? ' disabled' : '') + '>' + WNI('pin', 18) + 'Show on map</button>' +
    (o.phone ? '<a class="callb" href="tel:' + esc(o.phone.replace(/\s/g, '')) + '">' + WNI('phone', 18) + 'Call</a>' : '') + '</div>');
}
function giveShelter(r, by, mine) {
  r.done = true; r.shelter = { by: by || '', ts: Date.now() }; r.portrait = r.photo || r.portrait || null; r.photo = null;
  reward(mine ? 'Shelter provided' : 'Animal sheltered', mine ? 25 : 10).catch(() => {});   // photo is only kept until shelter is provided
  save(); render(); openReport(r.id);
}
modal.addEventListener('click', e => {
  if (e.target === modal) return closeModal();
  const box = e.target.closest('.mbox'); if (!box) return;
  const isR = box.dataset.k === 'r', id = +box.dataset.id;
  const r = isR ? recs.find(x => x.id === id) : offers().find(x => x.id === id);
  const off = e.target.closest('[data-o]');
  if (off) {
    const all = offers(), o = all.find(x => String(x.id) === off.dataset.o);
    if (o) { o.items.shelter -= 1; if (o.items.shelter <= 0) delete o.items.shelter; localStorage.setItem(OKEY, JSON.stringify(all)); }
    const w = walletSync(); return giveShelter(r, o && o.name, !!(o && w && o.owner === w.address));
  }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'close') closeModal();
  if (b.dataset.a === 'manual') giveShelter(r, '');
  if (b.dataset.a === 'go') { closeModal(); map.flyTo([r.lat, r.lng], 16, { duration: .8 }); }
  if (b.dataset.a === 'link') {
    const t = link(r);
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => prompt('Location link', t));
    b.classList.add('okb'); setTimeout(() => b.classList.remove('okb'), 1500);
  }
  if (b.dataset.a === 'del') { recs = recs.filter(x => x.id !== r.id); save(); render(); closeModal(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

const open = c => { if (!c) return; (c.dataset.k === 'p' ? openProvider : openReport)(+c.dataset.id); };
const listEl = document.getElementById('list');
listEl.addEventListener('click', e => open(e.target.closest('.rc')));
listEl.addEventListener('keydown', e => { if (e.key === 'Enter') open(e.target.closest('.rc')); });
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.t; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); render();
});

/* ---------- map view ---------- */
render();
const q = new URLSearchParams(location.search);
const pts = recs.filter(r => r.lat != null).map(r => [r.lat, r.lng]).concat(offers().filter(o => o.lat != null).map(o => [o.lat, o.lng]));
if (q.get('lat')) {                                   // opened from a shared link: centre on that spot
  const ll = [+q.get('lat'), +q.get('lng')];
  map.setView(ll, 16); moved = true;
  if (!recs.find(r => String(r.id) === q.get('id'))) L.marker(ll, { icon: pinIcon('#ff5a6e') }).addTo(map);
} else moved = true;   // always open on Rahuri

// realtime position of the person viewing this page
if ('geolocation' in navigator) {
  navigator.geolocation.watchPosition(p => {
    myPos = [p.coords.latitude, p.coords.longitude];
    if (!me) {
      me = L.marker(myPos, { icon: L.divIcon({ className: '', html: '<div class="you-dot"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), zIndexOffset: 1000 }).addTo(map);
      
    } else me.setLatLng(myPos);
    render();
  }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
}
setInterval(render, 60000);
