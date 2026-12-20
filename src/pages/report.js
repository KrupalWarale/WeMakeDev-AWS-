import '../common.js';
import { reward } from '../chain.js';

const one = (sel, cls = 'on') => document.querySelectorAll(sel + ' button').forEach(b =>
  b.addEventListener('click', () => { document.querySelectorAll(sel + ' button').forEach(x => x.classList.remove(cls)); b.classList.add(cls); }));
one('#who'); one('#lvl');

let photoData = null;
document.getElementById('photo').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const im = new Image(); im.onload = () => {
    const k = 480 / Math.max(im.width, im.height), c = document.createElement('canvas');
    c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    photoData = c.toDataURL('image/jpeg', .75);
  }; im.src = URL.createObjectURL(f);
  const old = document.querySelector('#snap img'); if (old) old.remove();
  const img = new Image(); img.src = URL.createObjectURL(f); document.getElementById('snap').appendChild(img);
});

const loc = document.getElementById('loc');
if ('geolocation' in navigator) {
  navigator.geolocation.getCurrentPosition(p => {
    document.getElementById("lat").value = p.coords.latitude; document.getElementById("lng").value = p.coords.longitude;
    loc.innerHTML = WNI('pin', 18) + ' Location added'; loc.classList.add('ok');
  }, () => { loc.innerHTML = WNI('pin', 18) + ' Location unavailable'; }, { timeout: 10000 });
} else loc.innerHTML = WNI('pin', 18) + ' Location unavailable';

document.getElementById('f').addEventListener('submit', e => {
  e.preventDefault();
  WN.add('reports');
  reward('Report sent', 5).catch(() => {});
  const num = id => parseFloat(document.getElementById(id).value);
  const rec = {
    id: Date.now(), ts: Date.now(), done: false,
    t: document.querySelector('#who .on').dataset.v,
    l: +document.querySelector('#lvl .on').dataset.l,
    lat: isNaN(num('lat')) ? null : num('lat'), lng: isNaN(num('lng')) ? null : num('lng'),
    photo: photoData,
    pet: { name: document.getElementById('pname').value.trim(), notes: document.getElementById('pnote').value.trim() },
    by: (() => { const p = JSON.parse(localStorage.getItem('wn-profile') || '{}'); return { name: ((p.name || '') + ' ' + (p.surname || '')).trim() || 'Anonymous', phone: p.phone || '' }; })()
  };
  const all = JSON.parse(localStorage.getItem('wn-reports') || '[]');
  all.push(rec);
  try { localStorage.setItem('wn-reports', JSON.stringify(all)); } catch (err) { rec.photo = null; localStorage.setItem('wn-reports', JSON.stringify(all)); }
  document.getElementById('card').classList.add('sent');
});
