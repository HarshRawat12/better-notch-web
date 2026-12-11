import { icon } from './icons.js';
import { Island, QUICK, TOOLS } from './notch.js';
import { media, onMedia, toggle, next, prev, setShuffle, setRepeat, seek } from './media.js';

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
let phase = 0, speed = 0, amp = 1, waveRaf = 0, lastT = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const U = () => innerWidth <= 760 ? innerWidth / 820 : Math.min(1, innerWidth / 1920);

/* ---------------- clipboard sample items (the card and the notch's clipboard panel) ---------------- */
window.BN_CLIPS = [
  { kind: 'text', ic: 'text_bullet_list_ltr', text: 'Quarterly Report: Marketing Update. Our campaign reached 48,00..', meta: 'Microsoft Word · 3m' },
  { kind: 'file', badge: 'PDF', text: 'Invoice_1042.pdf', meta: 'File Explorer · 5m · 43 KB' },
  { kind: 'link', ic: 'link', text: 'https://www.figma.com/file/better-notch-launch', meta: 'Chrome · 9m' },
  { kind: 'image', ic: 'image', text: 'Screenshot 2026-12-11 094512.png', meta: 'Snipping Tool · 14m · 1920 × 1080' },
  { kind: 'file', badge: 'XLSX', text: 'Budget_Q4.xlsx', meta: 'File Explorer · 22m · 18 KB' },
];

/* ---------------- text animation: split titles into letters ---------------- */
function splitText(el) {
  let i = 0;
  const walk = node => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(document.createTextNode(' ')); return; }
          const w = document.createElement('span'); w.className = 'w';
          for (const ch of part) { const c = document.createElement('span'); c.className = 'c'; c.textContent = ch; c.style.setProperty('--i', i++); w.append(c); }
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains('count')) walk(n);
    }
  };
  walk(el);
}
$$('[data-split]').forEach(splitText);

/* ---------------- reveal on scroll ---------------- */
const io = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); e.target.dispatchEvent(new Event('revealed')); }
}, { threshold: 0.25, rootMargin: '0px 0px -8% 0px' });
$$('.split, .reveal, .stat-big, .stat-row').forEach(el => io.observe(el));

/* ---------------- stats: digits roll into place like a counter, letters rise in ---------------- */
function prepRoll(el) {
  const to = +el.dataset.to, dec = +(el.dataset.dec || 0), txt = to.toFixed(dec);
  el.textContent = ''; el.classList.add('roll'); el.setAttribute('aria-label', txt);
  [...txt].forEach((ch, i) => {
    if (/\d/.test(ch)) {
      const col = document.createElement('span'); col.className = 'roll-col'; col.dataset.d = ch; col.style.setProperty('--rd', `${i * 0.09}s`);
      for (let k = 0; k < 20; k++) { const d = document.createElement('span'); d.textContent = k % 10; col.append(d); }
      el.append(col);
    } else { const c = document.createElement('span'); c.className = 'roll-ch'; c.textContent = ch; el.append(c); }
  });
}
function roll(el, delay = 0) {
  el.querySelectorAll('.roll-col').forEach(col => {
    if (delay) col.style.setProperty('--rd', `${parseFloat(col.style.getPropertyValue('--rd')) + delay / 1000}s`);
    col.style.transform = `translateY(-${(10 + +col.dataset.d) * 1.15}em)`;
  });
}
$$('.count').forEach(prepRoll);
$('.stat-big').addEventListener('revealed', () => $$('.stat-big .count').forEach(el => roll(el)));
$('.stat-row').addEventListener('revealed', () => {
  $$('.stat-row .stat').forEach((s, i) => {
    s.animate([{ opacity: 0, transform: 'translateY(30px)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 1000, delay: i * 140, easing: 'cubic-bezier(.22,.9,.3,1)', fill: 'both' });
    s.querySelector('.stat-num').classList.add('in');
    s.querySelectorAll('.count').forEach(c => roll(c, 200 + i * 160));
  });
});
$$('.stat-row .stat').forEach(s => { s.style.opacity = 0; });
// the numbers roll again when hovered
$$('.stat-big, .stat').forEach(box => box.addEventListener('pointerenter', () => {
  box.querySelectorAll('.roll-col').forEach(col => { col.style.transition = 'none'; col.style.transform = 'translateY(0)'; void col.offsetWidth; col.style.transition = ''; col.style.transform = `translateY(-${(10 + +col.dataset.d) * 1.15}em)`; });
}));

/* ---------------- the islands ---------------- */
const heroIsland = new Island($('#heroIsland'));
const live = new Island($('#liveIsland'));
window.BN = { heroIsland, live, media };

// Hero panel: rows rise in one after another, then a light pass over the quick tiles every few seconds.
const heroRows = ['.i-head', '.i-quick', '.i-media', '.i-time-row', '.i-dl'].map(s => $('#heroIsland').querySelector(s));
heroRows.forEach((r, i) => r.animate([{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
  { duration: 900, delay: 900 + i * 120, easing: 'cubic-bezier(.22,.9,.3,1)', fill: 'both' }));
$('.hero-panel-wrap').animate([{ opacity: 0, transform: 'translateX(-50%) translateY(60px) scale(.96)' }, { opacity: 1, transform: 'translateX(-50%)' }],
  { duration: 1300, delay: 500, easing: 'cubic-bezier(.22,.9,.3,1)', fill: 'both' });
// Hero panel: a slight 3D tilt that follows the pointer, easing back when it leaves.
{
  const wrap = $('#heroWrap'), tilt = $('#heroTilt'); let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const step = () => { cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12; tilt.style.transform = `rotateX(${cy.toFixed(3)}deg) rotateY(${cx.toFixed(3)}deg)`;
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 ? requestAnimationFrame(step) : 0; };
  const go = () => { if (!raf) raf = requestAnimationFrame(step); };
  if (!calm) {
    wrap.addEventListener('pointermove', e => { const r = wrap.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tx = x * 7; ty = -y * 5; tilt.style.setProperty('--gx', `${(x + 0.5) * 100}%`); tilt.style.setProperty('--gy', `${(y + 0.5) * 100}%`); go(); });
    wrap.addEventListener('pointerleave', () => { tx = 0; ty = 0; go(); });
  }
}
let demoOn = !calm;
$('#heroIsland').addEventListener('island-touch', () => { demoOn = false; });
function heroDemo() {
  if (!demoOn) return;
  const tiles = $('#heroIsland').querySelectorAll('.qt-c');
  tiles.forEach((c, i) => setTimeout(() => {
    if (!demoOn) return;
    c.animate([{ transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,255,255,0)' }, { transform: 'scale(1.08)', boxShadow: '0 0 0 6px rgba(255,255,255,.08)' }, { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(255,255,255,0)' }],
      { duration: 520, easing: 'ease-in-out' });
  }, i * 90));
  // a download arrives: the bar fills, then the row settles to "Downloaded"
  const dl = $('#heroIsland .i-dl'), bar = dl.querySelector('.i-dl-bar'), s = dl.querySelector('.i-dl-s'), ic = dl.querySelector('.i-dl-ic');
  ic.innerHTML = icon('arrow_download'); s.textContent = 'Downloading · 84 KB'; bar.style.transition = 'none'; bar.style.width = '0';
  requestAnimationFrame(() => { bar.style.transition = 'width 1.6s cubic-bezier(.4,0,.2,1)'; bar.style.width = '100%'; });
  setTimeout(() => { ic.innerHTML = icon('checkmark'); s.textContent = 'Downloaded · 84 KB · now'; bar.style.transition = 'opacity .4s'; bar.style.width = '0'; }, 1800);
}
setTimeout(() => { heroDemo(); setInterval(heroDemo, 7000); }, 2600);

// Live notch: opening it from the icons under the title; clicking outside closes it.
document.addEventListener('pointerdown', e => { if (live.state === 'open' && !live.shape.contains(e.target) && true) live.close(); });

/* ---------------- tool icons under the section title ---------------- */
$('#toolIcons').innerHTML = TOOLS.map(t => `<li title="${t.tip}" data-tool="${t.id}">${icon(t.ic)}</li>`).join('');

/* ---------------- quick tiles strip: endless, each one switches ---------------- */
const bigOn = { sound: true, focus: false, mic: false, dark: true, awake: false, wifi: true, bt: true, air: true };
const tileHtml = () => QUICK.map(q => `<button class="big-tile${bigOn[q.id] ? ' on' : ''}" data-big="${q.id}"><span class="bt-c">${icon(q.ic)}</span><span class="bt-l">${q.name}</span></button>`).join('');
$('#tilesTrack').innerHTML = tileHtml() + tileHtml() + tileHtml() + tileHtml();
$('#tilesTrack').addEventListener('click', e => {
  const b = e.target.closest('[data-big]'); if (!b) return;
  const id = b.dataset.big; bigOn[id] = !bigOn[id]; const q = QUICK.find(x => x.id === id);
  $$(`[data-big="${id}"]`).forEach(t => { t.classList.toggle('on', bigOn[id]); t.querySelector('.bt-c').innerHTML = icon(q.ic); });
  const c = b.querySelector('.bt-c'); c.animate([{ transform: 'scale(1)' }, { transform: 'scale(.94)', offset: .24 }, { transform: 'scale(1.025)', offset: .6 }, { transform: 'scale(1)' }], { duration: 380 });
});

/* ---------------- feature strip: endless ---------------- */
const FEATURES = ['Timer', 'Stopwatch', 'Focus mode', 'Notepad', 'Screen recorder', 'OCR', 'Colour picker', 'Calculator', 'Downloads tracker', 'File Share'];
const stripRun = FEATURES.map(f => `<span>${f}</span>`).join('');
$('#stripTrack').innerHTML = stripRun + stripRun + stripRun + stripRun;

/* ---------------- the big player ---------------- */
const pl = $('#player');
pl.querySelector('[data-act="shuffle"]').innerHTML = icon('arrow_shuffle');
pl.querySelector('[data-act="prev"]').innerHTML = icon('previous');
pl.querySelector('[data-act="next"]').innerHTML = icon('next');
pl.querySelector('[data-act="repeat"]').innerHTML = icon('arrow_repeat_all');
pl.addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
  if (a === 'play') toggle(); else if (a === 'prev') prev(); else if (a === 'next') next();
  else if (a === 'shuffle') setShuffle(!media.shuffle); else if (a === 'repeat') setRepeat(!media.repeat);
});
$('.player-progress').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); });
let plPlaying = null, plTrack = null;
onMedia(m => {
  const key = `${m.index}|${m.title}`;
  if (key !== plTrack) {
    const first = plTrack === null; plTrack = key;
    const img = pl.querySelector('.player-art'), tt = pl.querySelector('[data-track-title]'), ta = pl.querySelector('[data-track-artist]');
    const swap = () => { if (m.art) img.src = m.art; tt.textContent = m.title; ta.textContent = m.artist; };
    if (first) swap(); else { pl.querySelector('.player-text').animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-12px)' }], { duration: 160 }).onfinish = () => { swap(); pl.querySelector('.player-text').animate([{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.33,1,.68,1)' }); };
      img.animate([{ transform: 'scale(1) rotate(0)' }, { transform: 'scale(.86) rotate(-6deg)', opacity: .4 }, { transform: 'scale(1) rotate(0)' }], { duration: 420, easing: 'ease-in-out' }); }
  }
  if (plPlaying !== m.playing) { plPlaying = m.playing; const b = pl.querySelector('.pc-play'); b.innerHTML = icon(m.playing ? 'pause' : 'play'); b.setAttribute('aria-label', m.playing ? 'Pause' : 'Play'); pl.classList.toggle('playing', m.playing); }
  pl.classList.toggle('started', m.started);
  pl.querySelector('.pc-shuffle').classList.toggle('on', m.shuffle);
  pl.querySelector('.pc-repeat').classList.toggle('on', m.repeat);
  $('#playerFill').style.width = (m.position / m.duration * 100).toFixed(2) + '%';
  waveWake();
});

/* ---------------- the big music wave: moves while playing, glides to a stop on pause ---------------- */
const cv = $('#musicWave'), cx = cv.getContext('2d');
function sizeWave() { const dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; drawWave(); }
function drawWave() {
  const W = cv.width, H = cv.height, s = W / cv.clientWidth, u = U() * s;
  const P = 720 * u, A = 72 * u * amp, T = 46 * u, mid = 150 * u, x0 = 360 * u;
  cx.clearRect(0, 0, W, H);
  const y = x => mid - A * Math.cos(2 * Math.PI * (x - x0 + phase * P) / P);
  const path = () => { cx.beginPath(); for (let x = -T; x <= W + T; x += 4) x === -T ? cx.moveTo(x, y(x)) : cx.lineTo(x, y(x)); };
  const g = cx.createLinearGradient(0, mid - A - T / 2, 0, mid + A + T / 2);
  g.addColorStop(0, '#5e5e5e'); g.addColorStop(.45, '#a5a5a5'); g.addColorStop(1, '#ececec');
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  path(); cx.strokeStyle = g; cx.lineWidth = T; cx.stroke();
  // the rim light on the lower edge and the soft shadow on the upper edge make it read as a ribbon
  cx.save(); cx.translate(0, T * 0.28); path(); cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = T * 0.3; cx.filter = `blur(${4 * u}px)`; cx.stroke(); cx.restore();
  cx.save(); cx.translate(0, -T * 0.36); path(); cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = T * 0.2; cx.filter = `blur(${3 * u}px)`; cx.stroke(); cx.restore();
}
function waveFrame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
  const targetSpeed = media.playing ? 0.16 + 0.22 * media.level : 0;
  speed += (targetSpeed - speed) * (media.playing ? 0.05 : 0.035);
  const targetAmp = media.playing ? 0.8 + 0.45 * media.level : 1;
  amp += (targetAmp - amp) * 0.08;
  phase = (phase + speed * dt) % 1;
  drawWave();
  if (media.playing || speed > 0.0008 || Math.abs(amp - 1) > 0.002) waveRaf = requestAnimationFrame(waveFrame); else waveRaf = 0;
}
function waveWake() { if (!waveRaf && (media.playing || speed > 0.0008)) { lastT = performance.now(); waveRaf = requestAnimationFrame(waveFrame); } }
addEventListener('resize', sizeWave); sizeWave();

/* ---------------- file shelf: drop real files; the two icons wave ---------------- */
const drop = $('#dropCard'), dropTiles = $('#dropTiles');
function addShelf(name) {
  const t = document.createElement('div'); t.className = 'drop-tile'; t.innerHTML = `${icon('document')}<span></span>`; t.querySelector('span').textContent = name;
  dropTiles.prepend(t); while (dropTiles.children.length > 3) dropTiles.lastChild.remove();
}
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); [...e.dataTransfer.files].slice(0, 3).forEach(f => addShelf(f.name)); if (!e.dataTransfer.files.length) addShelf('Dropped item'); });
document.addEventListener('shelf-add', e => addShelf(e.detail.name));
// The two file icons float all the time, like After Effects' wiggle(.05, 40) on position:
// smooth random drift, 0.05 changes a second, up to 40 design px. Change the two numbers to taste.
{
  const FREQ = 0.05, AMP = 40;
  const icons = [...$$('.file-icon')];
  const seeds = icons.map((_, i) => [i * 17.3 + 3.1, i * 41.7 + 9.4]);
  const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const noise = t => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; };
  const wiggle = (seed, t) => noise(seed + t * FREQ) + 0.5 * noise(seed * 1.7 + t * FREQ * 2); // 2 octaves, AE's default amp_mult .5
  const t0 = performance.now();
  const frame = now => {
    const t = (now - t0) / 1000 + 30, u = U();
    icons.forEach((fi, i) => { const [sx, sy] = seeds[i];
      fi.style.transform = `translate(${(wiggle(sx, t) * AMP / 1.5 * u).toFixed(2)}px, ${(wiggle(sy, t) * AMP / 1.5 * u).toFixed(2)}px)`; });
    if (!calm) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  icons.forEach(fi => fi.addEventListener('click', () => addShelf(fi.classList.contains('file-pdf') ? 'Invoice_1042.pdf' : 'Budget_Q4.xlsx')));
}

/* ---------------- clipboard card: filters work, and what you copy on this page lands in it ---------------- */
let filter = 'all';
function renderClips() {
  const items = window.BN_CLIPS.filter(c => filter === 'all' || c.kind === filter || (filter === 'file' && c.kind === 'file')).slice(0, 2);
  $('#clipList').innerHTML = items.map(c => `<div class="clip-row" title="Click to copy"><span class="clip-k">${c.badge || icon(c.ic)}</span><div style="min-width:0"><div class="clip-t"></div><div class="clip-m">${c.meta}</div></div></div>`).join('') || `<div class="clip-m" style="padding:calc(14*var(--u)) calc(4*var(--u))">Nothing here yet</div>`;
  $$('#clipList .clip-row').forEach((r, i) => { r.querySelector('.clip-t').textContent = items[i].text; r.onclick = () => { navigator.clipboard?.writeText(items[i].text).catch(() => {}); flashCopied(); }; });
}
function flashCopied() { let f = $('.clip-copied'); if (!f) { f = document.createElement('div'); f.className = 'clip-copied'; f.textContent = 'Copied'; $('#clipCard').append(f); } f.classList.add('show'); clearTimeout(f._t); f._t = setTimeout(() => f.classList.remove('show'), 1200); }
$$('.chip').forEach(c => c.addEventListener('click', () => { $$('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); filter = c.dataset.filter; renderClips(); }));
document.addEventListener('copy', () => {
  const t = String(getSelection()).trim().replace(/\s+/g, ' '); if (!t) return;
  window.BN_CLIPS.unshift({ kind: /^https?:\/\//.test(t) ? 'link' : 'text', ic: /^https?:\/\//.test(t) ? 'link' : 'text_bullet_list_ltr', text: t.length > 70 ? t.slice(0, 68) + '..' : t, meta: 'This page · now' });
  filter = 'all'; $$('.chip').forEach(x => x.classList.toggle('on', x.dataset.filter === 'all')); renderClips();
});
renderClips();

/* ---------------- pricing: silk background and a light that follows the cursor ---------------- */
const silk = $('#silk');
silk.innerHTML = `
  <defs>
    <linearGradient id="sg1" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1920" y2="1080"><stop offset="0" stop-color="#2a2a2a"/><stop offset=".5" stop-color="#101010"/><stop offset="1" stop-color="#000"/></linearGradient>
    <linearGradient id="sg2" gradientUnits="userSpaceOnUse" x1="-200" y1="0" x2="2200" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".5" stop-color="#303030"/><stop offset="1" stop-color="#050505"/></linearGradient>
  </defs>
  <path d="M-300 120 C 300 -40, 700 260, 1100 120 S 1800 -60, 2300 160 L 2300 -300 L -300 -300 Z" fill="url(#sg1)"/>
  <path d="M-300 520 C 200 300, 600 700, 1000 560 S 1700 260, 2300 520 L 2300 700 C 1700 460, 1200 820, 800 720 S 100 560, -300 720 Z" fill="url(#sg2)" opacity=".7"/>
  <path d="M-300 980 C 300 760, 900 1060, 1300 880 S 1900 700, 2300 820 L 2300 1400 L -300 1400 Z" fill="url(#sg1)" opacity=".8"/>`;
$('#silkLines').innerHTML = `
  <g fill="none" stroke="#3a3a3a" stroke-width="2" opacity=".55"><path d="M-100 40 C 400 -20, 760 300, 1180 150 S 1820 -40, 2100 120"/><path d="M-100 260 C 380 80, 900 420, 1300 250 S 1900 120, 2100 300"/></g>
  <g fill="none" stroke="#2e2e2e" stroke-width="2" opacity=".5"><path d="M-100 860 C 360 700, 860 1000, 1320 840 S 1900 680, 2100 780"/><path d="M-100 760 C 300 560, 700 860, 1200 700 S 1800 560, 2100 640"/></g>`;
$$('.plan').forEach(p => p.addEventListener('pointermove', e => { const r = p.getBoundingClientRect(); p.style.setProperty('--mx', `${e.clientX - r.left}px`); p.style.setProperty('--my', `${e.clientY - r.top}px`); }));

/* ---------------- pause looping work while off screen ---------------- */
const vis = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('offscreen', !e.isIntersecting)));
$$('section').forEach(s => vis.observe(s));

// touch screens: there is no hover, so the hint says tap
if (matchMedia('(hover: none)').matches) { const h = document.getElementById('liveHint'); if (h) h.textContent = 'Tap the notch. It works.'; }
