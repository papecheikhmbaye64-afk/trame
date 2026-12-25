/** Petit utilitaire de création de DOM : h('button.btn#id', { onclick }, 'Texte', enfant…) */
const SVG_NS = 'http://www.w3.org/2000/svg';
const SPEC = /^([a-zA-Z][\w-]*)?((?:[.#][\w-]+)*)$/;
const PROPS_DIRECT = new Set(['value', 'checked', 'disabled', 'selected', 'hidden', 'tabIndex', 'indeterminate']);

const isProps = (p) => p && typeof p === 'object' && !Array.isArray(p) && !(p instanceof Node);

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false || c === true) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

function applyProps(el, props, deferred) {
  if (!props) return;
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (k === 'class') {
      for (const c of String(v).split(/\s+/)) if (c) el.classList.add(c);
    } else if (k === 'style') {
      if (typeof v === 'string') el.style.cssText = v;
      else for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
    } else if (k === 'dataset') {
      Object.assign(el.dataset, v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2), v);
    } else if (k === 'value') {
      deferred.push(() => (el.value = v));
    } else if (PROPS_DIRECT.has(k)) {
      el[k] = v;
    } else if (v === true) {
      el.setAttribute(k, '');
    } else if (v !== false) {
      el.setAttribute(k, v);
    }
  }
}

export function h(spec, props, ...children) {
  const m = SPEC.exec(spec);
  if (!m) throw new Error(`Sélecteur invalide : ${spec}`);
  const el = document.createElement(m[1] || 'div');
  for (const part of m[2].match(/[.#][\w-]+/g) || []) {
    if (part[0] === '#') el.id = part.slice(1);
    else el.classList.add(part.slice(1));
  }
  const deferred = [];
  if (isProps(props)) applyProps(el, props, deferred);
  else children.unshift(props);
  append(el, children);
  deferred.forEach((fn) => fn());
  return el;
}

export function svg(tag, attrs, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) el.setAttribute(k, v);
  for (const c of children.flat()) if (c) el.append(c);
  return el;
}

const stroke = (d) =>
  svg(
    'svg',
    { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'ico' },
    svg('path', { d }),
  );

/** Uniquement des pictogrammes fonctionnels (navigation, fermeture, ajout). */
export const icon = {
  left: () => stroke('M15 6l-6 6 6 6'),
  right: () => stroke('M9 6l6 6-6 6'),
  plus: () => stroke('M12 5v14M5 12h14'),
  close: () => stroke('M6 6l12 12M18 6L6 18'),
  menu: () => stroke('M4 7h16M4 12h16M4 17h16'),
  check: () => stroke('M5 12.5l4.5 4.5L19 7.5'),
  down: () => stroke('M6 9l6 6 6-6'),
};

/** Roue dentée pleine (huit dents, moyeu évidé) pour les boutons de réglages. */
export function gearIcon() {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    for (const [offset, r] of [[-15, 7.8], [-9, 10.6], [9, 10.6], [15, 7.8]]) {
      const a = ((i * 45 + offset) * Math.PI) / 180;
      pts.push(`${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`);
    }
  }
  return svg(
    'svg',
    { viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true', class: 'gear' },
    svg('path', { d: `M${pts.join('L')}Z M15.4 12a3.4 3.4 0 1 0-6.8 0a3.4 3.4 0 1 0 6.8 0Z`, fill: 'currentColor', 'fill-rule': 'evenodd', stroke: 'currentColor', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }),
  );
}

/** Repères de période : étoile (vacances), triangle (examens, rendu), disque (autre). */
export function marker(kind, size = 12) {
  const attrs = { viewBox: '0 0 12 12', width: size, height: size, 'aria-hidden': 'true', class: `mk mk-${kind}`, fill: 'currentColor' };
  if (kind === 'vacances') {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 6 : 3.1;
      const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
      pts.push(`${(6 + r * Math.cos(a)).toFixed(2)},${(6 + r * Math.sin(a)).toFixed(2)}`);
    }
    return svg('svg', attrs, svg('polygon', { points: pts.join(' ') }));
  }
  if (kind === 'examens') return svg('svg', attrs, svg('polygon', { points: '1,1.5 11,6 1,10.5' }));
  if (kind === 'rendu') return svg('svg', attrs, svg('polygon', { points: '6,1 11,10.5 1,10.5' }));
  return svg('svg', attrs, svg('circle', { cx: 6, cy: 6, r: 4.6 }));
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function on(target, type, fn, opts) {
  target.addEventListener(type, fn, opts);
  return () => target.removeEventListener(type, fn, opts);
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}
