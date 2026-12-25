/** Menu d'une séance : détails, couleur de la matière et actions. Popover ancré au bloc (clic droit ou tap). */
import { h } from '../lib/dom.js';
import { fmtDate, fmtDayLong, fmtDuration, fmtTime } from '../lib/dates.js';
import { REPEATS, TYPES } from '../domain/model.js';
import { conflictsWith } from '../domain/conflicts.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { closePopover, openPopover } from './overlays.js';
import { setActiveKey } from './selection.js';
import { swatches } from './widgets.js';
import { deleteFlow } from './flows.js';
import { openSessionDialog } from './sessionDialog.js';

export function repeatText(session) {
  if (!session || session.repeat === 'none') return REPEATS.none;
  return `${REPEATS[session.repeat]}${session.until ? `, jusqu’au ${fmtDate(session.until, true)}` : ''}`;
}

export function openSessionMenu(occ, anchor, info = {}) {
  const { data, ui } = ctx.store.get();
  const live = actions.liveOccurrence(occ) || occ;
  const session = data.sessions.find((s) => s.id === live.sessionId);
  const subject = live.subject;
  const clashes = conflictsWith(data, { date: live.date, start: live.start, end: live.end, ignoreKey: live.key }, { hidden: ui.hidden });
  const chip = h('span.menu-chip', { style: { '--c': subject.color } });

  const line = (label, value) => value && h('div.menu-line', h('dt', label), h('dd', value));

  const content = h(
    'div.menu',
    h('header.menu-head', chip, h('div.menu-heading', h('div.menu-title', subject.name), subject.code && h('div.menu-code', subject.code))),
    h(
      'dl.menu-lines',
      line('Quand', `${fmtDayLong(live.date)}, ${fmtTime(live.start)} – ${fmtTime(live.end)} (${fmtDuration(live.end - live.start)})`),
      line('Séance', TYPES[live.type]?.label),
      line('Répétition', repeatText(session)),
    ),
    clashes.length > 0 &&
      h('div.menu-alert', { role: 'alert' }, `Chevauche ${clashes.map((c) => `${c.subject?.name} (${fmtTime(c.start)} – ${fmtTime(c.end)})`).join(', ')}`),
    h(
      'div.menu-colors',
      h('span.menu-label', 'Couleur de la matière'),
      swatches({
        value: subject.color,
        label: 'Couleur de la matière',
        onChange: (hex) => {
          chip.style.setProperty('--c', hex);
          actions.setSubjectColor(subject.id, hex);
        },
      }),
    ),
    h(
      'div.menu-actions',
      h('button.btn.btn-primary', { type: 'button', onclick: () => { closePopover(); openSessionDialog({ mode: 'edit', occ: live }); } }, 'Modifier'),
      h('button.btn.btn-soft', { type: 'button', onclick: () => { closePopover(); openSessionDialog({ mode: 'duplicate', occ: live }); } }, 'Dupliquer'),
      h('button.btn.btn-quiet-danger', { type: 'button', onclick: () => { closePopover(); deleteFlow(live); } }, 'Supprimer'),
    ),
  );

  setActiveKey(live.key);
  const pop = openPopover({
    anchor: info.context && info.x != null ? { x: info.x, y: info.y } : anchor,
    content,
    className: 'pop-menu',
    label: subject.name,
    onClose: () => setActiveKey(null),
  });
  if (info.pointerType === 'keyboard') pop.el.focus();
}
