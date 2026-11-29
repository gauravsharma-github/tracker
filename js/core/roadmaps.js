// Roadmaps: an ordered, high-level learning path across projects.
//   roadmap   { id, name, description, color, tags: [tagId], targetDate, order, createdAt, updatedAt }
//   rmstep    { id, roadmapId, title, projectId|null (null = planned project), phase (1…; same phase = in parallel), order, note }
//   rmchapter { id, roadmapId, stepId, title, subjectId|null, nodeId|null (a unit or topic), order }
// Progress comes from the linked projects / subjects / units – nothing is tracked twice.
(function (TI) {
  const U = TI.util;
  const { state, sel, actions } = TI.store;

  const list = () => state.roadmaps.slice().sort((a, b) => (a.order || 0) - (b.order || 0) || a.createdAt - b.createdAt);
  const get = (id) => state.roadmaps.find((r) => r.id === id);
  const steps = (rid) => state.rmsteps.filter((s) => s.roadmapId === rid).sort((a, b) => a.phase - b.phase || (a.order || 0) - (b.order || 0));
  const chapters = (stepId) => state.rmchapters.filter((c) => c.stepId === stepId).sort((a, b) => (a.order || 0) - (b.order || 0));
  function phases(rid) { const m = new Map(); steps(rid).forEach((s) => { if (!m.has(s.phase)) m.set(s.phase, []); m.get(s.phase).push(s); }); return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([phase, items]) => ({ phase, items })); }

  // ---------- progress ----------
  function chapterInfo(c) {
    if (c.nodeId) { const n = sel.node(c.nodeId); if (!n) return { missing: true, ratio: 0 }; const s = sel.subject(n.subjectId); return { ratio: TI.stats.nodeRatio(state, n.id), label: [s ? s.name : '', ...TI.stats.pathOf(state, n.id).map((x) => x.title)].filter(Boolean).join(' › '), subject: s, node: n }; }
    if (c.subjectId) { const s = sel.subject(c.subjectId); if (!s) return { missing: true, ratio: 0 }; return { ratio: TI.stats.subjectRatio ? TI.stats.subjectRatio(state, s.id) : TI.stats.ratio(TI.stats.subjectProgress(state, s.id)), label: s.name, subject: s }; }
    return { unlinked: true, ratio: 0 };
  }
  function stepInfo(st) {
    const p = st.projectId ? sel.project(st.projectId) : null;
    const chs = chapters(st.id).map((c) => ({ c, ...chapterInfo(c) }));
    const linked = chs.filter((x) => !x.unlinked && !x.missing);
    let ratio = 0;
    if (linked.length) ratio = linked.reduce((s, x) => s + x.ratio, 0) / chs.filter((x) => !x.missing).length;
    else if (p) ratio = TI.stats.projectRatio(state, p.id);
    const planned = !p && !linked.length;
    const status = planned ? 'planned' : ratio >= 0.999 ? 'done' : ratio > 0 ? 'progress' : 'todo';
    return { st, project: p, chs, ratio, status, planned };
  }
  function info(rid) {
    const ph = phases(rid).map((x) => ({ ...x, items: x.items.map(stepInfo) }));
    const all = ph.flatMap((x) => x.items);
    const ratio = all.length ? all.reduce((s, x) => s + x.ratio, 0) / all.length : 0;
    // "Now": the first phase that still has unfinished steps (guidance only – nothing is locked)
    const cur = ph.find((x) => x.items.some((i) => i.status !== 'done'));
    const projects = new Set(); all.forEach((i) => { if (i.project) projects.add(i.project.id); i.chs.forEach((x) => { if (x.subject) projects.add(x.subject.projectId); }); });
    const time = [...projects].reduce((s, pid) => s + TI.stats.projectTime(state, pid), 0);
    return { phases: ph, steps: all, ratio, current: cur ? cur.phase : null, done: all.filter((i) => i.status === 'done').length, time, projects: [...projects] };
  }

  // ---------- create ----------
  const nextOrder = (arr) => arr.reduce((m, x) => Math.max(m, x.order || 0), 0) + 1;
  function createEmpty({ name, description = '', color, tags = [] }) {
    return actions.addItems('roadmaps', [{ id: U.uid('rm_'), name: name.trim() || 'New roadmap', description, color: color || TI.config.palette[state.roadmaps.length % TI.config.palette.length], tags, targetDate: null, order: nextOrder(state.roadmaps), updatedAt: Date.now() }])[0];
  }
  // Find one of your projects for a step: by the template's match words, else by the step title
  function matchProject(step) {
    const ps = sel.projects(true).filter((p) => !p.archived);
    const name = (p) => ` ${p.name.toLowerCase()} `;
    const words = (step.match || []).map((w) => w.toLowerCase());
    return ps.find((p) => name(p).includes(` ${step.title.toLowerCase()} `) || p.name.toLowerCase() === step.title.toLowerCase())
      || ps.find((p) => words.some((w) => w.trim() && name(p).includes(w)));
  }
  function matchSubject(pid, title) {
    const t = title.toLowerCase(); return sel.subjects(pid).find((s) => s.name.toLowerCase() === t || s.name.toLowerCase().includes(t) || t.includes(s.name.toLowerCase()));
  }
  // def: { name, description, color, tags: [names], phases: [[{ title, note, project (name)?, match, chapters: [title | {title}] }]] }
  function createFrom(def, { link = true } = {}) {
    const r = createEmpty({ name: def.name, description: def.description || '', color: def.color, tags: TI.tags.idsFromNames(def.tags || []) });
    const st = []; const ch = [];
    (def.phases || []).forEach((phase, pi) => (phase || []).forEach((s, si) => {
      const title = String(s.title || 'Step').trim();
      let p = null;
      if (s.project) p = sel.projects(true).find((x) => x.name.toLowerCase() === String(s.project).toLowerCase()) || null;
      if (!p && link) p = matchProject({ title, match: s.match }) || null;
      const step = { id: U.uid('rs_'), roadmapId: r.id, title, projectId: p ? p.id : null, phase: pi + 1, order: si + 1, note: s.note || '' };
      st.push(step);
      (s.chapters || []).forEach((c, ci) => {
        const ct = typeof c === 'string' ? c : String(c.title || '');
        const subj = p && link ? matchSubject(p.id, ct) : null;
        ch.push({ id: U.uid('rc_'), roadmapId: r.id, stepId: step.id, title: ct, subjectId: subj ? subj.id : null, nodeId: null, order: ci + 1 });
      });
    }));
    actions.addItems('rmsteps', st); actions.addItems('rmchapters', ch);
    return r;
  }

  // ---------- export / import ----------
  function toJson(rid) {
    const r = get(rid);
    return { trackitRoadmap: 1, name: r.name, description: r.description || '', color: r.color, tags: TI.tags.ofRoadmap(r).map((t) => t.name),
      phases: phases(rid).map(({ items }) => items.map((s) => ({ title: s.title, ...(s.note ? { note: s.note } : {}), ...(s.projectId && sel.project(s.projectId) ? { project: sel.project(s.projectId).name } : {}), chapters: chapters(s.id).map((c) => c.title) }))) };
  }
  function parseJson(text) {
    let j; try { j = JSON.parse(String(text).trim().replace(/^```(?:json)?\s*|```\s*$/g, '')); } catch (e) { throw new Error("That isn't valid JSON."); }
    if (j && j.roadmap) j = j.roadmap;
    if (!j || !j.name || !Array.isArray(j.phases)) throw new Error('This is not a TrackIt roadmap (it needs "name" and "phases").');
    j.phases = j.phases.map((ph) => (Array.isArray(ph) ? ph : [ph])).filter((ph) => ph.length);
    return j;
  }

  // ---------- step / chapter edits ----------
  function renumber(rid) {
    const ph = phases(rid); const patches = [];
    ph.forEach(({ items }, i) => items.forEach((s, k) => { if (s.phase !== i + 1 || s.order !== k + 1) patches.push({ id: s.id, phase: i + 1, order: k + 1 }); }));
    if (patches.length) actions.patchMany('rmsteps', patches);
  }
  function addStep(rid, { title, projectId = null, phase, note = '' }) {
    const ph = phases(rid); const p = phase || (ph.length ? ph[ph.length - 1].phase + 1 : 1);
    const order = steps(rid).filter((s) => s.phase === p).length + 1;
    const s = actions.addItems('rmsteps', [{ id: U.uid('rs_'), roadmapId: rid, title, projectId, phase: p, order, note }])[0];
    touch(rid); return s;
  }
  function moveStepToPhase(stepId, target /* number, or {before: n} for a new phase */) {
    const s = state.rmsteps.find((x) => x.id === stepId); if (!s) return;
    if (typeof target === 'object') { // new phase before phase n: shift phases ≥ n by one
      const shift = steps(s.roadmapId).filter((x) => x.phase >= target.before && x.id !== s.id).map((x) => ({ id: x.id, phase: x.phase + 1 }));
      actions.patchMany('rmsteps', [...shift, { id: s.id, phase: target.before, order: 1 }]);
    } else actions.patchMany('rmsteps', [{ id: s.id, phase: target, order: 999 }]);
    renumber(s.roadmapId); touch(s.roadmapId);
  }
  function moveStepWithin(stepId, dir) {
    const s = state.rmsteps.find((x) => x.id === stepId); if (!s) return;
    const same = steps(s.roadmapId).filter((x) => x.phase === s.phase); const i = same.indexOf(s); const j = i + dir;
    if (j < 0 || j >= same.length) return;
    actions.patchMany('rmsteps', [{ id: s.id, order: same[j].order }, { id: same[j].id, order: s.order }]); renumber(s.roadmapId);
  }
  function movePhase(rid, phase, dir) {
    const ph = phases(rid); const i = ph.findIndex((x) => x.phase === phase); const j = i + dir; if (i < 0 || j < 0 || j >= ph.length) return;
    const a = ph[i]; const b = ph[j];
    actions.patchMany('rmsteps', [...a.items.map((s) => ({ id: s.id, phase: b.phase })), ...b.items.map((s) => ({ id: s.id, phase: a.phase }))]); renumber(rid); touch(rid);
  }
  function deleteStep(stepId) {
    const s = state.rmsteps.find((x) => x.id === stepId); if (!s) return;
    actions.removeItems('rmchapters', chapters(stepId).map((c) => c.id)); actions.removeItems('rmsteps', [stepId]); renumber(s.roadmapId); touch(s.roadmapId);
  }
  function deleteRoadmap(rid) {
    actions.removeItems('rmchapters', state.rmchapters.filter((c) => c.roadmapId === rid).map((c) => c.id));
    actions.removeItems('rmsteps', state.rmsteps.filter((c) => c.roadmapId === rid).map((c) => c.id));
    actions.removeItems('roadmaps', [rid]);
  }
  function touch(rid) { if (get(rid)) actions.patchItem('roadmaps', rid, {}); }

  // Planned step → real project. Recommended: its chapters become the project's subjects and stay linked to them.
  function createProjectFor(stepId, { chaptersAsSubjects = true } = {}) {
    const s = state.rmsteps.find((x) => x.id === stepId); if (!s || s.projectId) return null;
    if (!sel.canAddProject()) { TI.screens.pro.open('projects'); return null; }
    const r = get(s.roadmapId);
    const p = actions.addProject({ name: s.title, category: 'custom', color: r ? r.color : undefined });
    actions.updateProject(p.id, { tags: [...new Set([...(p.tags || []), ...((r && r.tags) || [])])] });
    actions.patchItem('rmsteps', s.id, { projectId: p.id });
    if (chaptersAsSubjects) {
      const patches = [];
      chapters(s.id).filter((c) => !c.subjectId && !c.nodeId).forEach((c) => { const subj = actions.addSubject({ projectId: p.id, name: c.title }, true); if (subj) patches.push({ id: c.id, subjectId: subj.id }); });
      if (patches.length) actions.patchMany('rmchapters', patches);
    }
    touch(s.roadmapId);
    return p;
  }

  TI.roadmap = { list, get, steps, chapters, phases, info, stepInfo, chapterInfo, createEmpty, createFrom, toJson, parseJson, addStep, moveStepToPhase, moveStepWithin, movePhase, deleteStep, deleteRoadmap, createProjectFor, renumber, touch, matchProject };
})(window.TI);
