// Console view shell: dark top bar (search, LWD, timer, notifications, view switch, settings),
// grouped side menu and breadcrumbs. Only used when TI.uiview.active().
(function (TI) {
  const U = TI.util;
  const { state, sel, actions } = TI.store;

  // ---------- counts ----------
  function dueTotals() {
    let topics = 0; let cards = 0;
    state.subjects.forEach((s) => { const p = sel.project(s.projectId); if (!p || p.archived) return; topics += TI.stats.dueTopics(state, s.id).length; cards += TI.stats.dueCards(state, s.id).length; });
    return { topics, cards, all: topics + cards };
  }

  // ---------- top bar ----------
  function top() {
    const d = dueTotals(); const theme = TI.theme.current();
    return `<a class="ct-brand" href="#/" data-act="nav" data-to="/" aria-label="Tracker dashboard"><img src="assets/logo-console.svg" width="26" height="26" alt="" /><span>Tracker</span></a>
      <div class="ct-search" role="search">
        ${U.icon('search')}
        <input id="ct-q" type="search" autocomplete="off" spellcheck="false" placeholder="Search projects, subjects and topics" aria-label="Search" aria-controls="ct-results" />
        <kbd>Alt+S</kbd>
        <div id="ct-results" class="ct-results" role="listbox" hidden></div>
      </div>
      <span class="grow"></span>
      ${TI.sidebar.miniTimer()}
      ${TI.countdown.html('compact')}
      ${TI.sync.indicator(true)}
      <button class="ct-icon" data-act="nav" data-to="/schedule" title="${d.all ? `${U.plural(d.topics, 'topic')} and ${U.plural(d.cards, 'card')} due` : 'Nothing due'}" aria-label="Due now: ${d.all}">${U.icon('notifications')}${d.all ? `<span class="ct-dot">${d.all > 99 ? '99+' : d.all}</span>` : ''}</button>
      <span class="ct-sep" aria-hidden="true"></span>
      <button class="ct-switch" data-act="ui-classic" title="Switch to the classic Tracker look">${U.icon('view_sidebar')}Classic view</button>
      ${TI.vault && TI.vault.enabled() ? `<button class="ct-icon" data-act="lock-now" title="Lock Tracker now" aria-label="Lock Tracker now">${U.icon('lock')}</button>` : ''}
      <button class="ct-icon" data-act="theme-toggle" title="${theme === 'dark' ? 'Light mode' : 'Dark mode'}" aria-label="${theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}">${U.icon(theme === 'dark' ? 'light_mode' : 'dark_mode')}</button>
      <button class="ct-icon" data-act="nav" data-to="/settings" title="Settings" aria-label="Settings">${U.icon('settings')}</button>`;
  }

  // ---------- side menu ----------
  function nav(route) {
    const p = sel.activeProject();
    const subjects = p ? sel.subjects(p.id) : [];
    const cardsDue = p ? U.sum(subjects, (s) => TI.stats.dueCards(state, s.id).length) : 0;
    const blocksLeft = sel.blocksOn(U.today()).filter((b) => !(b.doneDates || []).includes(U.today())).length;
    const r = route.name;
    const on = (names) => (names.includes(r) ? 'on' : '');
    const link = (to, label, names, badge = '') => `<a class="cn-link ${on(names)}" href="#${to}" data-act="nav" data-to="${to}">${label}${badge ? `<span class="cn-badge">${badge}</span>` : ''}</a>`;
    const grp = (t) => `<div class="cn-group">${t}</div>`;
    const subjOn = (id) => r === 'subject' && route.params[0] === id;
    return `<div class="cn-head">${p ? `<button class="cn-project" data-act="project-menu" aria-haspopup="menu" style="--c:${p.color}"><span class="cn-pdot"></span><span class="grow ellipsis">${U.esc(p.name)}</span>${U.icon('unfold_more')}</button>` : '<button class="cn-project" data-act="add-project">' + U.icon('add') + '<span class="grow">Add exam / project</span></button>'}</div>
      <nav class="cn-nav" aria-label="Main">
        ${link('/', 'Dashboard', ['home'])}
        ${link('/roadmaps', 'Roadmaps', ['roadmaps', 'roadmap'])}
        ${link('/projects', 'Projects', ['projects'])}
        ${link('/project', 'Project view', ['project'])}
        ${grp('Study')}
        ${link('/focus', 'Focus timer', ['focus', 'clock'])}
        ${link('/schedule', 'Schedule', ['schedule'], blocksLeft || '')}
        ${link('/cards', 'Flashcards', ['cards', 'study'], cardsDue || '')}
        ${link('/notes', 'Notes', ['notes'])}
        ${grp('Progress')}
        ${link('/insights', 'Insights', ['insights'])}
        ${link('/share', 'Share progress', ['share', 'share-template'])}
        ${p ? `${grp(`Subjects <button class="cn-add" data-act="new-subject" title="Add subject" aria-label="Add subject">${U.icon('add')}</button>`)}
          ${subjects.map((s) => `<a class="cn-link cn-subj ${subjOn(s.id) ? 'on' : ''}" href="#/subject/${s.id}" data-act="nav" data-to="/subject/${s.id}" style="--c:${s.color}"><span class="cn-sdot"></span><span class="grow ellipsis">${U.esc(s.name)}</span><span class="cn-pct">${U.pctInt(TI.stats.subjectRatio(state, s.id))}</span></a>`).join('') || '<div class="cn-empty">No subjects yet</div>'}` : ''}
        ${grp('More')}
        ${link('/settings', 'Settings', ['settings'])}
        ${sel.isPro() ? '' : link('/pro', 'Go Pro', ['pro'])}
        <a class="cn-link" href="https://pranikasharma.com" target="_blank" rel="noopener">Motivation ${U.icon('open_in_new', 'xs')}</a>
      </nav>`;
  }

  // ---------- breadcrumbs ----------
  const TITLES = { home: 'Dashboard', roadmaps: 'Roadmaps', projects: 'Projects', focus: 'Focus timer', clock: 'Focus timer', schedule: 'Schedule', cards: 'Flashcards', study: 'Flashcards', notes: 'Notes', insights: 'Insights', share: 'Share progress', 'share-template': 'Share template', settings: 'Settings', pro: 'Pro', import: 'Import', templates: 'Add project' };
  function crumbs(route) {
    const out = [['Tracker', '/']];
    const p = sel.activeProject();
    const projectTrail = (proj) => { if (proj) out.push(['Projects', '/projects'], [proj.name, '/project']); };
    const nodeTrail = (nodeId) => {
      const n = sel.node(nodeId); if (!n) return; const s = sel.subject(n.subjectId);
      projectTrail(s ? sel.project(s.projectId) : null);
      if (s) out.push([s.name, '/subject/' + s.id]);
      TI.stats.pathOf(state, n.id).forEach((x) => out.push([x.title, null]));
    };
    const r = route.name;
    if (r === 'home') out.push(['Dashboard', null]); else if (r === 'project') projectTrail(p);
    else if (r === 'subject') { const s = sel.subject(route.params[0]); projectTrail(s ? sel.project(s.projectId) : p); if (s) out.push([s.name, null]); }
    else if (r === 'quiz' || r === 'interview') { nodeTrail(route.params[0]); out.push([r === 'quiz' ? 'Quiz' : 'Mock interview', null]); }
    else if (r === 'roadmap') { const rm = TI.roadmap.get(route.params[0]); out.push(['Roadmaps', '/roadmaps']); if (rm) out.push([rm.name, null]); }
    else if ((r === 'cards' || r === 'study' || r === 'notes') && route.params[0]) { const s = sel.subject(route.params[0]); out.push([TITLES[r], '/' + (r === 'study' ? 'cards' : r)]); if (s) out.push([s.name, null]); }
    else if (TITLES[r]) out.push([TITLES[r], null]);
    const last = out.length - 1;
    return `<nav aria-label="Breadcrumbs"><ol>${out.map(([t, to], i) => `<li>${i < last && to ? `<a href="#${to}" data-act="nav" data-to="${to}">${U.esc(t)}</a>` : `<span ${i === last ? 'aria-current="page"' : ''}>${U.esc(t)}</span>`}</li>`).join('')}</ol></nav>`;
  }

  // ---------- search ----------
  function search(q) {
    q = q.trim().toLowerCase(); if (q.length < 2) return [];
    const hit = (t) => t && t.toLowerCase().includes(q);
    const res = [];
    sel.projects(true).forEach((p) => { if (hit(p.name)) res.push({ kind: 'Project', icon: 'folder', title: p.name, sub: TI.tags.ofProject(p).map((t) => t.name).join(', '), go: () => { actions.setActiveProject(p.id); TI.router.go('/project'); } }); });
    state.roadmaps.forEach((r) => { if (hit(r.name)) res.push({ kind: 'Roadmap', icon: 'route', title: r.name, sub: '', go: () => TI.router.go('/roadmap/' + r.id) }); });
    state.subjects.forEach((s) => { const p = sel.project(s.projectId); if (p && hit(s.name)) res.push({ kind: 'Subject', icon: 'menu_book', title: s.name, sub: p.name, go: () => { actions.setActiveProject(p.id); TI.router.go('/subject/' + s.id); } }); });
    for (const n of state.nodes) {
      if (res.length > 40) break;
      if (!hit(n.title)) continue;
      const s = sel.subject(n.subjectId); const p = s && sel.project(s.projectId); if (!p) continue;
      res.push({ kind: 'Topic', icon: 'description', title: n.title, sub: `${p.name} › ${s.name}`, go: () => { actions.setActiveProject(p.id); TI.router.go('/subject/' + s.id); } });
    }
    (state.sources || []).forEach((x) => { if (res.length < 40 && (hit(x.name) || hit(x.url))) { const p = sel.project(x.projectId); res.push({ kind: 'Source', icon: 'link', title: x.name || x.url, sub: p ? p.name : '', go: () => window.open(x.url, '_blank', 'noopener') }); } });
    return res.slice(0, 10);
  }
  let results = []; let cursor = 0;
  function paintResults(box, q) {
    if (!q || q.trim().length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    results = search(q); cursor = 0;
    box.hidden = false;
    box.innerHTML = results.length ? results.map((r, i) => `<button class="ct-res ${i === cursor ? 'on' : ''}" role="option" data-i="${i}">${U.icon(r.icon)}<span class="grow ellipsis"><b>${U.esc(r.title)}</b>${r.sub ? `<small>${U.esc(r.sub)}</small>` : ''}</span><em>${r.kind}</em></button>`).join('')
      : `<div class="ct-none">No matches for “${U.esc(q.trim())}”</div>`;
  }
  function bindSearch(root) {
    const inp = root.querySelector('#ct-q'); const box = root.querySelector('#ct-results'); if (!inp) return;
    const pick = (i) => { const r = results[i]; if (!r) return; inp.value = ''; box.hidden = true; inp.blur(); r.go(); };
    inp.addEventListener('input', () => paintResults(box, inp.value));
    inp.addEventListener('focus', () => { if (inp.value) paintResults(box, inp.value); });
    inp.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 150));
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { inp.value = ''; box.hidden = true; inp.blur(); return; }
      if (!results.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length; box.querySelectorAll('.ct-res').forEach((b, i) => b.classList.toggle('on', i === cursor)); }
      if (e.key === 'Enter') { e.preventDefault(); pick(cursor); }
    });
    box.addEventListener('mousedown', (e) => { const b = e.target.closest('.ct-res'); if (b) { e.preventDefault(); pick(+b.dataset.i); } });
  }
  document.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS') && TI.uiview.active()) {
      const inp = document.getElementById('ct-q'); if (inp) { e.preventDefault(); inp.focus(); inp.select(); }
    }
  });

  // ---------- paint (called by main.js on every render) ----------
  function paint(route, $top, $crumb) {
    if (!TI.uiview.active()) { if ($top.innerHTML) $top.innerHTML = ''; if ($crumb.innerHTML) $crumb.innerHTML = ''; return; }
    const ae = document.activeElement;
    if (!(ae && ae.id === 'ct-q')) { $top.innerHTML = top(); bindSearch($top); } // keep typing undisturbed
    $crumb.innerHTML = crumbs(route);
  }

  TI.console = { paint, nav, crumbs, top, dueTotals, search };
})(window.TI);
