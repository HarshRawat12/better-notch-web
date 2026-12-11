// One place to control the Download buttons.
// When the installer is uploaded as a GitHub Release, set READY = true. Until then buttons show a short note.
const READY = false;
const URL = 'https://github.com/HarshRawat12/better-notch-web/releases/latest/download/BetterNotch-Setup.exe';
const signedIn = () => { try { return !!localStorage.getItem('bn-web-token'); } catch { return false; } };
function toast(text) {
  let t = document.getElementById('dl-toast');
  if (!t) {
    t = document.createElement('div'); t.id = 'dl-toast';
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#111;color:#fff;border:1px solid #333;padding:12px 18px;border-radius:14px;font:14px Inter,sans-serif;z-index:99;transition:opacity .3s';
    document.body.appendChild(t);
  }
  t.textContent = text; t.style.opacity = '1'; clearTimeout(t._h); t._h = setTimeout(() => t.style.opacity = '0', 3500);
}
function startDownload() {
  if (!READY) { toast('The Windows installer is almost ready. Check back very soon.'); return; }
  const a = document.createElement('a'); a.href = URL; a.setAttribute('download', ''); document.body.appendChild(a); a.click(); a.remove();
}
document.querySelectorAll('[data-download]').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    if (!signedIn()) { location.href = (location.pathname.endsWith('login.html') ? '' : 'login.html') + '?next=download'; return; }
    startDownload();
  });
});
if (new URLSearchParams(location.search).get('download') === '1' && signedIn()) {
  history.replaceState(null, '', location.pathname);
  setTimeout(startDownload, 400);
}
