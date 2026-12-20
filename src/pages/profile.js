import '../common.js';
import { ensureWallet, walletSync, balanceOf, history, validate, readChain, short, reward } from '../chain.js';

const $ = id => document.getElementById(id);
const p = JSON.parse(localStorage.getItem('wn-profile') || '{}');
const full = ((p.name || '') + ' ' + (p.surname || '')).trim();
$('nm').textContent = full || 'WinterNest member';
$('ct').textContent = p.city || 'Helping animals through the winter';
if (full) $('av').textContent = (p.name || '')[0].toUpperCase() + ((p.surname || '')[0] || '').toUpperCase();
const reports = JSON.parse(localStorage.getItem('wn-reports') || '[]').filter(r => r.id > 3), offers = JSON.parse(localStorage.getItem('wn-offers') || '[]');
$('sr').textContent = reports.filter(r => !r.demo).length;
$('so').textContent = offers.filter(o => !o.demo).length;
$('ss').textContent = reports.filter(r => r.done && !r.demo).length;
const B = (on, ic, t) => '<span class="bd' + (on ? '' : ' off') + '">' + WNI(ic, 14) + t + '</span>';
$('badges').innerHTML = B(+$('sr').textContent > 0, 'alert', 'Reporter') + B(+$('so').textContent > 0, 'home', 'Provider') + B(+$('ss').textContent > 0, 'heart', 'Rescuer');

/* ---------- demo wallet ---------- */
const money = n => (Math.round(n * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });
const when = ts => new Date(ts).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function wallet() {
  const w = await ensureWallet();
  $('addr').textContent = short(w.address); $('addr').title = w.address;
  const c = readChain();
  $('bal').textContent = money(balanceOf(w.address, c));
  const rows = history(w.address, c);
  $('hist').innerHTML = rows.length ? rows.map(t => {
    const out = t.from === w.address;
    return '<div class="hrow' + (out ? ' out' : '') + '"><span class="hi">' + WNI(out ? 'minus' : 'plus', 16) + '</span><div class="ht">' + (t.memo || (out ? 'Sent' : 'Received')) + '<small>' + when(t.ts) + ' · block ' + t.block + '</small></div><b>' + (out ? '-' : '+') + money(t.amount) + '</b></div>';
  }).join('') : '<p style="color:var(--mut)">No activity yet.</p>';
  $('blocks').innerHTML = c.slice(-6).reverse().map(b => '<div class="blk"><b>#' + b.index + '</b> hash ' + b.hash.slice(0, 16) + '… prev ' + b.prev.slice(0, 10) + '… nonce ' + b.nonce + ' · ' + b.txs.length + ' tx</div>').join('');
  const v = await validate();
  $('cok').textContent = v.ok ? 'Chain valid · ' + v.blocks + ' blocks' : 'Chain broken at block ' + v.at + ' (' + v.why + ')';
  $('cok').classList.toggle('bad', !v.ok);
}
wallet();
$('cp').addEventListener('click', () => { const w = walletSync(); if (!w) return; navigator.clipboard && navigator.clipboard.writeText(w.address); $('cp').classList.add('ok'); setTimeout(() => $('cp').classList.remove('ok'), 1500); });
window.addEventListener('storage', e => { if (e.key === 'wn-chain') wallet(); });


// Add money (demo top-up)
const dn = $('dn'); let amt = 25;
$('addm').addEventListener('click', () => { $('dm').textContent = ''; dn.classList.add('show'); });
dn.addEventListener('click', e => { if (e.target === dn || e.target.closest('[data-dx]')) dn.classList.remove('show'); });
document.querySelector('.damts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; amt = +b.dataset.a; $('dv').textContent = amt; document.querySelectorAll('.damts button').forEach(x => x.classList.toggle('on', x === b)); });
$('dgo').addEventListener('click', async () => { await ensureWallet(); await reward('Money added', amt); $('dm').className = 'dm ok'; $('dm').textContent = 'Added.'; wallet(); setTimeout(() => dn.classList.remove('show'), 900); });

// Raise fund pop-up
const fdn = $('fdn');
$('rf').addEventListener('click', () => { $('fm').textContent = ''; fdn.classList.add('show'); });
fdn.addEventListener('click', e => { if (e.target === fdn || e.target.closest('[data-dx]')) fdn.classList.remove('show'); });
$('fgo').addEventListener('click', async () => {
  const t = $('ft').value.trim(), g = +$('fg').value, m = $('fm');
  if (!t || !(g > 0)) { m.className = 'dm err'; m.textContent = 'Add a title and an amount.'; return; }
  if (!$('fa').checked) { m.className = 'dm err'; m.textContent = 'Please confirm the box above.'; return; }
  const w = await ensureWallet(), list = JSON.parse(localStorage.getItem('wn-funds') || '[]');
  list.push({ id: Date.now(), title: t, service: $('fs').value, pet: $('fp').value.trim(), goal: g, base: 0, owner: w.address, by: full || 'You', ts: Date.now(), desc: $('fd').value.trim() });
  localStorage.setItem('wn-funds', JSON.stringify(list));
  m.className = 'dm ok'; m.textContent = 'Fundraiser created.';
  ['ft', 'fp', 'fg', 'fd'].forEach(i => $(i).value = ''); $('fa').checked = false;
  setTimeout(() => fdn.classList.remove('show'), 1200);
});
