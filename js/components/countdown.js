// Countdown to a date (default: LWD, last working day). Shown in the Dashboard and project view headers.
// settings.countdown = { on, label, end: 'YYYY-MM-DDTHH:MM' (device time), start: 'YYYY-MM-DD' (notice period started) }
// One 1-second ticker updates every [data-cd] element in place – no re-render.
(function (TI) {
  const U = TI.util;
  const DEF = { on: true, label: 'LWD', end: '2027-02-26T12:00', start: '2026-11-28' };
  const st = () => TI.store.state;
  const cfg = () => ({ ...DEF, ...(st().settings.countdown || {}) });
  const endAt = (c = cfg()) => new Date(c.end).getTime();
  const startAt = (c = cfg()) => (c.start ? U.parseDay(c.start) : Date.now());
  const pad = (n) => String(n).padStart(2, '0');

  function parts(ms) {
    let s = Math.max(0, Math.floor(ms / 1000));
    const W = Math.floor(s / 604800); s %= 604800; const D = Math.floor(s / 86400); s %= 86400;
    const H = Math.floor(s / 3600); s %= 3600; return { W, D, H, M: Math.floor(s / 60), S: s % 60 };
  }
  // blue > 8 weeks · amber 4–8 · red < 4 · green when reached
  const level = (ms) => (ms <= 0 ? 'done' : ms > 8 * 6048e5 ? 'calm' : ms > 4 * 6048e5 ? 'warn' : 'hot');
  const endLabel = (c = cfg()) => new Date(c.end).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const passed = (c = cfg()) => { const a = startAt(c); const b = endAt(c); return b > a ? Math.min(1, Math.max(0, (Date.now() - a) / (b - a))) : 0; };
  const UNITS = [['W', 'wks'], ['D', 'days'], ['H', 'hrs'], ['M', 'min'], ['S', 'sec']];

  function html(kind = 'full') {
    const c = cfg(); if (!c.on || !c.end || isNaN(endAt(c))) return '';
    const label = U.esc(c.label || 'LWD');
    if (kind === 'compact') {
      return `<button class="cd-chip" data-cd="compact" data-act="cd-open" title="${label}: ${U.esc(endLabel(c))}" aria-label="Countdown to ${label}">${U.icon('hourglass_top')}<span class="cd-short tabular">–</span><span class="cd-lbl">to ${label}</span></button>`;
    }
    return `<button class="cd-full" data-cd="full" data-act="cd-open" title="${label}: ${U.esc(endLabel(c))}" aria-label="Countdown to ${label}">
      <span class="cd-ic">${U.icon('hourglass_top')}</span>
      <span class="cd-tx"><b>${label}</b><span>${U.esc(new Date(c.end).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</span><i class="cd-bar"><i></i></i></span>
      <span class="cd-seg">${UNITS.map(([k, l]) => `<span class="cd-u"><b data-u="${k}" class="tabular">–</b><i>${l}</i></span>`).join('')}</span>
    </button>`;
  }

  function paint() {
    const els = document.querySelectorAll('[data-cd]'); if (!els.length) return;
    const c = cfg(); const ms = endAt(c) - Date.now(); const p = parts(ms); const lv = level(ms); const pct = Math.round(passed(c) * 1000) / 10;
    const short = ms <= 0 ? 'Reached' : `${p.W}w ${p.D}d ${pad(p.H)}:${pad(p.M)}:${pad(p.S)}`;
    els.forEach((el) => {
      if (el.dataset.lv !== lv) { el.dataset.lv = lv; }
      const set = (node, v) => { if (node && node.textContent !== String(v)) node.textContent = v; };
      if (el.dataset.cd === 'compact') { set(el.querySelector('.cd-short'), short); return; }
      UNITS.forEach(([k]) => set(el.querySelector(`[data-u="${k}"]`), k === 'W' || k === 'D' ? p[k] : pad(p[k])));
      const bar = el.querySelector('.cd-bar > i'); if (bar) bar.style.width = pct + '%';
    });
  }
  let timer = null;
  function start() { if (timer) return; paint(); timer = setInterval(paint, 1000); }

  // ---------- details ----------
  function daysBetween(fromMs, toMs) {
    let work = 0; let weekend = 0; const d = new Date(fromMs); d.setHours(0, 0, 0, 0); const end = new Date(toMs);
    while (d <= end) { const g = d.getDay(); if (g === 0 || g === 6) weekend++; else work++; d.setDate(d.getDate() + 1); }
    return { work, weekend };
  }
  function facts() {
    const s = st(); const c = cfg(); const now = Date.now(); const end = endAt(c); const ms = end - now;
    const dd = ms > 0 ? daysBetween(now, end) : { work: 0, weekend: 0 };
    const since = startAt(c);
    const studied = U.sum(s.sessions.filter((x) => x.start >= since), (x) => x.duration || 0);
    // topics across all open projects
    let leaves = 0; let learnt = 0;
    s.projects.filter((p) => !p.archived).forEach((p) => { const q = TI.stats.projectProgress(s, p.id); leaves += q.leaves; learnt += q.started; });
    const left = Math.max(0, leaves - learnt);
    const daysLeft = Math.max(0, ms / 864e5);
    const perDay = daysLeft >= 1 ? left / daysLeft : left;
    const totalTime = U.sum(s.sessions, (x) => x.duration || 0);
    const pace = learnt >= 3 && totalTime > 0 ? totalTime / learnt : null; // seconds per topic learnt
    return { c, ms, p: parts(ms), dd, studied, left, leaves, learnt, perDay, pace, daysLeft: Math.floor(daysLeft) };
  }
  function details() {
    const f = facts(); const lv = level(f.ms);
    const row = (k, v, sub = '') => `<div class="cd-row"><span>${k}${sub ? `<small>${sub}</small>` : ''}</span><b class="tabular">${v}</b></div>`;
    const perDayTxt = f.left ? `${f.perDay >= 10 ? Math.round(f.perDay) : f.perDay.toFixed(1)} topics` : '–';
    TI.ui.dialog({
      title: `${U.esc(f.c.label || 'LWD')} · ${U.esc(endLabel(f.c))}`,
      html: `<div class="cd-detail" data-lv="${lv}">
          <p class="cd-big">${f.ms <= 0 ? 'The day is here.' : `<b>${f.p.W} weeks ${f.p.D} days</b> ${pad(f.p.H)}h ${pad(f.p.M)}m left`}</p>
          <div class="cd-bar lg"><i style="width:${Math.round(passed() * 100)}%"></i></div>
          <div class="small muted" style="margin:4px 0 10px">${Math.round(passed() * 100)}% of the notice period gone${f.c.start ? ` (started ${U.fmtDay(f.c.start)})` : ''}</div>
          ${row('Days left', f.daysLeft)}
          ${row('Working days left', f.dd.work, 'Mon–Fri')}
          ${row('Weekend days left', f.dd.weekend, 'your full study days')}
          ${row('Studied since the notice period started', U.fmtDur(f.studied, { noDays: true }) || '0m')}
          ${row('Topics left to learn', `${f.left} of ${f.leaves}`, 'all open projects')}
          ${row('Needed per day', perDayTxt, f.pace && f.left ? `≈ ${U.fmtDur(Math.round(f.perDay * f.pace), { noDays: true })} a day at your pace` : 'to learn every topic by then')}
        </div>`,
      buttons: [{ label: 'Edit', kind: 'ghost', value: () => 'edit' }, { label: 'Close', kind: 'primary', primary: true, value: () => null }],
    }).then((v) => { if (v === 'edit') editSheet(); });
  }

  function editSheet() {
    const c = cfg();
    TI.ui.openSheet({
      title: 'Countdown',
      html: `<div class="field"><label>Label</label><input class="input" id="cd-label" maxlength="24" value="${U.esc(c.label)}" placeholder="LWD" /></div>
        <div class="field"><label>Counts down to</label><input class="input" type="datetime-local" id="cd-end" value="${U.esc(c.end)}" /></div>
        <div class="field"><label>Started on <span class="faint">(fills the progress bar)</span></label><input class="input" type="date" id="cd-start" value="${U.esc(c.start || '')}" /></div>
        <label class="check-row small"><input type="checkbox" id="cd-on" ${c.on ? 'checked' : ''} /> Show the countdown on the Dashboard and project view</label>`,
      footer: '<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="save">Save</button>',
      onMount(a) {
        const $ = (q) => a.el.querySelector(q);
        TI.forms.onAct(a, {
          save() {
            const end = $('#cd-end').value; if (!end) { $('#cd-end').focus(); return; }
            TI.store.actions.updateSettings({ countdown: { on: $('#cd-on').checked, label: $('#cd-label').value.trim() || 'LWD', end, start: $('#cd-start').value || null } });
            a.close(); TI.ui.toast('Countdown saved', { icon: 'hourglass_top' });
          },
        });
      },
    });
  }
  function settingsRow() {
    const c = cfg();
    return `<div class="set-row click" data-act="cd-edit">${U.icon('hourglass_top')}<div class="txt"><div class="ttl">Countdown</div><div class="sub">${c.on ? `${U.esc(c.label)} · ${U.esc(endLabel(c))}` : 'Hidden'}</div></div>${U.icon('chevron_right')}</div>`;
  }

  const handlers = { 'cd-open': () => details(), 'cd-edit': () => editSheet() };
  TI.countdown = { cfg, html, start, paint, details, editSheet, settingsRow, handlers, facts, parts, level };
})(window.TI);
