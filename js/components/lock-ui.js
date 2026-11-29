// Settings › Lock & passphrase: turn on, change, turn off, auto-lock, vault.json upload help.
(function (TI) {
  const U = TI.util;
  const V = () => TI.vault;

  function rows() {
    if (!V().hasCrypto()) return `<div class="set-row">${U.icon('lock')}<div class="txt"><div class="ttl">Lock with a passphrase</div><div class="sub">Needs the site to be opened over https (e.g. GitHub Pages).</div></div></div>`;
    if (!V().enabled()) {
      return `<div class="set-row">${U.icon('lock')}<div class="txt"><div class="ttl">Lock with a passphrase</div><div class="sub">Open TrackIt on any device with just a passphrase – no URL, key or token to paste – and lock it automatically when you step away.</div></div><button class="btn sm primary" data-act="lock-on">Turn on</button></div>`;
    }
    const o = V().opts();
    return `<div class="set-row">${U.icon('lock', 'fill')}<div class="txt"><div class="ttl">Locked with a passphrase</div><div class="sub">${o.autoLock ? `Locks after ${o.autoLock} minutes without activity (not while the focus timer runs)` : 'Locks only when you press Lock'}</div></div><button class="btn sm" data-act="lock-now">${U.icon('lock')}Lock now</button></div>
      ${V().outdated() ? `<div class="set-row warn">${U.icon('warning')}<div class="txt"><div class="ttl">Your connection changed</div><div class="sub">Update the vault so other devices get the new key or token.</div></div><button class="btn sm primary" data-act="lock-reseal">Update</button></div>` : ''}
      <div class="set-row" id="lock-site">${U.icon('hourglass_top')}<div class="txt"><div class="ttl">vault.json on your site</div><div class="sub">Checking…</div></div></div>
      <div class="set-row">${U.icon('timer')}<div class="txt"><div class="ttl">Auto-lock</div></div>${TI.ui.seg([{ id: '0', label: 'Off' }, { id: '15', label: '15 min' }, { id: '30', label: '30 min' }, { id: '60', label: '1 hour' }], String(o.autoLock), 'lock-auto', 'alt')}</div>
      <div class="set-row">${U.icon('delete_sweep')}<div class="txt"><div class="ttl">Clear study data from this device when it locks</div><div class="sub">For shared or office computers. Unlocking downloads it again from your sheet (needs internet).</div></div><label class="switch"><input type="checkbox" data-change="lock-clear" ${o.clearOnLock ? 'checked' : ''} /><span></span></label></div>
      <div class="set-row click" data-act="lock-change">${U.icon('password')}<div class="txt"><div class="ttl">Change passphrase</div></div>${U.icon('chevron_right')}</div>
      <div class="set-row click" data-act="lock-off">${U.icon('lock_open')}<div class="txt"><div class="ttl">Turn the lock off</div><div class="sub">On this device</div></div>${U.icon('chevron_right')}</div>`;
  }
  async function paintSite(root) {
    const el = root.querySelector('#lock-site'); if (!el || !V().enabled()) return;
    const st = await V().siteStatus(); if (!el.isConnected) return;
    const M = {
      same: ['check_circle', 'Up to date', 'Other devices open with your current passphrase.', ''],
      older: ['upload_file', 'Needs updating', 'The copy on your site is older. Download the new vault.json and upload it to your repo.', 'primary'],
      missing: ['upload_file', 'Not uploaded yet', 'Download vault.json and upload it next to index.html in your site repo. Until then, use the setup link or connection code on other devices.', 'primary'],
      newer: ['info', 'Newer on your site', 'Another device saved a newer vault. It will be used the next time TrackIt locks.', ''],
      unknown: ['cloud_off', "Couldn't check", 'You seem to be offline.', ''],
    }[st];
    el.innerHTML = `${U.icon(M[0], st === 'same' ? 'fill' : '')}<div class="txt"><div class="ttl">vault.json on your site · ${M[1]}</div><div class="sub">${M[2]}</div></div><div class="row" style="gap:6px"><button class="btn sm ghost" data-act="lock-howto">How?</button><button class="btn sm ${M[3]}" data-act="lock-download">${U.icon('download')}Download</button></div>`;
    el.classList.toggle('ok', st === 'same');
  }

  function uploadHelp() {
    const repo = V().repoUrl();
    TI.ui.dialog({
      title: 'Upload vault.json to your site',
      html: `<ol class="steps small">
        <li>Download <b>vault.json</b> (the button in Settings).</li>
        <li>Open your site's repository${repo ? `: <a href="${repo}" target="_blank" rel="noopener">${U.esc(repo.replace('https://github.com/', ''))}</a>` : ' on GitHub (the one with index.html)'}.</li>
        <li><b>Add file › Upload files</b>, drop vault.json in the top folder (next to index.html) – it replaces the old one – and <b>Commit changes</b>.</li>
        <li>GitHub Pages updates in about a minute. Then any device opens TrackIt with your passphrase.</li></ol>
        <p class="small muted">The file is encrypted – without the passphrase it's useless, so it's fine on a public site. That's also why the passphrase must be hard to guess. Upload it again whenever TrackIt says it changed (new passphrase, new GitHub token, new secret key).</p>`,
      buttons: [{ label: 'Close', kind: 'ghost', value: () => null }, { label: 'Download vault.json', kind: 'primary', primary: true, value: () => { V().download(); return null; } }],
    });
  }

  function turnOnSheet(change = false) {
    let auto = String(V().opts().autoLock); let clear = V().opts().clearOnLock;
    TI.ui.openSheet({
      title: change ? 'Change passphrase' : 'Lock TrackIt with a passphrase',
      html: `${change ? `<div class="field"><label>Current passphrase</label><input class="input" id="vp-old" type="password" autocomplete="current-password" spellcheck="false" /></div>` : `<p class="small muted" style="margin:0 0 14px">Your connection – ${TI.api.mode() === 'sheets' ? 'Google Sheet URL and key' : 'no Google Sheet yet'}${TI.github.configured() ? ' and GitHub token' : ''} – is encrypted with this passphrase. Use a short sentence only you know. <b>It can't be recovered</b>, but if you forget it you can reconnect with your sheet's URL and key and choose a new one.</p>`}
        ${V().passFields()}
        ${change ? '' : `<div class="field"><label>Auto-lock</label><div id="vp-auto">${TI.ui.seg([{ id: '0', label: 'Off' }, { id: '15', label: '15 min' }, { id: '30', label: '30 min' }, { id: '60', label: '1 hour' }], auto, 'auto')}</div></div>
        <label class="check-row small"><input type="checkbox" id="vp-clear" ${clear ? 'checked' : ''} /> Clear study data from this device when it locks</label>`}
        <div class="lock-err" id="vp-err" role="alert"></div>`,
      footer: `<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="save">${U.icon('lock')}${change ? 'Change passphrase' : 'Turn on lock'}</button>`,
      onMount(a) {
        const $ = (q) => a.el.querySelector(q);
        V().bindPass(a.el);
        TI.forms.onAct(a, {
          auto(el) { auto = el.dataset.v; $('#vp-auto').innerHTML = TI.ui.seg([{ id: '0', label: 'Off' }, { id: '15', label: '15 min' }, { id: '30', label: '30 min' }, { id: '60', label: '1 hour' }], auto, 'auto'); },
          async save(btn) {
            const err = $('#vp-err'); err.textContent = '';
            const r = V().readPass(a.el); if (r.error) { err.textContent = r.error; return; }
            btn.disabled = true; const label = btn.innerHTML; btn.innerHTML = `${U.icon('hourglass_top')}Encrypting…`;
            try {
              if (change && !(await V().check($('#vp-old').value))) { err.textContent = 'The current passphrase is wrong'; btn.disabled = false; btn.innerHTML = label; return; }
              await V().create(r.pass, change ? {} : { autoLock: +auto, clearOnLock: $('#vp-clear').checked });
            } catch (e) { err.textContent = e.message; btn.disabled = false; btn.innerHTML = label; return; }
            a.close(); TI.store.bump();
            uploadHelp();
            TI.ui.toast(change ? 'Passphrase changed' : 'Lock is on', { icon: 'lock' });
          },
        });
      },
    });
  }

  async function askPass(title, okLabel, kind = 'primary') {
    return TI.ui.dialog({
      title,
      html: `<div class="field"><input class="input" id="ap-pass" type="password" autocomplete="current-password" placeholder="Passphrase" spellcheck="false" /></div>`,
      buttons: [{ label: 'Cancel', kind: 'ghost', value: () => null }, { label: okLabel, kind, primary: true, value: (el) => el.querySelector('#ap-pass').value }],
      onMount: (el) => setTimeout(() => { const i = el.querySelector('#ap-pass'); if (i) i.focus(); }, 50),
    });
  }

  const handlers = {
    'lock-on': () => turnOnSheet(false),
    'lock-change': () => turnOnSheet(true),
    'lock-now': () => V().lock(),
    'lock-download': () => V().download(),
    'lock-howto': () => uploadHelp(),
    'lock-auto': (el) => { V().setOpts({ autoLock: +el.dataset.v }); TI.store.bump(); },
    async 'lock-reseal'() {
      if (await V().reseal()) { TI.store.bump(); uploadHelp(); return; }
      const p = await askPass('Enter your passphrase to update the vault', 'Update'); if (p == null) return;
      if (!(await V().reseal(p))) return TI.ui.toast('Wrong passphrase', { icon: 'error' });
      TI.store.bump(); uploadHelp();
    },
    async 'lock-off'() {
      const p = await askPass('Turn the lock off on this device?', 'Turn off', 'danger'); if (p == null) return;
      if (!(await V().turnOff(p))) return TI.ui.toast('Wrong passphrase', { icon: 'error' });
      TI.store.bump();
      TI.ui.toast('Lock turned off here. If vault.json is on your site, delete it there too, or other devices still ask for the passphrase.', { icon: 'lock_open', duration: 7000 });
    },
  };

  TI.lockui = { rows, paintSite, handlers, uploadHelp };
})(window.TI);
