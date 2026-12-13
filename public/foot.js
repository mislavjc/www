(() => {
  const time = document.getElementById('ft-time');
  time.textContent = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Zagreb', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date());
  time.closest('footer').addEventListener('click', (event) => {
    if (!event.target.closest('.ft-top') || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches ||
        new URLSearchParams(location.search).has('reduced')) return;
    const style = document.documentElement.style;
    style.scrollBehavior = 'smooth';
    requestAnimationFrame(() => style.removeProperty('scroll-behavior'));
  });
})();
