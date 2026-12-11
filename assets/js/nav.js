// Top bar: hides while scrolling down, comes back on the way up. Menu button on phones.
const nav = document.querySelector('.nav');
if (nav) {
  let last = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (Math.abs(y - last) > 6) { nav.classList.toggle('hide', y > last && y > 200 && !nav.classList.contains('open')); last = y; }
  }, { passive: true });
  nav.querySelector('.nav-burger')?.addEventListener('click', () => nav.classList.toggle('open'));
  nav.querySelectorAll('.nav-links a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));
}
