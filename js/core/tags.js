// Tags: a project can have several (Salesforce, Python, Claude…). They replace the old single category for
// grouping, filter the Dashboard and Roadmaps, and travel with shared projects / roadmaps by name.
(function (TI) {
  const U = TI.util;
  const { state, actions } = TI.store;

  // Starter tags. Stable ids, so two devices setting up at the same time create the same tags.
  const DEFAULTS = [
    ['Salesforce', '#1B96FF', 'cloud'], ['Siebel', '#E0663A', 'dns'], ['Pega', '#2E8BC0', 'account_tree'],
    ['Python', '#E5B93A', 'code'], ['ML', '#8B5CF6', 'psychology'], ['Generative AI', '#EC4899', 'auto_awesome'],
    ['Agentic AI', '#14B8A6', 'smart_toy'], ['Claude', '#D97757', 'forum'], ['Prerequisites', '#64748B', 'lan'],
    ['Exam', '#405FFF', 'school'], ['Programming', '#EA4457', 'terminal'], ['Medical', '#BF36F9', 'stethoscope'],
  ];
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const CAT_TAG = { exam: 'tg-exam', programming: 'tg-programming', medical: 'tg-medical' };

  const all = () => state.tags.slice().sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name));
  const byId = (id) => state.tags.find((t) => t.id === id);
  const byName = (name) => state.tags.find((t) => t.name.trim().toLowerCase() === String(name || '').trim().toLowerCase());
  const ofProject = (p) => (Array.isArray(p && p.tags) ? p.tags : []).map(byId).filter(Boolean);
  const ofRoadmap = (r) => (Array.isArray(r && r.tags) ? r.tags : []).map(byId).filter(Boolean);

  // First run: create the starter tags; give every project without tags the tag of its old category
  let ensuring = false;
  function ensure() {
    if (ensuring || !state.ready) return; ensuring = true;
    try {
      if (!state.tags.length && !state.settings.tagsSeeded) {
        actions.addItems('tags', DEFAULTS.map(([name, color, icon], i) => ({ id: 'tg-' + slug(name), name, color, icon, order: i + 1 })));
        actions.updateSettings({ tagsSeeded: true });
      }
      const fix = state.projects.filter((p) => !Array.isArray(p.tags));
      fix.forEach((p) => { const t = CAT_TAG[p.category]; p.tags = t && byId(t) ? [t] : []; });
      if (fix.length) TI.api.updateMany('projects', fix.map((p) => ({ id: p.id, tags: p.tags }))).catch(() => {});
    } finally { ensuring = false; }
  }

  function create(name, color) {
    const n = String(name || '').trim(); if (!n) return null;
    const ex = byName(n); if (ex) return ex;
    const used = new Set(state.tags.map((t) => t.color));
    const c = color || TI.config.palette.find((x) => !used.has(x)) || TI.config.palette[state.tags.length % TI.config.palette.length];
    return actions.addItems('tags', [{ id: 'tg-' + slug(n) + '-' + U.uid('').slice(-4), name: n, color: c, icon: 'sell', order: state.tags.length + 1 }])[0];
  }
  // names → ids, creating missing tags (imports)
  const idsFromNames = (names) => (names || []).map((n) => (byName(n) || create(n) || {}).id).filter(Boolean);

  function remove(id) {
    const ps = state.projects.filter((p) => (p.tags || []).includes(id));
    ps.forEach((p) => { p.tags = p.tags.filter((x) => x !== id); });
    if (ps.length) TI.api.updateMany('projects', ps.map((p) => ({ id: p.id, tags: p.tags }))).catch(() => {});
    const rs = state.roadmaps.filter((r) => (r.tags || []).includes(id));
    if (rs.length) actions.patchMany('roadmaps', rs.map((r) => ({ id: r.id, tags: r.tags.filter((x) => x !== id) })));
    actions.removeItems('tags', [id]);
  }

  const chip = (t, extra = '') => `<span class="tag-chip ${extra}" style="--t:${t.color}">${t.icon ? U.icon(t.icon, 'xs') : ''}${U.esc(t.name)}</span>`;
  const chips = (list, max = 3) => list.slice(0, max).map((t) => chip(t)).join('') + (list.length > max ? `<span class="tag-chip more">+${list.length - max}</span>` : '');

  // Multi-select picker for forms. Returns { html, mount(rootEl) → getSelected() }
  function picker(selected = []) {
    let sel = new Set(selected);
    const html = () => `<div class="tag-pick">${all().map((t) => `<button type="button" class="tag-opt ${sel.has(t.id) ? 'on' : ''}" data-tag="${t.id}" style="--t:${t.color}">${t.icon ? U.icon(t.icon, 'xs') : ''}${U.esc(t.name)}${sel.has(t.id) ? U.icon('check', 'xs') : ''}</button>`).join('')}
      <span class="tag-new"><input class="input sm" placeholder="New tag" maxlength="30" /><button type="button" class="btn sm ghost" data-tagadd>${U.icon('add')}</button></span></div>`;
    return {
      html: `<div class="tag-pick-wrap">${html()}</div>`,
      mount(root) {
        const wrap = root.querySelector('.tag-pick-wrap'); const repaint = () => { wrap.innerHTML = html(); };
        const add = () => { const inp = wrap.querySelector('.tag-new input'); const t = create(inp.value); if (t) { sel.add(t.id); repaint(); } };
        wrap.addEventListener('click', (e) => {
          const b = e.target.closest('[data-tag]'); if (b) { const id = b.dataset.tag; if (sel.has(id)) sel.delete(id); else sel.add(id); repaint(); return; }
          if (e.target.closest('[data-tagadd]')) add();
        });
        wrap.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.tag-new input')) { e.preventDefault(); add(); } });
        return () => [...sel].filter(byId);
      },
    };
  }

  // Settings › Tags manager
  function manage() {
    const row = (t) => `<div class="tag-row" data-id="${t.id}"><span class="tag-swatch" style="--t:${t.color}">${U.icon(t.icon || 'sell', 'sm')}</span>
      <input class="input" value="${U.esc(t.name)}" data-tname="${t.id}" maxlength="30" />
      <span class="small muted">${U.plural(state.projects.filter((p) => (p.tags || []).includes(t.id)).length, 'project')}</span>
      <button class="icon-btn sm" data-act="color" data-id="${t.id}" aria-label="Colour">${U.icon('palette')}</button>
      <button class="icon-btn sm" data-act="del" data-id="${t.id}" aria-label="Delete">${U.icon('delete')}</button></div>`;
    TI.ui.openSheet({
      title: 'Tags', size: 'lg',
      html: `<p class="small muted" style="margin-top:0">Tags group projects on the Dashboard and in Roadmaps. A project can have several. Rename by typing.</p>
        <div id="tag-rows">${all().map(row).join('')}</div>
        <div class="row" style="gap:8px;margin-top:12px"><input class="input" id="tag-new" placeholder="New tag, e.g. Java" maxlength="30" /><button class="btn" data-act="add">${U.icon('add')}Add</button></div>`,
      footer: '<button class="btn primary" data-close>Done</button>',
      onMount(a) {
        const $ = (q) => a.el.querySelector(q); const repaint = () => { $('#tag-rows').innerHTML = all().map(row).join(''); };
        a.el.addEventListener('change', (e) => { const id = e.target.dataset.tname; if (!id) return; const v = e.target.value.trim(); const dup = byName(v); if (!v || (dup && dup.id !== id)) { e.target.value = byId(id).name; TI.ui.toast(v ? 'That tag already exists' : 'A tag needs a name', { icon: 'info' }); return; } actions.patchItem('tags', id, { name: v }); });
        TI.forms.onAct(a, {
          add() { const t = create($('#tag-new').value); if (t) { $('#tag-new').value = ''; repaint(); } },
          color(el) { const t = byId(el.dataset.id); const pal = TI.config.palette; const next = pal[(pal.indexOf(t.color) + 1) % pal.length]; actions.patchItem('tags', t.id, { color: next }); repaint(); },
          async del(el) { const t = byId(el.dataset.id); if (await TI.ui.confirmDialog(`Delete the tag “${t.name}”?`, 'Projects and roadmaps keep everything else; only the tag is removed from them.', 'Delete')) { remove(t.id); repaint(); } },
        });
        a.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'tag-new') { e.preventDefault(); const t = create(e.target.value); if (t) { e.target.value = ''; repaint(); } } });
      },
    });
  }

  TI.tags = { DEFAULTS, ensure, all, byId, byName, ofProject, ofRoadmap, create, idsFromNames, remove, chip, chips, picker, manage };
})(window.TI);
