// Project view: the active exam/project with date strip, completion, time spent and subject cards.
// (The all-projects Dashboard is js/screens/overview.js.)
(function (TI) {
  const U = TI.util;
  const { state, sel, actions } = TI.store;
  TI.screens = TI.screens || {};

  function subjectCard(s, desktop) {
    const st = TI.stats;
    const r = st.subjectRatio(state, s.id);
    const open = !!state.ui.expandedSubjects[s.id];
    const dueTopics = st.dueTopics(state, s.id).length;
    const dueCards = st.dueCards(state, s.id).length;
    const running = TI.timer.isActive() && TI.timer.state.subjectId === s.id;
    return `<div class="subject-card" style="--c:${s.color}" data-subject="${s.id}">
      <div class="subject-head">
        ${TI.ui.ring(r, s.color, { size: desktop ? 68 : 64, stroke: 6 })}
        <div class="info" data-act="subject-expand" data-id="${s.id}">
          <div class="name"><span data-act="nav" data-to="/subject/${s.id}" class="name-link ellipsis">${U.esc(s.name)}</span><span class="row-ics">${TI.attach.iconsHtml(s.id, null)}</span></div>
          <div class="time">${U.fmtDur(st.subjectTime(state, s.id), { noDays: true })}</div>
          <span class="more">${open ? 'Hide Details' : 'See Details'} ${U.icon(open ? 'expand_less' : 'expand_more')}</span>
          ${dueTopics || dueCards ? `<div class="subject-meta">${dueTopics ? `<span class="tag warn">${U.icon('event')}${U.plural(dueTopics, 'topic')} due</span>` : ''}${dueCards ? `<span class="tag">${U.icon('style')}${dueCards} cards due</span>` : ''}</div>` : ''}
        </div>
        <button class="icon-btn muted" data-act="subject-menu" data-id="${s.id}" aria-label="More for ${U.esc(s.name)}">${U.icon('more_vert')}</button>
        <button class="play-btn ${running ? 'running' : ''}" data-act="subject-play" data-id="${s.id}" aria-label="Study ${U.esc(s.name)}">${U.icon(running ? 'graphic_eq' : 'play_arrow')}</button>
      </div>
      ${open ? `<div class="subject-body">${TI.tree.render(s.id, { showPlay: desktop })}</div>` : ''}
    </div>`;
  }

  function welcome() {
    return `<div class="welcome">
      ${TI.ui.logo(64)}
      <h1>Plan it. Study it. Track it.</h1>
      <p class="muted">Add your exam or project, break the syllabus into units and topics, then track every minute you study.</p>
      <div class="welcome-actions">
        <button class="btn primary lg" data-act="add-project-json">${U.icon('data_object')}From JSON (AI or a shared file)</button>
        <button class="btn lg" data-act="new-project">${U.icon('add')}Blank project</button>
      </div>
      <div class="welcome-steps">
        <div><span class="ms">account_tree</span><b>Create projects</b><span>Subjects, units and topics with progress at every level.</span></div>
        <div><span class="ms">timer</span><b>Track sessions</b><span>Pomodoro or stopwatch, linked to the topic you study.</span></div>
        <div><span class="ms">insights</span><b>Review progress</b><span>Daily time, streaks, flashcards and weekly insights.</span></div>
      </div>
    </div>`;
  }

  function rightPanel(p, subjects) {
    const st = TI.stats; const today = U.today();
    const todaySec = st.projectDay(state, p.id, today);
    const goal = state.settings.dailyGoalMin * 60;
    const blocks = sel.blocksOn(today).filter((b) => subjects.some((s) => s.id === b.subjectId));
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const upcoming = blocks.filter((b) => U.hmToMin(b.end) > nowMin && !(b.doneDates || []).includes(today)).slice(0, 3);
    const decks = subjects.map((s) => ({ s, n: st.dueCards(state, s.id).length })).filter((d) => d.n);
    const notes = sel.notes().filter((n) => subjects.some((s) => s.id === n.subjectId)).slice(0, 3);
    const t = TI.timer;
    const last = state.sessions.filter((x) => x.projectId === p.id).sort((a, b) => b.start - a.start)[0];
    const resume = t.isActive() ? sel.subject(t.state.subjectId) : last ? sel.subject(last.subjectId) : subjects[0];
    return `<aside class="dash-aside">
      ${TI.heatmap.render(p.id, { weeks: 20, compact: true })}
      <div class="card today-card">
        <div class="row" style="gap:16px">${TI.ui.ring(goal ? todaySec / goal : 0, 'var(--primary)', { size: 76, stroke: 7, label: `<span style="font-size:13px">${U.pctInt(goal ? Math.min(1, todaySec / goal) : 0)}</span>` })}
          <div class="grow"><div class="stat-label" style="margin:0">Today</div><div style="font-size:24px;font-weight:600" class="tabular">${U.fmtDur(todaySec, { noDays: true })}</div><div class="small muted">Goal ${U.fmtMin(state.settings.dailyGoalMin)}</div></div></div>
        ${resume ? `<button class="btn ${t.isActive() ? 'tint' : 'primary'} block" style="margin-top:14px;--c:${resume.color}" data-act="${t.isActive() ? 'nav' : 'subject-play'}" data-to="/subject/${resume.id}" data-id="${resume.id}">${U.icon(t.isActive() ? 'graphic_eq' : 'play_arrow', 'fill')}${t.isActive() ? 'Back to timer' : `Focus on ${U.esc(U.truncate(resume.name, 22))}`}</button>` : ''}
      </div>
      ${TI.sources.panel(p)}
      <div class="card">
        <div class="card-head"><h3>Up next</h3><div class="actions"><button class="btn sm ghost" data-act="nav" data-to="/schedule">Schedule</button></div></div>
        ${upcoming.length ? `<div class="list">${upcoming.map((b) => { const s = sel.subject(b.subjectId); return `<div class="list-item click" data-act="nav" data-to="/schedule" style="--c:${s ? s.color : 'var(--primary)'}"><span class="lead">${U.icon('event')}</span><div class="txt"><div class="ttl">${U.esc(b.title || (s ? s.name : ''))}</div><div class="sub">${U.fmtHmLabel(b.start, state.settings.h12)} – ${U.fmtHmLabel(b.end, state.settings.h12)} · ${U.esc(s ? s.name : '')}</div></div></div>`; }).join('')}</div>`
          : `<div class="small muted">Nothing else planned today. <a href="#/schedule">Plan a block</a></div>`}
      </div>
      <div class="card">
        <div class="card-head"><h3>Flashcards due</h3><div class="actions"><button class="btn sm ghost" data-act="nav" data-to="/cards">All decks</button></div></div>
        ${decks.length ? `<div class="list">${decks.map((d) => `<div class="list-item click" data-act="nav" data-to="/study/${d.s.id}" style="--c:${d.s.color}"><span class="lead">${U.icon('style')}</span><div class="txt"><div class="ttl">${U.esc(d.s.name)}</div><div class="sub">${U.plural(d.n, 'card')} to review</div></div><span class="btn sm soft-tint" style="--c:${d.s.color}">Study</span></div>`).join('')}</div>`
          : '<div class="small muted">All caught up. 🎉</div>'}
      </div>
      ${notes.length ? `<div class="card"><div class="card-head"><h3>Recent notes</h3><div class="actions"><button class="btn sm ghost" data-act="nav" data-to="/notes">All notes</button></div></div>
        <div class="list">${notes.map((n) => { const s = sel.subject(n.subjectId); return `<div class="list-item click" data-act="note-open" data-id="${n.id}" style="--c:${s ? s.color : ''}"><span class="lead">${U.icon('sticky_note_2')}</span><div class="txt"><div class="ttl">${U.esc(n.title || U.truncate(n.body, 40) || 'Untitled')}</div><div class="sub">${U.esc(s ? s.name : '')} · ${U.timeAgo(n.updatedAt)}</div></div></div>`; }).join('')}</div></div>` : ''}
    </aside>`;
  }

  // ---------------- Console view: details panel + subjects table with the topic tree inline ----------------
  function consoleRender(ctx, p) {
    const st = TI.stats; const today = U.today();
    const subjects = sel.subjects(p.id);
    const due = subjects.filter((s) => st.isSubjectDue(state, s.id));
    const filter = state.ui.dashFilter === 'due' ? 'due' : 'all';
    const list = filter === 'due' ? due : subjects;
    const prog = st.projectProgress(state, p.id); const ratio = st.projectRatio(state, p.id);
    const total = st.projectTime(state, p.id); const streak = st.streaks(state, { type: 'project', id: p.id });
    const dueCards = U.sum(subjects, (s) => st.dueCards(state, s.id).length);
    const dueTopics = U.sum(subjects, (s) => st.dueTopics(state, s.id).length);
    const goal = state.settings.dailyGoalMin * 60; const todaySec = st.projectDay(state, p.id, today);
    const tags = TI.tags.ofProject(p); const canAdd = sel.canAddSubject(p.id);
    const t = TI.timer;
    const row = (s) => {
      const q = st.subjectProgress(state, s.id); const r = st.subjectRatio(state, s.id);
      const open = !!state.ui.expandedSubjects[s.id];
      const dT = st.dueTopics(state, s.id).length; const dC = st.dueCards(state, s.id).length;
      const running = t.isActive() && t.state.subjectId === s.id;
      const stt = r >= 0.999 && q.leaves ? ['ok', 'check_circle', 'Mastered'] : dT ? ['bad', 'error', `${dT} due`] : q.started || q.done ? ['info', 'timelapse', 'In progress'] : ['none', 'radio_button_unchecked', 'Not started'];
      return `<tr class="${open ? 'is-open' : ''}" data-act="subject-expand" data-id="${s.id}" aria-expanded="${open}">
          <td><span class="con-exp">${U.icon(open ? 'expand_more' : 'chevron_right')}</span><span class="con-dot" style="background:${s.color}"></span><a href="#/subject/${s.id}" data-act="nav" data-to="/subject/${s.id}" style="font-weight:600">${U.esc(s.name)}</a><span class="row-ics">${TI.attach.iconsHtml(s.id, null)}</span></td>
          <td><div class="con-pbar"><i><b style="width:${(r * 100).toFixed(1)}%;background:${s.color}"></b></i><span>${U.pctInt(r)}</span></div><div class="con-mini">${q.done} of ${U.plural(q.leaves, 'topic')} mastered</div></td>
          <td class="tabular nowrap">${U.fmtDur(st.subjectTime(state, s.id), { noDays: true })}</td>
          <td><span class="con-st ${stt[0]}">${U.icon(stt[1], 'xs')} ${stt[2]}</span>${dC ? ` <a class="con-tag" href="#/study/${s.id}" data-act="nav" data-to="/study/${s.id}">${U.plural(dC, 'card')}</a>` : ''}</td>
          <td class="nowrap" style="text-align:right"><button class="btn sm con-play ${running ? 'primary' : ''}" data-act="subject-play" data-id="${s.id}" aria-label="Study ${U.esc(s.name)}" title="${running ? 'Timer running' : 'Start the timer'}">${U.icon(running ? 'graphic_eq' : 'play_arrow', 'fill')}<span class="con-wide">${running ? 'Running' : 'Study'}</span></button><button class="icon-btn sm muted" data-act="subject-menu" data-id="${s.id}" aria-label="More for ${U.esc(s.name)}">${U.icon('more_vert')}</button></td>
        </tr>${open ? `<tr class="con-sub"><td colspan="5"><div class="subject-body" style="--c:${s.color}">${TI.tree.render(s.id, { showPlay: true })}</div></td></tr>` : ''}`;
    };
    const empty = filter === 'due' ? 'No overdue topics or flashcards in this project.' : 'No subjects yet. Subjects hold units, chapters and topics.';
    return `<div class="page-head"><div><h1>${U.esc(p.name)}</h1><div class="sub">${tags.length ? `${TI.tags.chips(tags, 4)} · ` : ''}${U.plural(subjects.length, 'subject')} · ${U.plural(prog.leaves, 'topic')}</div></div>
        <div class="actions">
          <button class="btn" data-act="calendar">${U.icon('calendar_today')}Calendar</button>
          <button class="btn" data-act="share-options" data-id="${p.id}">${U.icon('share')}Share</button>
          <button class="btn" data-act="project-menu" aria-haspopup="menu">Actions ${U.icon('arrow_drop_down')}</button>
          <button class="btn primary" data-act="new-subject">${canAdd ? '' : U.icon('crown', 'fill')}Add subject</button>
        </div></div>
      <section class="con-box" style="margin-bottom:20px">
        <div class="con-bhead"><h2>Details</h2></div>
        <div class="con-kv five">
          <div><div class="l">Completed</div><div class="v" style="color:var(--primary)">${U.pct(ratio, 1)}</div><div class="s">${prog.done} of ${prog.leaves} topics mastered</div></div>
          <div><div class="l">Time spent</div><div class="v">${U.fmtDur(total, { noDays: true })}</div><div class="s">${U.plural(streak.activeDays, 'active day')}</div></div>
          <div><div class="l">Today</div><div class="v">${U.fmtDur(todaySec, { noDays: true })}</div><div class="s">${goal ? `${U.pctInt(Math.min(1, todaySec / goal))} of ${U.fmtMin(state.settings.dailyGoalMin)} goal` : 'No daily goal'}</div></div>
          <div><div class="l">Streak</div><div class="v">${U.plural(streak.current, 'day')}</div><div class="s">Best: ${U.plural(streak.best, 'day')}</div></div>
          <div><div class="l">Due now</div><div class="v" style="color:${dueTopics + dueCards ? 'var(--danger)' : 'inherit'}">${dueTopics + dueCards}</div><div class="s">${U.plural(dueTopics, 'topic')} · ${U.plural(dueCards, 'card')}</div></div>
        </div>
      </section>
      <div class="con-grid">
        <div class="con-s8" style="display:flex;flex-direction:column;gap:20px;min-width:0">
          <section class="con-box" style="overflow:hidden">
            <div class="con-bhead"><h2>Subjects <span class="sub">(${list.length}${filter === 'due' ? ` of ${subjects.length}` : ''})</span></h2>
              <div class="con-tools">${TI.ui.seg([{ id: 'all', label: `All (${subjects.length})` }, { id: 'due', label: `Due (${due.length})` }], filter, 'dash-filter')}</div></div>
            <div style="overflow-x:auto"><table class="con-table con-subjects">
              <colgroup><col /><col style="width:176px" /><col style="width:84px" /><col style="width:128px" /><col class="c-act" /></colgroup>
              <thead><tr><th>Subject</th><th>Progress</th><th>Time</th><th>Status</th><th style="text-align:right"><span class="sr">Actions</span></th></tr></thead>
              <tbody>${list.map(row).join('') || `<tr><td colspan="5" class="con-empty">${empty}</td></tr>`}</tbody>
            </table></div>
            <div class="con-foot"><span class="faint">Click a subject row to see its units and topics. Tick a stage to log progress.</span></div>
          </section>
          <section class="con-box">
            <div class="con-bhead"><h2>Last 21 days</h2><span class="sub">Time studied each day · click a day for details</span></div>
            <div class="con-strip">${TI.ui.dateStrip({ count: 21, fn: (d) => st.projectDay(state, p.id, d), color: p.color })}</div>
          </section>
        </div>
        <div class="con-s4 con-aside">${rightPanel(p, subjects)}</div>
      </div>`;
  }

  const screen = {
    title: 'Project',
    welcome,
    render(ctx) {
      // #/project/<id> opens that project
      if (ctx.params[0] && sel.project(ctx.params[0]) && state.settings.activeProjectId !== ctx.params[0]) setTimeout(() => actions.setActiveProject(ctx.params[0]), 0);
      const p = (ctx.params[0] && sel.project(ctx.params[0])) || sel.activeProject();
      if (!p) return welcome();
      if (ctx.console) return consoleRender(ctx, p);
      const st = TI.stats;
      const subjects = sel.subjects(p.id);
      const due = subjects.filter((s) => st.isSubjectDue(state, s.id));
      const filter = state.ui.dashFilter === 'due' ? 'due' : 'all';
      const list = filter === 'due' ? due : subjects;
      const ratio = st.projectRatio(state, p.id);
      const total = st.projectTime(state, p.id);
      const today = U.today();
      const streak = st.streaks(state, { type: 'project', id: p.id });
      const dueCards = U.sum(subjects, (s) => st.dueCards(state, s.id).length);
      const goal = state.settings.dailyGoalMin * 60;
      const todaySec = st.projectDay(state, p.id, today);
      const canAdd = sel.canAddSubject(p.id);

      const head = `<div class="dash-head">
        <button class="project-pill" style="--c:${p.color}" data-act="project-menu" aria-haspopup="menu"><span class="ellipsis">${U.esc(p.name)}</span>${U.icon('expand_more')}</button>
        <div class="cd-slot cd-slot-p desktop-only">${TI.countdown.html('compact')}</div>
        <div class="actions">
          <span class="phone-only">${TI.sync.indicator(true)}</span>
          <button class="icon-btn" data-act="calendar" title="Calendar" aria-label="Calendar">${U.icon('calendar_today')}</button>
          <button class="icon-btn phone-only" data-act="nav" data-to="/notes" aria-label="Notes">${U.icon('sticky_note_2')}</button>
          <button class="icon-btn phone-only" data-act="nav" data-to="/settings" aria-label="Settings">${U.icon('settings')}</button>
          <button class="icon-btn" data-act="share-options" data-id="${p.id}" title="Share" aria-label="Share">${U.icon('share')}</button>
        </div>
      </div>${TI.countdown.cfg().on ? `<div class="cd-line phone-only">${TI.countdown.html('compact')}</div>` : ''}`;

      const filters = `<div class="dash-filters">
        <div><div class="stat-label">Filter</div>${TI.ui.seg([{ id: 'all', label: `All (${subjects.length})` }, { id: 'due', label: `Due (${due.length})` }], filter, 'dash-filter')}</div>
        <div class="grow"></div>
        <div class="phone-only"><div class="stat-label">Completed</div><span class="chip-stat tabular">${U.pct(ratio, 2)}</span></div>
        <div class="phone-only"><div class="stat-label">Time Spent</div><span class="chip-stat tabular">${U.fmtDur(total, { noDays: true })}</span></div>
      </div>`;

      const kpis = `<div class="kpis dash-kpis desktop-only">
        ${TI.ui.kpi('task_alt', 'Completed', U.pct(ratio, 2), `${st.projectProgress(state, p.id).done} of ${st.projectProgress(state, p.id).leaves} topics mastered`, p.color)}
        ${TI.ui.kpi('schedule', 'Time spent', U.fmtDur(total, { noDays: true }), `${streak.activeDays} active days`, '#25AE97')}
        ${TI.ui.kpi('today', 'Today', U.fmtDur(todaySec, { noDays: true }), goal ? `${U.pctInt(Math.min(1, todaySec / goal))} of ${U.fmtMin(state.settings.dailyGoalMin)} goal` : '', '#E0AD3C')}
        ${TI.ui.kpi('local_fire_department', 'Streak', U.plural(streak.current, 'day'), `Best ${streak.best}`, '#F06A3A')}
        ${TI.ui.kpi('style', 'Cards due', String(dueCards), dueCards ? 'Review to keep them fresh' : 'All caught up', '#C74FFA')}
      </div>`;

      const cards = list.length ? list.map((s) => subjectCard(s, ctx.desktop)).join('')
        : filter === 'due' ? TI.ui.empty('event_available', 'Nothing due', 'No overdue topics or flashcards in this project.')
          : TI.ui.empty('menu_book', 'Add your first subject', 'Subjects hold units, chapters and topics. Their progress adds up to the project.');

      const addBtn = `<button class="add-subject-banner" data-act="new-subject">${U.icon('add_circle')}<span class="grow">Add New Subject</span>${canAdd ? '' : '<span class="crown-bubble">' + U.icon('crown', 'fill') + '</span>'}</button>`;

      return `<div class="dash ${ctx.wide ? 'with-aside' : ''}">
        <div class="dash-main">
          ${head}
          <div class="card datestrip-card">${TI.ui.dateStrip({ count: ctx.desktop ? 21 : 14, fn: (d) => st.projectDay(state, p.id, d), color: p.color })}</div>
          ${ctx.wide ? '' : TI.heatmap.render(p.id, { weeks: ctx.desktop ? 30 : 20 })}
          ${ctx.wide ? '' : TI.sources.panel(p)}
          ${kpis}
          ${filters}
          <div class="subject-list">${cards}</div>
          ${addBtn}
        </div>
        ${ctx.wide ? rightPanel(p, subjects) : ''}
      </div>`;
    },
    actions: {
      'dash-filter': (el) => actions.setUi({ dashFilter: el.dataset.v }),
      'pick-day': (el) => TI.forms.dayDetails(el.dataset.day, (sel.activeProject() || {}).id),
      calendar: () => TI.forms.calendarSheet((sel.activeProject() || {}).id),
    },
  };

  TI.screens.project = screen;
})(window.TI);
