(() => {
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const mode = params.get('mode');
  const at = params.get('at')?.split(':').map(Number);
  const chrome = document.createElement('meta');
  chrome.name = 'theme-color';
  document.head.append(chrome);

  function isNight() {
    if (mode === 'day' || mode === 'night') return mode === 'night';
    let now = Date.now();
    if (at) {
      const [hour, minute, second] = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Zagreb', hour: '2-digit', minute: '2-digit', second: '2-digit',
      }).format(now).split(':').map(Number);
      now = Math.floor(now / 1000) * 1000 +
        ((at[0] - hour) * 3600 + ((at[1] ?? 0) - minute) * 60 - second) * 1000;
    }
    const d = now / 864e5 - 10957.5, R = Math.PI / 180;
    const g = (357.529 + .98560028 * d) * R;
    const L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R;
    const e = (23.439 - 3.6e-7 * d) * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dc = Math.asin(Math.sin(e) * Math.sin(L));
    const h = (((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24 * 15 + 15.98) * R - ra;
    const elevation = Math.asin(Math.sin(45.81 * R) * Math.sin(dc) + Math.cos(45.81 * R) * Math.cos(dc) * Math.cos(h)) / R;
    return elevation < (-.833 - 6) / 2;
  }

  function refresh() {
    if (!document.hidden && !root.classList.contains('live')) root.toggleAttribute('data-night', isNight());
  }
  function sync() {
    chrome.content = root.hasAttribute('data-night') ? '#191918' : '#ffffff';
    dispatchEvent(new Event('room-theme'));
  }
  root.toggleAttribute('data-night', isNight());
  sync();
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-night'] });
  if (mode !== 'night' && mode !== 'day') {
    setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
  }
})();
