/** Bandeau des jours de la semaine (mobile, vue jour) : choisir un jour d'un geste, voir d'un coup d'œil où il y a cours. */
import { h } from '../lib/dom.js';
import { JOURS_COURTS, addDays, parts, startOfWeek, todayIso, weekday, fmtDayLong } from '../lib/dates.js';
import { expand } from '../domain/occurrences.js';
import * as actions from './actions.js';

export function createDayStrip() {
  const el = h('nav.daystrip', { 'aria-label': 'Jours de la semaine', hidden: true });

  return {
    el,
    update(state) {
      const { data, ui } = state;
      const st = data.settings;
      el.hidden = st.view !== 'day';
      if (el.hidden) return;
      const start = startOfWeek(ui.cursor, st.firstDay);
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => st.visibleDays.includes(weekday(d)) || d === ui.cursor);
      const colors = new Map();
      for (const o of expand(data, start, addDays(start, 6), { hidden: ui.hidden })) {
        const list = colors.get(o.date) || [];
        const c = o.subject?.color;
        if (c && !list.includes(c)) list.push(c);
        colors.set(o.date, list);
      }
      const today = todayIso();
      el.replaceChildren(
        ...days.map((d) =>
          h(
            'button.ds-day',
            {
              type: 'button',
              class: [d === ui.cursor ? 'is-sel' : '', d === today ? 'is-today' : ''].join(' '),
              'aria-label': fmtDayLong(d),
              'aria-pressed': String(d === ui.cursor),
              onclick: () => actions.go(d),
            },
            h('span.ds-dow', JOURS_COURTS[weekday(d)]),
            h('span.ds-num', String(parts(d).d)),
            h('span.ds-dots', (colors.get(d) || []).slice(0, 3).map((c) => h('span.ds-dot', { style: { '--c': c } }))),
          ),
        ),
      );
    },
  };
}
