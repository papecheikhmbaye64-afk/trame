/** Parcours en plusieurs étapes : choix de la portée sur une série, suppression avec animation. */
import { h } from '../lib/dom.js';
import { reducedMotion } from '../lib/util.js';
import { createModal } from './overlays.js';
import { ctx } from './context.js';
import * as actions from './actions.js';
import { fmtDate } from '../lib/dates.js';

export const SCOPE_LABELS = {
  one: 'Cette séance',
  following: 'Celle-ci et les suivantes',
  all: 'Toutes les séances',
};

/** Portées proposées : « suivantes » n'a pas de sens pour la première occurrence. */
export function scopesFor(occ) {
  const s = ctx.store.get().data.sessions.find((x) => x.id === occ.sessionId);
  const first = !s || occ.origDate <= s.date;
  return first ? ['one', 'all'] : ['one', 'following', 'all'];
}

/** Demande sur quelle partie d'une série agir. Résout avec 'one' | 'following' | 'all', ou null si abandonné. */
export function askScope({ occ, title, confirm, danger = false }) {
  return new Promise((resolve) => {
    let value = 'one';
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      resolve(v);
      m.close();
    };
    const m = createModal({ title, kind: 'dialog', className: 'dialog-sm', onClose: () => finish(null) });
    const name = occ.subject?.name || 'cette séance';
    m.body.append(
      h('p.modal-text', `${name} se répète. Sur quelles séances agir ?`),
      h(
        'div.choices',
        { role: 'radiogroup' },
        scopesFor(occ).map((k) =>
          h(
            'label.choice',
            h('input', { type: 'radio', name: 'scope', value: k, checked: k === value, onchange: () => (value = k) }),
            h('span.choice-dot'),
            h('span.choice-text', SCOPE_LABELS[k], k === 'following' && h('small', `à partir du ${fmtDate(occ.origDate)}`)),
          ),
        ),
      ),
    );
    m.foot.append(
      h('button.btn.btn-ghost', { type: 'button', onclick: () => finish(null) }, 'Annuler'),
      h('button.btn', { type: 'button', class: danger ? 'btn-danger' : 'btn-primary', onclick: () => finish(value) }, confirm),
    );
  });
}

const leave = (el) => {
  if (!el || reducedMotion()) return Promise.resolve();
  el.classList.add('is-leaving');
  return new Promise((r) => setTimeout(r, 170));
};

/** Suppression : directe pour une séance ponctuelle (annulable), avec choix de portée pour une série. */
export async function deleteFlow(occ, el) {
  const target = el || document.querySelector(`.blk[data-key="${CSS.escape(occ.key)}"]`);
  if (!occ.recurring) {
    await leave(target);
    actions.deleteOccurrence(occ, 'one');
    return true;
  }
  const scope = await askScope({ occ, title: 'Supprimer une séance', confirm: 'Supprimer', danger: true });
  if (!scope) return false;
  if (scope === 'one') await leave(target);
  actions.deleteOccurrence(occ, scope);
  return true;
}
