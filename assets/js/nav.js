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

// Signed in: the "Log in" link becomes a round profile icon that opens the account page.
try {
  const link = document.querySelector('.nav-login');
  if (link && localStorage.getItem('bn-web-token')) {
    const email = localStorage.getItem('bn-web-email') || '';
    link.classList.add('nav-avatar');
    link.href = 'login.html';
    link.setAttribute('aria-label', email ? `Account: ${email}` : 'Your account');
    link.title = email || 'Your account';
    link.textContent = (email[0] || '').toUpperCase() || '';
    if (!email) link.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="10" cy="7" r="3.2"/><path d="M3.5 17c.8-3.2 3.3-4.8 6.5-4.8s5.7 1.6 6.5 4.8"/></svg>';
  }
} catch {}
