// Interface view: "classic" (the original Tracker look) or "console" (top bar, side menu, panels and tables).
// Saved per device. Console view is the default on laptops / desktops; phones and narrow windows always use
// the classic view (console layouts are built for wide screens).
(function (TI) {
  const KEY = 'ui.view';
  const pref = () => { const v = TI.storage.get(KEY); return v === 'classic' || v === 'console' ? v : 'console'; };
  const available = () => TI.layout.isDesktop();
  const active = () => available() && pref() === 'console';
  function apply() {
    const on = active();
    document.documentElement.classList.toggle('ui-console', on);
    return on;
  }
  function set(v) {
    TI.storage.set(KEY, v === 'classic' ? 'classic' : 'console');
    apply();
    if (TI.app) TI.app.render(true);
    window.scrollTo(0, 0);
  }
  const toggle = () => set(active() ? 'classic' : 'console');
  TI.layout.onChange(apply); // main.js re-renders on layout changes
  apply();
  TI.uiview = { pref, active, available, apply, set, toggle };
})(window.TI);
