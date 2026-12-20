import '../common.js';
import { ensureWallet, walletSync, reward } from '../chain.js';

const NAMES = { shelter: ['home', 'Shelter spaces'], mattress: ['bed', 'Mattresses'], blanket: ['layers', 'Blankets'], meal: ['cup', 'Hot meals'], heater: ['flame', 'Heaters'], ride: ['truck', 'Rides'] };
const sel = {};
document.querySelectorAll('#items .it').forEach(b => b.addEventListener('click', e => {
  const k = b.dataset.k, d = e.target.closest('[data-d]');
  if (d) { sel[k] = Math.max(1, (sel[k] || 1) + +d.dataset.d); b.querySelector('b').textContent = sel[k]; return; }
  if (sel[k]) { delete sel[k]; b.classList.remove('on'); } else { sel[k] = 1; b.querySelector('b').textContent = 1; b.classList.add('on'); }
}));

const loc = document.getElementById('loc');
const set = (ic, txt, ok) => { loc.innerHTML = WNI(ic, 16) + ' ' + txt; loc.classList.toggle('ok', !!ok); };
if ('geolocation' in navigator) {
  navigator.geolocation.getCurrentPosition(p => {
    document.getElementById('lat').value = p.coords.latitude; document.getElementById('lng').value = p.coords.longitude;
    set('check', 'Location added', true);
  }, () => set('close', 'Location unavailable'), { timeout: 10000 });
} else set('close', 'Location unavailable');

function totals() {
  const offers = JSON.parse(localStorage.getItem('wn-offers') || '[]'), t = {};
  offers.forEach(o => Object.entries(o.items).forEach(([k, n]) => t[k] = (t[k] || 0) + n));
  document.getElementById('totals').innerHTML = Object.keys(t).map(k => '<span class="pill">' + WNI(NAMES[k][0], 20) + NAMES[k][1] + ' <b>' + t[k] + '</b></span>').join('');
}
totals();

document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  if (!Object.keys(sel).length) { document.getElementById('items').animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 250 }); return; }
  const num = id => parseFloat(document.getElementById(id).value);
  const offers = JSON.parse(localStorage.getItem('wn-offers') || '[]');
  const owner = (walletSync() || await ensureWallet()).address;
  offers.push({ owner, id: Date.now(), ts: Date.now(), items: Object.assign({}, sel), name: document.getElementById('nm').value.trim(), phone: document.getElementById('ph').value.trim(),
    lat: isNaN(num('lat')) ? null : num('lat'), lng: isNaN(num('lng')) ? null : num('lng') });
  localStorage.setItem('wn-offers', JSON.stringify(offers));
  WN.add('providers');
  reward('Offer to help', 10).catch(() => {});
  if (sel.shelter) WN.add('shelters', sel.shelter);
  totals();
  document.getElementById('pv').classList.add('sent');
});
