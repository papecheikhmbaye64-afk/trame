/**
 * Grille horaire partagée par la vue semaine (plusieurs colonnes) et la vue jour (une colonne).
 * Les blocs sont positionnés en CSS à partir de variables (--s, --e, --d0, --hour-h) :
 * ajuster la hauteur d'une heure ne demande donc aucun nouveau rendu.
 */
import { h, marker } from '../lib/dom.js';
import { JOURS, JOURS_COURTS, fmtDayLong, fmtDuration, fmtTime, nowMinutes, parts, todayIso, weekday } from '../lib/dates.js';
import { PERIOD_KINDS, TYPES } from '../domain/model.js';
import { conflictMap, freeGaps, layoutDay } from '../domain/conflicts.js';
import { inkOn } from '../lib/color.js';
import { clamp, isCoarse } from '../lib/util.js';
import { ctx } from './context.js';
import { getActiveKey } from './selection.js';
import { attachInteractions } from './drag.js';

function describe(occ, clashes) {
  const type = TYPES[occ.type]?.label || '';
  const bits = [occ.subject?.name || 'Séance', type, `${fmtDayLong(occ.date)} de ${fmtTime(occ.start)} à ${fmtTime(occ.end)}`];
  if (clashes?.length) bits.push(`chevauche ${clashes.map((c) => c.subject?.name).join(', ')}`);
  return bits.join(', ');
}

/** Abréviation pour les colonnes trop étroites pour un nom : ses trois premières lettres. */
const shortName = (s) => (s?.name || 'Séance').slice(0, 3);

export function buildBlock(occ, layout, clashes, { fx }) {
  const color = occ.subject?.color || '#C9CEDA';
  const el = h(
    'div.blk',
    {
      role: 'button',
      tabindex: 0,
      'aria-label': describe(occ, clashes),
      dataset: { key: occ.key },
      class: [clashes?.length ? 'has-conflict' : '', occ.moved ? 'is-moved' : '', getActiveKey() === occ.key ? 'is-selected' : '', fx?.ids.includes(occ.sessionId) ? `fx-${fx.kind}` : ''].join(' '),
      style: { '--s': occ.start, '--e': occ.end, '--col': layout?.col ?? 0, '--cols': layout?.cols ?? 1, '--c': color, '--bi': inkOn(color) },
    },
    h('span.grip.grip-top', { 'aria-hidden': 'true' }),
    h('div.blk-name', occ.subject?.name || 'Séance'),
    h('div.blk-short', { 'aria-hidden': 'true' }, shortName(occ.subject)),
    h('div.blk-time', h('span.t-full', `${fmtTime(occ.start)} – ${fmtTime(occ.end)}`), h('span.t-short', fmtTime(occ.start)), h('span.type-pill', { title: TYPES[occ.type]?.label }, TYPES[occ.type]?.short || occ.type)),
    clashes?.length > 0 && h('span.blk-warn', { title: `Chevauche ${clashes.map((c) => c.subject?.name).join(', ')}` }, marker('rendu', 14)),
    h('span.grip.grip-bottom', { 'aria-hidden': 'true' }),
  );
  return el;
}

export function buildGrid({ days, occs, state, mode, scrollTop, fx, handlers }) {
  const { data } = state;
  const st = data.settings;
  // La grille s'élargit toujours assez pour montrer les séances hors de la plage choisie.
  const d0 = Math.min(st.dayStart, ...occs.map((o) => Math.floor(o.start / 60))) * 60;
  const d1 = Math.max(st.dayEnd, ...occs.map((o) => Math.ceil(o.end / 60))) * 60;
  const hours = (d1 - d0) / 60;
  const today = todayIso();
  const conflicts = conflictMap(occs);
  const byDay = new Map(days.map((d) => [d, []]));
  for (const o of occs) byDay.get(o.date)?.push(o);
  const occMap = new Map(occs.map((o) => [o.key, o]));
  const periodsOn = (iso) => data.periods.filter((p) => p.start <= iso && iso <= p.end);
  const suspension = (iso) => data.periods.find((p) => p.suspends && p.start <= iso && iso <= p.end);

  const headCell = (iso) => {
    const ps = periodsOn(iso);
    return h(
      'button.tg-day',
      { type: 'button', class: iso === today ? 'is-today' : '', 'aria-label': `Ouvrir ${fmtDayLong(iso)}`, disabled: mode === 'day', onclick: () => handlers.onOpenDay(iso) },
      h('span.tg-dow', mode === 'day' ? JOURS[weekday(iso)] : JOURS_COURTS[weekday(iso)]),
      h('span.tg-dnum', parts(iso).d),
      ps.length > 0 &&
        h(
          'span.tg-periods',
          ps.slice(0, 2).map((p) => h('span.tg-period', { style: { '--pc': PERIOD_KINDS[p.kind].color }, title: p.name }, marker(p.kind, 10), h('span', p.name))),
        ),
    );
  };

  const column = (iso) => {
    const list = byDay.get(iso);
    const lay = layoutDay(list);
    const off = suspension(iso);
    const gaps = st.showFree
      ? freeGaps(list, 45)
          .map((g) => ({ start: Math.max(g.start, d0), end: Math.min(g.end, d1) }))
          .filter((g) => g.end - g.start >= 45)
      : [];
    return h(
      'div.tg-col',
      { dataset: { date: iso }, class: [iso === today ? 'is-today' : '', off ? 'is-off' : ''].join(' ') },
      off && h('div.tg-off', marker('vacances', 18), h('span', off.name)),
      gaps.map((g) => h('div.tg-gap', { style: { '--s': g.start, '--e': g.end } }, h('span', h('span.tg-gap-word', 'Libre '), fmtDuration(g.end - g.start)))),
      list.map((o) => buildBlock(o, lay.get(o.key), conflicts.get(o.key), { fx })),
      iso === today && h('div.tg-now', { 'aria-hidden': 'true' }),
    );
  };

  const nowTag = h('div.tg-now-tag', { 'aria-hidden': 'true' }, h('span'));
  const canvas = h(
    'div.tg-canvas',
    h('div.tg-time', Array.from({ length: hours + 1 }, (_, i) => h('span.tg-hour', { style: { '--i': i }, dataset: { min: d0 + i * 60 } }, fmtTime(d0 + i * 60)))),
    h('div.tg-lines', [...Array.from({ length: hours + 1 }, (_, i) => h('span.tg-line', { style: { '--i': i } })), ...Array.from({ length: hours }, (_, i) => h('span.tg-line.is-half', { style: { '--i': i + 0.5 } }))]),
    days.map(column),
    days.includes(today) && nowTag,
  );
  const head = h('div.tg-head', h('div.tg-corner'), days.map(headCell));
  const scroller = h('div.tg-scroll', head, canvas);
  const root = h('div.tg', { dataset: { mode }, style: { '--d0': d0, '--hours': hours, '--n': days.length } }, scroller);

  /* ----------------------------------------------- Hauteur d'une heure */
  let hourPx = 56;
  const fit = () => {
    const avail = scroller.clientHeight - head.offsetHeight - 28;
    hourPx = clamp(avail / hours, isCoarse() ? 54 : 46, 112);
    root.style.setProperty('--hour-h', `${hourPx}px`);
  };
  const ro = new ResizeObserver(() => fit());

  /* --------------------------------------------------- Repère « maintenant » */
  const hourLabels = [...canvas.querySelectorAll('.tg-hour')];
  const nowLine = canvas.querySelector('.tg-now');
  const updateNow = () => {
    if (!nowLine) return;
    const m = nowMinutes();
    const inside = m >= d0 && m <= d1;
    root.style.setProperty('--now', m);
    nowLine.hidden = !inside;
    nowTag.hidden = !inside;
    nowTag.firstChild.textContent = fmtTime(m);
    hourLabels.forEach((l) => l.classList.toggle('is-covered', inside && Math.abs(Number(l.dataset.min) - m) < 22));
  };
  let timer = 0;

  attachInteractions(root, {
    days,
    occs: occMap,
    d0,
    d1,
    step: st.snap,
    getData: () => ctx.store.get().data,
    hidden: () => ctx.store.get().ui.hidden,
    ...handlers,
  });

  return {
    el: root,
    scroller,
    mount() {
      fit();
      ro.observe(scroller);
      if (scrollTop != null) {
        scroller.scrollTop = scrollTop;
      } else if (canvas.offsetHeight + head.offsetHeight > scroller.clientHeight + 4) {
        const nowM = nowMinutes();
        const first = occs.length ? Math.min(...occs.map((o) => o.start)) : d0;
        const focus = days.includes(today) && nowM >= d0 && nowM <= d1 ? nowM - 90 : first - 45;
        scroller.scrollTop = Math.max(0, ((focus - d0) / 60) * hourPx);
      }
      updateNow();
      timer = setInterval(updateNow, 30000);
    },
    destroy() {
      ro.disconnect();
      clearInterval(timer);
    },
    flash(key) {
      const el = root.querySelector(`.blk[data-key="${CSS.escape(key)}"]`);
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.remove('fx-flash');
      void el.offsetWidth;
      el.classList.add('fx-flash');
    },
  };
}
