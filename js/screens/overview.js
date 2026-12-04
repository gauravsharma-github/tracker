// Dashboard: every exam / project as a tile, most recently updated first.
(function (TI) {
  TI.screens = TI.screens || {};
  const U = TI.util;
  const { state, sel, actions } = TI.store;
  const catOf = (id) => TI.config.projectCategories.find((c) => c.id === id) || TI.config.projectCategories[3];
  const SORTS = [{ id: 'recent', label: 'Recent' }, { id: 'progress', label: 'Progress' }, { id: 'name', label: 'Name' }];

  function projectFacts(p) {
    const st = TI.stats; const today = U.today();
    const prog = st.projectProgress(state, p.id);
    const subjects = sel.subjects(p.id);
    const sids = new Set(subjects.map((s) => s.id));
    return {
      prog, ratio: st.projectRatio(state, p.id),
      total: st.projectTime(state, p.id),
      today: st.projectDay(state, p.id, today),
      updated: st.lastActivity(state, p.id),
      streak: st.streaks(state, { type: 'project', id: p.id }).current,
      cards: U.sum(subjects, (s) => st.dueCards(state, s.id).length),
      topicsDue: U.sum(subjects, (s) => st.dueTopics(state, s.id).length),
      subjects: subjects.length,
      files: state.attachments.filter((a) => sids.has(a.subjectId)).length,
      days: [...Array(14)].map((_, i) => st.projectDay(state, p.id, U.addDaysKey(today, i - 13))),
    };
  }

  function tile(p, f, isActive) {
    const cat = catOf(p.category); const max = Math.max(...f.days, 1);
    return `<div class="pj-tile ${isActive ? 'is-active' : ''}" style="--c:${p.color}" data-act="ov-open" data-id="${p.id}" tabindex="0" role="button" aria-label="Open ${U.esc(p.name)}">
      <div class="pj-top"><span class="pj-tags">${TI.tags.ofProject(p).length ? TI.tags.chips(TI.tags.ofProject(p), 2) : `<span class="pj-cat">${U.icon(cat.icon, 'xs')}${cat.label}</span>`}</span>${isActive ? '<span class="badge blue">Current</span>' : ''}<span class="grow"></span>
        <button class="icon-btn sm muted" data-act="ov-menu" data-id="${p.id}" aria-label="More for ${U.esc(p.name)}">${U.icon('more_vert')}</button></div>
      <div class="pj-main">${TI.ui.ring(f.ratio, p.color, { size: 76, stroke: 7, label: `<span style="font-size:14px">${U.pctInt(f.ratio)}</span>` })}
        <div class="grow" style="min-width:0"><div class="pj-name">${U.esc(p.name)}</div><div class="small muted">${f.updated ? `Updated ${U.timeAgo(f.updated).toLowerCase()}` : 'Not started'}</div></div></div>
      <div class="pj-stats">
        <div><b>${f.prog.done}<span class="faint">/${f.prog.leaves}</span></b><span>Mastered</span></div>
        <div><b>${U.fmtDur(f.total, { noDays: true })}</b><span>Total time</span></div>
        <div><b>${U.fmtDur(f.today, { noDays: true })}</b><span>Today</span></div>
      </div>
      <div class="pj-spark" title="Study time, last 14 days">${f.days.map((v, i) => `<i style="height:${Math.max(6, (v / max) * 100)}%;${v ? '' : 'opacity:.35'}" title="${U.fmtDay(U.addDaysKey(U.today(), i - 13))} · ${U.fmtDur(v)}"></i>`).join('')}</div>
      <div class="pj-foot">
        <span title="Current streak">${U.icon('local_fire_department', 'fill xs')}${U.plural(f.streak, 'day')}</span>
        <span>${U.icon('menu_book', 'xs')}${U.plural(f.subjects, 'subject')}</span>
        ${f.cards ? `<span class="hot">${U.icon('style', 'xs')}${f.cards} cards due</span>` : ''}
        ${f.topicsDue ? `<span class="hot">${U.icon('event', 'xs')}${U.plural(f.topicsDue, 'topic')} due</span>` : ''}
        ${f.files ? `<span>${U.icon('attach_file', 'xs')}${U.plural(f.files, 'file')}</span>` : ''}
      </div>
    </div>`;
  }

  // ---------------- Console view: panels and a projects table ----------------
  function statusOf(f) {
    if (f.prog.leaves && f.ratio >= 0.999) return ['ok', 'check_circle', 'Mastered'];
    if (f.topicsDue) return ['bad', 'error', `${f.topicsDue} due`];
    if (f.prog.started || f.total) return ['info', 'timelapse', 'In progress'];
    return ['none', 'radio_button_unchecked', 'Not started'];
  }
  function dueList(open) {
    const out = []; const today = U.today();
    open.forEach((p) => sel.subjects(p.id).forEach((s) => TI.stats.dueTopics(state, s.id).forEach((n) => {
      const k = TI.stages.stageOf(n); const over = n.stageDue && n.stageDue < today;
      out.push({ n, s, p, over, label: k >= 1 && k < TI.stages.N ? TI.stages.SHORT[k] : 'Due' });
    })));
    return out.sort((a, b) => (b.over - a.over) || String(a.n.stageDue || a.n.due || '').localeCompare(String(b.n.stageDue || b.n.due || '')));
  }
  function consoleRender(ctx, d) {
    const { open, openAll, archived, facts, order, sort, ftag, usedTags, untagged, streak } = d;
    const topics = openAll.reduce((acc, p) => { const f = facts.get(p.id); acc.done += f.prog.done; acc.all += f.prog.leaves; return acc; }, { done: 0, all: 0 });
    const today = U.today(); const q = (state.ui.ovQ || '').trim().toLowerCase();
    const rows = order(open).filter((p) => !q || p.name.toLowerCase().includes(q) || TI.tags.ofProject(p).some((t) => t.name.toLowerCase().includes(q)));
    const current = sel.activeProject();
    const due = dueList(openAll); const cardsDue = U.sum(openAll, (p) => facts.get(p.id).cards);
    const todayT = TI.stats.allDay(state, today); const goal = (state.settings.dailyGoalMin || 0) * 60;
    const th = (id, label) => `<th><button data-act="ov-sort" data-v="${id}" aria-label="Sort by ${label}">${label}${sort === id ? U.icon(id === 'name' ? 'arrow_upward' : 'arrow_downward') : ''}</button></th>`;
    const cdc = TI.countdown.cfg();
    let cdBox = '';
    if (cdc.on && cdc.end) {
      const fx = TI.countdown.facts(); const gone = Math.round(Math.min(1, Math.max(0, (Date.now() - (cdc.start ? U.parseDay(cdc.start) : Date.now())) / Math.max(1, new Date(cdc.end).getTime() - (cdc.start ? U.parseDay(cdc.start) : Date.now())))) * 100);
      cdBox = `<section class="con-box con-s4">
        <div class="con-bhead"><h2>${U.esc(cdc.label || 'LWD')} countdown</h2><span class="grow"></span><button class="btn sm ghost" data-act="cd-edit">Edit</button></div>
        <div class="con-cd">
          <div class="small muted" style="margin:-6px 0 12px">${U.esc(new Date(cdc.end).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}</div>
          ${TI.countdown.html('full')}
          ${cdc.start ? `<div class="con-np"><div class="row"><span>Notice period</span><span class="faint">${gone}% gone</span></div><i><b style="width:${gone}%"></b></i></div>` : ''}
          <dl><dt>Working days left</dt><dd>${fx.dd.work}</dd><dt>Weekend days left</dt><dd>${fx.dd.weekend}</dd><dt>Topics left</dt><dd>${fx.left}</dd><dt>Needed per day</dt><dd>${fx.left ? `${fx.perDay >= 10 ? Math.round(fx.perDay) : fx.perDay.toFixed(1)} topics` : '–'}</dd></dl>
        </div></section>`;
    }
    return `<div class="page-head"><div><h1>Dashboard</h1><div class="sub">${U.plural(openAll.length, 'project')}${archived.length ? ` · ${archived.length} archived` : ''}</div></div>
        <div class="actions"><button class="btn" data-act="nav" data-to="/roadmaps">Roadmaps</button><button class="btn primary" data-act="add-project">Add project</button></div></div>
      ${due.length ? `<div class="con-flash" role="status">${U.icon('info')}<span class="grow"><b>${U.plural(due.length, 'topic')} ${due.length === 1 ? 'is' : 'are'} due for revision${cardsDue ? `, plus ${U.plural(cardsDue, 'flashcard')}` : ''}.</b> Revise them before starting new topics.</span><button class="btn sm" data-act="nav" data-to="/schedule">View schedule</button></div>` : ''}
      <section class="con-box" style="margin-bottom:20px">
        <div class="con-bhead"><h2>Today</h2><span class="sub">${U.esc(new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</span></div>
        <div class="con-kv">
          <div><div class="l">Studied today</div><div class="v" style="color:var(--primary)">${U.fmtDur(todayT, { noDays: true }) || '0m'}</div><div class="s">${goal ? (todayT >= goal ? `<span class="con-st ok">● Goal of ${U.fmtMin(state.settings.dailyGoalMin)} reached</span>` : `Goal ${U.fmtMin(state.settings.dailyGoalMin)} · ${U.pctInt(todayT / goal)}`) : 'No daily goal set'}</div></div>
          <div><div class="l">Streak</div><div class="v">${U.plural(streak.current, 'day')}</div><div class="s">Best: ${U.plural(streak.best, 'day')}</div></div>
          <div><div class="l">Due now</div><div class="v" style="color:${due.length + cardsDue ? 'var(--danger)' : 'inherit'}">${due.length + cardsDue}</div><div class="s">${U.plural(due.length, 'topic')} · ${U.plural(cardsDue, 'card')}</div></div>
          <div><div class="l">Topics mastered</div><div class="v">${topics.done}</div><div class="s">of ${topics.all} across ${U.plural(openAll.length, 'project')}</div></div>
        </div>
      </section>
      <div class="con-grid">
        <section class="con-box con-stretch ${cdBox ? 'con-s8' : 'con-s12'}" style="overflow:hidden">
          <div class="con-bhead"><h2>Projects <span class="sub">(${rows.length}${rows.length !== openAll.length ? ` of ${openAll.length}` : ''})</span></h2>
            <div class="con-tools">
              <input class="input" type="search" placeholder="Find projects" value="${U.esc(state.ui.ovQ || '')}" data-input="ov-q" aria-label="Find projects" style="width:180px" />
              ${usedTags.length ? `<select class="select" data-change="ov-tag" aria-label="Filter by tag"><option value="">All tags</option>${usedTags.map((t) => `<option value="${t.id}" ${ftag === t.id ? 'selected' : ''}>${U.esc(t.name)}</option>`).join('')}${untagged ? `<option value="_none" ${ftag === '_none' ? 'selected' : ''}>No tag</option>` : ''}</select>` : ''}
              <button class="icon-btn sm muted" data-act="ov-tags" title="Manage tags" aria-label="Manage tags">${U.icon('tune')}</button>
            </div></div>
          <div style="overflow-x:auto"><table class="con-table con-projects">
            <colgroup><col /><col style="width:120px" /><col style="width:150px" /><col style="width:124px" /><col style="width:112px" /><col style="width:48px" /></colgroup>
            <thead><tr>${th('name', 'Name')}<th>Tags</th>${th('progress', 'Progress')}<th>Status</th>${th('recent', 'Last studied')}<th><span class="sr">Actions</span></th></tr></thead>
            <tbody>${rows.map((p) => { const f = facts.get(p.id); const st = statusOf(f); const tags = TI.tags.ofProject(p); return `<tr class="${current && current.id === p.id ? 'is-active' : ''}" data-act="ov-open" data-id="${p.id}">
              <td><a href="#/project" data-act="ov-open" data-id="${p.id}" style="font-weight:600">${U.esc(p.name)}</a>${current && current.id === p.id ? '<span class="badge blue">Current</span>' : ''}</td>
              <td class="con-tags">${tags.length ? TI.tags.chips(tags, 1) : '<span class="faint">—</span>'}</td>
              <td><div class="con-pbar"><i><b style="width:${(f.ratio * 100).toFixed(1)}%;background:${p.color}"></b></i><span>${U.pctInt(f.ratio)}</span></div></td>
              <td><span class="con-st ${st[0]}">${U.icon(st[1], 'xs')} ${st[2]}</span></td>
              <td class="muted nowrap" title="${f.today ? `Today: ${U.fmtDur(f.today, { noDays: true })}` : ''}">${f.updated ? U.timeAgo(f.updated) : '—'}</td>
              <td><button class="icon-btn sm muted" data-act="ov-menu" data-id="${p.id}" aria-label="More for ${U.esc(p.name)}">${U.icon('more_vert')}</button></td></tr>`; }).join('') || `<tr><td colspan="6" class="con-empty">${q || ftag ? 'No projects match.' : 'No projects yet.'}</td></tr>`}</tbody>
          </table></div>
          ${archived.length ? `<details class="con-foot" style="display:block"><summary style="cursor:pointer">Archived (${archived.length})</summary><div style="margin-top:8px">${order(archived).map((p) => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><a href="#/project" data-act="ov-open" data-id="${p.id}" class="grow ellipsis">${U.esc(p.name)}</a><span class="faint small">${U.pctInt(facts.get(p.id).ratio)}</span><button class="icon-btn sm muted" data-act="ov-menu" data-id="${p.id}" aria-label="More">${U.icon('more_vert')}</button></div>`).join('')}</div></details>` : ''}
        </section>
        ${cdBox}
        <div class="con-s8 con-heat">${TI.heatmap.render('all', { weeks: ctx.wide ? 40 : 30, title: 'Study activity · all projects' })}</div>
        <section class="con-box con-s4">
          <div class="con-bhead"><h2>Due for revision</h2>${due.length > 8 ? `<span class="sub">8 of ${due.length}</span>` : ''}</div>
          ${due.length ? `<div class="con-list">${due.slice(0, 8).map((x) => `<div><span class="t"><a href="#/subject/${x.s.id}" data-act="con-subj" data-id="${x.s.id}">${U.esc(x.n.title)}</a><small>${U.esc(x.p.name)} › ${U.esc(x.s.name)}</small></span><span class="con-tag" style="color:${x.over ? 'var(--danger)' : 'var(--warning)'}">${x.over ? 'Overdue · ' : ''}${x.label}</span></div>`).join('')}</div>` : '<div class="con-empty">Nothing due. Nice work.</div>'}
        </section>
      </div>`;
  }

  const screen = {
    title: 'Dashboard',
    render(ctx) {
      const all = sel.projects(true);
      if (!all.length) return TI.screens.project.welcome();
      const current = sel.activeProject();
      const openAll = all.filter((p) => !p.archived); const archived = all.filter((p) => p.archived);
      // tag filter (state.ui.ovTag: '' = all, '_none' = untagged)
      let ftag = state.ui.ovTag || ''; if (ftag && ftag !== '_none' && !TI.tags.byId(ftag)) ftag = '';
      const hasTag = (p) => (ftag === '_none' ? !(p.tags || []).length : (p.tags || []).includes(ftag));
      const open = ftag ? openAll.filter(hasTag) : openAll;
      const usedTags = TI.tags.all().filter((t) => openAll.some((p) => (p.tags || []).includes(t.id)));
      const untagged = openAll.filter((p) => !(p.tags || []).length).length;
      const tagBar = usedTags.length ? `<div class="tag-filter" role="group" aria-label="Filter by tag">
          <button class="tag-f ${ftag ? '' : 'on'}" data-act="ov-tag" data-v="">All <span>${openAll.length}</span></button>
          ${usedTags.map((t) => `<button class="tag-f ${ftag === t.id ? 'on' : ''}" data-act="ov-tag" data-v="${t.id}" style="--t:${t.color}">${t.icon ? U.icon(t.icon, 'xs') : ''}${U.esc(t.name)} <span>${openAll.filter((p) => (p.tags || []).includes(t.id)).length}</span></button>`).join('')}
          ${untagged ? `<button class="tag-f ${ftag === '_none' ? 'on' : ''}" data-act="ov-tag" data-v="_none">No tag <span>${untagged}</span></button>` : ''}
          <button class="tag-f ghost" data-act="ov-tags" title="Manage tags">${U.icon('tune', 'xs')}</button></div>` : '';
      const facts = new Map(all.map((p) => [p.id, projectFacts(p)]));
      const sort = SORTS.some((s) => s.id === state.ui.ovSort) ? state.ui.ovSort : 'recent';
      const order = (list) => list.slice().sort((a, b) => {
        const fa = facts.get(a.id); const fb = facts.get(b.id);
        if (sort === 'progress') return fb.ratio - fa.ratio || fb.updated - fa.updated;
        if (sort === 'name') return a.name.localeCompare(b.name);
        return fb.updated - fa.updated;
      });
      const today = U.today();
      const week = U.sum([...Array(7)].map((_, i) => U.addDaysKey(today, -i)), (d) => TI.stats.allDay(state, d));
      const topics = open.reduce((acc, p) => { const f = facts.get(p.id); acc.done += f.prog.done; acc.all += f.prog.leaves; return acc; }, { done: 0, all: 0 });
      const due = U.sum(open, (p) => facts.get(p.id).cards + facts.get(p.id).topicsDue);
      const streak = TI.stats.streaks(state, { type: 'all' });
      if (ctx.console) return consoleRender(ctx, { all, open, openAll, archived, facts, order, sort, ftag, usedTags, untagged, streak, topics });
      const cd = TI.countdown.html('full');
      return `<div class="page-head"><div><h1>Dashboard</h1><div class="sub">${U.plural(open.length, 'project')}${archived.length ? ` · ${archived.length} archived` : ''}</div></div>
          ${cd ? `<div class="cd-slot desktop-only">${cd}</div>` : '<div class="grow"></div>'}
          <div class="actions"><button class="btn ghost phone-only" data-act="nav" data-to="/roadmaps">${U.icon('route')}Roadmaps</button>${TI.ui.seg(SORTS, sort, 'ov-sort', 'alt')}<button class="btn primary desktop-only" data-act="add-project">${U.icon('add')}Add project</button></div></div>
        ${cd ? `<div class="cd-line phone-only">${TI.countdown.html('compact')}</div>` : ''}
        <div class="kpis ov-kpis">
          ${TI.ui.kpi('today', 'Today', U.fmtDur(TI.stats.allDay(state, today), { noDays: true }), `Goal ${U.fmtMin(state.settings.dailyGoalMin)}`, '#E0AD3C')}
          ${TI.ui.kpi('date_range', 'Last 7 days', U.fmtDur(week, { noDays: true }), `${U.fmtDur(week / 7, { noDays: true })} a day`, '#25AE97')}
          ${TI.ui.kpi('local_fire_department', 'Streak', U.plural(streak.current, 'day'), `Best ${streak.best}`, '#F06A3A')}
          ${TI.ui.kpi('military_tech', 'Topics mastered', `${topics.done}/${topics.all}`, 'All 5 stages done', '#405FFF')}
          ${TI.ui.kpi('notifications_active', 'Due now', String(due), 'Cards and topics', '#C74FFA')}
        </div>
        ${TI.heatmap.render('all', { weeks: ctx.desktop ? 53 : 20, title: 'Progress Heatmap · all projects' })}
        ${tagBar}
        <div class="pj-grid">${order(open).map((p) => tile(p, facts.get(p.id), current && current.id === p.id)).join('')}
          <button class="pj-tile pj-add" data-act="add-project">${U.icon('add_circle')}<b>Add exam / project</b><span>From JSON (AI or a shared file) or blank</span></button>
        </div>
        ${archived.length ? `<details class="ov-archived"><summary>Archived (${archived.length})</summary><div class="card flat proj-list">${order(archived).map((p) => `<div class="proj-row" style="--c:${p.color}">${TI.ui.ring(facts.get(p.id).ratio, p.color, { size: 40, stroke: 4, labelSize: 10 })}<div class="grow" style="min-width:0"><b class="ellipsis" style="display:block">${U.esc(p.name)}</b><div class="small muted">Updated ${U.timeAgo(facts.get(p.id).updated).toLowerCase()}</div></div><button class="icon-btn muted" data-act="ov-menu" data-id="${p.id}" aria-label="More">${U.icon('more_vert')}</button></div>`).join('')}</div></details>` : ''}`;
    },
    actions: {
      'ov-open': (el) => { actions.setActiveProject(el.dataset.id); TI.router.go('/project'); },
      'ov-menu': (el) => TI.screens.projects.actions['proj-menu'](el),
      'ov-sort': (el) => actions.setUi({ ovSort: el.dataset.v }),
      'ov-tag': (el) => actions.setUi({ ovTag: el.dataset.v }),
      'ov-tags': () => TI.tags.manage(),
      'con-subj': (el) => { const sj = sel.subject(el.dataset.id); if (sj) { actions.setActiveProject(sj.projectId); TI.router.go('/subject/' + sj.id); } },
      'cd-edit': () => TI.countdown.editSheet(),
    },
    inputs: { 'ov-q': (el) => actions.setUi({ ovQ: el.value }) },
    changes: { 'ov-tag': (el) => actions.setUi({ ovTag: el.value }) },
  };
  TI.screens.home = screen;
})(window.TI);
