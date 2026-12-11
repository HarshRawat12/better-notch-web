// One place to control the Download buttons.
// When the installer is uploaded as a GitHub Release, set READY = true. Until then buttons show a short note.
const READY = false;
const URL = 'https://github.com/HarshRawat12/better-notch-web/releases/latest/download/BetterNotch-Setup.exe';
document.querySelectorAll('[data-download]').forEach(a => {
  if (READY) { a.href = URL; a.setAttribute('download', ''); return; }
  a.addEventListener('click', e => {
    e.preventDefault();
    let t = document.getElementById('dl-toast');
    if (!t) {
      t = document.createElement('div'); t.id = 'dl-toast';
      t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#111;color:#fff;border:1px solid #333;padding:12px 18px;border-radius:14px;font:14px Inter,sans-serif;z-index:99;transition:opacity .3s';
      document.body.appendChild(t);
    }
    t.textContent = 'The Windows installer is almost ready. Check back very soon.';
    t.style.opacity = '1'; clearTimeout(t._h); t._h = setTimeout(() => t.style.opacity = '0', 3500);
  });
});
