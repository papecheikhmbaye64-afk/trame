/**
 * Modèle de données.
 *
 * subject  : { id, name, code, color, types[] }
 * session  : { id, subjectId, type, date, start, end,
 *              repeat: 'none'|'weekly'|'biweekly', until, exceptions }
 *            `date` est la première occurrence (ou la seule), `start`/`end` sont en minutes.
 *            `exceptions` est indexé par la date d'origine d'une occurrence :
 *            { cancelled: true } ou un sous-ensemble de { date, start, end, type }.
 * period   : { id, name, kind, start, end, suspends }
 */
import { addDays, isIso, startOfWeek } from '../lib/dates.js';
import { isHex } from '../lib/color.js';
import { uid } from '../lib/util.js';

export const DATA_VERSION = 1;

export const TYPES = {
  CM: { short: 'CM', label: 'Cours magistral' },
  TD: { short: 'TD', label: 'Travaux dirigés' },
  TP: { short: 'TP', label: 'Travaux pratiques' },
  ACT: { short: 'Act.', label: 'Activité' },
};
export const TYPE_KEYS = Object.keys(TYPES);

export const REPEATS = {
  none: 'Ponctuel',
  weekly: 'Chaque semaine',
  biweekly: 'Une semaine sur deux',
};

export const PALETTE = [
  { hex: '#6A9CFF', name: 'Cobalt' },
  { hex: '#A99FF7', name: 'Violet' },
  { hex: '#F78BC9', name: 'Rose' },
  { hex: '#FF8479', name: 'Corail' },
  { hex: '#FFAA5C', name: 'Orange' },
  { hex: '#D9EF6B', name: 'Citron' },
  { hex: '#7BDDA0', name: 'Menthe' },
  { hex: '#4DC3EE', name: 'Cyan' },
  { hex: '#C3D7FF', name: 'Ciel' },
  { hex: '#CDD1DB', name: 'Ardoise' },
];

export const PERIOD_KINDS = {
  vacances: { label: 'Vacances', color: '#D9EF6B', suspends: true },
  examens: { label: 'Examens', color: '#FF8A78', suspends: false },
  rendu: { label: 'Rendu', color: '#7BDDA0', suspends: false },
  autre: { label: 'Autre', color: '#F78BC9', suspends: false },
};

export const DEFAULT_SETTINGS = {
  theme: 'auto',
  view: 'week',
  firstDay: 1,
  visibleDays: [1, 2, 3, 4, 5],
  dayStart: 8,
  dayEnd: 24,
  rangeVersion: 2,
  snap: 15,
  showFree: true,
  semesterStart: '',
  semesterEnd: '',
};

export function emptyData(today) {
  const monday = startOfWeek(today, 1);
  return {
    version: DATA_VERSION,
    subjects: [],
    sessions: [],
    periods: [],
    settings: { ...DEFAULT_SETTINGS, semesterStart: addDays(monday, -35), semesterEnd: addDays(monday, 19 * 7 - 35 + 4) },
  };
}

/** Exemple de départ, calé sur la semaine en cours pour que l'application ne s'ouvre jamais vide. */
export function seedData(today) {
  const base = emptyData(today);
  const semStart = base.settings.semesterStart;
  const monday = startOfWeek(today, 1);
  const until = base.settings.semesterEnd;

  const subj = (name, code, color, types) => ({ id: uid('m'), name, code, color, types });
  const algo = subj('Algorithmique', 'INF201', '#A99FF7', ['CM', 'TD', 'TP']);
  const analyse = subj('Analyse 2', 'MAT204', '#FF8479', ['CM', 'TD']);
  const algebre = subj('Algèbre linéaire', 'MAT206', '#7BDDA0', ['CM', 'TD']);
  const bdd = subj('Bases de données', 'INF230', '#4DC3EE', ['CM', 'TP']);
  const web = subj('Programmation web', 'INF245', '#D9EF6B', ['CM', 'TP']);
  const anglais = subj('Anglais', 'LAN210', '#F78BC9', ['TD']);
  const proba = subj('Probabilités', 'MAT218', '#FFAA5C', ['CM', 'TD']);
  const sport = subj('Sport', 'SPO100', '#C3D7FF', ['ACT']);
  const revisions = subj('Révisions', '', '#CDD1DB', ['ACT']);

  const s = (subject, type, day, start, end, repeat = 'weekly', weekOffset = 0) => ({
    id: uid('s'),
    subjectId: subject.id,
    type,
    date: addDays(semStart, day + weekOffset * 7),
    start: start * 60,
    end: end * 60,
    repeat,
    until: repeat === 'none' ? null : until,
    exceptions: {},
  });
  const h = (hh, mm = 0) => hh + mm / 60;

  const sessions = [
    s(algo, 'CM', 0, h(8, 30), h(10, 30)),
    s(analyse, 'TD', 0, h(10, 45), h(12, 45)),
    s(bdd, 'TP', 0, 14, 16),

    s(algebre, 'CM', 1, h(8, 30), 10),
    s(proba, 'CM', 1, h(10, 15), h(12, 15)),
    s(anglais, 'TD', 1, 14, h(15, 30)),
    s(sport, 'ACT', 1, 16, h(17, 30)),

    s(web, 'TP', 2, 9, 11),
    s(algo, 'TD', 2, h(11, 15), h(12, 45)),
    s(analyse, 'CM', 2, 14, 16),

    s(bdd, 'CM', 3, h(8, 30), h(10, 30)),
    s(algebre, 'TD', 3, h(10, 45), h(12, 15)),
    s(proba, 'TD', 3, h(13, 45), h(15, 45)),
    s(web, 'CM', 3, 16, 18),

    s(algo, 'TP', 4, h(8, 30), h(10, 30)),
    s(anglais, 'TD', 4, h(10, 45), h(12, 15), 'biweekly', 1),
    s(revisions, 'ACT', 4, 14, 16, 'none', 7),
  ];
  // la séance ponctuelle tombe sur le vendredi de la semaine suivante
  sessions[sessions.length - 1].date = addDays(monday, 7 + 4);

  const periods = [
    { id: uid('p'), name: 'Vacances de fin d’année', kind: 'vacances', start: addDays(monday, 14), end: addDays(monday, 20), suspends: true },
    { id: uid('p'), name: 'Rendu projet web', kind: 'rendu', start: addDays(monday, 10), end: addDays(monday, 10), suspends: false },
    { id: uid('p'), name: 'Partiels', kind: 'examens', start: addDays(monday, 63), end: addDays(monday, 74), suspends: false },
  ];

  return { ...base, subjects: [algo, analyse, algebre, bdd, web, anglais, proba, sport, revisions], sessions, periods };
}

const num = (v, lo, hi, fallback) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fallback);
const str = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanSettings(raw, today) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const fallback = emptyData(today).settings;
  const visible = Array.isArray(r.visibleDays) ? [...new Set(r.visibleDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
  const dayStart = num(r.dayStart, 0, 22, DEFAULT_SETTINGS.dayStart);
  // Les sauvegardes restées sur l'ancienne fin par défaut (19 h) passent à minuit, une seule fois.
  const storedEnd = r.rangeVersion !== 2 && r.dayEnd === 19 ? 24 : r.dayEnd;
  const dayEnd = num(storedEnd, dayStart + 2, 24, Math.max(dayStart + 2, DEFAULT_SETTINGS.dayEnd));
  const semesterStart = isIso(r.semesterStart) ? r.semesterStart : fallback.semesterStart;
  const semesterEnd = isIso(r.semesterEnd) && r.semesterEnd >= semesterStart ? r.semesterEnd : fallback.semesterEnd;
  return {
    theme: ['auto', 'light', 'dark'].includes(r.theme) ? r.theme : 'auto',
    view: ['day', 'week', 'month'].includes(r.view) ? r.view : 'week',
    firstDay: num(r.firstDay, 0, 6, 1),
    visibleDays: visible.length ? visible : DEFAULT_SETTINGS.visibleDays,
    dayStart,
    dayEnd,
    rangeVersion: 2,
    snap: r.snap === 30 ? 30 : 15,
    showFree: r.showFree !== false,
    semesterStart,
    semesterEnd,
  };
}

/** Valide et nettoie des données issues du stockage ou d'un import. Lève une Error lisible si inexploitable. */
export function normalize(raw, today) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sessions) || !Array.isArray(raw.subjects)) {
    throw new Error('Ce fichier ne ressemble pas à une sauvegarde Trame.');
  }
  const subjects = raw.subjects
    .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string')
    .map((s) => ({
      id: s.id,
      name: str(s.name) || 'Matière',
      code: str(s.code, 24),
      color: isHex(s.color) ? s.color : PALETTE[0].hex,
      types: Array.isArray(s.types) && s.types.some((t) => TYPES[t]) ? s.types.filter((t) => TYPES[t]) : ['CM', 'TD', 'TP'],
    }));
  const ids = new Set(subjects.map((s) => s.id));

  const sessions = raw.sessions
    .filter((s) => s && typeof s.id === 'string' && ids.has(s.subjectId) && isIso(s.date) && Number.isInteger(s.start) && Number.isInteger(s.end) && s.start >= 0 && s.end <= 1440 && s.start < s.end)
    .map((s) => {
      const repeat = s.repeat === 'weekly' || s.repeat === 'biweekly' ? s.repeat : 'none';
      const exceptions = {};
      if (repeat !== 'none' && s.exceptions && typeof s.exceptions === 'object') {
        for (const [k, e] of Object.entries(s.exceptions)) {
          if (!isIso(k) || !e || typeof e !== 'object') continue;
          if (e.cancelled) {
            exceptions[k] = { cancelled: true };
            continue;
          }
          const o = {};
          if (isIso(e.date)) o.date = e.date;
          if (Number.isInteger(e.start)) o.start = e.start;
          if (Number.isInteger(e.end)) o.end = e.end;
          if (TYPES[e.type]) o.type = e.type;
          if ((o.start ?? s.start) < (o.end ?? s.end)) exceptions[k] = o;
        }
      }
      return {
        id: s.id,
        subjectId: s.subjectId,
        type: TYPES[s.type] ? s.type : 'CM',
        date: s.date,
        start: s.start,
        end: s.end,
        repeat,
        until: repeat !== 'none' && isIso(s.until) ? s.until : null,
        exceptions,
      };
    });

  const periods = (Array.isArray(raw.periods) ? raw.periods : [])
    .filter((p) => p && typeof p.id === 'string' && isIso(p.start) && isIso(p.end) && p.start <= p.end)
    .map((p) => ({
      id: p.id,
      name: str(p.name) || PERIOD_KINDS[p.kind]?.label || 'Période',
      kind: PERIOD_KINDS[p.kind] ? p.kind : 'autre',
      start: p.start,
      end: p.end,
      suspends: Boolean(p.suspends),
    }));

  return { version: DATA_VERSION, subjects, sessions, periods, settings: cleanSettings(raw.settings, today) };
}
