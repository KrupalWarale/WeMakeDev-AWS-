// Floating tracker: number of shelters. Starts from a sample value and grows when someone
// signs up as a provider (kept in localStorage). Other counts are stored for the dashboard.
// When the number has gone up, a green "+N" badge shows for a few seconds.
(function () {
  const KEY = 'wn-stats', SEEN = 'wn-stats-seen';
  const base = { shelters: 23, providers: 12, volunteers: 18, reports: 7 };
  const get = () => Object.assign({}, base, JSON.parse(localStorage.getItem(KEY) || '{}'));

  const css = document.createElement('style');
  css.textContent = `
    #wn-stats { position: fixed; right: 18px; bottom: 18px; z-index: 40; display: flex; align-items: center; gap: 12px;
      padding: 8px 20px 8px 8px; border-radius: 40px; background: #fff; color: #1d3556;
      font-family: 'Segoe UI', system-ui, sans-serif;
      box-shadow: inset -6px -8px 14px rgba(0,0,0,.1), inset 6px 8px 12px rgba(255,255,255,.85), 0 14px 26px rgba(60,100,160,.3); }
    #wn-stats .ico { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: #4b9bff;
      box-shadow: inset -3px -4px 7px rgba(0,0,0,.2), inset 3px 4px 7px rgba(255,255,255,.45); transition: background .3s; }
    #wn-stats b { font-size: 1.5rem; line-height: 1; transition: color .3s; }
    #wn-stats.up .ico { background: #2bb673; }
    #wn-stats.up b { color: #1f9d55; }
    #wn-stats .badge { display: none; align-items: center; gap: 2px; padding: 4px 10px 4px 6px; border-radius: 16px;
      background: #2bb673; color: #fff; font-weight: 800; font-size: .85rem;
      box-shadow: inset -2px -3px 6px rgba(0,0,0,.2), inset 2px 3px 5px rgba(255,255,255,.4), 0 6px 12px rgba(43,182,115,.45); }
    #wn-stats.up .badge { display: inline-flex; animation: wnpop .45s cubic-bezier(.2,1.6,.4,1); }
    @keyframes wnpop { from { transform: scale(.3); opacity: 0; } }`;
  document.head.appendChild(css);

  const box = document.createElement('aside');
  box.id = 'wn-stats';
  box.title = 'Shelters';
  box.setAttribute('aria-label', 'Number of shelters');
  box.innerHTML = '<span class="ico">' + WNI('home', 24) + '</span><b>0</b><span class="badge">' + WNI('plus', 14) + '<em style="font-style:normal"></em></span>';
  document.body.appendChild(box);

  let timer;
  function flash(diff) {
    box.querySelector('.badge em').textContent = diff;
    box.classList.add('up');
    clearTimeout(timer);
    timer = setTimeout(() => box.classList.remove('up'), 6000);
  }
  function render() {
    const cur = get().shelters, b = box.querySelector('b');
    const prev = b.textContent === '0' ? null : +b.textContent;
    b.textContent = cur;
    if (prev !== null && cur > prev) flash(cur - prev);
    localStorage.setItem(SEEN, cur);
  }
  // On page load: show the increase since the last time any page showed the number.
  const seen = localStorage.getItem(SEEN);
  box.querySelector('b').textContent = seen === null ? get().shelters : seen;
  const first = +box.querySelector('b').textContent;
  box.querySelector('b').textContent = get().shelters;
  if (seen !== null && get().shelters > first) flash(get().shelters - first);
  localStorage.setItem(SEEN, get().shelters);
  window.addEventListener('storage', e => { if (e.key === KEY) render(); });

  window.WN = {
    get,
    add(k, n) {
      const s = get(); s[k] += (n || 1);
      localStorage.setItem(KEY, JSON.stringify(s)); render();
    }
  };
})();
