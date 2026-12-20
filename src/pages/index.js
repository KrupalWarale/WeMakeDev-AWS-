import '../common.js';
import { ensureWallet, transfer } from './../chain.js';

// Each role is its own on/off toggle, so any combination (all 3 too) can be selected.
const btns = document.querySelectorAll('#seg button');
function setRole(role, on) {
  const b = document.querySelector('#seg button[data-role="' + role + '"]');
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', on);
}
btns.forEach(b => b.addEventListener('click', () =>
  setRole(b.dataset.role, !b.classList.contains('on'))));
document.querySelectorAll('a[data-role]').forEach(a =>
  a.addEventListener('click', () => setRole(a.dataset.role, true)));

// Submit: count the chosen roles in the tracker
document.getElementById('submit').addEventListener('click', e => {
  e.preventDefault();
  const on = r => document.querySelector('#seg button[data-role="' + r + '"]').classList.contains('on');
  if (on('volunteer')) WN.add('volunteers');
  if (on('provider')) { WN.add('providers'); WN.add('shelters'); }
  if (on('reporter')) WN.add('reports');
  const v = id => document.getElementById(id).value.trim();
  localStorage.setItem('wn-profile', JSON.stringify({ name: v('su-name'), surname: v('su-sur'), city: v('su-city'), phone: v('su-phone'),
    roles: { volunteer: on('volunteer'), provider: on('provider'), reporter: on('reporter') } }));
  e.currentTarget.innerHTML = '<u>Sent</u> ' + WNI('check', 16);
});

// Ask for the visitor's location once at page load and keep it in hidden
// fields, so providers and reporters never have to type an address.
if ('geolocation' in navigator) {
  navigator.geolocation.getCurrentPosition(pos => {
    document.getElementById('lat').value = pos.coords.latitude;
    document.getElementById('lng').value = pos.coords.longitude;
  }, () => {}, { timeout: 10000, maximumAge: 600000 });
}

// Donate pop-up: one shared community wallet, no individual requests
const dn = document.getElementById('dn'); let amt = 10;
document.querySelectorAll('[data-donate]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); document.getElementById('dm').textContent = ''; dn.classList.add('show'); }));
dn.addEventListener('click', e => { if (e.target === dn || e.target.closest('[data-dx]')) dn.classList.remove('show'); });
document.querySelector('.damts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; amt = +b.dataset.a; document.getElementById('dv').textContent = amt;
  document.querySelectorAll('.damts button').forEach(x => x.classList.toggle('on', x === b));
});
document.getElementById('dgo').addEventListener('click', async () => {
  const m = document.getElementById('dm'); m.className = 'dm'; m.textContent = 'Sending…';
  try {
    await ensureWallet(); await transfer('wnt-pool', amt, 'Donation to winter fund');
    m.className = 'dm ok'; m.textContent = 'Thank you! Your gift keeps animals warm.'; setTimeout(() => dn.classList.remove('show'), 1800);
  } catch (err) { m.className = 'dm err'; m.textContent = err.message + ' Report or help an animal to earn coins.'; }
});
