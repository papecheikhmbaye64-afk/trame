/** Persistance : localStorage avec repli silencieux si le stockage est indisponible. */
import { normalize } from '../domain/model.js';
import { debounce } from '../lib/util.js';

const KEY = 'trame.v1';

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function storageWorks() {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem('__trame_probe', '1');
    s.removeItem('__trame_probe');
    return true;
  } catch {
    return false;
  }
}

export function loadData(today) {
  try {
    const raw = storage()?.getItem(KEY);
    return raw ? normalize(JSON.parse(raw), today) : null;
  } catch {
    return null;
  }
}

export function createSaver() {
  let latest = null;
  const write = () => {
    if (!latest) return;
    try {
      storage()?.setItem(KEY, JSON.stringify(latest));
    } catch {
      /* quota ou stockage bloqué : l'export reste disponible dans les réglages */
    }
  };
  const debounced = debounce(write, 250);
  window.addEventListener('pagehide', write);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && write());
  return (data) => {
    latest = data;
    debounced();
  };
}

export const serialize = (data) => JSON.stringify(data, null, 2);

export function parseImport(text, today) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Le texte collé n’est pas un JSON valide.');
  }
  return normalize(raw, today);
}
