/**
 * Store : état unique (données persistées + état d'interface éphémère), abonnements et historique d'annulation.
 * Les données sont immuables : chaque commande renvoie un nouvel objet, l'historique ne garde que des références.
 */
import { updateSettings } from '../domain/commands.js';

const HISTORY_LIMIT = 80;

export function createStore(data, ui) {
  let state = { data, ui, change: null };
  const subs = new Set();
  const past = [];
  const future = [];

  const emit = (kind) => subs.forEach((fn) => fn(state, kind));

  return {
    get: () => state,

    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },

    /**
     * Applique une commande pure et l'ajoute à l'historique.
     * @param meta.fx { ids: string[], kind: 'add'|'touch' } indique à la vue quels blocs animer.
     */
    commit(label, updater, meta = {}) {
      const next = updater(state.data);
      if (next === state.data) return false;
      past.push({ data: state.data, label });
      if (past.length > HISTORY_LIMIT) past.shift();
      future.length = 0;
      state = { ...state, data: next, change: { label, fx: meta.fx || null } };
      emit('data');
      return true;
    },

    /** Réglages : jamais dans l'historique, pour que « annuler » ne défasse pas un changement de thème. */
    updateSettings(patch) {
      state = { ...state, data: updateSettings(state.data, patch), change: null };
      emit('settings');
    },

    setUi(patch) {
      state = { ...state, ui: { ...state.ui, ...patch } };
      emit('ui');
    },

    undo() {
      const entry = past.pop();
      if (!entry) return null;
      future.push({ data: state.data, label: entry.label });
      state = { ...state, data: { ...entry.data, settings: state.data.settings }, change: null };
      emit('data');
      return entry.label;
    },

    redo() {
      const entry = future.pop();
      if (!entry) return null;
      past.push({ data: state.data, label: entry.label });
      state = { ...state, data: { ...entry.data, settings: state.data.settings }, change: null };
      emit('data');
      return entry.label;
    },

    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,

    /** Les animations d'entrée ne doivent jouer qu'une fois. */
    consumeChange() {
      const c = state.change;
      state = { ...state, change: null };
      return c;
    },
  };
}
