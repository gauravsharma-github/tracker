// Passphrase lock ("vault").
//
// Your connection secrets – the Apps Script URL + secret key and the GitHub token – are encrypted with a
// passphrase (PBKDF2-SHA256, 600k rounds → AES-256-GCM) into a small vault. The vault can sit in public:
// upload it as vault.json next to index.html, or share it as a setup link / connection code (TRACKIT2:…).
// Opening Tracker on any device then only needs the passphrase. The passphrase is never stored.
//
// While locked the secrets are removed from this browser (only the vault stays). After 30 minutes without
// activity (setting) the app locks again. Optionally the cached study data is cleared too.
// While unlocked, the derived key (non-extractable) is kept in IndexedDB so the vault can be re-sealed
// silently when your connection changes; it is deleted on lock.
(function (TI) {
  const S = TI.storage;
  const U = TI.util;
  const K = { vault: 'vault', opts: 'vault.opts', state: 'vault.state', active: 'vault.active', off: 'vault.off', sig: 'vault.sig' };
  const ITER = 600000; const AAD = 'trackit-vault-1'; const PREFIX = TI.config.storagePrefix;
  const te = new TextEncoder(); const td = new TextDecoder();
  const b64 = (buf) => { let s = ''; new Uint8Array(buf).forEach((b) => { s += String.fromCharCode(b); }); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
  const hasCrypto = () => !!(window.crypto && crypto.subtle);

  // ---------- crypto ----------
  async function derive(pass, salt, iter = ITER) {
    const base = await crypto.subtle.importKey('raw', te.encode(String(pass).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function sealWith(key, salt, iter, payload) {
    const iv = rand(12);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(AAD) }, key, te.encode(JSON.stringify(payload)));
    return { trackitVault: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), data: b64(ct), updatedAt: Date.now(), opts: opts() };
  }
  async function openWith(key, v) {
    try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv), additionalData: te.encode(AAD) }, key, unb64(v.data)); return JSON.parse(td.decode(pt)); } catch (e) { return null; }
  }
  const valid = (v) => !!(v && v.trackitVault === 1 && v.salt && v.iv && v.data && v.iter && v.updatedAt);

  // ---------- derived key kept while unlocked (IndexedDB; CryptoKeys can be stored but not exported) ----------
  function idb(mode, fn) {
    return new Promise((res, rej) => {
      let r; try { r = indexedDB.open('trackit-vault', 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => r.result.createObjectStore('k');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => { const db = r.result; const tx = db.transaction('k', mode); const q = fn(tx.objectStore('k')); tx.oncomplete = () => { res(q && q.result); db.close(); }; tx.onerror = () => { rej(tx.error); db.close(); }; };
    });
  }
  const keyPut = (o) => idb('readwrite', (s) => s.put(o, 'main')).catch(() => {});
  const keyGet = () => idb('readonly', (s) => s.get('main')).catch(() => null);
  const keyDel = () => idb('readwrite', (s) => s.delete('main')).catch(() => {});

  // ---------- state ----------
  const vault = () => { const v = S.get(K.vault); return valid(v) ? v : null; };
  const enabled = () => !!vault();
  const opts = () => ({ autoLock: 30, clearOnLock: false, ...((vault() || {}).opts || {}), ...(S.get(K.opts) || {}) });
  const setOpts = (patch) => S.set(K.opts, { ...(S.get(K.opts) || {}), ...patch });
  const isUnlocked = () => !!(S.get(K.state) || {}).unlocked;
  const touch = () => S.set(K.active, Date.now());
  const expired = () => { const m = opts().autoLock; return m > 0 && Date.now() - (S.get(K.active) || 0) > m * 60000; };

  // What the vault protects, from this browser's current settings
  function current() {
    const c = S.get('conn'); const g = S.get('gh');
    const gh = g && g.token ? { owner: g.owner, repo: g.repo, branch: g.branch || 'main', token: g.token } : null;
    return { v: 1, conn: c && c.token ? { url: c.url, token: c.token } : null, gh };
  }
  const sig = (p) => { const s = JSON.stringify([p.conn, p.gh]); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  // true when the connection changed after the vault was sealed (needs the passphrase to update)
  const outdated = () => enabled() && isUnlocked() && S.get(K.sig) !== sig(current());

  // Remove the secrets from this browser (the vault stays)
  function strip(reason = '') {
    const c = S.get('conn'); if (c && c.token) { delete c.token; S.set('conn', c); }
    const g = S.get('gh'); if (g && g.token) { delete g.token; S.set('gh', g); }
    S.set(K.state, { unlocked: false, at: Date.now(), reason });
  }
  // Put the secrets back from a decrypted vault
  function restore(p) {
    const c = S.get('conn');
    if (p.conn && p.conn.url) {
      if (c && c.url === p.conn.url) S.set('conn', { ...c, token: p.conn.token });
      else { if (c) TI.backends.sheets.reset(); S.set('conn', { url: p.conn.url, token: p.conn.token, connectedAt: Date.now() }); }
    }
    if (p.gh && p.gh.token) S.set('gh', { ...(S.get('gh') || {}), ...p.gh });
    S.set(K.state, { unlocked: true, at: Date.now() }); S.set(K.sig, sig(p)); touch();
  }

  // ---------- the vault file on your site ----------
  let siteCache = null; // { v, at }
  async function siteVault(force = false) {
    if (!force && siteCache && Date.now() - siteCache.at < 60000) return siteCache.v;
    if (location.protocol === 'file:') return null;
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 4000);
    try {
      const r = await fetch(`vault.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
      const v = r.ok ? await r.json().catch(() => null) : null;
      siteCache = { v: valid(v) ? v : null, at: Date.now() }; return siteCache.v;
    } catch (e) { return undefined; } finally { clearTimeout(t); } // undefined = couldn't check (offline)
  }
  // 'same' | 'older' (site has an older vault) | 'missing' | 'unknown' (offline)
  async function siteStatus() {
    const s = await siteVault(true); const v = vault();
    if (s === undefined) return 'unknown';
    if (!s) return 'missing';
    return v && s.data === v.data ? 'same' : s.updatedAt < (v ? v.updatedAt : 0) ? 'older' : 'newer';
  }
  // Use a vault from the site or a setup link if it's newer than ours (and newer than "lock turned off here")
  function adopt(v) {
    if (!valid(v)) return false;
    const cur = vault(); const off = S.get(K.off) || 0;
    if (v.updatedAt <= off) return false;
    if (cur && cur.updatedAt >= v.updatedAt) return false;
    S.set(K.vault, v); S.remove(K.off);
    if (cur && cur.salt !== v.salt) keyDel();
    return true;
  }
  function fileText() { return JSON.stringify(vault(), null, 1); }
  function download() { U.download('vault.json', fileText()); }
  function repoUrl() { const m = location.hostname.match(/^([\w-]+)\.github\.io$/i); if (!m) return null; const seg = location.pathname.split('/').filter(Boolean)[0]; return `https://github.com/${m[1]}/${seg && !/\.html?$/.test(seg) ? seg : m[1] + '.github.io'}`; }

  // ---------- actions ----------
  async function unlock(pass) {
    const v = vault(); if (!v) return true;
    const salt = unb64(v.salt); const key = await derive(pass, salt, v.iter);
    const p = await openWith(key, v); if (!p) return false;
    restore(p); keyPut({ key, salt: v.salt, iter: v.iter });
    return true;
  }
  async function create(pass, o = {}) {
    if (o.autoLock != null || o.clearOnLock != null) setOpts(o);
    const salt = rand(16); const key = await derive(pass, salt);
    const p = current(); const v = await sealWith(key, salt, ITER, p);
    S.set(K.vault, v); S.remove(K.off); S.set(K.state, { unlocked: true, at: Date.now() }); S.set(K.sig, sig(p)); touch();
    keyPut({ key, salt: v.salt, iter: ITER });
    watch(); changedFns.forEach((f) => f());
    return v;
  }
  async function check(pass) { const v = vault(); if (!v) return false; return !!(await openWith(await derive(pass, unb64(v.salt), v.iter), v)); }
  // Re-seal with the current connection, using the key kept since unlock (or a passphrase)
  async function reseal(pass) {
    const v = vault(); if (!v) return false;
    let key = null;
    if (pass) { key = await derive(pass, unb64(v.salt), v.iter); if (!(await openWith(key, v))) return false; keyPut({ key, salt: v.salt, iter: v.iter }); }
    else { const k = await keyGet(); if (k && k.salt === v.salt) key = k.key; }
    if (!key) return false;
    const p = current(); const nv = await sealWith(key, unb64(v.salt), v.iter, p);
    S.set(K.vault, nv); S.set(K.sig, sig(p)); changedFns.forEach((f) => f());
    return true;
  }
  async function turnOff(pass) {
    if (!(await check(pass))) return false;
    [K.vault, K.sig, K.state, K.opts].forEach((k) => S.remove(k)); S.set(K.off, Date.now()); keyDel(); unwatch();
    changedFns.forEach((f) => f());
    return true;
  }
  // Lock now: send unsynced changes if possible, drop the secrets (and the cached data if set), start over
  let locking = false;
  async function lock({ reload = true, reason = '' } = {}) {
    if (!enabled() || locking) return; locking = true;
    try {
      if (TI.api && TI.api.mode() === 'sheets') await Promise.race([TI.backends.sheets.flush().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    } catch (e) { /* keep going */ }
    if (TI.backends && TI.backends.sheets.freeze) TI.backends.sheets.freeze();
    if (opts().clearOnLock && S.get('conn')) clearData();
    strip(reason); await keyDel();
    if (reload) location.reload();
  }
  function clearData() { S.remove('sheets.cache'); }

  // ---------- auto-lock ----------
  let watching = false; let tick = null; let lastWrite = 0;
  const activity = () => { const n = Date.now(); if (n - lastWrite > 10000) { lastWrite = n; touch(); } };
  const busy = () => {
    try {
      if (TI.timer && TI.timer.isActive()) return true; // a focus session counts as studying
      if (document.visibilityState === 'visible' && document.activeElement && document.activeElement.tagName === 'IFRAME') return true; // reading a PDF
      if ([...document.querySelectorAll('audio,video')].some((m) => !m.paused)) return true;
    } catch (e) { /* ignore */ }
    return false;
  };
  function checkIdle() {
    if (!enabled() || !isUnlocked()) return;
    if (busy()) { activity(); return; }
    if (expired()) lock({ reason: 'idle' });
  }
  const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'mousemove'];
  function onStorage(e) { if (e.key === PREFIX + K.state && e.newValue && !JSON.parse(e.newValue).unlocked) location.reload(); }
  function watch() {
    if (watching || !enabled()) return; watching = true;
    EVENTS.forEach((ev) => window.addEventListener(ev, activity, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', checkIdle); window.addEventListener('focus', checkIdle);
    window.addEventListener('storage', onStorage);
    tick = setInterval(checkIdle, 15000);
  }
  function unwatch() {
    if (!watching) return; watching = false;
    EVENTS.forEach((ev) => window.removeEventListener(ev, activity, { capture: true }));
    document.removeEventListener('visibilitychange', checkIdle); window.removeEventListener('focus', checkIdle);
    window.removeEventListener('storage', onStorage); clearInterval(tick);
  }

  // When the connection changes (connect, new GitHub token…), re-seal silently if we can
  const changedFns = new Set();
  async function connectionChanged() {
    if (!outdated()) return;
    const ok = await reseal();
    if (ok && TI.ui) TI.ui.toast('Vault updated with your new connection – upload the new vault.json (Settings › Lock)', { icon: 'lock', duration: 6000, action: { label: 'Download', fn: download } });
    if (TI.store) TI.store.bump();
  }
  function hook(obj, name) { const f = obj[name]; obj[name] = function (...a) { const r = f.apply(this, a); Promise.resolve(r).then(() => connectionChanged()).catch(() => {}); return r; }; }
  if (TI.api) { hook(TI.api, 'connect'); hook(TI.api, 'disconnect'); }
  if (TI.github) { hook(TI.github, 'save'); hook(TI.github, 'clear'); }

  // ---------- passphrase rules ----------
  function strength(p) {
    p = String(p || '');
    if (p.length < 10) return { ok: false, score: 0, msg: `At least 10 characters (${p.length}/10)` };
    if (new Set(p.toLowerCase()).size < 5 || /(password|passw0rd|trackit|qwerty|123456|abcdef|letmein|iloveyou)/i.test(p)) return { ok: false, score: 0, msg: 'Too easy to guess' };
    const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^\w\s]/, /\s/].filter((r) => r.test(p)).length;
    const words = p.trim().split(/\s+/).length;
    const score = p.length >= 18 || (words >= 4 && p.length >= 16) ? 3 : (classes >= 3 || words >= 3 || p.length >= 14) ? 2 : 1;
    return { ok: score >= 2, score, msg: ['', 'Add a word or mix in numbers or symbols', 'Good', 'Strong'][score] };
  }

  // ---------- the lock screen ----------
  function passFields(idA = 'vp-a', idB = 'vp-b') {
    return `<div class="field"><label>New passphrase</label><div class="pw-wrap"><input class="input" id="${idA}" type="password" autocomplete="new-password" spellcheck="false" placeholder="e.g. a short sentence only you know" /><button type="button" class="icon-btn sm muted" data-pw="${idA}" aria-label="Show passphrase">${U.icon('visibility')}</button></div>
        <div class="pw-meter" id="${idA}-m"><i></i><span>At least 10 characters</span></div></div>
      <div class="field"><label>Type it again</label><input class="input" id="${idB}" type="password" autocomplete="new-password" spellcheck="false" /></div>`;
  }
  function bindPass(root, idA = 'vp-a') {
    const a = root.querySelector('#' + idA); const m = root.querySelector(`#${idA}-m`);
    const paint = () => { const s = strength(a.value); m.className = `pw-meter s${a.value ? s.score + (s.ok ? '' : ' bad') : ''}`; m.querySelector('span').textContent = a.value ? s.msg : 'At least 10 characters'; };
    a.addEventListener('input', paint);
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-pw]'); if (!b) return; const i = root.querySelector('#' + b.dataset.pw); i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = U.icon(i.type === 'password' ? 'visibility' : 'visibility_off'); });
  }
  function readPass(root, idA = 'vp-a', idB = 'vp-b') {
    const a = root.querySelector('#' + idA).value; const b = root.querySelector('#' + idB).value; const s = strength(a);
    if (!s.ok) return { error: s.msg === 'Good' ? '' : `Passphrase: ${s.msg}` };
    if (a !== b) return { error: 'The two passphrases are different' };
    return { pass: a };
  }

  function showLock(reason) {
    return new Promise((resolve) => {
      const el = document.createElement('div'); el.className = 'lock-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Tracker is locked');
      document.body.appendChild(el); document.body.classList.add('is-locked');
      let fails = +(sessionStorage.getItem('ti.vfails') || 0); let waitUntil = +(sessionStorage.getItem('ti.vwait') || 0);
      const card = (inner) => `<div class="lock-card">${TI.ui.logo(44)}${inner}</div>`;
      function viewUnlock(msg) {
        el.innerHTML = card(`<h1>Tracker is locked</h1>
          <p class="muted">${reason === 'idle' ? `Locked after ${opts().autoLock} minutes without activity. ` : ''}Enter your passphrase to open your study data.</p>
          <form id="vl-form" autocomplete="off"><input type="text" name="username" value="Tracker" autocomplete="username" hidden />
            <div class="pw-wrap"><input class="input lg" id="vl-pass" type="password" autocomplete="current-password" spellcheck="false" placeholder="Passphrase" aria-label="Passphrase" /><button type="button" class="icon-btn sm muted" data-pw="vl-pass" aria-label="Show passphrase">${U.icon('visibility')}</button></div>
            <div class="lock-err" id="vl-err" role="alert">${msg ? U.esc(msg) : ''}</div>
            <button class="btn primary lg block" id="vl-go" type="submit">${U.icon('lock_open')}Unlock</button></form>
          <button class="link-btn small" data-v="forgot">Forgot your passphrase?</button>`);
        const f = el.querySelector('#vl-form'); const inp = el.querySelector('#vl-pass'); const go = el.querySelector('#vl-go'); const err = el.querySelector('#vl-err');
        setTimeout(() => inp.focus(), 50);
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const left = Math.ceil((waitUntil - Date.now()) / 1000);
          if (left > 0) { err.textContent = `Too many tries – wait ${left} s`; return; }
          if (!inp.value) { inp.focus(); return; }
          go.disabled = true; go.innerHTML = `${U.icon('hourglass_top')}Unlocking…`; err.textContent = '';
          let ok = false; try { ok = await unlock(inp.value); } catch (ex) { err.textContent = hasCrypto() ? ex.message : 'This browser cannot decrypt here – open the site over https.'; }
          if (ok) { sessionStorage.removeItem('ti.vfails'); sessionStorage.removeItem('ti.vwait'); done(); return; }
          fails += 1; sessionStorage.setItem('ti.vfails', fails);
          if (fails >= 5) { waitUntil = Date.now() + 30000 * Math.pow(2, Math.min(fails - 5, 5)); sessionStorage.setItem('ti.vwait', waitUntil); }
          go.disabled = false; go.innerHTML = `${U.icon('lock_open')}Unlock`;
          if (!err.textContent) err.textContent = fails >= 5 ? `Wrong passphrase. Wait ${Math.ceil((waitUntil - Date.now()) / 1000)} s before trying again.` : 'Wrong passphrase';
          inp.select(); el.querySelector('.lock-card').classList.remove('shake'); void el.offsetWidth; el.querySelector('.lock-card').classList.add('shake');
        });
        el.querySelector('[data-v="forgot"]').onclick = viewForgot;
        el.querySelector('[data-pw]').onclick = () => { inp.type = inp.type === 'password' ? 'text' : 'password'; el.querySelector('[data-pw]').innerHTML = U.icon(inp.type === 'password' ? 'visibility' : 'visibility_off'); };
      }
      function viewForgot() {
        const c = S.get('conn') || {};
        el.innerHTML = card(`<h1>Forgot your passphrase?</h1>
          <p class="muted small">Nothing is lost. Reconnect with your sheet's details – in the sheet open <b>Tracker › Connection details</b> – then choose a new passphrase.</p>
          <div class="field"><label>Web app URL</label><input class="input" id="vf-url" value="${U.esc(c.url || '')}" placeholder="https://script.google.com/macros/s/…/exec" spellcheck="false" autocomplete="off" /></div>
          <div class="field"><label>Secret key</label><input class="input" id="vf-key" type="password" spellcheck="false" autocomplete="off" /></div>
          <div class="lock-err" id="vf-err" role="alert"></div>
          <div class="row" style="gap:8px"><button class="btn ghost grow" data-v="back">Back</button><button class="btn primary grow" id="vf-go">Reconnect</button></div>`);
        el.querySelector('[data-v="back"]').onclick = () => viewUnlock();
        el.querySelector('#vf-go').onclick = async () => {
          const url = el.querySelector('#vf-url').value.trim(); const token = el.querySelector('#vf-key').value.trim(); const err = el.querySelector('#vf-err'); const go = el.querySelector('#vf-go');
          go.disabled = true; go.textContent = 'Checking…'; err.textContent = '';
          try {
            await TI.api.testConnection(url, token);
            const cur = S.get('conn');
            if (cur && cur.url === url) S.set('conn', { ...cur, token }); else { TI.backends.sheets.reset(); S.set('conn', { url, token, connectedAt: Date.now() }); }
            S.set(K.state, { unlocked: true, at: Date.now() }); touch(); keyDel();
            sessionStorage.removeItem('ti.vfails'); sessionStorage.removeItem('ti.vwait');
            viewNew();
          } catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Reconnect'; }
        };
      }
      function viewNew() {
        el.innerHTML = card(`<h1>Choose a new passphrase</h1>
          <p class="muted small">Your sheet is connected. The new passphrase replaces the old one${S.get('gh') ? '; reconnect GitHub attachments afterwards in Settings' : ''}.</p>
          ${passFields()}
          <div class="lock-err" id="vn-err" role="alert"></div>
          <button class="btn primary lg block" id="vn-go">${U.icon('lock')}Save new passphrase</button>
          <button class="link-btn small" data-v="off">Turn the lock off on this device instead</button>`);
        bindPass(el);
        el.querySelector('#vn-go').onclick = async () => {
          const r = readPass(el); const err = el.querySelector('#vn-err');
          if (r.error) { err.textContent = r.error; return; }
          el.querySelector('#vn-go').disabled = true;
          await create(r.pass); done('new');
        };
        el.querySelector('[data-v="off"]').onclick = () => { [K.vault, K.sig, K.state].forEach((k) => S.remove(k)); S.set(K.off, Date.now()); done('off'); };
      }
      function done(how) { el.remove(); document.body.classList.remove('is-locked'); watch(); resolve(how || true); }
      viewUnlock();
    });
  }

  // Boot gate: resolves once Tracker may load (no lock, still unlocked, or unlocked now)
  async function gate() {
    const site = await siteVault();
    if (site) adopt(site);
    if (!enabled()) return true;
    if (isUnlocked() && !expired()) { touch(); watch(); return true; }
    const idle = isUnlocked() || (S.get(K.state) || {}).reason === 'idle';
    if (isUnlocked() && opts().clearOnLock && S.get('conn')) clearData();
    strip(idle ? 'idle' : ''); keyDel();
    const how = await showLock(idle ? 'idle' : '');
    if (how === 'new') setTimeout(() => TI.ui.toast('New passphrase saved – upload the new vault.json so other devices use it', { icon: 'lock', duration: 8000, action: { label: 'Download', fn: download } }), 800);
    return true;
  }

  // Connection codes / setup links carry the encrypted vault: TRACKIT2:<base64url JSON>
  const CODE2 = 'TRACKIT2:';
  const code = () => CODE2 + btoa(JSON.stringify(vault())).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function decode(s) {
    s = String(s || '').trim(); if (!s.startsWith(CODE2)) return null;
    try { const v = JSON.parse(atob(s.slice(CODE2.length).replace(/-/g, '+').replace(/_/g, '/'))); return valid(v) ? v : null; } catch (e) { return null; }
  }

  TI.vault = { enabled, isUnlocked, opts, setOpts, outdated, unlock, create, check, reseal, turnOff, lock, gate, adopt, siteStatus, siteVault, download, fileText, repoUrl, strength, passFields, bindPass, readPass, code, decode, onChange: (f) => changedFns.add(f), hasCrypto, ITER };
})(window.TI);
