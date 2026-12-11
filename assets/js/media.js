// The page's player. The big player card and the live notch share it; the hero panel has its own silent copy
// (createLocalMedia) so it never follows what the visitor plays below.
// Songs, art and lyrics are listed in assets/audio/playlist.js.

import { PLAYLIST } from '../audio/playlist.js';

const audio = document.getElementById('audio');
const listeners = new Set();
const FALLBACK_SECONDS = 166;

export const media = {
  index: 0, title: '', artist: '', art: '',
  started: false, playing: false, position: 0, duration: FALLBACK_SECONDS,
  volume: 0.72, muted: false, shuffle: false, repeat: false,
  level: 0,            // 0..1 loudness right now (drives the big wave)
  real: false,         // true once the current file has loaded
  lyrics: null,        // [{t, end, text}] when the song has synced lyrics
};

let simStart = 0, simFrom = 0, analyser = null, ctx = null, data = null, missing = false;

function emit() { for (const fn of listeners) fn(media); }
export function onMedia(fn) { listeners.add(fn); fn(media); return () => listeners.delete(fn); }

/* ---------- lyrics (.lrc) ---------- */
export function parseLrc(text) {
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if (!stamps.length) continue;
    const words = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) lines.push({ t: +s[1] * 60 + parseFloat(s[2].replace(':', '.')), text: words });
  }
  lines.sort((a, b) => a.t - b.t);
  lines.forEach((l, i) => { l.end = lines[i + 1] ? lines[i + 1].t : l.t + 5; });
  return lines.filter(l => l.text);
}
async function loadLyrics(track, index) {
  media.lyrics = null;
  let text = null;
  if (track.lrc) { try { const r = await fetch(track.lrc); if (r.ok) text = await r.text(); } catch {} }
  // Not bundled: ask LRCLIB, as the app does (works once the site is on a real host; the preview blocks it).
  if (!text && track.lookup !== false) {
    try {
      const q = new URLSearchParams({ q: track.lookup || `${track.title} ${track.artist}` });
      const r = await fetch(`https://lrclib.net/api/search?${q}`);
      if (r.ok) text = (await r.json()).find(x => x.syncedLyrics)?.syncedLyrics || null;
    } catch {}
  }
  if (media.index === index && text) { const off = +track.offset || 0; media.lyrics = parseLrc(text).map(l => ({ ...l, t: l.t + off, end: l.end + off })); emit(); }
}
/** The line playing now, and how far through it we are (0..1), for the word-by-word estimate. */
export function currentLine(m = media) {
  const L = m.lyrics; if (!L || !L.length) return null;
  let lo = 0, hi = L.length - 1, i = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (L[mid].t <= m.position + 0.15) { i = mid; lo = mid + 1; } else hi = mid - 1; }
  if (i < 0) return null;
  const l = L[i]; return { ...l, index: i, p: Math.min(1, (m.position - l.t) / Math.max(0.6, Math.min(l.end - l.t, 8) * 0.9)) };
}

/* ---------- tracks ---------- */
function load(index, autoplay) {
  const n = PLAYLIST.length; if (!n) return;
  media.index = ((index % n) + n) % n;
  const t = PLAYLIST[media.index];
  Object.assign(media, { title: t.title, artist: t.artist, art: t.art || '', position: 0, duration: t.duration || FALLBACK_SECONDS, real: false });
  missing = !t.src;
  if (t.src) { audio.src = t.src; audio.load(); } else audio.removeAttribute('src');
  loadLyrics(t, media.index);
  startSim();
  if (autoplay) play(); else emit();
}
export function next() {
  if (media.shuffle && PLAYLIST.length > 1) { let i; do { i = Math.floor(Math.random() * PLAYLIST.length); } while (i === media.index); load(i, media.playing || media.started); }
  else load(media.index + 1, media.playing || media.started);
}
export function prev() { if (media.position > 3) seek(0); else load(media.index - 1, media.playing || media.started); }

audio.volume = media.volume;
audio.addEventListener('loadedmetadata', () => { media.real = true; media.duration = audio.duration || FALLBACK_SECONDS; emit(); });
audio.addEventListener('error', () => { if (audio.getAttribute('src')) { missing = true; if (media.playing) startSim(); } });
audio.addEventListener('ended', () => { if (media.repeat) { audio.currentTime = 0; audio.play(); } else next(); });

function startSim() { simStart = performance.now(); simFrom = media.position; }

function ensureAnalyser() {
  if (analyser || missing) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaElementSource(audio);
    analyser = ctx.createAnalyser(); analyser.fftSize = 256;
    data = new Uint8Array(analyser.frequencyBinCount);
    src.connect(analyser); analyser.connect(ctx.destination);
  } catch { analyser = null; }
}

export function play() {
  media.started = true; media.playing = true; startSim();
  if (!missing) {
    ensureAnalyser(); ctx?.resume();
    audio.play().catch(() => { missing = true; startSim(); });
  }
  emit();
}
export function pause() { media.playing = false; if (!missing) audio.pause(); emit(); }
export function toggle() { media.playing ? pause() : play(); }
export function seek(frac) {
  media.position = Math.max(0, Math.min(1, frac)) * media.duration;
  if (!missing && media.real) audio.currentTime = media.position; startSim();
  emit();
}
export function restart() { seek(0); }
export function setVolume(v) {
  media.volume = Math.max(0, Math.min(1, v)); media.muted = media.volume === 0;
  audio.volume = media.volume; audio.muted = media.muted; emit();
}
export function setMuted(m) { media.muted = m; audio.muted = m; emit(); }
export function setShuffle(on) { media.shuffle = on; emit(); }
export function setRepeat(on) { media.repeat = on; emit(); }

// One clock for position and loudness. Runs only while something plays.
function tick(now) {
  if (media.playing) {
    if (!missing && media.real) media.position = audio.currentTime;
    else {
      media.position = simFrom + (now - simStart) / 1000;
      if (media.position >= media.duration) { if (media.repeat) { media.position = 0; startSim(); } else { next(); } }
    }
    let target;
    if (analyser && !missing && media.real) {
      analyser.getByteFrequencyData(data);
      let sum = 0; for (let i = 2; i < 40; i++) sum += data[i];
      target = Math.min(1, sum / (38 * 170));
    } else {
      const t = now / 1000; // a believable beat for the silent clock
      target = 0.55 + 0.25 * Math.max(0, Math.sin(t * 2 * Math.PI * 1.45)) ** 3 + 0.12 * Math.sin(t * 3.1);
    }
    if (media.muted) target *= 0.25;
    media.level += (target - media.level) * 0.18;
    emit();
  } else if (media.level > 0.001) {
    media.level *= 0.9; emit();
  }
  requestAnimationFrame(tick);
}
load(0, false);
requestAnimationFrame(tick);

export const shared = { state: media, onMedia, toggle, restart, seek, setVolume, setMuted, setShuffle, setRepeat, next, prev };

/** A silent player of its own, for the hero panel: same controls, no sound, never linked to the one above. */
export function createLocalMedia() {
  const m = { index: 0, title: '', artist: '', art: '', started: false, playing: false, position: 0, duration: FALLBACK_SECONDS, volume: 0.8, muted: false, shuffle: false, repeat: false, level: 0, lyrics: null };
  const subs = new Set(); let t0 = 0, from = 0, raf = 0;
  const out = () => subs.forEach(fn => fn(m));
  const setTrack = i => { const n = PLAYLIST.length; m.index = ((i % n) + n) % n; const t = PLAYLIST[m.index]; Object.assign(m, { title: t.title, artist: t.artist, art: t.art || '', duration: t.duration || FALLBACK_SECONDS, position: 0 }); t0 = performance.now(); from = 0; };
  const loop = now => { if (!m.playing) { raf = 0; return; } m.position = from + (now - t0) / 1000; if (m.position >= m.duration) setTrack(m.index + 1); out(); raf = requestAnimationFrame(loop); };
  const api = {
    state: m, onMedia: fn => { subs.add(fn); fn(m); },
    toggle() { if (!m.started) { m.started = true; setTrack(m.index); } m.playing = !m.playing; if (m.playing) { t0 = performance.now(); from = m.position; if (!raf) raf = requestAnimationFrame(loop); } out(); },
    restart() { m.position = 0; from = 0; t0 = performance.now(); out(); },
    seek(f) { m.position = f * m.duration; from = m.position; t0 = performance.now(); out(); },
    setVolume(v) { m.volume = Math.max(0, Math.min(1, v)); m.muted = m.volume === 0; out(); },
    setMuted(x) { m.muted = x; out(); },
    setShuffle(x) { m.shuffle = x; out(); }, setRepeat(x) { m.repeat = x; out(); },
    next() { m.started = true; setTrack(m.index + 1); out(); }, prev() { m.started = true; setTrack(m.index - 1); out(); },
  };
  setTrack(0);
  return api;
}

export const fmt = s => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
