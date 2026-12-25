/** Vue journée : une colonne détaillée et le déroulé de la journée, pauses comprises. */
import { h } from '../lib/dom.js';
import { fmtDayLong, fmtDuration, fmtTime } from '../lib/dates.js';
import { plural } from '../lib/util.js';
import { PERIOD_KINDS, TYPES } from '../domain/model.js';
import { expand } from '../domain/occurrences.js';
import { conflictMap } from '../domain/conflicts.js';
import { buildGrid } from './grid.js';
import { gridHandlers } from './handlers.js';
import { openSessionMenu } from './sessionMenu.js';
import { openSessionDialog } from './sessionDialog.js';

function agenda(state, date, occs, conflicts) {
  const { data } = state;
  const periods = data.periods.filter((p) => p.start <= date && date <= p.end);
  const total = occs.reduce((n, o) => n + (o.end - o.start), 0);

  const head = h(
    'header.ag-head',
    h('h2.ag-title', 'Programme'),
    occs.length > 0
      ? h('p.ag-sum', `${plural(occs.length, 'séance')}, ${fmtDuration(total)} de cours, de ${fmtTime(occs[0].start)} à ${fmtTime(Math.max(...occs.map((o) => o.end)))}.`)
      : h('p.ag-sum', 'Rien de prévu ce jour.'),
  );

  const periodRows = periods.map((p) => h('p.ag-period', { style: { '--pc': PERIOD_KINDS[p.kind].color } }, h('span.ag-period-dot'), p.name));

  const rows = [];
  let reach = null;
  occs.forEach((o) => {
    if (reach !== null && o.start - reach >= 30) {
      rows.push(h('li.ag-gap', h('span', `Libre ${fmtDuration(o.start - reach)}`), h('span.ag-gap-range', `${fmtTime(reach)} – ${fmtTime(o.start)}`)));
    }
    reach = Math.max(reach ?? 0, o.end);
    const clash = conflicts.has(o.key);
    rows.push(
      h(
        'li',
        h(
          'button.ag-row',
          { type: 'button', class: clash ? 'has-conflict' : '', style: { '--c': o.subject?.color || '#C9CEDA' }, onclick: (e) => openSessionMenu(o, e.currentTarget, { pointerType: 'pointer' }) },
          h('span.ag-time', h('b', fmtTime(o.start)), h('span', fmtTime(o.end))),
          h('span.ag-bar'),
          h(
            'span.ag-main',
            h('span.ag-name', o.subject?.name, h('span.type-pill', { title: TYPES[o.type]?.label }, TYPES[o.type]?.short)),
            h('span.ag-meta', `${TYPES[o.type]?.label || ''}, ${fmtDuration(o.end - o.start)}`),
            clash && h('span.ag-clash', 'Chevauche une autre séance'),
          ),
        ),
      ),
    );
  });

  const empty =
    occs.length === 0 &&
    h('div.ag-empty', h('button.btn.btn-soft', { type: 'button', onclick: () => openSessionDialog({ mode: 'create', prefill: { date } }) }, 'Ajouter une séance'));

  return h('aside.ag', { 'aria-label': `Programme du ${fmtDayLong(date)}` }, head, periodRows, h('ol.ag-list', rows), empty);
}

export function dayView(state, { scrollTop, fx }) {
  const date = state.ui.cursor;
  const occs = expand(state.data, date, date, { hidden: state.ui.hidden });
  const conflicts = conflictMap(occs);
  const grid = buildGrid({ days: [date], occs, state, mode: 'day', scrollTop, fx, handlers: gridHandlers() });
  return {
    el: h('div.dv', grid.el, agenda(state, date, occs, conflicts), occs.length === 0 && h('p.dv-empty', 'Rien de prévu ce jour.')),
    grid,
    mount: grid.mount,
    destroy: grid.destroy,
    info: { count: occs.length, conflictKeys: [...conflicts.keys()], range: [date, date] },
  };
}
