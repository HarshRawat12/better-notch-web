// Log in: email -> 6-digit code -> account. Talks to the Better Notch licence server (CONTRACT.md).
// Only public values are here: the function URL and the publishable key. No secret ever goes in this file.
//
// MODE
//   'off'  the page is finished but sign-in is not switched on yet (shows a notice)
//   'app'  uses the app's own actions as they are: this browser counts as one of the account's 2 PCs
//   'web'  same actions with client:"web": needs the small server change (no PC slot, no trial from the website)
const MODE = 'app';

const URL_ = 'https://uomthwdlsxqrqstexnvr.supabase.co/functions/v1/licence';
const KEY = 'sb_publishable_Po-viCMifoudKP6VwGmhEA_eC9wQsVh';
const APP_VERSION = 'web-1';

const $ = s => document.querySelector(s);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

// A stable id for this browser (64 lowercase hex, the format the server expects for a device).
function deviceId() {
  let d = store.get('bn-web-device');
  if (!/^[0-9a-f]{64}$/.test(d || '')) { const b = new Uint8Array(32); crypto.getRandomValues(b); d = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); store.set('bn-web-device', d); }
  return d;
}

async function call(action, extra = {}) {
  const body = { action, device: deviceId(), app_version: APP_VERSION, ...extra };
  if (MODE === 'web') body.client = 'web';
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify(body), signal: ctl.signal });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.message || 'Something went wrong. Please try again.'), { code: data.error, data });
    return data;
  } catch (e) {
    if (e.name === 'AbortError' || e instanceof TypeError) throw Object.assign(new Error('Can’t reach the server right now. Check your connection and try again.'), { code: 'offline' });
    throw e;
  } finally { clearTimeout(t); }
}

/* ---------- steps ---------- */
const steps = { email: $('#stepEmail'), code: $('#stepCode'), acct: $('#stepAcct') };
function show(name) { for (const [k, el] of Object.entries(steps)) el.hidden = k !== name; }
const say = (el, text, ok = false) => { el.textContent = text || ''; el.classList.toggle('ok', ok); };

let email = '', resendTimer = 0, pendingRelease = null;

// 6 code boxes: typing moves on, backspace moves back, pasting fills all.
const row = $('#codeRow');
row.innerHTML = Array.from({ length: 6 }, (_, i) => `<input inputmode="numeric" autocomplete="${i ? 'off' : 'one-time-code'}" maxlength="1" aria-label="Digit ${i + 1}">`).join('');
const boxes = [...row.querySelectorAll('input')];
const code = () => boxes.map(b => b.value).join('');
const syncBtn = () => { $('#verifyBtn').disabled = !/^\d{6}$/.test(code()); };
boxes.forEach((b, i) => {
  b.addEventListener('input', () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && boxes[i + 1]) boxes[i + 1].focus(); syncBtn(); });
  b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); });
  b.addEventListener('paste', e => { const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!d) return; e.preventDefault(); boxes.forEach((x, k) => x.value = d[k] || ''); boxes[Math.min(d.length, 5)].focus(); syncBtn(); });
});

function startResend(sec) {
  clearInterval(resendTimer); let left = sec; const btn = $('#resendBtn'), lab = $('#resendIn');
  btn.disabled = true; lab.textContent = `in ${left}s`;
  resendTimer = setInterval(() => { left--; if (left <= 0) { clearInterval(resendTimer); btn.disabled = false; lab.textContent = ''; } else lab.textContent = `in ${left}s`; }, 1000);
}

steps.email.addEventListener('submit', async e => {
  e.preventDefault();
  email = $('#email').value.trim();
  if (MODE === 'off') { say($('#msg1'), ''); return; }
  const btn = $('#sendBtn'); btn.disabled = true; say($('#msg1'), 'Sending…', true);
  try {
    const r = await call('send_code', { email });
    $('#sentTo').textContent = email; show('code'); boxes.forEach(b => b.value = ''); boxes[0].focus(); syncBtn();
    startResend(r.resend_after || 60); say($('#msg1'), '');
  } catch (err) { say($('#msg1'), err.message); }
  finally { btn.disabled = false; }
});
$('#resendBtn').addEventListener('click', async () => {
  try { const r = await call('send_code', { email }); startResend(r.resend_after || 60); say($('#msg2'), 'New code sent.', true); }
  catch (err) { say($('#msg2'), err.message); }
});
$('#backBtn').addEventListener('click', () => { show('email'); $('#email').focus(); });

steps.code.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#verifyBtn'); btn.disabled = true; say($('#msg2'), 'Checking…', true);
  try {
    const state = await call('verify_code', { email, code: code(), device_name: 'Web browser', ...(pendingRelease ? { release: pendingRelease } : {}) });
    pendingRelease = null; signedIn(state);
    if (state.plan !== 'signed_out') { const next = new URLSearchParams(location.search).get('next'); location.href = next === 'download' ? 'index.html?download=1' : 'index.html'; }
  } catch (err) {
    if (err.code === 'device_limit') { pickRelease(err.data); return; }
    say($('#msg2'), err.message + (err.data?.attempts_left != null ? ` (${err.data.attempts_left} tries left)` : ''));
  } finally { syncBtn(); }
});

// Account already has 2 PCs: pick one to sign out, then the same code signs this one in.
function pickRelease(data) {
  say($('#msg2'), 'This account is on too many PCs. Pick one to sign out:');
  const list = document.createElement('ul'); list.className = 'pcs';
  (data.devices || []).forEach(d => {
    const li = document.createElement('li'); li.innerHTML = '<div><span></span><small></small></div><button type="button">Sign out</button>';
    li.querySelector('span').textContent = d.name || 'PC'; li.querySelector('small').textContent = `Last seen ${new Date(d.last_seen).toLocaleDateString()}`;
    li.querySelector('button').onclick = () => { pendingRelease = d.id; list.remove(); steps.code.requestSubmit(); };
    list.append(li);
  });
  $('#msg2').after(list);
}

/* ---------- account ---------- */
const PLAN = { free: 'Free', pro: 'Pro', trial: 'Free', expired: 'Free', revoked: 'Blocked', signed_out: 'Signed out' };
function signedIn(state) {
  store.set('bn-web-token', state.token); store.set('bn-web-email', state.email || null);
  if (state.plan === 'signed_out') { show('email'); return; }
  $('#acctEmail').textContent = state.email || '';
  $('#acctPlan').textContent = PLAN[state.plan] || state.plan;
  const until = state.until && state.until < 4102444800 ? new Date(state.until * 1000) : null;
  const f = state.features || { base: state.plan !== 'revoked', ai: state.plan === 'pro' };
  $('#acctUntil').textContent = `Base app ${f.base ? 'on' : 'off'} · AI ${f.ai ? 'on' : 'coming soon'}` + (state.plan === 'pro' && until ? ` · until ${until.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : '');
  show('acct');
}
$('#signOutBtn').addEventListener('click', async () => {
  try { await call('sign_out', { token: store.get('bn-web-token') }); } catch {}
  store.set('bn-web-token', null); store.set('bn-web-email', null); show('email');
  location.href = 'index.html';
});

/* ---------- start ---------- */
if (MODE === 'off') {
  const n = $('#notice'); n.hidden = false;
  n.textContent = 'Website sign-in opens soon. For now, sign in from the Better Notch app on your PC.';
  $('#sendBtn').disabled = true;
} else if (store.get('bn-web-token')) {
  call('check').then(signedIn).catch(() => {});
}

/* ---------- Continue with Google (through Firebase; the licence server checks Google's proof) ---------- */
// Full-page redirect instead of a popup, so popup blockers can't stop it. Firebase's sign-in pages are served
// from this site (/__/auth, see vercel.json), which keeps the redirect working in browsers that block third-party storage.
const FB = { apiKey: 'AIzaSyAhqVfNRHxz8Ivmd0UhGH-zSwbLx8iR9YE', authDomain: location.hostname === 'better-notch.vercel.app' ? 'better-notch.vercel.app' : 'better-notch-3e3c2.firebaseapp.com', projectId: 'better-notch-3e3c2', appId: '1:1027222767969:web:906a2785895a61a7d11d20' };
const V = '11.0.2';
const fbReady = Promise.all([
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
]).then(([{ initializeApp }, A]) => ({ A, auth: A.getAuth(initializeApp(FB)) }));
const googleFail = err => say($('#msg1'), 'Google sign-in didn’t work. Try again or use an email code.' + (err && err.code ? ` (${err.code})` : ''));

// Coming back from Google: finish signing in.
if (sessionStorage.getItem('bn-google') === '1') {
  say($('#msg1'), 'Signing you in…', true);
  fbReady.then(async fb => {
    const res = await fb.A.getRedirectResult(fb.auth);
    sessionStorage.removeItem('bn-google');
    const next = sessionStorage.getItem('bn-next'); sessionStorage.removeItem('bn-next');
    if (!res || !res.user) { say($('#msg1'), ''); return; }
    const idToken = await res.user.getIdToken();
    await fb.A.signOut(fb.auth).catch(() => {});
    const state = await call('google_login', { id_token: idToken, device_name: 'Web browser' });
    signedIn(state);
    if (state.plan !== 'signed_out') location.href = next === 'download' ? 'index.html?download=1' : 'index.html';
  }).catch(err => { sessionStorage.removeItem('bn-google'); err && err.message && !/^Firebase/.test(err.message) && !err.code?.startsWith?.('auth/') ? say($('#msg1'), err.message) : googleFail(err); });
}

$('#googleBtn').addEventListener('click', async () => {
  const btn = $('#googleBtn'); btn.disabled = true; say($('#msg1'), 'Opening Google…', true);
  try {
    const fb = await fbReady;
    sessionStorage.setItem('bn-google', '1');
    sessionStorage.setItem('bn-next', new URLSearchParams(location.search).get('next') || '');
    await fb.A.signInWithRedirect(fb.auth, new fb.A.GoogleAuthProvider());
  } catch (err) { sessionStorage.removeItem('bn-google'); googleFail(err); btn.disabled = false; }
});
