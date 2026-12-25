/** Barre supérieure : titre de la période, changement de vue, navigation et ajout. Construite une fois, mise à jour ensuite. */
import { gearIcon, h, icon } from '../lib/dom.js';
import { JOURS, MOIS, fmtRange, parts, semesterWeek, startOfWeek, addDays, weekday } from '../lib/dates.js';
import { plural } from '../lib/util.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { segmented } from './widgets.js';
import { openSessionDialog } from './sessionDialog.js';
import { openSettingsPanel } from './settingsPanel.js';

function titleFor(state, info) {
  const { data, ui } = state;
  const st = data.settings;
  const c = ui.cursor;
  if (st.view === 'day') return { label: JOURS[weekday(c)], big: String(parts(c).d), sub: `${MOIS[parts(c).m - 1]} ${parts(c).y}` };
  if (st.view === 'month') {
    const { m, y } = parts(c);
    return { label: MOIS[m - 1], big: String(y), sub: info.count ? plural(info.count, 'séance') : 'Aucune séance' };
  }
  const start = startOfWeek(c, st.firstDay);
  const sw = semesterWeek(start, st.semesterStart, st.semesterEnd, st.firstDay);
  const range = fmtRange(start, addDays(start, 6));
  return sw ? { label: 'Semaine', big: String(sw.n), sub: range, aria: `Semaine ${sw.n} sur ${sw.total}, ${range}` } : { label: 'Hors semestre', big: '', sub: range };
}

export function createBar() {
  const label = h('span.bt-label');
  const big = h('span.bt-big');
  const sub = h('p.bt-sub');
  const prev = h('button.icon-btn.nav-btn', { type: 'button', onclick: () => actions.stepPeriod(-1) }, icon.left());
  const next = h('button.icon-btn.nav-btn', { type: 'button', onclick: () => actions.stepPeriod(1) }, icon.right());
  const today = h('button.btn.btn-today', { type: 'button', onclick: () => actions.goToday() }, 'Aujourd’hui');
  const conflict = h('button.pill-alert', { type: 'button', hidden: true });
  const views = segmented({
    options: [
      { value: 'day', label: 'Jour' },
      { value: 'week', label: 'Semaine' },
      { value: 'month', label: 'Mois' },
    ],
    value: 'week',
    label: 'Vue',
    className: 'seg-nav',
    onChange: (v) => actions.setView(v),
  });
  const title = h('h1.bar-heading', label, ' ', big);

  const el = h(
    'header.bar',
    h(
      'div.bar-left',
      h('button.icon-btn.bar-menu', { type: 'button', 'aria-label': 'Ouvrir le menu', onclick: () => ctx.store.setUi({ railOpen: true }) }, icon.menu()),
      h('div.bar-title', title, sub),
      conflict,
    ),
    h('div.bar-center', views),
    h(
      'div.bar-right',
      h('div.nav', prev, today, next),
      h('button.gear-badge.bar-settings', { type: 'button', 'aria-label': 'Réglages', onclick: () => openSettingsPanel() }, gearIcon()),
      h('button.btn.btn-primary.bar-add', { type: 'button', onclick: () => openSessionDialog({ mode: 'create' }) }, icon.plus(), h('span', 'Nouvelle séance')),
    ),
  );

  return {
    el,
    update(state, info, flashFirstConflict) {
      const view = state.data.settings.view;
      const t = titleFor(state, info);
      label.textContent = t.label;
      big.textContent = t.big;
      big.hidden = !t.big;
      title.setAttribute('aria-label', t.aria || `${t.label} ${t.big}`.trim());
      sub.textContent = t.sub;
      views.setValue(view);
      const unit = { day: 'jour', week: 'semaine', month: 'mois' }[view];
      const fem = view === 'week';
      prev.setAttribute('aria-label', `${fem ? 'Semaine précédente' : `${unit[0].toUpperCase()}${unit.slice(1)} précédent`}`);
      next.setAttribute('aria-label', `${fem ? 'Semaine suivante' : `${unit[0].toUpperCase()}${unit.slice(1)} suivant`}`);
      const here = actions.isCurrentPeriod();
      today.classList.toggle('is-here', here);
      today.setAttribute('aria-label', fem ? 'Revenir à la semaine actuelle' : view === 'day' ? 'Revenir à aujourd’hui' : 'Revenir au mois actuel');
      const pairs = Math.floor(info.conflictKeys.length / 2) || (info.conflictKeys.length ? 1 : 0);
      conflict.hidden = pairs === 0;
      conflict.textContent = pairs ? `${plural(pairs, 'chevauchement')}` : '';
      conflict.onclick = () => flashFirstConflict(info.conflictKeys[0]);
    },
  };
}
