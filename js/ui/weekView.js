/** Vue semaine : le cœur de l'application. */
import { addDays, startOfWeek, weekday } from '../lib/dates.js';
import { expand } from '../domain/occurrences.js';
import { conflictMap } from '../domain/conflicts.js';
import { buildGrid } from './grid.js';
import { gridHandlers } from './handlers.js';

export function weekDays(state) {
  const { data, ui } = state;
  const st = data.settings;
  const start = startOfWeek(ui.cursor, st.firstDay);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => st.visibleDays.includes(weekday(d)));
  return { start, end: addDays(start, 6), days: days.length ? days : [start] };
}

export function weekView(state, { scrollTop, fx }) {
  const { days, start, end } = weekDays(state);
  const occs = expand(state.data, start, end, { hidden: state.ui.hidden }).filter((o) => days.includes(o.date));
  const grid = buildGrid({ days, occs, state, mode: 'week', scrollTop, fx, handlers: gridHandlers() });
  const conflicts = conflictMap(occs);
  return {
    el: grid.el,
    grid,
    mount: grid.mount,
    destroy: grid.destroy,
    info: { count: occs.length, conflictKeys: [...conflicts.keys()], range: [start, end] },
  };
}
