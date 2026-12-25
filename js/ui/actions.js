/** Actions utilisateur : orchestrent commandes du domaine, navigation et retours visuels (toasts). */
import { ctx } from './context.js';
import { toast } from './overlays.js';
import { addDays, fmtDayShort, fmtTime, shiftMonth, startOfWeek, todayIso, weekday } from '../lib/dates.js';
import { uid } from '../lib/util.js';
import { addSession, addSubject, editOccurrence, moveOccurrence, removeOccurrence, removePeriod, removeSubject, savePeriod, updateSubject, valuesOf } from '../domain/commands.js';
import { findOccurrence } from '../domain/occurrences.js';

const store = () => ctx.store;

/* ------------------------------------------------------------ Navigation */
export const go = (iso) => store().setUi({ cursor: iso, miniMonth: `${iso.slice(0, 7)}-01` });
export const goToday = () => go(todayIso());
export const setView = (view) => store().updateSettings({ view });

export function stepPeriod(dir) {
  const { ui, data } = store().get();
  const { view, visibleDays } = data.settings;
  let c = ui.cursor;
  if (view === 'week') c = addDays(c, 7 * dir);
  else if (view === 'month') c = shiftMonth(c, dir);
  else {
    for (let i = 0; i < 7; i++) {
      c = addDays(c, dir);
      if (visibleDays.includes(weekday(c))) break;
    }
  }
  go(c);
}

export function isCurrentPeriod() {
  const { ui, data } = store().get();
  const t = todayIso();
  const { view, firstDay } = data.settings;
  if (view === 'day') return ui.cursor === t;
  if (view === 'month') return ui.cursor.slice(0, 7) === t.slice(0, 7);
  return startOfWeek(ui.cursor, firstDay) === startOfWeek(t, firstDay);
}

export function toggleSubjectVisibility(id) {
  const hidden = new Set(store().get().ui.hidden);
  if (hidden.has(id)) hidden.delete(id);
  else hidden.add(id);
  store().setUi({ hidden });
}

/* --------------------------------------------------------------- Séances */
const undoAction = () => ({ label: 'Annuler', run: () => store().undo() });

/** Crée une séance, et au passage une matière si l'utilisateur en a saisi une nouvelle. */
export function createSession(values, newSubject = null) {
  const id = uid('s');
  store().commit(
    'Séance ajoutée',
    (d) => {
      let data = d;
      let v = values;
      if (newSubject) {
        const sid = uid('m');
        data = addSubject(data, { id: sid, ...newSubject });
        v = { ...v, subjectId: sid };
      }
      return addSession(data, v, id);
    },
    { fx: { ids: [id], kind: 'add' } },
  );
  if (store().get().data.settings.view !== 'month') go(values.date);
  toast('Séance ajoutée', [undoAction()]);
}

export function updateOccurrence(occ, values, scope, newSubject = null) {
  store().commit(
    'Séance modifiée',
    (d) => {
      let data = d;
      let v = values;
      if (newSubject) {
        const sid = uid('m');
        data = addSubject(data, { id: sid, ...newSubject });
        v = { ...v, subjectId: sid };
      }
      return editOccurrence(data, occ, v, scope);
    },
    { fx: { ids: [occ.sessionId], kind: 'touch' } },
  );
  if (store().get().data.settings.view !== 'month') go(values.date);
  toast('Modifications enregistrées', [undoAction()]);
}

/** Déplacement ou redimensionnement au geste : s'applique à la seule occurrence, avec raccourci vers toute la série. */
export function moveOccurrenceTo(occ, slot, { silent = false } = {}) {
  const resized = slot.date === occ.date && (slot.start !== occ.start || slot.end !== occ.end) && (slot.start === occ.start || slot.end === occ.end);
  store().commit('Séance déplacée', (d) => moveOccurrence(d, occ, slot, 'one'), { fx: { ids: [occ.sessionId], kind: 'touch' } });
  if (silent) return;
  const text = resized ? `Horaire : ${fmtTime(slot.start)} – ${fmtTime(slot.end)}` : `Déplacée : ${fmtDayShort(slot.date)}, ${fmtTime(slot.start)} – ${fmtTime(slot.end)}`;
  const actions = [undoAction()];
  if (occ.recurring) {
    actions.push({
      label: 'Toutes les séances',
      run: () => {
        store().undo();
        store().commit('Série déplacée', (d) => moveOccurrence(d, occ, slot, 'all'), { fx: { ids: [occ.sessionId], kind: 'touch' } });
        toast('Appliqué à toutes les séances', [undoAction()]);
      },
    });
  }
  toast(text, actions);
}

export function deleteOccurrence(occ, scope = 'one') {
  const { data } = store().get();
  const s = data.sessions.find((x) => x.id === occ.sessionId);
  store().commit('Séance supprimée', (d) => removeOccurrence(d, occ, scope));
  const label = !s || s.repeat === 'none' || scope === 'one' ? 'Séance supprimée' : scope === 'all' ? 'Série supprimée' : 'Séances supprimées';
  toast(label, [undoAction()]);
}

export function setSubjectColor(subjectId, color) {
  store().commit('Couleur modifiée', (d) => updateSubject(d, subjectId, { color }), { fx: null });
}

/* -------------------------------------------------------------- Matières */
export function patchSubject(id, patch) {
  store().commit('Matière modifiée', (d) => updateSubject(d, id, patch));
}
export function createSubject(subject) {
  const id = uid('m');
  store().commit('Matière ajoutée', (d) => addSubject(d, { id, ...subject }));
  return id;
}
export function deleteSubject(id) {
  const { data } = store().get();
  const count = data.sessions.filter((s) => s.subjectId === id).length;
  store().commit('Matière supprimée', (d) => removeSubject(d, id));
  toast(count ? `Matière et ${count} séance${count > 1 ? 's' : ''} supprimées` : 'Matière supprimée', [undoAction()]);
}

/* --------------------------------------------------------------- Périodes */
export function savePeriodAction(period) {
  store().commit('Période enregistrée', (d) => savePeriod(d, period));
}
export function deletePeriod(id) {
  store().commit('Période supprimée', (d) => removePeriod(d, id));
  toast('Période supprimée', [undoAction()]);
}

/* ------------------------------------------------------------- Utilitaires */
export function occurrenceValues(occ) {
  const s = store().get().data.sessions.find((x) => x.id === occ.sessionId);
  return s ? valuesOf(occ, s) : null;
}
export const liveOccurrence = (occ) => findOccurrence(store().get().data, occ.sessionId, occ.origDate);
