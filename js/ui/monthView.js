/** Vue mois : les semaines d'un coup d'œil, avec les périodes importantes en bandeaux. */
import { h, marker } from '../lib/dom.js';
import { JOURS_COURTS, addDays, daysInMonth, diffDays, fmtDayLong, monthStart, parts, semesterWeek, startOfWeek, todayIso, weekday } from '../lib/dates.js';
import { plural } from '../lib/util.js';
import { fmtTime } from '../lib/dates.js';
import { PERIOD_KINDS } from '../domain/model.js';
import { expand } from '../domain/occurrences.js';
import * as actions from './actions.js';

function layoutBars(periods, weekStart, colOf) {
  const items = [];
  for (const p of periods) {
    const cols = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, i);
      if (d >= p.start && d <= p.end) {
        const c = colOf(d);
        if (c != null) cols.push(c);
      }
    }
    if (!cols.length) continue;
    items.push({ p, a: Math.min(...cols), b: Math.max(...cols), startsHere: p.start >= weekStart });
  }
  items.sort((x, y) => x.a - y.a || y.b - y.a - (x.b - x.a));
  const lanes = [];
  for (const it of items) {
    let lane = lanes.findIndex((end) => end < it.a);
    if (lane === -1) lane = lanes.length;
    lanes[lane] = it.b;
    it.lane = lane;
  }
  return { items, laneCount: lanes.length };
}

export function monthView(state) {
  const { data, ui } = state;
  const st = data.settings;
  const today = todayIso();
  const first = monthStart(ui.cursor);
  const last = addDays(first, daysInMonth(first) - 1);
  const gridStart = startOfWeek(first, st.firstDay);
  const gridEnd = addDays(startOfWeek(last, st.firstDay), 6);
  const weekCount = (diffDays(gridEnd, gridStart) + 1) / 7;
  const colDays = Array.from({ length: 7 }, (_, i) => (st.firstDay + i) % 7).filter((d) => st.visibleDays.includes(d));
  const N = colDays.length || 1;
  const colOfWeekday = (wd) => colDays.indexOf(wd);
  const occs = expand(data, gridStart, gridEnd, { hidden: ui.hidden }).filter((o) => colDays.includes(weekday(o.date)));
  const byDate = new Map();
  for (const o of occs) {
    if (!byDate.has(o.date)) byDate.set(o.date, []);
    byDate.get(o.date).push(o);
  }

  const weeks = [];
  for (let w = 0; w < weekCount; w++) {
    const ws = addDays(gridStart, w * 7);
    const we = addDays(ws, 6);
    const sw = semesterWeek(ws, st.semesterStart, st.semesterEnd, st.firstDay);
    const periods = data.periods.filter((p) => p.start <= we && p.end >= ws);
    const { items, laneCount } = layoutBars(periods, ws, (d) => {
      const c = colOfWeekday(weekday(d));
      return c < 0 ? null : c;
    });

    const cells = colDays.map((wd) => {
      const date = addDays(ws, (wd - st.firstDay + 7) % 7);
      const list = byDate.get(date) || [];
      const { d } = parts(date);
      const out = date < first || date > last;
      return h(
        'button.mo-cell',
        {
          type: 'button',
          class: [out ? 'is-out' : '', date === today ? 'is-today' : ''].join(' '),
          'aria-label': `${fmtDayLong(date)}, ${list.length ? plural(list.length, 'séance') : 'aucune séance'}`,
          onclick: () => {
            actions.go(date);
            actions.setView('day');
          },
        },
        h('span.mo-num', d === 1 ? `${d} ${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][parts(date).m - 1]}` : d),
        h(
          'span.mo-list',
          list.map((o) => h('span.mo-chip', { style: { '--c': o.subject?.color || '#C9CEDA' }, title: `${o.subject?.name}, ${fmtTime(o.start)} – ${fmtTime(o.end)}` }, h('i'), h('span.mo-chip-t', fmtTime(o.start)), h('span.mo-chip-n', o.subject?.name))),
          h('span.mo-more', { hidden: true }),
        ),
      );
    });

    weeks.push(
      h(
        'div.mo-week',
        { style: { '--lanes': laneCount } },
        h(
          'button.mo-wk',
          { type: 'button', 'aria-label': `Ouvrir la semaine du ${fmtDayLong(ws)}`, onclick: () => (actions.go(ws), actions.setView('week')) },
          sw ? `S${sw.n}` : '',
        ),
        ...cells,
        laneCount > 0 &&
          h(
            'div.mo-bars',
            items.map((it) =>
              h(
                'span.mo-bar',
                { style: { '--pc': PERIOD_KINDS[it.p.kind].color, 'grid-column': `${it.a + 1} / ${it.b + 2}`, 'grid-row': it.lane + 1 }, class: it.startsHere ? 'is-start' : '', title: it.p.name },
                it.startsHere || it.a === 0 ? [marker(it.p.kind, 10), h('span', it.p.name)] : null,
              ),
            ),
          ),
      ),
    );
  }

  const el = h(
    'div.mo',
    { style: { '--n': N, '--weeks': weekCount } },
    h('div.mo-head', h('span'), colDays.map((wd) => h('span', JOURS_COURTS[wd]))),
    h('div.mo-body', weeks),
  );

  const fitChips = () => {
    el.querySelectorAll('.mo-list').forEach((list) => {
      const chips = [...list.querySelectorAll('.mo-chip')];
      const more = list.querySelector('.mo-more');
      chips.forEach((c) => (c.hidden = false));
      more.hidden = true;
      const cap = Math.floor((list.clientHeight + 2) / ((chips[0]?.offsetHeight || 19) + 2));
      if (!cap) return;
      if (chips.length > cap) {
        const keep = Math.max(0, cap - 1);
        chips.forEach((c, i) => (c.hidden = i >= keep));
        more.textContent = `+${chips.length - keep}`;
        more.hidden = false;
      }
    });
  };
  const ro = new ResizeObserver(fitChips);

  return {
    el,
    mount() {
      ro.observe(el);
      fitChips();
    },
    destroy: () => ro.disconnect(),
    info: { count: occs.filter((o) => o.date >= first && o.date <= last).length, conflictKeys: [], range: [first, last] },
  };
}
