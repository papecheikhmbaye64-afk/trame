/** Panneau « Matières » : création, modification et suppression, avec une identité visuelle (couleur) par matière. */
import { h } from '../lib/dom.js';
import { fmtDuration } from '../lib/dates.js';
import { PALETTE, TYPES, TYPE_KEYS } from '../domain/model.js';
import { weeklyMinutes } from '../domain/occurrences.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { confirmDialog, createModal } from './overlays.js';
import { field, swatches } from './widgets.js';

export function openSubjectsPanel({ focusId = null } = {}) {
  const m = createModal({ title: 'Matières', kind: 'sheet', className: 'sheet-subjects' });
  let openId = focusId;
  const list = h('div.sub-list');
  const addBtn = h('button.btn.btn-primary', { type: 'button', onclick: add }, 'Nouvelle matière');
  m.foot.append(addBtn);
  m.body.append(list);

  function add() {
    const { data } = ctx.store.get();
    openId = actions.createSubject({ name: 'Nouvelle matière', code: '', color: PALETTE[data.subjects.length % PALETTE.length].hex, types: ['CM', 'TD', 'TP'] });
    render();
    const input = list.querySelector('.sub-form input');
    input?.focus();
    input?.select();
    list.querySelector('.sub-row.is-open')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function row(s) {
    const { data } = ctx.store.get();
    const isOpen = openId === s.id;
    const mins = weeklyMinutes(data, s.id);
    const count = data.sessions.filter((x) => x.subjectId === s.id).length;
    const nameEl = h('span.sub-name', s.name);
    const codeEl = h('span.sub-code', s.code || '');
    const dot = h('span.sub-dot', { style: { '--c': s.color } });

    const head = h(
      'button.sub-head',
      {
        type: 'button',
        'aria-expanded': String(isOpen),
        onclick: () => {
          openId = isOpen ? null : s.id;
          render();
        },
      },
      dot,
      h('span.sub-titles', nameEl, codeEl),
      h('span.sub-hours', mins ? `${fmtDuration(mins)} par semaine` : count ? 'Séances ponctuelles' : 'Aucune séance'),
    );

    let form = null;
    if (isOpen) {
      const commitName = (input) => {
        const val = input.value.trim();
        if (!val) {
          input.value = s.name;
          return;
        }
        if (val !== s.name) actions.patchSubject(s.id, { name: val });
      };
      const typeChips = TYPE_KEYS.map((k) =>
        h(
          'button.chip.chip-sm',
          {
            type: 'button',
            'aria-pressed': String(s.types.includes(k)),
            title: TYPES[k].label,
            onclick: (e) => {
              const cur = ctx.store.get().data.subjects.find((x) => x.id === s.id);
              const has = cur.types.includes(k);
              const types = has ? cur.types.filter((t) => t !== k) : [...cur.types, k];
              if (!types.length) return;
              actions.patchSubject(s.id, { types: TYPE_KEYS.filter((t) => types.includes(t)) });
              e.currentTarget.setAttribute('aria-pressed', String(!has));
            },
          },
          k === 'ACT' ? 'Activité' : k,
        ),
      );
      form = h(
        'div.sub-form',
        field('Nom', h('input.input', { id: `sn-${s.id}`, type: 'text', value: s.name, maxlength: 60, oninput: (e) => (nameEl.textContent = e.target.value || s.name), onchange: (e) => commitName(e.target) }), { id: `sn-${s.id}` }),
        field('Code ou référence', h('input.input', { id: `sc-${s.id}`, type: 'text', value: s.code, maxlength: 24, placeholder: 'Ex. INF201', oninput: (e) => (codeEl.textContent = e.target.value), onchange: (e) => actions.patchSubject(s.id, { code: e.target.value.trim() }) }), { id: `sc-${s.id}` }),
        field('Types de séance proposés', h('div.chips.chips-sm', typeChips)),
        field(
          'Couleur',
          swatches({
            value: s.color,
            onChange: (hex) => {
              dot.style.setProperty('--c', hex);
              actions.patchSubject(s.id, { color: hex });
            },
          }),
        ),
        h(
          'div.sub-danger',
          h(
            'button.btn.btn-quiet-danger',
            {
              type: 'button',
              onclick: async () => {
                const ok = await confirmDialog({
                  title: 'Supprimer la matière',
                  text: count ? `« ${s.name} » et ses ${count} séance${count > 1 ? 's' : ''} seront supprimées de l’emploi du temps.` : `« ${s.name} » sera supprimée.`,
                  confirm: 'Supprimer',
                  danger: true,
                });
                if (!ok) return;
                actions.deleteSubject(s.id);
                openId = null;
                render();
              },
            },
            'Supprimer la matière',
          ),
        ),
      );
    }
    return h('div.sub-row', { class: isOpen ? 'is-open' : '' }, head, form);
  }

  function render() {
    const { data } = ctx.store.get();
    list.replaceChildren(
      ...(data.subjects.length ? data.subjects.map(row) : [h('p.empty-text', 'Aucune matière pour le moment. Créez-en une pour commencer à remplir l’emploi du temps.')]),
    );
  }
  render();
  if (focusId) list.querySelector('.sub-row.is-open')?.scrollIntoView({ block: 'nearest' });
  return m;
}
