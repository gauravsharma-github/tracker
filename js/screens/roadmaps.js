// Roadmaps: tiles (/roadmaps) and one roadmap's phases → steps → chapters (/roadmap/<id>).
// Steps in the same phase run in parallel. Order is guidance only – nothing is ever locked.
(function (TI) {
  TI.screens = TI.screens || {};
  const U = TI.util;
  const { state, sel, actions } = TI.store;
  const R = () => TI.roadmap;
  const STATUS = { planned: ['Planned', 'edit_note'], todo: ['Not started', 'radio_button_unchecked'], progress: ['In progress', 'timelapse'], done: ['Done', 'check_circle'] };
  const statusChip = (s) => `<span class="rm-status ${s}">${U.icon(STATUS[s][1], 'xs')}${STATUS[s][0]}</span>`;

  // ---------------- list ----------------
  function tile(r) {
    const f = R().info(r.id); const tags = TI.tags.ofRoadmap(r);
    const nowPh = f.phases.find((p) => p.phase === f.current);
    const planned = f.steps.filter((s) => s.status === 'planned').length;
    return `<div class="pj-tile rm-tile" style="--c:${r.color}" data-act="rm-open" data-id="${r.id}" tabindex="0" role="button" aria-label="Open roadmap ${U.esc(r.name)}">
      <div class="pj-top"><span class="pj-tags">${tags.length ? TI.tags.chips(tags, 2) : `<span class="pj-cat">${U.icon('route', 'xs')}Roadmap</span>`}</span><span class="grow"></span>
        <button class="icon-btn sm muted" data-act="rm-menu" data-id="${r.id}" aria-label="More for ${U.esc(r.name)}">${U.icon('more_vert')}</button></div>
      <div class="pj-main">${TI.ui.ring(f.ratio, r.color, { size: 76, stroke: 7, label: `<span style="font-size:14px">${U.pctInt(f.ratio)}</span>` })}
        <div class="grow" style="min-width:0"><div class="pj-name">${U.esc(r.name)}</div>
          <div class="small muted ellipsis">${!f.steps.length ? 'No steps yet' : nowPh ? `Now: ${U.esc(nowPh.items.filter((i) => i.status !== 'done').map((i) => i.st.title).join(' + '))}` : 'All steps done 🎉'}</div></div></div>
      <div class="rm-mini" title="Steps, in order">${f.phases.map((p) => `<span class="rm-mini-ph ${p.phase === f.current ? 'now' : ''}">${p.items.map((i) => `<i class="${i.status}" style="--p:${Math.round(i.ratio * 100)}%" title="${U.esc(i.st.title)} · ${STATUS[i.status][0]}${i.status === 'planned' ? '' : ' · ' + U.pctInt(i.ratio)}"></i>`).join('')}</span>`).join('')}</div>
      <div class="pj-foot">
        <span>${U.icon('flag', 'xs')}${f.done}/${U.plural(f.steps.length, 'step')}</span>
        <span>${U.icon('view_week', 'xs')}${U.plural(f.phases.length, 'phase')}</span>
        ${planned ? `<span>${U.icon('edit_note', 'xs')}${planned} planned</span>` : ''}
        ${f.time ? `<span>${U.icon('schedule', 'xs')}${U.fmtDur(f.time, { noDays: true })}</span>` : ''}
        ${r.targetDate ? `<span>${U.icon('event', 'xs')}${U.fmtDay(r.targetDate)}</span>` : ''}
      </div>
    </div>`;
  }

  const list = {
    title: 'Roadmaps',
    render() {
      const all = R().list();
      let ft = state.ui.rmTag || ''; if (ft && ft !== '_none' && !TI.tags.byId(ft)) ft = '';
      const shown = all.filter((r) => !ft || (ft === '_none' ? !(r.tags || []).length : (r.tags || []).includes(ft)));
      const used = TI.tags.all().filter((t) => all.some((r) => (r.tags || []).includes(t.id)));
      const untagged = all.filter((r) => !(r.tags || []).length).length;
      const bar = used.length ? `<div class="tag-filter" role="group" aria-label="Filter by tag">
          <button class="tag-f ${ft ? '' : 'on'}" data-act="rm-tag" data-v="">All <span>${all.length}</span></button>
          ${used.map((t) => `<button class="tag-f ${ft === t.id ? 'on' : ''}" data-act="rm-tag" data-v="${t.id}" style="--t:${t.color}">${t.icon ? U.icon(t.icon, 'xs') : ''}${U.esc(t.name)} <span>${all.filter((r) => (r.tags || []).includes(t.id)).length}</span></button>`).join('')}
          ${untagged ? `<button class="tag-f ${ft === '_none' ? 'on' : ''}" data-act="rm-tag" data-v="_none">No tag <span>${untagged}</span></button>` : ''}</div>` : '';
      return `<div class="page-head"><div><h1>Roadmaps</h1><div class="sub">${all.length ? U.plural(all.length, 'roadmap') + ' · the big picture across your projects' : 'Plan a skill end to end: areas in order, some side by side'}</div></div>
          <div class="actions"><button class="btn primary" data-act="rm-new">${U.icon('add')}New roadmap</button></div></div>
        ${bar}
        <div class="pj-grid">${shown.map(tile).join('')}
          <button class="pj-tile pj-add" data-act="rm-new">${U.icon('add_road')}<b>New roadmap</b><span>Ready-made, empty, or from a JSON file</span></button>
        </div>
        ${!all.length ? `<div class="card rm-intro"><h3>${U.icon('route')}How roadmaps work</h3><ul class="small">
          <li><b>Steps</b> are areas – usually one of your projects. A step can also be a project you haven't created yet (<i>planned</i>).</li>
          <li>Steps in the same <b>phase</b> run side by side. Phases go in order, but nothing is locked – it's a guide.</li>
          <li>Each step has <b>chapters</b> (its scope), linked to a subject, unit or topic. Progress comes from your ticks – nothing to update twice.</li></ul></div>` : ''}`;
    },
    actions: {
      'rm-open': (el) => TI.router.go('/roadmap/' + el.dataset.id),
      'rm-menu': (el) => roadmapMenu(el, el.dataset.id),
      'rm-tag': (el) => actions.setUi({ rmTag: el.dataset.v }),
      'rm-new': () => newSheet(),
    },
  };

  // ---------------- new roadmap ----------------
  function newSheet() {
    let mode = 'ready'; let pick = null;
    const tpls = TI.roadmapTemplates;
    const have = new Set(state.roadmaps.map((r) => r.name.toLowerCase()));
    const body = () => {
      if (mode === 'ready') return `<div class="rm-tpls">${tpls.map((t) => {
        const steps = t.phases.reduce((n, p) => n + p.length, 0);
        return `<label class="rm-tpl ${pick === t.key ? 'on' : ''}" style="--c:${t.color}"><input type="radio" name="rm-t" value="${t.key}" ${pick === t.key ? 'checked' : ''}/>
          <span class="grow"><b>${U.esc(t.name)}</b>${have.has(t.name.toLowerCase()) ? ' <span class="badge">You have one</span>' : ''}<small>${U.esc(t.description)}</small>
          <span class="rm-tpl-meta">${U.plural(t.phases.length, 'phase')} · ${U.plural(steps, 'step')} · ${t.tags.map(U.esc).join(', ')}</span></span></label>`;
      }).join('')}</div>
        <label class="check-row small" style="margin-top:10px"><input type="checkbox" id="rm-link" checked /> Link steps to my projects with matching names (you can change links later)</label>`;
      if (mode === 'empty') return `<div class="field"><label>Name</label><input class="input" id="rm-name" maxlength="60" placeholder="e.g. Salesforce Architect 2027" /></div>
        <div class="field"><label>What is it for? <span class="faint">(optional)</span></label><textarea class="textarea" id="rm-desc" rows="2" maxlength="300"></textarea></div>`;
      return `<div class="field"><label>Roadmap JSON</label><textarea class="textarea mono" id="rm-json" rows="9" placeholder='{"trackitRoadmap":1,"name":"…","phases":[[{"title":"…","chapters":["…"]}]]}'></textarea>
        <div class="hint">Paste a roadmap someone exported from TrackIt, or <button class="link-btn" data-act="file">choose a .json file</button>. Tip: ask Claude or ChatGPT to “write a TrackIt roadmap JSON for …” in this shape.</div></div>
        <input type="file" id="rm-file" accept=".json,application/json" hidden />`;
    };
    const tabs = () => TI.ui.seg([{ id: 'ready', label: 'Ready-made' }, { id: 'empty', label: 'Start empty' }, { id: 'json', label: 'Import JSON' }], mode, 'mode');
    TI.ui.openSheet({
      title: 'New roadmap', size: 'lg',
      html: `<div id="rm-tabs" style="margin-bottom:14px">${tabs()}</div><div id="rm-body">${body()}</div>`,
      footer: '<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="go">Create roadmap</button>',
      onMount(a) {
        const $ = (q) => a.el.querySelector(q);
        const paint = () => { $('#rm-tabs').innerHTML = tabs(); $('#rm-body').innerHTML = body(); };
        a.el.addEventListener('change', (e) => {
          if (e.target.name === 'rm-t') { pick = e.target.value; a.el.querySelectorAll('.rm-tpl').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)); }
          if (e.target.id === 'rm-file' && e.target.files[0]) { const fr = new FileReader(); fr.onload = () => { $('#rm-json').value = fr.result; }; fr.readAsText(e.target.files[0]); }
        });
        TI.forms.onAct(a, {
          mode(el) { mode = el.dataset.v; paint(); },
          file() { $('#rm-file').click(); },
          go() {
            let r;
            if (mode === 'ready') {
              const t = tpls.find((x) => x.key === pick); if (!t) { TI.ui.toast('Pick a roadmap first', { icon: 'info' }); return; }
              r = R().createFrom(t, { link: $('#rm-link').checked });
            } else if (mode === 'empty') {
              const name = $('#rm-name').value.trim(); if (!name) { $('#rm-name').focus(); return; }
              r = R().createEmpty({ name, description: $('#rm-desc').value.trim() });
            } else {
              try { r = R().createFrom(R().parseJson($('#rm-json').value), { link: true }); } catch (e) { TI.ui.toast(e.message, { icon: 'error' }); return; }
            }
            a.close(); TI.router.go('/roadmap/' + r.id);
            const f = R().info(r.id); const linked = f.steps.filter((s) => s.project).length;
            TI.ui.toast(mode === 'empty' ? 'Roadmap created – add your first step' : `Roadmap created · ${linked}/${f.steps.length} steps linked to your projects`, { icon: 'check_circle', duration: 4000 });
          },
        });
      },
    });
  }

  function editSheet(r) {
    let color = r.color;
    const tp = TI.tags.picker(r.tags || []); let getTags;
    TI.ui.openSheet({
      title: 'Edit roadmap', size: 'lg',
      html: `<div class="field"><label>Name</label><input class="input" id="re-name" maxlength="60" value="${U.esc(r.name)}" /></div>
        <div class="field"><label>Description</label><textarea class="textarea" id="re-desc" rows="2" maxlength="300">${U.esc(r.description || '')}</textarea></div>
        <div class="field"><label>Target date <span class="faint">(optional)</span></label><input class="input" type="date" id="re-date" value="${r.targetDate || ''}" /></div>
        <div class="field"><label>Tags</label>${tp.html}</div>
        <div class="field"><label>Colour</label><div id="re-colors">${TI.ui.colorPicker(color)}</div></div>`,
      footer: '<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="save">Save</button>',
      onMount(a) {
        getTags = tp.mount(a.el); const $ = (q) => a.el.querySelector(q);
        TI.forms.onAct(a, {
          'pick-color'(el) { color = el.dataset.color; $('#re-colors').innerHTML = TI.ui.colorPicker(color); },
          save() { const name = $('#re-name').value.trim(); if (!name) return $('#re-name').focus(); actions.patchItem('roadmaps', r.id, { name, description: $('#re-desc').value.trim(), targetDate: $('#re-date').value || null, tags: getTags(), color }); a.close(); },
        });
      },
    });
  }

  function roadmapMenu(anchor, rid) {
    const r = R().get(rid); if (!r) return;
    TI.ui.openMenu(anchor, [
      { label: 'Edit details', icon: 'edit', onClick: () => editSheet(r) },
      { label: 'Duplicate', icon: 'content_copy', onClick: () => { const c = R().createFrom({ ...R().toJson(rid), name: r.name + ' (copy)' }, { link: true }); TI.router.go('/roadmap/' + c.id); } },
      { label: 'Export as JSON', icon: 'download', onClick: () => U.download(`${r.name.replace(/[^\w-]+/g, '_')}.roadmap.json`, JSON.stringify(R().toJson(rid), null, 2)) },
      { sep: true },
      { label: 'Delete roadmap', icon: 'delete', danger: true, onClick: async () => {
        if (!(await TI.ui.confirmDialog(`Delete “${r.name}”?`, 'Only the roadmap is deleted. Your projects, subjects and progress stay as they are.'))) return;
        R().deleteRoadmap(rid); if (TI.router.current.name === 'roadmap') TI.router.go('/roadmaps', { replace: true }); TI.ui.toast('Roadmap deleted', { icon: 'delete' });
      } },
    ]);
  }

  // ---------------- one roadmap ----------------
  function chapterRow(x, color) {
    const c = x.c; let link; let act = ''; let cls = '';
    if (x.missing) { link = `<button class="link-btn warn" data-act="rc-link" data-id="${c.id}">${U.icon('link_off', 'xs')}Link missing – relink</button>`; cls = 'missing'; }
    else if (x.unlinked) link = `<button class="link-btn" data-act="rc-link" data-id="${c.id}">${U.icon('add_link', 'xs')}Link</button>`;
    else { link = ''; act = `data-act="rc-open" data-id="${c.id}"`; }
    const done = !x.unlinked && !x.missing && x.ratio >= 0.999;
    return `<div class="rm-ch ${cls} ${done ? 'done' : ''}">
      <span class="rm-ch-ic">${x.unlinked || x.missing ? U.icon('radio_button_unchecked', 'sm') : done ? U.icon('check_circle', 'fill sm') : TI.ui.ring(x.ratio, color, { size: 18, stroke: 3, label: '' })}</span>
      <button class="rm-ch-main" ${act || `data-act="rc-link" data-id="${c.id}"`}><span class="rm-ch-t"><span class="ellipsis">${U.esc(c.title)}</span>${!x.unlinked && !x.missing ? `<span class="small faint">${U.pctInt(x.ratio)}</span>` : ''}</span>
        ${!x.unlinked && !x.missing ? `<span class="rm-ch-sub ellipsis">${U.icon(x.node ? (state.nodes.some((n) => n.parentId === x.node.id) ? 'folder' : 'description') : 'menu_book', 'xs')}${U.esc(x.label)}</span>` : ''}</button>
      ${link ? `<span class="rm-ch-link">${link}</span>` : ''}
      <button class="icon-btn xs muted" data-act="rc-menu" data-id="${c.id}" aria-label="Chapter options">${U.icon('more_horiz')}</button></div>`;
  }
  function stepCard(i, isNow) {
    const s = i.st; const p = i.project; const col = p ? p.color : '#8A8F98';
    return `<div class="rm-step ${i.status} ${isNow && i.status !== 'done' ? 'now' : ''}" style="--c:${col}">
      <div class="rm-step-top">${statusChip(i.status)}<span class="grow"></span>
        <button class="icon-btn sm muted" data-act="rs-menu" data-id="${s.id}" aria-label="Step options">${U.icon('more_vert')}</button></div>
      <h3 class="rm-step-title">${U.esc(s.title)}</h3>
      ${p ? `<button class="rm-proj" data-act="rs-project" data-id="${p.id}">${U.icon('folder_open', 'xs')}<span class="ellipsis">${U.esc(p.name)}</span>${U.icon('chevron_right', 'xs')}</button>`
        : `<div class="rm-planned">${U.icon('lightbulb', 'xs')}Not a project yet <button class="btn xs primary" data-act="rs-create" data-id="${s.id}">Create it</button><button class="btn xs ghost" data-act="rs-link" data-id="${s.id}">Link existing</button></div>`}
      ${s.note ? `<div class="small muted rm-note">${U.esc(s.note)}</div>` : ''}
      ${i.status !== 'planned' ? `<div class="rm-prog">${TI.ui.bar(i.ratio, col)}<b>${U.pctInt(i.ratio)}</b></div>` : ''}
      <div class="rm-chs">${i.chs.map((x) => chapterRow(x, col)).join('')}</div>
      <button class="link-btn rm-addch" data-act="rc-add" data-id="${s.id}">${U.icon('add', 'xs')}Add chapter</button>
    </div>`;
  }

  const detail = {
    title: 'Roadmap',
    render(ctx) {
      const r = R().get(ctx.params[0]);
      if (!r) return TI.ui.empty('search_off', 'Roadmap not found', 'It may have been deleted.', '<button class="btn primary" data-act="nav" data-to="/roadmaps">All roadmaps</button>');
      const f = R().info(r.id); const tags = TI.tags.ofRoadmap(r);
      const daysLeft = r.targetDate ? Math.round((U.parseDay(r.targetDate) - U.parseDay(U.today())) / 864e5) : null;
      return `<div class="rm-page" style="--c:${r.color}">
        <div class="topbar">
          <button class="icon-btn" data-act="back" data-fallback="/roadmaps" aria-label="Back">${U.icon('arrow_back')}</button>
          <div class="grow" style="min-width:0"><h1 class="title-tint ellipsis">${U.esc(r.name)}</h1>${tags.length ? `<div class="pj-tags">${TI.tags.chips(tags, 5)}</div>` : ''}</div>
          <div class="actions"><button class="btn sm ghost desktop-only" data-act="rm-edit">${U.icon('edit')}Edit</button><button class="icon-btn" data-act="rm-menu" data-id="${r.id}" aria-label="More">${U.icon('more_vert')}</button></div>
        </div>
        <div class="card rm-summary">
          ${TI.ui.ring(f.ratio, r.color, { size: 84, stroke: 8, label: `<span style="font-size:16px">${U.pctInt(f.ratio)}</span>` })}
          <div class="grow" style="min-width:0">${r.description ? `<p class="rm-desc">${U.esc(r.description)}</p>` : ''}
            <div class="rm-facts"><span>${U.icon('flag', 'xs')}<b>${f.done}/${f.steps.length}</b> steps done</span><span>${U.icon('view_week', 'xs')}<b>${f.phases.length}</b> phases</span>
              ${f.time ? `<span>${U.icon('schedule', 'xs')}<b>${U.fmtDur(f.time, { noDays: true })}</b> studied</span>` : ''}
              ${r.targetDate ? `<span class="${daysLeft < 0 ? 'hot' : ''}">${U.icon('event', 'xs')}Target <b>${U.fmtDay(r.targetDate)}</b>${daysLeft >= 0 ? ` · ${U.plural(daysLeft, 'day')} left` : ' · passed'}</span>` : ''}</div></div>
        </div>
        ${f.phases.length ? '' : `<div class="card rm-empty">${U.icon('route')}<div><b>No steps yet.</b><div class="small muted">Add the areas you want to cover – link your projects or plan new ones.</div></div><button class="btn primary" data-act="rs-add" data-phase="new">${U.icon('add')}Add first step</button></div>`}
        <div class="rm-timeline">${f.phases.map((ph, k) => {
          const now = ph.phase === f.current; const done = ph.items.every((i) => i.status === 'done');
          return `<section class="rm-phase ${now ? 'now' : ''} ${done ? 'done' : ''}">
            <div class="rm-rail"><span class="rm-num">${done ? U.icon('check', 'sm') : ph.phase}</span></div>
            <div class="rm-ph-body">
              <div class="rm-ph-head"><b>Phase ${ph.phase}</b>${ph.items.length > 1 ? `<span class="faint small">· ${ph.items.length} in parallel</span>` : ''}${now ? '<span class="badge blue">Now</span>' : ''}<span class="grow"></span>
                <button class="icon-btn xs muted" data-act="ph-up" data-phase="${ph.phase}" ${k ? '' : 'disabled'} aria-label="Move phase earlier">${U.icon('arrow_upward')}</button>
                <button class="icon-btn xs muted" data-act="ph-down" data-phase="${ph.phase}" ${k < f.phases.length - 1 ? '' : 'disabled'} aria-label="Move phase later">${U.icon('arrow_downward')}</button></div>
              <div class="rm-steps">${ph.items.map((i) => stepCard(i, now)).join('')}
                <button class="rm-step rm-add" data-act="rs-add" data-phase="${ph.phase}">${U.icon('add')}<span>Add a step in parallel</span></button></div>
            </div></section>`;
        }).join('')}
        ${f.phases.length ? `<section class="rm-phase add"><div class="rm-rail"><span class="rm-num">${U.icon('add', 'sm')}</span></div><div class="rm-ph-body"><button class="btn ghost" data-act="rs-add" data-phase="new">${U.icon('add')}Add next phase</button></div></section>` : ''}
        </div>
        <p class="small faint" style="margin-top:8px">${U.icon('info', 'xs')} The order is a guide – you can study any step any time. Progress comes from the topics you tick in the linked projects.</p>
      </div>`;
    },
    actions: {
      'rm-menu': (el) => roadmapMenu(el, el.dataset.id),
      'rm-edit': () => editSheet(R().get(TI.router.current.params[0])),
      'rs-add': (el) => stepSheet(TI.router.current.params[0], null, el.dataset.phase === 'new' ? null : +el.dataset.phase),
      'rs-menu': (el) => stepMenu(el, el.dataset.id),
      'rs-project': (el) => { actions.setActiveProject(el.dataset.id); TI.router.go('/project'); },
      'rs-create': (el) => createProject(el.dataset.id),
      'rs-link': (el) => linkProjectSheet(el.dataset.id),
      'rc-add': (el) => addChapters(el.dataset.id),
      'rc-open': (el) => { const c = state.rmchapters.find((x) => x.id === el.dataset.id); const x = R().chapterInfo(c); if (x.subject) TI.router.go('/subject/' + x.subject.id); },
      'rc-link': (el) => linkChapterSheet(el.dataset.id),
      'rc-menu': (el) => chapterMenu(el, el.dataset.id),
      'ph-up': (el) => R().movePhase(TI.router.current.params[0], +el.dataset.phase, -1),
      'ph-down': (el) => R().movePhase(TI.router.current.params[0], +el.dataset.phase, 1),
    },
  };

  // ---------------- steps ----------------
  const step = (id) => state.rmsteps.find((s) => s.id === id);
  function projectOptions(selected) {
    return `<option value="">— Planned (not a project yet) —</option>${sel.projects(true).map((p) => `<option value="${p.id}" ${p.id === selected ? 'selected' : ''}>${U.esc(p.name)}${p.archived ? ' (archived)' : ''}</option>`).join('')}`;
  }
  function stepSheet(rid, s, phase) {
    const f = R().info(rid);
    TI.ui.openSheet({
      title: s ? 'Edit step' : 'Add a step',
      html: `<div class="field"><label>Step / area</label><input class="input" id="st-title" maxlength="80" value="${U.esc(s ? s.title : '')}" placeholder="e.g. Apex development, Networking basics" /></div>
        <div class="field"><label>Project</label><select class="input" id="st-proj">${projectOptions(s ? s.projectId : '')}</select>
          <div class="hint">Link one of your projects, or leave it planned and create it when you get there.</div></div>
        ${s ? '' : `<div class="field"><label>Chapters <span class="faint">(one per line, optional)</span></label><textarea class="textarea" id="st-ch" rows="4" placeholder="Triggers\nAsync Apex\nTesting"></textarea></div>`}
        <div class="field"><label>Note <span class="faint">(optional)</span></label><input class="input" id="st-note" maxlength="200" value="${U.esc(s ? s.note || '' : '')}" placeholder="e.g. Aim for the Platform Developer I exam" /></div>
        ${s ? '' : `<div class="small muted">${phase ? `Runs alongside phase ${phase}.` : `Goes in a new phase ${f.phases.length + 1}.`}</div>`}`,
      footer: `<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="save">${s ? 'Save' : 'Add step'}</button>`,
      onMount(a) {
        const $ = (q) => a.el.querySelector(q);
        $('#st-proj').addEventListener('change', () => { const p = sel.project($('#st-proj').value); if (p && !$('#st-title').value.trim()) $('#st-title').value = p.name; });
        TI.forms.onAct(a, {
          save() {
            const pid = $('#st-proj').value || null; const title = $('#st-title').value.trim() || (pid ? sel.project(pid).name : '');
            if (!title) return $('#st-title').focus();
            if (s) { actions.patchItem('rmsteps', s.id, { title, projectId: pid, note: $('#st-note').value.trim() }); R().touch(rid); a.close(); return; }
            const ns = R().addStep(rid, { title, projectId: pid, phase, note: $('#st-note').value.trim() });
            const lines = $('#st-ch').value.split('\n').map((x) => x.trim()).filter(Boolean);
            if (lines.length) newChapters(ns, lines);
            a.close();
          },
        });
      },
    });
  }
  function newChapters(s, titles) {
    const base = R().chapters(s.id).length;
    const items = titles.map((t, i) => { const subj = s.projectId ? sel.subjects(s.projectId).find((x) => x.name.toLowerCase() === t.toLowerCase()) : null; return { id: U.uid('rc_'), roadmapId: s.roadmapId, stepId: s.id, title: t, subjectId: subj ? subj.id : null, nodeId: null, order: base + i + 1 }; });
    actions.addItems('rmchapters', items); R().touch(s.roadmapId);
  }
  function stepMenu(anchor, id) {
    const s = step(id); if (!s) return; const ph = R().phases(s.roadmapId);
    const same = ph.find((x) => x.phase === s.phase).items; const i = same.indexOf(s);
    TI.ui.openMenu(anchor, [
      { label: 'Edit step', icon: 'edit', onClick: () => stepSheet(s.roadmapId, s) },
      s.projectId ? { label: 'Change linked project', icon: 'link', onClick: () => linkProjectSheet(s.id) } : { label: 'Create this project', icon: 'create_new_folder', onClick: () => createProject(s.id) },
      ...(s.projectId ? [{ label: 'Unlink project (make planned)', icon: 'link_off', onClick: () => actions.patchItem('rmsteps', s.id, { projectId: null }) }] : [{ label: 'Link an existing project', icon: 'link', onClick: () => linkProjectSheet(s.id) }]),
      { label: 'Add chapters', icon: 'playlist_add', onClick: () => addChapters(s.id) },
      { sep: true },
      ...(same.length > 1 && i > 0 ? [{ label: 'Move left', icon: 'arrow_back', onClick: () => R().moveStepWithin(s.id, -1) }] : []),
      ...(same.length > 1 && i < same.length - 1 ? [{ label: 'Move right', icon: 'arrow_forward', onClick: () => R().moveStepWithin(s.id, 1) }] : []),
      { label: 'Move to phase…', icon: 'swap_vert', onClick: () => movePhaseDialog(s) },
      { sep: true },
      { label: 'Remove step', icon: 'delete', danger: true, onClick: async () => { if (await TI.ui.confirmDialog(`Remove “${s.title}” from the roadmap?`, 'Its chapters are removed from the roadmap too. Your project and its progress are not touched.', 'Remove')) R().deleteStep(s.id); } },
    ]);
  }
  async function movePhaseDialog(s) {
    const ph = R().phases(s.roadmapId);
    const opts = [];
    ph.forEach((p) => {
      opts.push({ v: `new:${p.phase}`, l: `New phase before phase ${p.phase}` });
      opts.push({ v: String(p.phase), l: `Phase ${p.phase} – alongside ${p.items.filter((x) => x.id !== s.id).map((x) => x.title).join(', ') || '(only this step)'}${p.phase === s.phase ? ' · now' : ''}` });
    });
    opts.push({ v: 'new:end', l: 'New phase at the end' });
    const v = await TI.ui.dialog({
      title: `Move “${U.truncate(s.title, 40)}”`,
      html: `<div class="field"><select class="input" id="mp-sel">${opts.map((o) => `<option value="${o.v}" ${o.v === String(s.phase) ? 'selected' : ''}>${U.esc(U.truncate(o.l, 90))}</option>`).join('')}</select></div>`,
      buttons: [{ label: 'Cancel', kind: 'ghost', value: () => null }, { label: 'Move', kind: 'primary', primary: true, value: (el) => el.querySelector('#mp-sel').value }],
    });
    if (!v) return;
    if (v === 'new:end') R().moveStepToPhase(s.id, { before: ph[ph.length - 1].phase + 1 });
    else if (v.startsWith('new:')) R().moveStepToPhase(s.id, { before: +v.slice(4) });
    else R().moveStepToPhase(s.id, +v);
  }
  async function createProject(stepId) {
    const s = step(stepId); if (!s) return;
    if (!sel.canAddProject()) return TI.screens.pro.open('projects');
    const n = R().chapters(s.id).filter((c) => !c.subjectId && !c.nodeId).length;
    const ok = await TI.ui.dialog({
      title: `Create “${U.truncate(s.title, 40)}”?`,
      message: n ? `A new project with <b>${U.plural(n, 'subject')}</b> – one for each chapter – tagged like this roadmap. Add topics to the subjects as you go.` : 'A new, empty project tagged like this roadmap.',
      buttons: [{ label: 'Cancel', kind: 'ghost', value: () => false }, { label: 'Create project', kind: 'primary', primary: true, value: () => true }],
    });
    if (!ok) return;
    const p = R().createProjectFor(stepId, { chaptersAsSubjects: true });
    if (p) TI.ui.toast(`${p.name} created${n ? ` with ${U.plural(n, 'subject')}` : ''}`, { icon: 'check_circle', action: { label: 'Open', fn: () => { actions.setActiveProject(p.id); TI.router.go('/project'); } } });
  }
  function linkProjectSheet(stepId) {
    const s = step(stepId); if (!s) return;
    const sugg = !s.projectId ? R().matchProject({ title: s.title, match: [] }) : null;
    TI.ui.openSheet({
      title: 'Link a project',
      html: `<div class="field"><label>Project for “${U.esc(s.title)}”</label><select class="input" id="lp-sel">${projectOptions(s.projectId || (sugg && sugg.id))}</select></div>
        <label class="check-row small"><input type="checkbox" id="lp-ch" checked /> Also link chapters to subjects with the same name</label>`,
      footer: '<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="save">Save</button>',
      onMount(a) {
        TI.forms.onAct(a, {
          save() {
            const pid = a.el.querySelector('#lp-sel').value || null;
            actions.patchItem('rmsteps', s.id, { projectId: pid });
            if (pid && a.el.querySelector('#lp-ch').checked) {
              const patches = R().chapters(s.id).filter((c) => !c.subjectId && !c.nodeId).map((c) => { const m = sel.subjects(pid).find((x) => x.name.toLowerCase() === c.title.toLowerCase()); return m ? { id: c.id, subjectId: m.id } : null; }).filter(Boolean);
              if (patches.length) actions.patchMany('rmchapters', patches);
            }
            R().touch(s.roadmapId); a.close();
          },
        });
      },
    });
  }

  // ---------------- chapters ----------------
  async function addChapters(stepId) {
    const s = step(stepId); if (!s) return;
    const v = await TI.ui.promptDialog({ title: `Chapters for “${U.truncate(s.title, 40)}”`, label: 'One per line', multiline: true, placeholder: 'Triggers\nAsync Apex', ok: 'Add', hint: s.projectId ? 'Names that match a subject in the project are linked to it automatically.' : '' });
    if (v == null) return; const lines = v.split('\n').map((x) => x.trim()).filter(Boolean); if (lines.length) newChapters(s, lines);
  }
  function chapterMenu(anchor, id) {
    const c = state.rmchapters.find((x) => x.id === id); if (!c) return; const s = step(c.stepId);
    const list = R().chapters(c.stepId); const i = list.indexOf(c);
    const swap = (j) => { const o = list[j]; actions.patchMany('rmchapters', [{ id: c.id, order: o.order }, { id: o.id, order: c.order }]); };
    TI.ui.openMenu(anchor, [
      { label: c.subjectId || c.nodeId ? 'Change link…' : 'Link to subject / unit / topic…', icon: 'link', onClick: () => linkChapterSheet(c.id) },
      ...(c.subjectId || c.nodeId ? [{ label: 'Unlink', icon: 'link_off', onClick: () => actions.patchItem('rmchapters', c.id, { subjectId: null, nodeId: null }) }] : []),
      ...(!c.subjectId && !c.nodeId && s.projectId ? [{ label: 'Create as a subject', icon: 'create_new_folder', onClick: () => { if (!sel.canAddSubject(s.projectId)) return TI.screens.pro.open('subjects'); const sj = actions.addSubject({ projectId: s.projectId, name: c.title }, true); actions.patchItem('rmchapters', c.id, { subjectId: sj.id }); TI.ui.toast(`Subject “${c.title}” added to ${sel.project(s.projectId).name}`, { icon: 'check' }); } }] : []),
      { label: 'Rename', icon: 'edit', onClick: async () => { const t = await TI.ui.promptDialog({ title: 'Rename chapter', value: c.title }); if (t && t.trim()) actions.patchItem('rmchapters', c.id, { title: t.trim() }); } },
      ...(i > 0 ? [{ label: 'Move up', icon: 'arrow_upward', onClick: () => swap(i - 1) }] : []),
      ...(i < list.length - 1 ? [{ label: 'Move down', icon: 'arrow_downward', onClick: () => swap(i + 1) }] : []),
      { sep: true },
      { label: 'Remove chapter', icon: 'delete', danger: true, onClick: () => actions.removeItems('rmchapters', [c.id]) },
    ]);
  }
  function linkChapterSheet(id) {
    const c = state.rmchapters.find((x) => x.id === id); if (!c) return; const s = step(c.stepId);
    const curNode = c.nodeId ? sel.node(c.nodeId) : null; const curSubj = c.subjectId ? sel.subject(c.subjectId) : null;
    let pid = (curNode && sel.subject(curNode.subjectId) && sel.subject(curNode.subjectId).projectId) || (curSubj && curSubj.projectId) || s.projectId || (sel.projects()[0] || {}).id;
    let pick = c.nodeId ? 'N:' + c.nodeId : c.subjectId ? 'S:' + c.subjectId : ''; let q = '';
    const kids = (sid, parentId) => state.nodes.filter((n) => n.subjectId === sid && (n.parentId || null) === parentId).sort((a, b) => a.order - b.order);
    function options() {
      if (!pid) return '<div class="muted small">No projects yet.</div>';
      const ql = q.toLowerCase(); let h = '';
      sel.subjects(pid).forEach((sj) => {
        const rows = []; const walk = (parentId, depth) => kids(sj.id, parentId).forEach((n) => { const has = state.nodes.some((x) => x.parentId === n.id); if (!ql || n.title.toLowerCase().includes(ql)) rows.push({ n, depth, has }); walk(n.id, depth + 1); });
        walk(null, 1);
        const showS = !ql || sj.name.toLowerCase().includes(ql);
        if (!showS && !rows.length) return;
        h += `<label class="mv-opt" style="--c:${sj.color}"><input type="radio" name="lc" value="S:${sj.id}" ${pick === 'S:' + sj.id ? 'checked' : ''}/><span class="mv-dot"></span><span><b>${U.esc(sj.name)}</b><small>Whole subject · ${U.pctInt(TI.stats.subjectRatio(state, sj.id))}</small></span></label>`;
        rows.slice(0, 200).forEach(({ n, depth, has }) => { h += `<label class="mv-opt sub" style="--c:${sj.color};padding-left:${12 + depth * 18}px"><input type="radio" name="lc" value="N:${n.id}" ${pick === 'N:' + n.id ? 'checked' : ''}/>${U.icon(has ? 'folder' : 'description')}<span>${U.esc(n.title)}</span></label>`; });
      });
      return h || `<div class="muted small">${q ? 'Nothing matches.' : 'This project has no subjects yet.'}</div>`;
    }
    TI.ui.openSheet({
      title: `Link “${U.truncate(c.title, 40)}”`, size: 'lg',
      html: `<div class="row" style="gap:8px;margin-bottom:10px"><select class="input" id="lc-p" style="flex:1">${sel.projects(true).map((p) => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${U.esc(p.name)}</option>`).join('')}</select>
          <input class="input" id="lc-q" placeholder="Search topics" style="flex:1" /></div>
        <div class="mv-list" id="lc-list">${options()}</div>`,
      footer: '<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="save">Link</button>',
      onMount(a) {
        const $ = (x) => a.el.querySelector(x);
        $('#lc-p').addEventListener('change', () => { pid = $('#lc-p').value; $('#lc-list').innerHTML = options(); });
        $('#lc-q').addEventListener('input', () => { q = $('#lc-q').value.trim(); $('#lc-list').innerHTML = options(); });
        a.el.addEventListener('change', (e) => { if (e.target.name === 'lc') pick = e.target.value; });
        TI.forms.onAct(a, {
          save() {
            if (!pick) { TI.ui.toast('Choose a subject, unit or topic', { icon: 'info' }); return; }
            const [k, v] = pick.split(':');
            actions.patchItem('rmchapters', c.id, k === 'S' ? { subjectId: v, nodeId: null } : { nodeId: v, subjectId: sel.node(v).subjectId });
            R().touch(c.roadmapId); a.close();
          },
        });
      },
    });
  }

  TI.screens.roadmaps = list;
  TI.screens.roadmap = detail;
})(window.TI);
