/** Périodes importantes : vacances, examens, rendus. Les vacances masquent les séances récurrentes. */
import { h, marker } from '../lib/dom.js';
import { addDays } from '../lib/dates.js';
import { uid } from '../lib/util.js';
import { PERIOD_KINDS } from '../domain/model.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { createModal } from './overlays.js';
import { field, row, segmented, textInput, toggle } from './widgets.js';

export function openPeriodDialog({ id = null } = {}) {
  const { data, ui } = ctx.store.get();
  const existing = id ? data.periods.find((p) => p.id === id) : null;
  const p = existing
    ? { ...existing }
    : { id: uid('p'), name: '', kind: 'vacances', start: ui.cursor, end: addDays(ui.cursor, 6), suspends: true };

  const m = createModal({ title: existing ? 'Modifier la période' : 'Nouvelle période', className: 'dialog-sm' });
  const err = h('p.field-error', { role: 'alert', hidden: true }, 'La date de fin doit être le jour de début ou après.');
  const save = h('button.btn.btn-primary', { type: 'button', onclick: submit }, existing ? 'Enregistrer' : 'Ajouter');
  const suspendRow = h('div.suspend');

  function refresh() {
    const bad = !p.start || !p.end || p.end < p.start;
    err.hidden = !bad;
    save.disabled = bad;
  }
  function drawSuspend() {
    suspendRow.replaceChildren(
      row(
        'Masquer les séances récurrentes',
        toggle({ checked: p.suspends, label: 'Masquer les séances récurrentes pendant cette période', onChange: (v) => (p.suspends = v) }),
        'Les séances ponctuelles restent visibles.',
      ),
    );
  }
  function submit() {
    if (save.disabled) return;
    actions.savePeriodAction({ ...p, name: p.name.trim() || PERIOD_KINDS[p.kind].label });
    m.close();
  }

  m.body.append(
    field('Nom', textInput({ id: 'p-name', value: p.name, placeholder: 'Ex. Partiels de janvier', maxlength: 60, onInput: (v) => (p.name = v) }), { id: 'p-name' }),
    field(
      'Type',
      segmented({
        options: Object.entries(PERIOD_KINDS).map(([value, k]) => ({ value, label: h('span.seg-with-mark', { style: { color: k.color } }, marker(value, 11), h('span', k.label)) })),
        value: p.kind,
        label: 'Type de période',
        onChange: (v) => {
          p.kind = v;
          p.suspends = PERIOD_KINDS[v].suspends;
          drawSuspend();
        },
      }),
    ),
    h(
      'div.field-row',
      field('Du', h('input.input', { id: 'p-start', type: 'date', value: p.start, oninput: (e) => ((p.start = e.target.value), refresh()) }), { id: 'p-start' }),
      field('Au', h('input.input', { id: 'p-end', type: 'date', value: p.end, oninput: (e) => ((p.end = e.target.value), refresh()) }), { id: 'p-end' }),
    ),
    err,
    suspendRow,
  );
  if (existing) {
    m.foot.append(
      h('button.btn.btn-quiet-danger.push-left', { type: 'button', onclick: () => { actions.deletePeriod(p.id); m.close(); } }, 'Supprimer'),
    );
  }
  m.foot.append(h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), save);
  drawSuspend();
  refresh();
  return m;
}
