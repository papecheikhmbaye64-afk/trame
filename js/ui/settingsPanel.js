/** Panneau « Réglages » : thème, semaine, plage horaire, affichage, semestre et sauvegarde. */
import { h } from '../lib/dom.js';
import { JOURS_COURTS } from '../lib/dates.js';
import { emptyData, seedData } from '../domain/model.js';
import { ctx } from './context.js';
import { confirmDialog, createModal, toast } from './overlays.js';
import { row, segmented, toggle } from './widgets.js';
import { parseImport, serialize, storageWorks } from '../state/persist.js';

export function openSettingsPanel() {
  const m = createModal({ title: 'Réglages', kind: 'sheet', className: 'sheet-settings' });
  const store = ctx.store;
  const set = (patch) => store.updateSettings(patch);
  const body = m.body;

  const section = (title, ...children) => h('section.set-sec', h('h3.set-title', title), ...children);

  function render() {
    const st = store.get().data.settings;
    const order = Array.from({ length: 7 }, (_, i) => (st.firstDay + i) % 7);
    const hourOptions = (from, to, sel, onChange, label) =>
      h(
        'select.input.select',
        { 'aria-label': label, value: String(sel), onchange: (e) => onChange(Number(e.target.value)) },
        Array.from({ length: to - from + 1 }, (_, i) => h('option', { value: String(from + i) }, `${String(from + i).padStart(2, '0')}:00`)),
      );

    const scroll = body.scrollTop;
    body.replaceChildren(
      section(
        'Apparence',
        row(
          'Thème',
          segmented({
            options: [
              { value: 'auto', label: 'Auto' },
              { value: 'light', label: 'Clair' },
              { value: 'dark', label: 'Sombre' },
            ],
            value: st.theme,
            label: 'Thème',
            onChange: (theme) => set({ theme }),
          }),
          'Auto suit le réglage de l’appareil.',
        ),
      ),
      section(
        'Semaine',
        row(
          'Premier jour',
          segmented({
            options: [
              { value: 1, label: 'Lundi' },
              { value: 6, label: 'Samedi' },
              { value: 0, label: 'Dimanche' },
            ],
            value: st.firstDay,
            label: 'Premier jour de la semaine',
            onChange: (firstDay) => {
              set({ firstDay });
              render();
            },
          }),
        ),
        h(
          'div.row.row-stack',
          h('div.row-text', h('span.row-label', 'Jours affichés'), h('span.row-hint', 'Les séances d’un jour masqué restent enregistrées.')),
          h(
            'div.chips.chips-sm',
            { role: 'group', 'aria-label': 'Jours affichés' },
            order.map((d) =>
              h(
                'button.chip.chip-day',
                {
                  type: 'button',
                  'aria-pressed': String(st.visibleDays.includes(d)),
                  onclick: () => {
                    const cur = store.get().data.settings.visibleDays;
                    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d];
                    if (!next.length) return;
                    set({ visibleDays: next });
                    render();
                  },
                },
                JOURS_COURTS[d],
              ),
            ),
          ),
        ),
      ),
      section(
        'Plage horaire visible',
        row('Début', hourOptions(0, 22, st.dayStart, (dayStart) => {
          set({ dayStart, dayEnd: Math.max(store.get().data.settings.dayEnd, dayStart + 2) });
          render();
        }, 'Heure de début')),
        row('Fin', hourOptions(st.dayStart + 2, 24, st.dayEnd, (dayEnd) => set({ dayEnd }), 'Heure de fin')),
        row(
          'Pas du glisser-déposer',
          segmented({
            options: [
              { value: 15, label: '15 min' },
              { value: 30, label: '30 min' },
            ],
            value: st.snap,
            label: 'Pas du glisser-déposer',
            onChange: (snap) => set({ snap }),
          }),
        ),
      ),
      section(
        'Affichage',
        row('Périodes libres entre les séances', toggle({ checked: st.showFree, label: 'Afficher les périodes libres', onChange: (showFree) => set({ showFree }) })),
      ),
      section(
        'Semestre',
        h(
          'div.field-row',
          h('div.field', h('label.field-label', { for: 'set-sem-start' }, 'Début'), h('input.input', { id: 'set-sem-start', type: 'date', value: st.semesterStart, onchange: (e) => e.target.value && e.target.value <= st.semesterEnd && (set({ semesterStart: e.target.value }), render()) })),
          h('div.field', h('label.field-label', { for: 'set-sem-end' }, 'Fin'), h('input.input', { id: 'set-sem-end', type: 'date', value: st.semesterEnd, onchange: (e) => e.target.value && e.target.value >= st.semesterStart && (set({ semesterEnd: e.target.value }), render()) })),
        ),
        h('p.field-hint', 'Sert à numéroter les semaines et à proposer la fin des séances récurrentes.'),
      ),
      dataSection(),
    );
    body.scrollTop = scroll;
  }

  function dataSection() {
    const out = h('div.io');
    const copyBtn = h('button.btn.btn-soft', { type: 'button', onclick: copy }, 'Copier la sauvegarde');
    const importBtn = h('button.btn.btn-soft', { type: 'button', onclick: showImport }, 'Importer');
    const msg = h('p.field-hint', { 'aria-live': 'polite' });

    async function copy() {
      const text = serialize(store.get().data);
      try {
        await navigator.clipboard.writeText(text);
        msg.textContent = 'Sauvegarde copiée. Collez-la dans un fichier ou un message pour la conserver.';
        out.replaceChildren();
      } catch {
        const area = h('textarea.input.area', { readonly: true, rows: 6, 'aria-label': 'Sauvegarde', value: text });
        out.replaceChildren(area);
        area.focus();
        area.select();
        msg.textContent = 'La copie automatique est bloquée ici. Le texte est sélectionné : copiez-le à la main.';
      }
    }

    function showImport() {
      const area = h('textarea.input.area', { rows: 6, placeholder: 'Collez ici une sauvegarde Trame', 'aria-label': 'Sauvegarde à importer' });
      const file = h('input', {
        type: 'file',
        accept: '.json,application/json,text/plain',
        'aria-label': 'Choisir un fichier de sauvegarde',
        onchange: async (e) => {
          const f = e.target.files?.[0];
          if (f) area.value = await f.text();
        },
      });
      const go = h('button.btn.btn-primary', {
        type: 'button',
        onclick: async () => {
          let next;
          try {
            next = parseImport(area.value, ctx.today);
          } catch (e) {
            msg.textContent = e.message;
            return;
          }
          const ok = await confirmDialog({
            title: 'Remplacer l’emploi du temps',
            text: `La sauvegarde contient ${next.sessions.length} séance${next.sessions.length > 1 ? 's' : ''} et ${next.subjects.length} matière${next.subjects.length > 1 ? 's' : ''}. Elle remplacera l’emploi du temps actuel.`,
            confirm: 'Remplacer',
          });
          if (!ok) return;
          store.commit('Import', () => next);
          toast('Sauvegarde importée', [{ label: 'Annuler', run: () => store.undo() }]);
          render();
        },
      }, 'Remplacer l’emploi du temps');
      out.replaceChildren(area, h('div.io-actions', file, go));
      area.focus();
    }

    const reset = (title, text, confirm, build) => async () => {
      if (!(await confirmDialog({ title, text, confirm, danger: true }))) return;
      store.commit(title, build);
      toast(title === 'Tout effacer' ? 'Emploi du temps vidé' : 'Exemple rechargé', [{ label: 'Annuler', run: () => store.undo() }]);
      render();
    };

    return section(
      'Données',
      h('p.field-hint', 'Les données restent sur cet appareil, dans ce navigateur.'),
      !storageWorks() && h('p.set-warn', 'Le stockage du navigateur est indisponible : les modifications seront perdues à la fermeture. Copiez la sauvegarde pour les conserver.'),
      h('div.io-actions', copyBtn, importBtn),
      msg,
      out,
      h(
        'div.io-actions.io-danger',
        h(
          'button.btn.btn-ghost',
          {
            type: 'button',
            onclick: reset('Recharger l’exemple', 'L’emploi du temps actuel sera remplacé par l’exemple de départ.', 'Recharger', (d) => {
              const seed = seedData(ctx.today);
              return { ...seed, settings: { ...d.settings, semesterStart: seed.settings.semesterStart, semesterEnd: seed.settings.semesterEnd } };
            }),
          },
          'Recharger l’exemple',
        ),
        h(
          'button.btn.btn-quiet-danger',
          {
            type: 'button',
            onclick: reset('Tout effacer', 'Toutes les matières, séances et périodes seront supprimées. Les réglages sont conservés.', 'Tout effacer', (d) => ({ ...emptyData(ctx.today), settings: d.settings })),
          },
          'Tout effacer',
        ),
      ),
    );
  }

  render();
  return m;
}
