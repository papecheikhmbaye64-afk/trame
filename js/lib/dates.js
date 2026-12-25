/**
 * Dates : tout est manipulé en chaînes ISO locales "AAAA-MM-JJ" et en minutes depuis minuit.
 * Les calculs passent par un numéro de jour UTC, ce qui évite tout problème d'heure d'été.
 */
export const MS_DAY = 86400000;

export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export const JOURS_INITIALES = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const pad = (n) => String(n).padStart(2, '0');
export const isIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export const toNum = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MS_DAY);
};
export const fromNum = (n) => new Date(n * MS_DAY).toISOString().slice(0, 10);
export const addDays = (iso, n) => fromNum(toNum(iso) + n);
export const diffDays = (a, b) => toNum(a) - toNum(b);
/** 0 = dimanche … 6 = samedi */
export const weekday = (iso) => new Date(toNum(iso) * MS_DAY).getUTCDay();
export const parts = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
};
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Premier jour de la semaine contenant `iso`, avec `first` = 0..6 (1 = lundi). */
export const startOfWeek = (iso, first = 1) => addDays(iso, -((weekday(iso) - first + 7) % 7));
export const monthStart = (iso) => `${iso.slice(0, 7)}-01`;
export const daysInMonth = (iso) => {
  const { y, m } = parts(iso);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
/** Décale de n mois en conservant le jour (borné à la fin du mois). */
export const shiftMonth = (iso, n) => {
  const { y, m, d } = parts(iso);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12);
  const nm = t % 12;
  const first = `${ny}-${pad(nm + 1)}-01`;
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, daysInMonth(first)))}`;
};

export const fmtTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const parseTime = (str) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(str || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const fmtDuration = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${pad(m)}`;
};
/** "lundi 14 décembre" */
export const fmtDayLong = (iso) => {
  const { d, m } = parts(iso);
  return `${JOURS[weekday(iso)]} ${d} ${MOIS[m - 1]}`;
};
/** "lun. 14 déc." */
export const fmtDayShort = (iso) => {
  const { d, m } = parts(iso);
  return `${JOURS_COURTS[weekday(iso)]} ${d} ${MOIS_COURTS[m - 1]}`;
};
/** "14 déc." */
export const fmtDate = (iso, withYear = false) => {
  const { y, d, m } = parts(iso);
  return `${d === 1 ? '1er' : d} ${MOIS_COURTS[m - 1]}${withYear ? ` ${y}` : ''}`;
};
/** "14 au 20 décembre 2026", "28 déc. au 3 janv. 2027" */
export const fmtRange = (a, b) => {
  const A = parts(a);
  const B = parts(b);
  if (a === b) return `${A.d} ${MOIS[A.m - 1]} ${A.y}`;
  if (A.y === B.y && A.m === B.m) return `${A.d} au ${B.d} ${MOIS[B.m - 1]} ${B.y}`;
  if (A.y === B.y) return `${A.d} ${MOIS_COURTS[A.m - 1]} au ${B.d} ${MOIS_COURTS[B.m - 1]} ${B.y}`;
  return `${A.d} ${MOIS_COURTS[A.m - 1]} ${A.y} au ${B.d} ${MOIS_COURTS[B.m - 1]} ${B.y}`;
};
/** "14 – 20 déc." pour les listes compactes */
export const fmtRangeShort = (a, b) => {
  if (a === b) return fmtDate(a);
  const A = parts(a);
  const B = parts(b);
  if (A.y === B.y && A.m === B.m) return `${A.d} – ${B.d} ${MOIS_COURTS[B.m - 1]}`;
  return `${fmtDate(a)} – ${fmtDate(b)}`;
};

/** Numéro de semaine dans le semestre : { n, total } ou null hors semestre. */
export const semesterWeek = (iso, semStart, semEnd, first = 1) => {
  if (!isIso(semStart) || !isIso(semEnd)) return null;
  const base = startOfWeek(semStart, first);
  const n = Math.floor(diffDays(startOfWeek(iso, first), base) / 7) + 1;
  const total = Math.floor(diffDays(startOfWeek(semEnd, first), base) / 7) + 1;
  return n >= 1 && n <= total ? { n, total } : null;
};
