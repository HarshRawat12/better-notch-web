// A web copy of the Better Notch island. Layout, sizes, colours and motion come from the app
// (NotchWindow.xaml, Toggles.cs, Motion.cs, Spring.cs). It never touches the visitor's computer:
// every switch only changes what this page shows.

import { icon } from './icons.js';
import { shared as sharedMedia, createLocalMedia, currentLine, fmt } from './media.js';

// ---- Spring.cs, ported: a damped spring solved in closed form ----
export class Spring {
  static calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(v) { this.value = v; this.target = v; this.vel = 0; this.moving = false; }
  set(to) {
    if (to === this.target) return;
    const grow = to > this.value;
    const [response, damping] = Spring.calm ? [0.19, 1] : grow ? [0.25, 0.82] : [0.21, 1];
    this.w = 2 * Math.PI / response; this.z = damping;
    this.d0 = this.value - to; this.v0 = this.vel; this.target = to; this.t = 0; this.moving = true;
  }
  jump(v) { this.value = this.target = v; this.vel = 0; this.moving = false; }
  step(dt) {
    if (!this.moving) return false;
    this.t += dt;
    const w = this.w, t = this.t; let x, v;
    if (this.z >= 1) {
      const b = this.v0 + w * this.d0, e = Math.exp(-w * t);
      x = (this.d0 + b * t) * e; v = (b - w * (this.d0 + b * t)) * e;
    } else {
      const wd = w * Math.sqrt(1 - this.z * this.z), a = this.z * w, b = (this.v0 + a * this.d0) / wd, e = Math.exp(-a * t);
      const c = Math.cos(wd * t), s = Math.sin(wd * t);
      x = e * (this.d0 * c + b * s); v = e * (-a * (this.d0 * c + b * s) + (-this.d0 * wd * s + b * wd * c));
    }
    if (Math.abs(x) < 0.3 && Math.abs(v) < 15) { this.value = this.target; this.vel = 0; this.moving = false; return false; }
    this.value = this.target + x; this.vel = v; return true;
  }
}

const QUICK = [
  { id: 'sound', name: 'Sound', ic: 'speaker_2', icOff: 'speaker_mute' },
  { id: 'focus', name: 'Focus', ic: 'weather_moon' },
  { id: 'mic', name: 'Mic', ic: 'mic', icOff: 'mic_off' },
  { id: 'dark', name: 'Dark', ic: 'color' },
  { id: 'awake', name: 'Awake', ic: 'eye' },
  { id: 'wifi', name: 'Wi-Fi', ic: 'wifi_1' },
  { id: 'bt', name: 'Bluetooth', ic: 'bluetooth' },
  { id: 'air', name: 'Airplane', ic: 'airplane' },
];
// The header tools, in the order the design shows them.
const TOOLS = [
  { id: 'clip', ic: 'clipboard_paste', tip: 'Clipboard history' },
  { id: 'ocr', ic: 'text_font_size', tip: 'Copy text from screen' },
  { id: 'note', ic: 'edit', tip: 'Quick note' },
  { id: 'rec', ic: 'record', tip: 'Record the screen' },
  { id: 'timer', ic: 'timer', tip: 'Timer and stopwatch' },
  { id: 'phone', ic: 'phone', tip: 'Send files from your phone' },
  { id: 'all', ic: 'text_bullet_list_ltr', tip: 'All tools' },
];
export { QUICK, TOOLS };

// Each island keeps its own switches: the hero panel is a separate demo, never linked to the live notch.
const DEFAULT_QUICK = { sound: true, focus: false, mic: true, dark: true, awake: false, wifi: false, bt: false, air: false };
const islands = new Set();

const clock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export class Island {
  constructor(root) {
    this.root = root;
    this.mode = root.dataset.mode; // 'demo' (hero) or 'live'
    this.qs = { ...DEFAULT_QUICK };
    this.lyrics = this.mode === 'live'; // lyrics on the closed bar, on by default here
    this.mp = this.mode === 'live' ? sharedMedia : createLocalMedia();
    this.build();
    islands.add(this);
    this.renderQuick();
    this.mp.onMedia(m => this.renderMedia(m));
    this.tickClock(); setInterval(() => this.tickClock(), 15000);
    if (this.mode === 'live') this.setupLive();
  }

  build() {
    const r = this.root;
    r.innerHTML = `
      <div class="island-shape">
        <div class="i-closed-line"></div>
        <div class="i-toast"></div>
        <div class="island-content">
          <div class="i-head">
            <div class="i-left">
              <span class="i-dot"></span><span class="i-time"></span>
              <button class="ib" data-tool="settings" title="Settings" style="margin-left:calc(6*var(--s))">${icon('settings')}</button>
              <span class="i-chip" data-chip="timer">${icon('timer')}<span></span></span>
              <span class="i-chip rec-chip" data-chip="rec">${icon('record')}<span></span></span>
            </div>
            <div class="i-right">
              ${TOOLS.map(t => `<button class="ib" data-tool="${t.id}" title="${t.tip}">${icon(t.ic)}</button>`).join('')}
              <span class="i-sep"></span>
              <button class="ib" data-tool="screens" title="Pick the screen">${icon('desktop')}</button>
              <button class="ib" data-tool="close" title="Close" style="margin-left:calc(8*var(--s));color:var(--t3)">${icon('dismiss')}</button>
            </div>
          </div>
          <div class="i-home">
            <div class="i-quick">${QUICK.map(q => `<button class="qt" data-q="${q.id}"><span class="qt-c"></span><span class="qt-l">${q.name}</span></button>`).join('')}</div>
            <div class="i-media">
              <div class="i-art">${icon('music_note_2')}</div>
              <div class="i-mt"><div class="i-title">Nothing playing</div><div class="i-artist">Play something and it shows up here</div></div>
              <div class="i-ctrl">
                <button class="ib" data-m="shuffle" title="Shuffle">${icon('arrow_shuffle')}</button>
                <button class="ib" data-m="prev" title="Previous">${icon('previous')}</button>
                <button class="ib i-play idle" data-m="play" title="Play / pause">${icon('play_f')}</button>
                <button class="ib" data-m="next" title="Next">${icon('next')}</button>
                <button class="ib" data-m="repeat" title="Repeat">${icon('arrow_repeat_all')}</button>
              </div>
            </div>
            <div class="i-time-row">
              <div class="i-bar"><div class="i-wave"><svg preserveAspectRatio="none"><path fill="none" stroke="currentColor" stroke-linecap="round"/></svg></div><div class="i-head-dot"></div></div>
              <button class="i-lyrics" title="Lyrics on the closed notch">Lyrics</button>
              <button class="ib" data-m="mixer" title="Volume per app">${icon('options')}</button>
              <button class="ib" data-m="mute" title="Mute">${icon('speaker_2')}</button>
              <div class="i-vol" title="Volume"><div class="i-vol-fill"></div><div class="i-vol-head"></div></div>
            </div>
            <div class="i-dl">
              <span class="i-dl-ic">${icon('checkmark')}</span>
              <div class="i-dl-t"><div class="i-dl-n">tour-welcome.png</div><div class="i-dl-s">Downloaded · 84 KB · 59 m</div></div>
              <button class="ib" title="Keep on the shelf">${icon('phone')}</button>
              <button class="ib" data-dl="x" title="Dismiss">${icon('dismiss')}</button>
              <div class="i-dl-bar"></div>
            </div>
          </div>
          ${this.panelsHtml()}
        </div>
      </div>`;
    this.shape = r.querySelector('.island-shape');
    this.content = r.querySelector('.island-content');
    this.$ = s => r.querySelector(s);
    this.$$ = s => r.querySelectorAll(s);

    // Quick tiles: the app's slight press-and-settle bounce (Motion.Bounce), then switch.
    this.$$('.qt').forEach(b => b.addEventListener('click', () => {
      this.userTouched();
      const c = b.querySelector('.qt-c'); c.classList.remove('bounce'); void c.offsetWidth; c.classList.add('bounce');
      const id = b.dataset.q;
      if (id === 'focus') { this.toggleFocus(); return; }
      this.setQuick(id, !this.qs[id]);
      const names = { sound: ['Sound on', 'Muted'], mic: ['Microphone on', 'Microphone muted'], dark: ['Dark mode', 'Light mode'], awake: ['Keeping the PC awake', 'Sleep as usual'],
        wifi: ['Wi-Fi on', 'Wi-Fi off'], bt: ['Bluetooth on', 'Bluetooth off'], air: ['Airplane mode on', 'Airplane mode off'] };
      if (this.mode === 'live' && names[id] && id !== 'dark') this.flashHint(names[id][this.qs[id] ? 0 : 1]);
    }));
    // Media buttons
    this.$$('[data-m]').forEach(b => b.addEventListener('click', () => {
      this.userTouched();
      const a = b.dataset.m;
      const mp = this.mp, m = mp.state;
      if (a === 'play') mp.toggle();
      else if (a === 'prev') mp.prev();
      else if (a === 'next') mp.next();
      else if (a === 'shuffle') mp.setShuffle(!m.shuffle);
      else if (a === 'repeat') mp.setRepeat(!m.repeat);
      else if (a === 'mute') this.setQuick('sound', !this.qs.sound);
      else if (a === 'mixer') this.toast('speaker_2', 'Per-app volume opens here in the app');
    }));
    this.$('.i-lyrics').addEventListener('click', e => { this.userTouched(); this.lyrics = !this.lyrics; this.renderLyrics(); });
    this.$('.i-bar').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); if (this.mp.state.started) this.mp.seek((e.clientX - r.left) / r.width); });
    // Volume line: drag, click or scroll (NotchWindow.Volume.cs)
    const vol = this.$('.i-vol');
    const setFrom = e => { const r = vol.getBoundingClientRect(); this.mp.setVolume((e.clientX - r.left) / r.width); if (!this.qs.sound && this.mp.state.volume > 0) this.setQuick('sound', true); };
    vol.addEventListener('pointerdown', e => { this.userTouched(); vol.setPointerCapture(e.pointerId); setFrom(e); vol.onpointermove = setFrom; });
    vol.addEventListener('pointerup', () => { vol.onpointermove = null; });
    vol.addEventListener('wheel', e => { e.preventDefault(); this.mp.setVolume(this.mp.state.volume + (e.deltaY < 0 ? 0.05 : -0.05)); }, { passive: false });
    this.$('[data-dl="x"]').addEventListener('click', () => { this.$('.i-dl').style.display = 'none'; this.relayout(); });
    // Header tools
    this.$$('[data-tool]').forEach(b => b.addEventListener('click', () => { this.userTouched(); this.tool(b.dataset.tool); }));
    this.renderLyrics();
  }

  panelsHtml() {
    const all = ['Calculator', 'Colour picker', 'Copy text', 'Clipboard', 'Note', 'Timer', 'Record', 'Phone drop', 'Apps'];
    const allIc = ['grid_dots', 'color', 'text_font_size', 'clipboard_paste', 'edit', 'timer', 'record', 'phone', 'folder'];
    return `
      <div class="i-panel" data-panel="note"><div class="p-head">Note<button class="ib" data-close>${icon('dismiss')}</button></div>
        <textarea class="p-note" placeholder="Type a note. It saves as you type."></textarea></div>
      <div class="i-panel" data-panel="timer"><div class="p-head">Timer<button class="ib" data-close>${icon('dismiss')}</button></div>
        <div class="p-timer"><span class="p-timer-t">5:00</span>
        <button class="choice" data-min="1">1 min</button><button class="choice lit" data-min="5">5 min</button><button class="choice" data-min="25">25 min</button>
        <button class="choice" data-start>Start</button></div></div>
      <div class="i-panel" data-panel="focus"><div class="p-head">Focus<button class="ib" data-close>${icon('dismiss')}</button></div>
        <div class="p-timer"><span class="p-timer-t">25:00</span>
        <button class="choice lit" data-fmin="25">25</button><button class="choice" data-fmin="50">50</button><button class="choice" data-fmin="90">90</button>
        <button class="choice" data-fstart>Start focus</button></div>
        <div class="p-hint">Notifications wait until you're done.</div></div>
      <div class="i-panel" data-panel="clip"><div class="p-head">Clipboard<button class="ib" data-close>${icon('dismiss')}</button></div>
        <div class="p-clips"></div></div>
      <div class="i-panel" data-panel="all"><div class="p-head">All tools<button class="ib" data-close>${icon('dismiss')}</button></div>
        <div class="p-tools">${all.map((n, i) => `<button class="p-tool" data-all="${n}">${icon(allIc[i])}${n}</button>`).join('')}</div>
        <div class="p-hint">Drag a tool to the top to pin it · hold a pinned tool to remove it</div></div>
      <div class="i-panel" data-panel="phone"><div class="p-head">Phone drop<button class="ib" data-close>${icon('dismiss')}</button></div>
        <div class="p-hint" style="font-size:calc(11.5*var(--s));color:var(--t2)">In the app, a QR code shows here. Scan it with your phone on the same Wi-Fi and the files you pick land on the shelf.</div></div>`;
  }

  setQuick(id, on) {
    const q = this.qs;
    if (id === 'air') {
      if (on) { this.airRestore = { wifi: q.wifi, bt: q.bt }; q.wifi = false; q.bt = false; }
      else if (this.airRestore) { Object.assign(q, this.airRestore); this.airRestore = null; }
    }
    if ((id === 'wifi' || id === 'bt') && on && q.air) { q.air = false; this.airRestore = null; }
    q[id] = on;
    if (id === 'sound') this.mp.setMuted(!on);
    this.renderQuick();
  }

  // ---------- rendering ----------
  tickClock() { const t = clock(); const el = this.$('.i-time'); if (el.textContent !== t) el.textContent = t; }

  renderQuick() {
    for (const q of QUICK) {
      const b = this.$(`[data-q="${q.id}"]`); const on = this.qs[q.id];
      b.classList.toggle('on', on);
      const c = b.querySelector('.qt-c'); const want = icon(!on && q.icOff ? q.icOff : q.ic);
      if (c.dataset.ic !== want) { c.innerHTML = want; c.dataset.ic = want; }
    }
    this.root.classList.toggle('light', !this.qs.dark);
    const mute = this.$('[data-m="mute"]'); mute.innerHTML = icon(this.qs.sound && this.mp.state.volume > 0 ? 'speaker_2' : 'speaker_mute');
  }

  renderMedia(m) {
    const key = m.started ? `${m.index}|${m.title}` : '';
    if (key && key !== this._track) {
      this._track = key; this._started = true;
      const art = this.$('.i-art'); art.style.backgroundImage = m.art ? `url("${m.art}")` : ''; art.classList.toggle('has', !!m.art);
      this.$('.i-title').textContent = m.title; this.$('.i-artist').textContent = m.artist;
      this.$('.i-play').classList.remove('idle');
      this.$('.i-media').animate([{ opacity: .3, transform: 'translateX(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.33,1,.68,1)' });
    }
    if (this._playing !== m.playing) { this._playing = m.playing; this.$('.i-play').innerHTML = icon(m.playing ? 'pause_f' : 'play_f'); this.renderLyrics(); }
    this.$('[data-m="shuffle"]').classList.toggle('on', m.shuffle);
    this.$('[data-m="repeat"]').classList.toggle('on', m.repeat);
    // wavy progress line: the played part is a travelling wave (period 44, amplitude 3, 26.7 px/s, Media.cs)
    const bar = this.$('.i-bar');
    const frac = m.started ? m.position / m.duration : 0;
    const w = bar.clientWidth;
    if (w) {
      const fill = Math.round(frac * w);
      if (fill !== this._fill) { this._fill = fill; this.$('.i-wave').style.width = fill + 'px'; this.$('.i-head-dot').style.left = fill + 'px'; }
      bar.classList.toggle('active', m.started);
      this.drawWave(w, m.playing);
    }
    const vf = Math.round((m.muted ? 0 : m.volume) * 1000) / 10;
    if (vf !== this._vol) {
      this._vol = vf;
      this.$('.i-vol-fill').style.width = vf + '%'; this.$('.i-vol-head').style.left = vf + '%';
      this.$('[data-m="mute"]').innerHTML = icon(this.qs.sound && vf > 0 ? 'speaker_2' : 'speaker_mute');
    }
    if (this.mode === 'live') this.renderClosedLine();
  }

  drawWave(w, playing) {
    const svg = this.$('.i-wave svg'); const path = svg.querySelector('path');
    const s = this.root.getBoundingClientRect().width / 440 || 2;
    const P = 44 * s, A = 3 * s, h = svg.parentElement.clientHeight, mid = h / 2;
    if (this._ww !== w) {
      this._ww = w; svg.setAttribute('width', w + P); svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${w + P} ${h}`);
      let d = `M0 ${mid}`; let up = true;
      for (let x = 0; x < w + P; x += P / 2) { d += ` Q${x + P / 4} ${mid + (up ? -2 : 2) * A} ${x + P / 2} ${mid}`; up = !up; }
      path.setAttribute('d', d); path.setAttribute('stroke-width', 2.5 * s);
    }
    if (playing) { const t = performance.now() / 1000; svg.style.transform = `translateX(${-((t / (44 / 26.7)) % 1) * P}px)`; }
  }

  renderLyrics() { this.$('.i-lyrics').classList.toggle('on', this.lyrics); if (this.mode === 'live') this.renderClosedLine(); }

  // ---------- live notch only ----------
  setupLive() {
    const u = () => Math.min(1, innerWidth / 1920) * (innerWidth <= 760 ? 1920 / 820 : 1);
    this.u = u;
    this.w = new Spring(0); this.h = new Spring(0); this.r = new Spring(0);
    this.state = 'idle';
    this.applyShape(true);
    this.content.style.pointerEvents = 'none';
    const zone = this.root.parentElement;
    this.shape.addEventListener('pointerenter', () => { clearTimeout(this.leaveT); this.dwellT = setTimeout(() => this.open(), 70); });
    this.shape.addEventListener('pointerleave', () => { clearTimeout(this.dwellT); this.leaveT = setTimeout(() => { if (!this.pinned) this.close(); }, 250); });
    this.shape.addEventListener('click', () => { if (this.state !== 'open') this.open(); });
    // drag a real file over the notch: the drop state from the app (360 × 120)
    this.shape.addEventListener('dragenter', e => { e.preventDefault(); this.setState('drop'); });
    this.shape.addEventListener('dragover', e => e.preventDefault());
    this.shape.addEventListener('dragleave', e => { if (!this.shape.contains(e.relatedTarget)) this.setState('idle'); });
    this.shape.addEventListener('drop', e => {
      e.preventDefault(); const f = e.dataTransfer.files[0];
      document.dispatchEvent(new CustomEvent('shelf-add', { detail: { name: f ? f.name : 'File' } }));
      this.toast('checkmark', `${f ? f.name : 'File'} is on the shelf`);
    });
    addEventListener('resize', () => this.applyShape(true));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.state === 'open') this.close(); });
    this.frame = this.frame.bind(this);
  }

  shapeFor(state) {
    const u = this.u(), s = 2 * u * (innerWidth <= 760 ? 0.9 : 1);
    if (state === 'open') return { w: 440 * s, h: this.content.scrollHeight, r: 14 * s };
    if (state === 'toast') return { w: 280 * s, h: 34 * s, r: 14 * s };
    if (state === 'drop') return { w: 360 * s, h: 120 * s, r: 14 * s };
    // closed: the bar in the design (700 × 45), a touch taller while recording or showing lyrics
    const line = this.closedLineText();
    return { w: (line === 'lyrics' ? 940 : line ? 760 : 700) * u, h: (line ? 54 : 45) * u, r: 10 * u };
  }

  applyShape(jump) {
    const t = this.shapeFor(this.state);
    if (jump) { this.w.jump(t.w); this.h.jump(t.h); this.r.jump(t.r); this.paint(); return; }
    this.w.set(t.w); this.h.set(t.h); this.r.set(t.r);
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame); }
  }
  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const a = this.w.step(dt), b = this.h.step(dt), c = this.r.step(dt);
    this.paint();
    if (a || b || c) requestAnimationFrame(this.frame); else this.running = false;
  }
  paint() {
    const st = this.shape.style;
    st.width = this.w.value + 'px'; st.height = Math.max(0, this.h.value) + 'px';
    st.borderRadius = `0 0 ${this.r.value}px ${this.r.value}px`;
  }

  setState(s) {
    if (this.state === s) return;
    const was = this.state; this.state = s;
    this.root.classList.toggle('open', s === 'open');
    // Fade.cs: show = 180 ms after a 20 ms beat, content drifts down 6 px; hide = quick 90 ms
    const c = this.content;
    if (s === 'open') {
      c.style.pointerEvents = 'auto';
      c.animate([{ opacity: 0, transform: `translateY(${-6 * this.u() * 2}px)` }, { opacity: 1, transform: 'none' }], { duration: Spring.calm ? 140 : 280, delay: 20, easing: 'cubic-bezier(.33,1,.68,1)', fill: 'both' });
      document.getElementById('liveHint')?.style.setProperty('opacity', '0');
    } else if (was === 'open') {
      c.style.pointerEvents = 'none';
      c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'ease-in-out', fill: 'both' });
    }
    const toastEl = this.$('.i-toast');
    toastEl.animate([{ opacity: s === 'toast' ? 0 : +getComputedStyle(toastEl).opacity }, { opacity: s === 'toast' ? 1 : 0 }], { duration: s === 'toast' ? 180 : 90, delay: s === 'toast' ? 60 : 0, fill: 'both' });
    if (s === 'drop') { toastEl.innerHTML = `${icon('arrow_download')}Drop to keep on shelf`; toastEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: 40, fill: 'both' }); }
    this.renderClosedLine();
    this.applyShape(false);
  }
  open() { this.setState('open'); }
  close() { this.closePanel(); this.setState('idle'); }

  toast(ic, text) {
    if (this.mode !== 'live') { this.flash(text); return; }
    const t = this.$('.i-toast'); t.innerHTML = `${icon(ic)}<span>${text}</span>`;
    const back = this.state === 'open' && this.shape.matches(':hover') ? 'open' : 'idle';
    this.setState('toast');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => this.setState(back), 1800);
  }
  flash(text) { // hero island: show the message where the artist line is, briefly
    const a = this.$('.i-artist'); const old = a.textContent; a.textContent = text; clearTimeout(this.fT); this.fT = setTimeout(() => { a.textContent = this._started ? this.mp.state.artist : old; }, 1800);
  }
  flashHint(text) { const h = document.getElementById('liveHint'); if (!h) return; h.textContent = text; h.style.opacity = 1; clearTimeout(this.hT); this.hT = setTimeout(() => { h.style.opacity = 0; }, 1400); }

  closedLineText() {
    if (this.recStart) return 'rec';
    if (this.lyrics && this.mp.state.playing) return 'lyrics';
    return '';
  }
  renderClosedLine() {
    const el = this.$('.i-closed-line'); if (!el) return;
    const kind = this.state === 'idle' ? this.closedLineText() : '';
    if (kind === 'rec') { const s = fmt((Date.now() - this.recStart) / 1000); const html = `<span class="rdot"></span><span>Recording ${s}</span>`; if (el.innerHTML !== html) el.innerHTML = html; }
    else if (kind === 'lyrics') this.renderLyricLine(el);
    el.style.opacity = kind ? 1 : 0;
    if (this._kind !== kind) { this._kind = kind; if (this.state === 'idle') this.applyShape(false); }
  }

  // Lyrics on the closed bar (LyricsBar.cs): the current line, its words lighting up one by one (estimated timing).
  renderLyricLine(el) {
    const m = this.mp.state, line = currentLine(m);
    if (!line) {
      const t = m.lyrics ? '♪' : `♪ ${m.title} · ${m.artist}`;
      if (this._lyr !== t) { this._lyr = t; el.innerHTML = ''; const sp = document.createElement('span'); sp.className = 'lyr-quiet'; sp.textContent = t; el.append(sp); }
      return;
    }
    if (this._lyr !== line.index) {
      this._lyr = line.index; el.innerHTML = '';
      const wrap = document.createElement('span'); wrap.className = 'lyr';
      line.text.split(/\s+/).forEach(w => { const sp = document.createElement('span'); sp.textContent = w + ' '; wrap.append(sp); });
      el.append(wrap);
      wrap.animate([{ opacity: 0, transform: 'translateY(40%)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 260, easing: 'cubic-bezier(.33,1,.68,1)' });
    }
    const words = el.querySelectorAll('.lyr span'); const lit = Math.ceil(line.p * words.length);
    words.forEach((w, i) => w.classList.toggle('lit', i < lit));
  }

  relayout() { if (this.mode === 'live' && this.state === 'open') this.applyShape(false); }

  // ---------- tools ----------
  openPanel(name) {
    this.root.classList.add('panel-open');
    this.$$('.i-panel').forEach(p => p.classList.toggle('show', p.dataset.panel === name));
    this.panel = name; this.relayout();
    const p = this.$(`[data-panel="${name}"]`);
    p.querySelector('[data-close]').onclick = () => this.closePanel();
    if (name === 'note') { const ta = p.querySelector('textarea'); ta.value = localStorage.getItem('bn-note') || ''; ta.oninput = () => localStorage.setItem('bn-note', ta.value); setTimeout(() => ta.focus(), 50); }
    if (name === 'clip') this.fillClips(p.querySelector('.p-clips'));
    if (name === 'timer') this.setupTimer(p);
    if (name === 'focus') this.setupFocus(p);
    if (name === 'all') p.querySelectorAll('[data-all]').forEach(b => b.onclick = () => {
      const map = { 'Clipboard': 'clip', 'Note': 'note', 'Timer': 'timer', 'Record': 'rec', 'Phone drop': 'phone', 'Copy text': 'ocr' };
      if (map[b.dataset.all]) this.tool(map[b.dataset.all]);
      else this.toast('grid_dots', `${b.dataset.all} opens here in the app`);
    });
  }
  closePanel() { if (!this.panel) return; this.root.classList.remove('panel-open'); this.$$('.i-panel').forEach(p => p.classList.remove('show')); this.panel = null; this.relayout(); }

  tool(id) {
    if (id === 'close') { this.mode === 'live' ? this.close() : this.closePanel(); return; }
    if (['note', 'timer', 'clip', 'all', 'phone'].includes(id)) { this.panel === id ? this.closePanel() : this.openPanel(id); return; }
    if (id === 'rec') { this.toggleRec(); return; }
    if (id === 'ocr') { this.toast('text_font_size', 'Ctrl+Alt+T: drag over any text on screen'); return; }
    if (id === 'settings') { this.toast('settings', 'Settings open in their own window'); return; }
    if (id === 'screens') { this.toast('desktop', 'Pick which screen the notch sits on'); return; }
  }

  fillClips(box) {
    const items = (window.BN_CLIPS || []).slice(0, 4);
    box.innerHTML = items.map(c => `<div class="p-clip-row"><span class="k">${c.badge ? c.badge : icon(c.ic)}</span><div style="min-width:0"><div class="tx">${c.text}</div><div class="mt">${c.meta}</div></div></div>`).join('');
    box.querySelectorAll('.p-clip-row').forEach((row, i) => row.onclick = () => { navigator.clipboard?.writeText(items[i].text).catch(() => {}); this.toast('copy', 'Copied'); });
  }

  setupTimer(p) {
    const t = p.querySelector('.p-timer-t');
    p.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { p.querySelectorAll('[data-min]').forEach(x => x.classList.remove('lit')); b.classList.add('lit'); Island.timerLen = +b.dataset.min * 60; if (!Island.timerEnd) t.textContent = fmt(Island.timerLen); });
    const start = p.querySelector('[data-start]');
    start.textContent = Island.timerEnd ? 'Stop' : 'Start';
    start.onclick = () => {
      if (Island.timerEnd) { Island.timerEnd = 0; start.textContent = 'Start'; t.textContent = fmt(Island.timerLen || 300); }
      else { Island.timerEnd = Date.now() + (Island.timerLen || 300) * 1000; start.textContent = 'Stop'; }
      for (const i of islands) i.renderChips();
    };
  }
  toggleFocus() {
    if (this.qs.focus) { Island.focusEnd = 0; this.setQuick('focus', false); this.closePanel(); this.renderChips(); this.flashHint('Focus ended'); return; }
    if (this.mode === 'live') this.openPanel('focus'); else { this.setQuick('focus', true); Island.focusEnd = Date.now() + 25 * 60000; }
  }
  setupFocus(p) {
    let len = 25;
    p.querySelectorAll('[data-fmin]').forEach(b => b.onclick = () => { p.querySelectorAll('[data-fmin]').forEach(x => x.classList.remove('lit')); b.classList.add('lit'); len = +b.dataset.fmin; p.querySelector('.p-timer-t').textContent = `${len}:00`; });
    p.querySelector('[data-fstart]').onclick = () => { Island.focusEnd = Date.now() + len * 60000; this.setQuick('focus', true); this.closePanel(); for (const i of islands) i.renderChips(); };
  }
  toggleRec() {
    if (this.recStart) { this.recStart = 0; clearInterval(this.recT); this.renderChips(); this.toast('checkmark', 'Video saved (not really, this is a website)'); return; }
    this.recStart = Date.now(); this.renderChips();
    this.recT = setInterval(() => { this.renderChips(); this.renderClosedLine(); }, 1000);
    if (this.mode === 'live') setTimeout(() => { if (!this.shape.matches(':hover')) this.close(); }, 600);
  }
  renderChips() {
    const tc = this.$('[data-chip="timer"]');
    const end = Island.timerEnd || Island.focusEnd;
    if (end && end > Date.now()) { tc.classList.add('show'); tc.querySelector('span').textContent = fmt((end - Date.now()) / 1000); }
    else { tc.classList.remove('show'); if (Island.timerEnd && Island.timerEnd <= Date.now()) { Island.timerEnd = 0; this.toast('timer', 'Time is up'); } }
    const rc = this.$('[data-chip="rec"]');
    rc.classList.toggle('show', !!this.recStart);
    if (this.recStart) rc.querySelector('span').textContent = fmt((Date.now() - this.recStart) / 1000);
    this.$('[data-tool="rec"]').classList.toggle('rec', !!this.recStart);
  }

  userTouched() { this.root.dispatchEvent(new Event('island-touch')); }
}
Island.timerLen = 300;
setInterval(() => { for (const i of islands) i.renderChips(); }, 1000);
