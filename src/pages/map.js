import '../common.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const COL = { 1: '#4b9bff', 2: '#ff9a3c', 3: '#ff5a6e' };
const LV = { 1: 'Cold', 2: 'Freezing', 3: 'Urgent' };
const KIND = { dog: 'Dog', cat: 'Cat' };
const ITEM = { shelter: ['home', 'Shelter space'], mattress: ['bed', 'Mattress'], blanket: ['layers', 'Blankets'], meal: ['cup', 'Hot meals'], heater: ['flame', 'Heater'], ride: ['truck', 'Transport'] };
const reports = () => JSON.parse(localStorage.getItem('wn-reports') || '[]').filter(r => r.id > 3 && !r.done);   // active = not yet sheltered
const offers = () => JSON.parse(localStorage.getItem('wn-offers') || '[]');
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const map = L.map('map', { zoomControl: false }).setView([19.392, 74.649], 14);
L.control.zoom({ position: 'bottomright' }).addTo(map);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Tiles &copy; Esri' }).addTo(map);

const off = new Set();           // hidden layers: l1, l2, l3, p
let myPos = null, me = null, moved = false, first = true;
const layer = L.layerGroup().addTo(map);
const seen = new Set();          // ids already on the map, so new arrivals can animate in
map.on('dragstart zoomstart', () => { moved = true; });

function dist(a, b, c, d) {
  const R = 6371000, p = Math.PI / 180, x = (c - a) * p, y = (d - b) * p;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmt = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km';
const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };

function icon(color, cls, glyph, badge, isNew) {
  const svg = '<svg width="36" height="46" viewBox="-18 -46 36 46"><path d="M0 0C-26-26-26-46 0-46S26-26 0 0Z" transform="scale(.8 1)" fill="' + color + '"/>' +
    (glyph ? '<path d="M-7-26l7-6 7 6v7h-14z" fill="#fff"/>' : '<circle cy="-30" r="9" fill="#fff"/>') + '</svg>';
  return L.divIcon({ className: '', iconSize: [40, 52], iconAnchor: [20, 46],
    html: '<div class="mk ' + cls + (isNew ? ' new' : '') + '" style="--c:' + color + '"><span class="ring"></span>' + svg + (badge ? '<span class="badge">' + badge + '</span>' : '') + '</div>' });
}

function draw() {
  const rs = reports(), os = offers();
  layer.clearLayers();
  const c = { 1: 0, 2: 0, 3: 0 };
  rs.forEach(r => {
    c[r.l]++;
    if (r.lat == null || off.has('l' + r.l)) return;
    const k = 'r' + r.id;
    L.marker([r.lat, r.lng], { icon: icon(COL[r.l], 'l' + r.l, false, 0, seen.size && !seen.has(k)), zIndexOffset: r.l * 100 }).addTo(layer).on('click', () => showReport(r.id));
    seen.add(k);
  });
  let spaces = 0;
  os.forEach(o => {
    const s = (o.items && o.items.shelter) || 0; spaces += s;
    if (o.lat == null || off.has('p')) return;
    const k = 'p' + o.id;
    L.marker([o.lat, o.lng], { icon: icon('#14284b', 'p', true, s, seen.size && !seen.has(k)) }).addTo(layer).on('click', () => showProvider(o.id));
    seen.add(k);
  });
  [1, 2, 3].forEach(l => { document.getElementById('c' + l).textContent = c[l]; });
  document.getElementById('cp').textContent = os.length;
  document.getElementById('cs').textContent = spaces;
  document.getElementById('upd').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  if (first) {
    first = false;
    const pts = rs.filter(r => r.lat != null).map(r => [r.lat, r.lng]).concat(os.filter(o => o.lat != null).map(o => [o.lat, o.lng]));
        moved = true;
  }
}

/* ---------- detail card ---------- */
const info = document.getElementById('info');
const close = '<button class="x" aria-label="Close">' + WNI('close', 16) + '</button>';
function showReport(id) {
  const r = reports().find(x => x.id === id); if (!r) return;
  const pet = r.pet || {}, by = r.by || {};
  info.innerHTML = close + '<h3>' + esc(pet.name || KIND[r.t] || 'Animal') + '<span class="sev l' + r.l + '">' + WNI(r.l === 3 ? 'alert' : 'snow', 12) + LV[r.l] + '</span></h3>' +
    '<div class="rows"><span>' + WNI('paw', 16) + esc([KIND[r.t] || 'Animal', pet.breed, pet.age].filter(Boolean).join(' · ')) + '</span>' +
    (pet.condition ? '<span>' + WNI('alert', 16) + esc(pet.condition) + '</span>' : '') +
    '<span>' + WNI('pin', 16) + esc(r.area || 'Location shared') + (myPos && r.lat != null ? ' · ' + fmt(dist(myPos[0], myPos[1], r.lat, r.lng)) + ' away' : '') + '</span>' +
    '<span>' + WNI('clock', 16) + ago(r.ts) + (by.name ? ' · by ' + esc(by.name) : '') + '</span></div>' +
    '<a class="btn p" href="records.html?lat=' + r.lat + '&lng=' + r.lng + '&id=' + r.id + '">Open record</a>';
  info.classList.add('show');
}
function showProvider(id) {
  const o = offers().find(x => x.id === id); if (!o) return;
  info.innerHTML = close + '<h3>' + esc(o.name || 'Provider') + '<span class="sev p">' + WNI('store', 12) + 'Provider</span></h3>' +
    '<div class="rows"><span>' + WNI('pin', 16) + esc(o.area || 'Location shared') + (myPos && o.lat != null ? ' · ' + fmt(dist(myPos[0], myPos[1], o.lat, o.lng)) + ' away' : '') + '</span>' +
    '<span>' + WNI('clock', 16) + 'Offered ' + ago(o.ts) + '</span></div>' +
    '<div class="its">' + Object.keys(o.items).map(k => '<span>' + WNI(ITEM[k][0], 14) + o.items[k] + ' ' + ITEM[k][1] + '</span>').join('') + '</div>' +
    (o.phone ? '<a class="btn p" href="tel:' + esc(o.phone.replace(/\s/g, '')) + '">Call</a>' : '') + '<a class="btn" href="providers.html">Offer too</a>';
  info.classList.add('show');
}
info.addEventListener('click', e => { if (e.target.closest('.x')) info.classList.remove('show'); });
map.on('click', () => info.classList.remove('show'));

/* ---------- filters, live updates, my position ---------- */
document.getElementById('filters').addEventListener('click', e => {
  const b = e.target.closest('button[data-f]'); if (!b) return;
  const f = b.dataset.f; off.has(f) ? off.delete(f) : off.add(f);
  b.classList.toggle('off', off.has(f)); draw();
});
draw();
setInterval(draw, 5000);                                 // live refresh
window.addEventListener('storage', e => { if (/^wn-(reports|offers)$/.test(e.key || '')) draw(); });   // other tabs

function track() {
  if (!('geolocation' in navigator)) return;
  navigator.geolocation.watchPosition(p => {
    myPos = [p.coords.latitude, p.coords.longitude];
    if (!me) {
      me = L.marker(myPos, { icon: L.divIcon({ className: '', html: '<div class="you-dot"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), zIndexOffset: 2000 }).addTo(map);
      
    } else me.setLatLng(myPos);
  }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
}
track();
document.getElementById('me').addEventListener('click', () => { if (myPos) map.flyTo(myPos, 16, { duration: .8 }); });
