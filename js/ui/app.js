/** Coque de l'application : assemble colonne latérale, barre et scène, et orchestre le rendu. */
import { h } from '../lib/dom.js';
import { addDays, startOfWeek } from '../lib/dates.js';
import { reducedMotion } from '../lib/util.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { createBar } from './bar.js';
import { renderRail } from './rail.js';
import { weekView } from './weekView.js';
import { dayView } from './dayView.js';
import { monthView } from './monthView.js';
import { openSessionDialog } from './sessionDialog.js';
import { toast } from './overlays.js';
import { createTabbar } from './tabbar.js';
import { createDayStrip } from './dayStrip.js';
import { attachSwipe } from './swipe.js';
import { trackViewport } from './viewport.js';

const VIEWS = { week: weekView, day: dayView, month: monthView };

function periodKey(state) {
  const { ui, data } = state;
  const { view, firstDay } = data.settings;
  if (view === 'day') return ui.cursor;
  if (view === 'month') return ui.cursor.slice(0, 7);
  return startOfWeek(ui.cursor, firstDay);
}

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
}

export function createApp(host) {
  const store = ctx.store;
  const bar = createBar();
  const rail = h('aside.rail', { 'aria-label': 'Navigation' });
  const scrim = h('div.scrim', { onclick: () => store.setUi({ railOpen: false }) });
  const stage = h('div.stage');
  const strip = createDayStrip();
  const tabbar = createTabbar();
  const sheet = h('main.sheet', bar.el, strip.el, stage);
  host.append(rail, scrim, sheet, tabbar.el);
  attachSwipe(stage, (dir) => actions.stepPeriod(dir));
  trackViewport();

  let current = null;
  let last = { view: null, key: null };

  function animateStage(kind) {
    const el = stage.firstElementChild;
    if (!el || reducedMotion() || !el.animate) return;
    const frames =
      kind === 'view'
        ? [{ opacity: 0, transform: 'translateY(10px) scale(.995)' }, { opacity: 1, transform: 'none' }]
        : [{ opacity: 0, transform: `translateX(${kind * 28}px)` }, { opacity: 1, transform: 'none' }];
    el.animate(frames, { duration: kind === 'view' ? 280 : 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  function render() {
    const state = store.get();
    const { view } = state.data.settings;
    applyTheme(state.data.settings.theme);
    host.classList.toggle('is-rail-open', Boolean(state.ui.railOpen));

    const key = periodKey(state);
    const sameView = last.view === view;
    const scrollTop = sameView && current?.grid ? current.grid.scroller.scrollTop : undefined;
    const fx = store.consumeChange()?.fx || null;
    const focusKey = stage.contains(document.activeElement) ? document.activeElement.closest?.('.blk')?.dataset.key : null;

    current?.destroy?.();
    current = VIEWS[view](state, { scrollTop, fx });
    stage.replaceChildren(current.el);
    current.mount();
    if (focusKey) stage.querySelector(`.blk[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });

    if (last.view) {
      if (!sameView) animateStage('view');
      else if (key !== last.key) animateStage(key > last.key ? 1 : -1);
    }
    last = { view, key };

    bar.update(state, current.info, (k) => current.grid?.flash(k));
    strip.update(state);
    tabbar.update(state);
    rail.replaceChildren(...renderRail(state));
  }

  let queued = false;
  store.subscribe(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  });

  /* ------------------------------------------------------ Raccourcis clavier */
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const label = e.shiftKey ? store.redo() : store.undo();
      if (label) toast(`${e.shiftKey ? 'Rétabli' : 'Annulé'} : ${label.toLowerCase()}`);
      return;
    }
    if (mod || e.altKey) return;
    const onBlock = t.closest?.('.blk');
    if (e.key === 'ArrowLeft' && !onBlock) actions.stepPeriod(-1);
    else if (e.key === 'ArrowRight' && !onBlock) actions.stepPeriod(1);
    else if (e.key === 't') actions.goToday();
    else if (e.key === 'n') {
      e.preventDefault();
      openSessionDialog({ mode: 'create' });
    } else if (e.key === '1') actions.setView('day');
    else if (e.key === '2') actions.setView('week');
    else if (e.key === '3') actions.setView('month');
  });

  window.matchMedia('(min-width: 1100px)').addEventListener('change', () => store.get().ui.railOpen && store.setUi({ railOpen: false }));
  render();
  return { render, nextWeek: () => addDays(store.get().ui.cursor, 7) };
}
