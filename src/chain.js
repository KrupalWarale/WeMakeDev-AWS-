// Demo blockchain wallet (runs entirely in the browser, no real money).
// - ECDSA P-256 keys from WebCrypto, address = "wnt" + first 40 hex of sha256(public key)
// - every transaction is signed, every block is hashed (SHA-256) and mined with a tiny proof of work
// - "WNT" coins are minted by a treasury address as rewards; everything lives in localStorage
const CKEY = 'wn-chain', WKEY = 'wn-wallet', TREASURY = 'wnt-treasury', POOL = 'wnt-pool', TARGET = '00';
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ECDSA = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };

let queue = Promise.resolve();
const serial = fn => (queue = queue.then(fn, fn));          // one block is mined at a time

const blockHash = (b) => sha(b.index + '|' + b.ts + '|' + JSON.stringify(b.txs) + '|' + b.prev + '|' + b.nonce);
async function mine(block) {
  block.nonce = 0;
  for (;;) { block.hash = await blockHash(block); if (block.hash.startsWith(TARGET)) return block; block.nonce++; }
}

async function chain() {
  let c = JSON.parse(localStorage.getItem(CKEY) || 'null');
  if (c && c.some(b => b.txs.some(t => t.memo === 'Welcome gift'))) {      // one-time clean-up: drop the old welcome gift, re-link the chain
    const nc = [c[0]];
    for (const old of c.slice(1)) {
      const txs = old.txs.filter(t => t.memo !== 'Welcome gift');
      if (!txs.length) continue;
      const b = { index: nc.length, ts: old.ts, txs, prev: nc[nc.length - 1].hash }; await mine(b); nc.push(b);
    }
    c = nc; localStorage.setItem(CKEY, JSON.stringify(c));
  }
  if (!c) {
    const g = { index: 0, ts: 1735689600000, txs: [], prev: '0', nonce: 0 };
    g.hash = await blockHash(g);
    c = [g]; localStorage.setItem(CKEY, JSON.stringify(c));
  }
  return c;
}
export const readChain = () => JSON.parse(localStorage.getItem(CKEY) || '[]');

export const addressFromPub = async pub => 'wnt' + (await sha(pub.x + pub.y)).slice(0, 40);
export const fundAddress = async id => 'wnt' + (await sha('fund:' + id)).slice(0, 40);
export const isAddress = a => /^wnt[0-9a-f]{40}$/.test(a);
export const short = a => a && a.length > 14 ? a.slice(0, 8) + '…' + a.slice(-6) : a;

export function walletSync() { return JSON.parse(localStorage.getItem(WKEY) || 'null'); }
export async function ensureWallet() {
  await chain();
  let w = walletSync();
  if (w) return w;
  const kp = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('jwk', kp.publicKey), priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  w = { address: await addressFromPub(pub), pub, priv, created: Date.now() };
  localStorage.setItem(WKEY, JSON.stringify(w));
  return w;
}

async function push(tx) {
  return serial(async () => {
    const c = await chain();
    const block = { index: c.length, ts: Date.now(), txs: [tx], prev: c[c.length - 1].hash };
    await mine(block);
    c.push(block); localStorage.setItem(CKEY, JSON.stringify(c));
    return block;
  });
}
const txid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function balanceOf(addr, c = readChain()) {
  let n = 0;
  c.forEach(b => b.txs.forEach(t => { if (t.to === addr) n += t.amount; if (t.from === addr) n -= t.amount; }));
  return n;
}
export function history(addr, c = readChain()) {
  const out = [];
  c.forEach(b => b.txs.forEach(t => { if (t.to === addr || t.from === addr) out.push(Object.assign({ block: b.index }, t)); }));
  return out.reverse();
}
export const receivedBy = (addr, c = readChain()) => c.reduce((n, b) => n + b.txs.reduce((m, t) => m + (t.to === addr ? t.amount : 0), 0), 0);

// coins minted by the treasury for rescue work
export async function reward(reason, amount) {
  const w = walletSync() || await ensureWallet();
  if (!w) return;
  return push({ id: txid(), from: TREASURY, to: w.address, amount, memo: reason, ts: Date.now() });
}

export const isTarget = a => isAddress(a) || a === POOL;
export async function transfer(to, amount, memo) {
  const w = await ensureWallet();
  amount = Math.round(+amount * 100) / 100;
  if (!isTarget(to)) throw new Error('That is not a valid wallet address.');
  if (to === w.address) throw new Error('You cannot send coins to yourself.');
  if (!(amount > 0)) throw new Error('Enter an amount above zero.');
  if (balanceOf(w.address) < amount) throw new Error('Not enough coins in your wallet.');
  const tx = { id: txid(), from: w.address, to, amount, memo: memo || '', ts: Date.now(), pub: w.pub };
  const key = await crypto.subtle.importKey('jwk', w.priv, ECDSA, false, ['sign']);
  tx.sig = b64(await crypto.subtle.sign(SIGN, key, enc.encode([tx.from, tx.to, tx.amount, tx.memo, tx.ts].join('|'))));
  return push(tx);
}

// community pool: donors give to one wallet; verified fundraisers are paid out of it automatically
export const poolBalance = (c = readChain()) => balanceOf(POOL, c);
export const paidFor = (id, c = readChain()) => c.reduce((n, b) => n + b.txs.reduce((m, t) => m + (t.from === POOL && t.memo === 'payout:' + id ? t.amount : 0), 0), 0);
export async function settle(funds) {
  for (const f of funds.slice().sort((a, b) => a.ts - b.ts)) {
    if (!f.owner || f.demoV) continue;
    if (verifiersOf(await fundAddress(f.id)).length < 3) continue;
    const c = readChain(), pay = Math.min(f.goal - paidFor(f.id, c), poolBalance(c));
    if (pay > 0) await push({ id: txid(), from: POOL, to: f.owner, amount: Math.round(pay * 100) / 100, memo: 'payout:' + f.id, ts: Date.now() });
  }
}

// a community member signs a free (0 coin) verification of a fundraiser. ephemeral=true uses a throw-away key (demo neighbour)
export async function verify(fundId, role, ephemeral) {
  let w = ephemeral ? null : await ensureWallet(), key, pub, from;
  if (ephemeral) {
    const kp = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
    pub = await crypto.subtle.exportKey('jwk', kp.publicKey); key = kp.privateKey; from = await addressFromPub(pub);
  } else { pub = w.pub; from = w.address; key = await crypto.subtle.importKey('jwk', w.priv, ECDSA, false, ['sign']); }
  const to = await fundAddress(fundId);
  if (!ephemeral && verifiersOf(to).some(v => v.from === from)) throw new Error('You have already verified this fundraiser.');
  const tx = { id: txid(), from, to, amount: 0, memo: 'verify:' + role, ts: Date.now(), pub };
  tx.sig = b64(await crypto.subtle.sign(SIGN, key, enc.encode([tx.from, tx.to, tx.amount, tx.memo, tx.ts].join('|'))));
  return push(tx);
}
export function verifiersOf(fundAddr, c = readChain()) {
  const seen = {}, out = [];
  c.forEach(b => b.txs.forEach(t => { if (t.to === fundAddr && t.amount === 0 && /^verify:/.test(t.memo) && !seen[t.from]) { seen[t.from] = 1; out.push({ from: t.from, role: t.memo.slice(7), ts: t.ts }); } }));
  return out;
}

// re-checks every hash, link, signature and balance
export async function validate() {
  const c = readChain(), bal = {};
  for (let i = 0; i < c.length; i++) {
    const b = c[i];
    if (await blockHash(b) !== b.hash) return { ok: false, at: i, why: 'hash mismatch' };
    if (i > 0) {
      if (b.prev !== c[i - 1].hash) return { ok: false, at: i, why: 'broken link' };
      if (!b.hash.startsWith(TARGET)) return { ok: false, at: i, why: 'no proof of work' };
    }
    for (const t of b.txs) {
      if (t.from === POOL) { bal[POOL] = (bal[POOL] || 0) - t.amount; if (bal[POOL] < -1e-9) return { ok: false, at: i, why: 'pool overspend' }; }
      else if (t.from !== TREASURY) {
        if (await addressFromPub(t.pub) !== t.from) return { ok: false, at: i, why: 'wrong key' };
        const key = await crypto.subtle.importKey('jwk', t.pub, ECDSA, false, ['verify']);
        const good = await crypto.subtle.verify(SIGN, key, unb64(t.sig), enc.encode([t.from, t.to, t.amount, t.memo, t.ts].join('|')));
        if (!good) return { ok: false, at: i, why: 'bad signature' };
        bal[t.from] = (bal[t.from] || 0) - t.amount;
        if (bal[t.from] < 0) return { ok: false, at: i, why: 'overspend' };
      }
      bal[t.to] = (bal[t.to] || 0) + t.amount;
    }
  }
  return { ok: true, blocks: c.length };
}
export { TREASURY, POOL };
