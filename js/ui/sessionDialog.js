/** Formulaire de séance : création, modification (avec portée sur une série) et duplication. */
import { h, icon, marker } from '../lib/dom.js';
import { JOURS, addDays, fmtDayLong, fmtDayShort, fmtDuration, fmtTime, parseTime, weekday } from '../lib/dates.js';
import { PALETTE, REPEATS, TYPES, TYPE_KEYS } from '../domain/model.js';
import { conflictsWith } from '../domain/conflicts.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { createModal } from './overlays.js';
import { field, segmented, swatches, textInput } from './widgets.js';
import { SCOPE_LABELS, deleteFlow, scopesFor } from './flows.js';

const DURATIONS = [45, 60, 90, 120, 180];

function nextVisibleDay(iso, visible) {
  let d = iso;
  for (let i = 0; i < 7; i++) {
    d = addDays(d, 1);
    if (visible.includes(weekday(d))) return d;
  }
  return addDays(iso, 1);
}

export function openSessionDialog({ mode, occ, prefill }) {
  const { data, ui } = ctx.store.get();
  const st = data.settings;
  const session = occ ? data.sessions.find((s) => s.id === occ.sessionId) : null;

  /* --------------------------------------------------------- Valeurs initiales */
  let v;
  if (mode === 'create') {
    const start = prefill?.start ?? Math.max(st.dayStart * 60, 9 * 60);
    const date = prefill?.date ?? ui.cursor;
    const first = data.subjects[0];
    v = {
      subjectId: first?.id || '',
      type: first?.types[0] || 'CM',
      date,
      start,
      end: Math.min(start + 90, 1440),
      repeat: 'weekly',
      until: date <= st.semesterEnd ? st.semesterEnd : '',
    };
  } else {
    const o = occ;
    v = {
      subjectId: o.subjectId,
      type: o.type,
      date: o.date,
      start: o.start,
      end: o.end,
      repeat: session.repeat,
      until: session.until || '',
    };
    if (mode === 'duplicate') {
      v.date = nextVisibleDay(o.date, st.visibleDays);
      if (v.repeat !== 'none' && v.until && v.until < v.date) v.until = st.semesterEnd;
    }
  }
  const editing = mode === 'edit';
  const series = editing && session.repeat !== 'none';
  let scope = 'one';
  let creating = data.subjects.length === 0;
  const draft = { name: '', color: PALETTE[data.subjects.length % PALETTE.length].hex };

  const title = { create: 'Nouvelle séance', edit: 'Modifier la séance', duplicate: 'Dupliquer la séance' }[mode];
  const m = createModal({ title, className: 'dialog-session' });

  const subjectOf = (id) => data.subjects.find((s) => s.id === id);
  const typesFor = () => {
    const base = creating ? TYPE_KEYS : subjectOf(v.subjectId)?.types || TYPE_KEYS;
    return base.includes(v.type) ? base : [...base, v.type];
  };
  const lockedRepeat = () => editing && series && scope === 'one';

  /* ---------------------------------------------------------------- Éléments vivants */
  const note = h('div.note-slot', { 'aria-live': 'polite' });
  const timeError = h('p.field-error', { role: 'alert', hidden: true });
  const durationHint = h('span.field-hint.inline');
  const saveBtn = h('button.btn.btn-primary', { type: 'button', onclick: () => save() }, editing ? 'Enregistrer' : 'Ajouter');
  const dateInput = h('input.input', { id: 'f-date', type: 'date', value: v.date, required: true, oninput: (e) => e.target.value && ((v.date = e.target.value), refresh()) });
  const startInput = h('input.input', { id: 'f-start', type: 'time', step: 300, value: fmtTime(v.start), oninput: (e) => onStart(parseTime(e.target.value)) });
  const endInput = h('input.input', { id: 'f-end', type: 'time', step: 300, value: endValue(), oninput: (e) => onEnd(parseTime(e.target.value)) });
  const durationChips = DURATIONS.map((d) => h('button.chip.chip-sm', { type: 'button', dataset: { d }, onclick: () => setDuration(d) }, fmtDuration(d)));
  const weekdayHint = h('span.field-hint.inline');
  const repeatHint = h('p.field-hint');

  // Un champ heure ne connaît pas « 24:00 » : minuit en fin de séance s'écrit « 00:00 ».
  function endValue() {
    return fmtTime(v.end % 1440);
  }

  function onStart(min) {
    if (min == null) return;
    const dur = v.end - v.start;
    v.start = min;
    if (dur > 0) {
      v.end = Math.min(1440, min + dur);
      endInput.value = endValue();
    }
    refresh();
  }
  function onEnd(min) {
    if (min == null) return;
    v.end = min === 0 ? 1440 : min;
    refresh();
  }
  function setDuration(d) {
    v.end = Math.min(1440, v.start + d);
    endInput.value = endValue();
    refresh();
  }

  function clashes() {
    if (!v.date || v.end <= v.start) return [];
    return conflictsWith(data, { date: v.date, start: v.start, end: v.end, ignoreKey: editing ? occ.key : null }, { hidden: ui.hidden });
  }

  function refresh() {
    const bad = v.end <= v.start;
    timeError.hidden = !bad;
    timeError.textContent = bad ? 'L’heure de fin doit suivre l’heure de début.' : '';
    durationHint.textContent = bad ? '' : `Durée ${fmtDuration(v.end - v.start)}`;
    durationChips.forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.d) === v.end - v.start)));
    weekdayHint.textContent = v.date ? fmtDayLong(v.date) : '';
    if (v.repeat !== 'none' && v.date) {
      const day = `${JOURS[weekday(v.date)]}s`;
      repeatHint.textContent = `Tous les ${day}${v.repeat === 'biweekly' ? ', une semaine sur deux' : ''}${v.until ? `, jusqu’au ${fmtDayShort(v.until)}` : ', sans date de fin'}`.replace(/\.?$/, '.');
    }
    const list = clashes();
    note.replaceChildren(
      ...(list.length
        ? [
            h(
              'div.note.note-alert',
              marker('rendu', 14),
              h(
                'span',
                `Chevauche ${list
                  .slice(0, 2)
                  .map((c) => `${c.subject?.name} (${fmtDayShort(c.date)}, ${fmtTime(c.start)} – ${fmtTime(c.end)})`)
                  .join(', ')}${list.length > 2 ? ` et ${list.length - 2} autre${list.length > 3 ? 's' : ''}` : ''}. L’enregistrement reste possible.`,
              ),
            ),
          ]
        : []),
    );
    saveBtn.disabled = bad || !v.date || (creating && !draft.name.trim());
  }

  /* ------------------------------------------------------------------ Sections */
  function subjectSection() {
    const locked = editing && series && scope === 'one';
    const chips = data.subjects.map((s) =>
      h(
        'button.chip',
        {
          type: 'button',
          'aria-pressed': String(!creating && s.id === v.subjectId),
          disabled: locked,
          onclick: () => {
            creating = false;
            v.subjectId = s.id;
            if (!s.types.includes(v.type)) v.type = s.types[0];
            render();
          },
        },
        h('span.chip-dot', { style: { '--c': s.color } }),
        h('span.chip-label', s.name),
      ),
    );
    chips.push(
      h(
        'button.chip.chip-add',
        {
          type: 'button',
          'aria-pressed': String(creating),
          disabled: locked,
          onclick: () => {
            creating = true;
            render();
            body.querySelector('#f-newname')?.focus();
          },
        },
        icon.plus(),
        'Nouvelle matière',
      ),
    );
    return h(
      'section.form-sec',
      field('Matière', h('div.chips.chips-subjects', chips), { hint: locked ? 'Pour changer de matière, choisissez « Celle-ci et les suivantes » ou « Toutes les séances ».' : undefined }),
      creating &&
        h(
          'div.inline-form',
          field('Nom de la matière', textInput({ id: 'f-newname', value: draft.name, placeholder: 'Ex. Chimie organique', maxlength: 60, onInput: (val) => ((draft.name = val), refresh()) }), { id: 'f-newname' }),
          field('Couleur', swatches({ value: draft.color, onChange: (hex) => (draft.color = hex) })),
        ),
    );
  }

  function typeSection() {
    const keys = typesFor();
    return h(
      'section.form-sec',
      field(
        'Type de séance',
        segmented({
          options: keys.map((k) => ({ value: k, label: k === 'ACT' ? 'Activité' : k })),
          value: v.type,
          label: 'Type de séance',
          onChange: (val) => ((v.type = val), refresh()),
        }),
        { hint: TYPES[v.type]?.label },
      ),
    );
  }

  function whenSection() {
    return h(
      'section.form-sec',
      h('div.field-row.three', field('Date', dateInput, { id: 'f-date' }), field('Début', startInput, { id: 'f-start' }), field('Fin', endInput, { id: 'f-end' })),
      h('div.field-meta', weekdayHint, durationHint),
      timeError,
      h('div.chips.chips-sm', { role: 'group', 'aria-label': 'Durées usuelles' }, durationChips),
    );
  }

  function repeatSection() {
    if (lockedRepeat()) return null;
    const untilInput = h('input.input', { id: 'f-until', type: 'date', value: v.until, oninput: (e) => ((v.until = e.target.value), refresh()) });
    return h(
      'section.form-sec',
      field(
        'Répétition',
        segmented({
          options: Object.entries(REPEATS).map(([value, label]) => ({ value, label })),
          value: v.repeat,
          label: 'Répétition',
          onChange: (val) => {
            v.repeat = val;
            if (val !== 'none' && !v.until && v.date <= st.semesterEnd) v.until = st.semesterEnd;
            render();
          },
        }),
      ),
      v.repeat !== 'none' &&
        h(
          'div.repeat-until',
          field('Jusqu’au', untilInput, { id: 'f-until', hint: 'Laisser vide pour répéter sans fin.' }),
          h('button.btn.btn-soft.btn-sm', { type: 'button', onclick: () => ((v.until = st.semesterEnd), render()) }, 'Fin du semestre'),
        ),
      v.repeat !== 'none' && repeatHint,
    );
  }

  function scopeSection() {
    if (!series) return null;
    const allowed = scopesFor(occ);
    return h(
      'section.form-sec.scope',
      field(
        'Appliquer à',
        segmented({
          options: allowed.map((k) => ({ value: k, label: SCOPE_LABELS[k] })),
          value: scope,
          label: 'Portée de la modification',
          onChange: (val) => {
            scope = val;
            render();
          },
        }),
      ),
    );
  }

  /* --------------------------------------------------------------------- Rendu */
  const body = m.body;
  function render() {
    const scrollTop = body.scrollTop;
    body.replaceChildren(...[scopeSection(), subjectSection(), typeSection(), whenSection(), repeatSection(), note].filter(Boolean));
    body.scrollTop = scrollTop;
    refresh();
  }

  function save() {
    if (saveBtn.disabled) return;
    const newSubject = creating
      ? { name: draft.name.trim(), color: draft.color, code: '', types: [...TYPE_KEYS] }
      : null;
    const values = { ...v, subjectId: creating ? '' : v.subjectId, until: v.repeat === 'none' ? null : v.until || null };
    if (editing) actions.updateOccurrence(occ, values, scope, newSubject);
    else actions.createSession(values, newSubject);
    m.close();
  }

  if (editing) m.foot.append(h('button.btn.btn-quiet-danger.push-left', { type: 'button', onclick: async () => ((await deleteFlow(occ)) ? m.close() : null) }, 'Supprimer'));
  m.foot.append(h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), saveBtn);
  m.dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'date' && e.target.type !== 'time') {
      e.preventDefault();
      save();
    }
  });
  render();
  return m;
}
