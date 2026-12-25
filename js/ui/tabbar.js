/** Barre d'onglets mobile : vues Jour, Semaine, Mois, menu, et bouton d'ajout à portée du pouce. */
import { h, icon } from '../lib/dom.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { openSessionDialog } from './sessionDialog.js';

const VIEWS = [
  { value: 'day', label: 'Jour' },
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
];

export function createTabbar() {
  const buttons = VIEWS.map((v) => h('button.tab', { type: 'button', dataset: { view: v.value }, onclick: () => actions.setView(v.value) }, v.label));
  const menu = h('button.tab', { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => ctx.store.setUi({ railOpen: true }) }, 'Menu');
  const fab = h(
    'button.fab',
    { type: 'button', 'aria-label': 'Nouvelle séance', onclick: () => openSessionDialog({ mode: 'create', prefill: { date: ctx.store.get().ui.cursor } }) },
    icon.plus(),
  );
  const el = h('nav.tabbar', { 'aria-label': 'Navigation principale' }, h('div.tabs', ...buttons, menu), fab);

  return {
    el,
    update(state) {
      const view = state.data.settings.view;
      for (const b of buttons) {
        const on = b.dataset.view === view;
        b.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      }
      menu.setAttribute('aria-expanded', String(Boolean(state.ui.railOpen)));
    },
  };
}
