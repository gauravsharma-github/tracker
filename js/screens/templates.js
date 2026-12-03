// Add an exam / project: two ways – from JSON (AI-generated or a shared file) or blank.
// (The old template library was removed; /templates now just opens this chooser.)
(function (TI) {
  const U = TI.util;
  const { state, sel, actions } = TI.store;

  function previewTree(tree, max = 400) {
    let n = 0;
    const walk = (arr, depth) => arr.map((x) => { if (n++ > max) return ''; return `<div class="tp-node d${Math.min(depth, 3)}">${depth === 0 ? U.icon('folder', 'xs') : depth === 1 ? U.icon('chevron_right', 'xs') : '<span class="tp-dot"></span>'}<span>${U.esc(x.title)}</span></div>${x.children.length ? walk(x.children, depth + 1) : ''}`; }).join('');
    return `<div class="tp-tree">${walk(tree, 0)}</div>`;
  }

  function checkLimit() { if (!sel.canAddProject()) { TI.screens.pro.open('projects'); return false; } return true; }

  function createFrom(name, category, tree, templateId = null, sources = [], tagNames = []) {
    if (!checkLimit()) return;
    if (!tree.length) { TI.ui.toast('Nothing to import', { icon: 'error' }); return; }
    const p = actions.importProject({ name, category, tree, templateId });
    if (sources && sources.length) actions.addSources(p.id, sources);
    if (tagNames && tagNames.length) actions.updateProject(p.id, { tags: [...new Set([...(p.tags || []), ...TI.tags.idsFromNames(tagNames)])] });
    const c = TI.outline.count(tree);
    TI.ui.toast(`${p.name} added · ${c.top} subjects, ${c.leaves} topics`, { icon: 'check_circle', duration: 4000 });
    TI.router.go('/project');
  }

  function aiSheet() {
    let tree = [];
    TI.ui.openSheet({
      title: 'Add a project from JSON', size: 'lg',
      html: `<div class="ai-steps">
          <div class="ai-step"><span class="n">1</span><div class="grow"><b>Get the JSON</b>
            <div class="small muted" style="margin:2px 0 8px">Ask an AI for a syllabus: type the exam or project name, copy the prompt and paste it into ChatGPT, Gemini or Claude. Or open a .json file someone shared with you.</div>
            <div class="row wrap" style="gap:8px"><input class="input" id="ai-name" placeholder="e.g. AWS Solutions Architect, Git and GitHub" style="min-height:40px;flex:1;min-width:200px" /><button class="btn sm" data-act="copy">${U.icon('content_copy')}Copy AI prompt</button><button class="btn sm" data-act="file">${U.icon('upload_file')}Open .json file</button></div></div></div>
          <div class="ai-step"><span class="n">2</span><div class="grow"><b>Paste it below</b><div class="small muted">JSON works best. Indented lists, Markdown bullets, numbered lists and headings work too.</div></div></div></div>
        <textarea class="textarea mono" id="ai-text" rows="9" placeholder="Physics\n  Kinematics\n    Motion in a straight line\n  Laws of Motion\nChemistry\n  Atomic Structure"></textarea>
        <div id="ai-preview" class="ai-preview"><div class="small muted">The preview appears here.</div></div>
        <div class="field-row" style="margin-top:12px"><div class="field"><label>Project name</label><input class="input" id="ai-pname" placeholder="Project name" /></div>
        <div class="field"><label>Type</label><select class="select" id="ai-cat">${TI.config.projectCategories.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}</select></div></div>`,
      footer: '<button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-act="create" disabled>Create project</button>',
      onMount(a) {
        const $ = (q) => a.el.querySelector(q);
        const ta = $('#ai-text');
        const update = () => {
          let txt = ta.value; let name = null; let cat = null;
          try { const j = JSON.parse(txt.trim()); if (j && j.trackitTemplate) { name = j.name; cat = j.category; txt = j.outline; } } catch (e) { /* not a share code */ }
          tree = TI.outline.parse(txt);
          if (name && !$('#ai-pname').value) $('#ai-pname').value = name;
          if (cat) $('#ai-cat').value = cat;
          const u = TI.outline.unwrap(tree); const wrapped = !!u.name;
          const shown = u.subjects;
          if (wrapped && !$('#ai-pname').value) $('#ai-pname').value = u.name;
          const c = TI.outline.count(shown);
          $('#ai-preview').innerHTML = tree.length ? `<div class="row small" style="margin-bottom:8px">${U.icon('check_circle', 'xs')}${wrapped ? `<b>${U.esc(tree[0].title)}</b> ·` : ''} <b>${U.plural(c.top, 'subject')}</b> · ${U.plural(c.units, 'unit')} · ${U.plural(c.leaves, 'topic')}</div>${previewTree(shown, 120)}` : '<div class="small muted">Nothing recognised yet.</div>';
          $('[data-act="create"]').disabled = !tree.length;
        };
        ta.addEventListener('input', update);
        const nm = $('#ai-name'); nm.addEventListener('input', () => { $('#ai-pname').value = nm.value; });
        setTimeout(() => nm.focus(), 60);
        TI.forms.onAct(a, {
          async copy() { const ok = await U.copy(TI.outline.aiPrompt($('#ai-name').value.trim())); TI.ui.toast(ok ? 'Prompt copied' : 'Could not copy', { icon: ok ? 'content_copy' : 'error' }); },
          create() {
            // A single top-level item (e.g. the exam name) wrapping the subjects is unwrapped
            const u = TI.outline.unwrap(tree);
            const name = $('#ai-pname').value.trim() || u.name || 'My project';
            a.close(); createFrom(name, $('#ai-cat').value, u.subjects, null, u.sources, u.tags);
          },
          async file() {
            const f = await U.pickFile('.json,application/json,.txt,text/plain'); if (!f) return;
            try { ta.value = await U.readFile(f); update(); } catch (e) { TI.ui.toast('Could not read that file', { icon: 'error' }); }
          },
        });
      },
    });
  }

  function chooser() {
    if (!checkLimit()) return;
    TI.ui.openSheet({
      title: 'Add exam / project',
      html: `<div class="add-opts">
          <button class="add-opt" data-act="json"><span class="add-ic" style="--c:#1F9E86">${U.icon('data_object')}</span><span class="grow"><b>From JSON</b><small>Paste a syllabus an AI made for you (we give you the prompt) or open a shared .json file. Subjects, units and topics come in ready.</small></span>${U.icon('chevron_right', 'faint')}</button>
          <button class="add-opt" data-act="blank"><span class="add-ic" style="--c:#5A74FF">${U.icon('add')}</span><span class="grow"><b>Blank</b><small>Start empty and add subjects and topics yourself.</small></span>${U.icon('chevron_right', 'faint')}</button>
        </div>`,
      onMount(a) {
        TI.forms.onAct(a, {
          json() { a.close(); setTimeout(aiSheet, 180); },
          blank() { a.close(); setTimeout(() => TI.forms.projectForm(), 180); },
        });
      },
    });
  }

  // Old links (/templates, /templates?ai=1) land here: go to the Dashboard and open the right sheet
  const screen = {
    title: 'Add project',
    render() { return ''; },
    mount(root, ctx) { const ai = !!ctx.query.ai; setTimeout(() => { TI.router.go('/', { replace: true }); setTimeout(ai ? aiSheet : chooser, 60); }, 0); },
    aiSheet,
    createFrom,
    chooser,
  };
  TI.screens.templates = screen;
  TI.addProject = { open: chooser, json: aiSheet };
})(window.TI);
