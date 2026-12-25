/** Colonne latérale : repère de navigation (mini-calendrier), matières et périodes. Tiroir sur tablette. */
import { gearIcon, h, icon, marker, svg } from '../lib/dom.js';
import { JOURS_INITIALES, MOIS, addDays, daysInMonth, fmtDuration, fmtRangeShort, monthStart, parts, shiftMonth, startOfWeek, todayIso, weekday } from '../lib/dates.js';
import { PERIOD_KINDS } from '../domain/model.js';
import { weeklyMinutes } from '../domain/occurrences.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { openSubjectsPanel } from './subjectsPanel.js';
import { openSettingsPanel } from './settingsPanel.js';
import { openPeriodDialog } from './periodDialog.js';

const drawerMode = () => window.matchMedia('(max-width: 1099px)').matches;
const closeDrawer = () => drawerMode() && ctx.store.setUi({ railOpen: false });

function brand() {
  const r = (x, y, w, hgt, cls) => svg('rect', { x, y, width: w, height: hgt, rx: 4, class: cls });
  return h(
    'div.brand',
    svg('svg', { viewBox: '0 0 28 28', width: 28, height: 28, 'aria-hidden': 'true', class: 'brand-mark' }, r(2, 2, 10, 16, 'bm-a'), r(16, 2, 10, 10, 'bm-b'), r(2, 22, 10, 4, 'bm-b'), r(16, 16, 10, 10, 'bm-a')),
    h('span.brand-name', 'trame'),
  );
}

function miniCalendar(state) {
  const { data, ui } = state;
  const st = data.settings;
  const today = todayIso();
  const first = ui.miniMonth || monthStart(ui.cursor);
  const gridStart = startOfWeek(first, st.firstDay);
  const rows = Math.ceil(((weekday(first) - st.firstDay + 7) % 7 + daysInMonth(first)) / 7);
  const selStart = st.view === 'week' ? startOfWeek(ui.cursor, st.firstDay) : ui.cursor;
  const selEnd = st.view === 'week' ? addDays(selStart, 6) : st.view === 'day' ? ui.cursor : null;
  const { y, m } = parts(first);

  const days = [];
  for (let i = 0; i < rows * 7; i++) {
    const d = addDays(gridStart, i);
    const inSel = selEnd && d >= selStart && d <= selEnd;
    days.push(
      h(
        'button.mc-day',
        {
          type: 'button',
          class: [d.slice(0, 7) !== first.slice(0, 7) ? 'is-out' : '', d === today ? 'is-today' : '', inSel ? 'is-sel' : '', inSel && d === selStart ? 'is-sel-start' : '', inSel && d === selEnd ? 'is-sel-end' : '', d === ui.cursor && st.view === 'day' ? 'is-cursor' : ''].join(' '),
          'aria-label': `${parts(d).d} ${MOIS[parts(d).m - 1]}`,
          'aria-current': d === today ? 'date' : null,
          onclick: () => {
            actions.go(d);
            closeDrawer();
          },
        },
        parts(d).d,
      ),
    );
  }
  return h(
    'section.mc',
    { 'aria-label': 'Calendrier' },
    h(
      'header.mc-head',
      h('h2.mc-title', `${MOIS[m - 1]} ${y}`),
      h(
        'div.mc-nav',
        h('button.rail-btn', { type: 'button', 'aria-label': 'Mois précédent', onclick: () => ctx.store.setUi({ miniMonth: monthStart(shiftMonth(first, -1)) }) }, icon.left()),
        h('button.rail-btn', { type: 'button', 'aria-label': 'Mois suivant', onclick: () => ctx.store.setUi({ miniMonth: monthStart(shiftMonth(first, 1)) }) }, icon.right()),
      ),
    ),
    h('div.mc-dow', Array.from({ length: 7 }, (_, i) => h('span', JOURS_INITIALES[(st.firstDay + i) % 7]))),
    h('div.mc-grid', days),
  );
}

function subjectsSection(state) {
  const { data, ui } = state;
  return h(
    'section.rail-sec',
    h('header.rail-sec-head', h('h2', 'Matières'), h('button.rail-link', { type: 'button', onclick: () => openSubjectsPanel() }, data.subjects.length ? 'Gérer' : 'Ajouter')),
    data.subjects.length === 0
      ? h('p.rail-empty', 'Créez une matière pour commencer.')
      : h(
          'ul.rail-subjects',
          data.subjects.map((s) => {
            const off = ui.hidden.has(s.id);
            const mins = weeklyMinutes(data, s.id);
            return h(
              'li',
              h(
                'button.rail-sub',
                { type: 'button', class: off ? 'is-off' : '', 'aria-pressed': String(!off), title: off ? 'Afficher cette matière' : 'Masquer cette matière', onclick: () => actions.toggleSubjectVisibility(s.id) },
                h('span.rail-dot', { style: { '--c': s.color } }),
                h('span.rail-sub-name', s.name),
                mins > 0 && h('span.rail-sub-h', fmtDuration(mins).replace(' ', '\u202f')),
              ),
            );
          }),
        ),
  );
}

function periodsSection(state) {
  const periods = [...state.data.periods].sort((a, b) => a.start.localeCompare(b.start));
  const today = todayIso();
  return h(
    'section.rail-sec',
    h('header.rail-sec-head', h('h2', 'Périodes'), h('button.rail-link', { type: 'button', onclick: () => openPeriodDialog() }, 'Ajouter')),
    periods.length === 0
      ? h('p.rail-empty', 'Vacances, examens, rendus : ils apparaîtront dans le mois et dans la semaine.')
      : h(
          'ul.rail-periods',
          periods.map((p) =>
            h(
              'li',
              h(
                'button.rail-period',
                { type: 'button', class: p.end < today ? 'is-past' : '', style: { '--pc': PERIOD_KINDS[p.kind].color }, onclick: () => openPeriodDialog({ id: p.id }) },
                marker(p.kind, 12),
                h('span.rail-period-name', p.name),
                h('span.rail-period-range', fmtRangeShort(p.start, p.end)),
              ),
            ),
          ),
        ),
  );
}

export function renderRail(state) {
  return [
    h(
      'div.rail-top',
      brand(),
      h('button.icon-btn.rail-close', { type: 'button', 'aria-label': 'Fermer le menu', onclick: () => ctx.store.setUi({ railOpen: false }) }, icon.close()),
    ),
    h('div.rail-scroll', miniCalendar(state), subjectsSection(state), periodsSection(state)),
    h('footer.rail-foot', h('button.rail-settings', { type: 'button', onclick: () => (closeDrawer(), openSettingsPanel()) }, h('span.gear-badge', gearIcon()), h('span', 'Réglages'), icon.right())),
  ];
}
