/** Composants de formulaire réutilisables. */
import { h, icon } from '../lib/dom.js';
import { PALETTE } from '../domain/model.js';
import { isHex } from '../lib/color.js';

/** Contrôle segmenté avec pastille animée. options : [{ value, label, disabled? }] */
export function segmented({ options, value, onChange, label = '', className = '' }) {
  const n = options.length;
  let idx = Math.max(0, options.findIndex((o) => o.value === value));
  const root = h('div.seg', { class: className, role: 'radiogroup', 'aria-label': label, style: { '--n': n, '--i': idx } });
  const btns = options.map((o, i) =>
    h(
      'button.seg-btn',
      { type: 'button', role: 'radio', 'aria-checked': String(i === idx), tabIndex: i === idx ? 0 : -1, disabled: Boolean(o.disabled), onclick: () => select(i, true) },
      o.label,
    ),
  );
  function paint() {
    btns.forEach((b, j) => {
      b.setAttribute('aria-checked', String(j === idx));
      b.tabIndex = j === idx ? 0 : -1;
    });
    root.style.setProperty('--i', idx);
  }
  function select(i, fire) {
    if (i === idx || options[i].disabled) return;
    idx = i;
    paint();
    if (fire) onChange(options[i].value, i);
  }
  root.addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    let j = idx;
    do j = (j + dir + n) % n;
    while (options[j].disabled && j !== idx);
    select(j, true);
    btns[idx].focus();
  });
  root.append(h('span.seg-thumb', { 'aria-hidden': 'true' }), ...btns);
  root.setValue = (v) => {
    const i = options.findIndex((o) => o.value === v);
    if (i >= 0) {
      idx = i;
      paint();
    }
  };
  return root;
}

export function toggle({ checked, label, onChange }) {
  const btn = h('button.sw', {
    type: 'button',
    role: 'switch',
    'aria-checked': String(Boolean(checked)),
    'aria-label': label,
    onclick: () => {
      const next = btn.getAttribute('aria-checked') !== 'true';
      btn.setAttribute('aria-checked', String(next));
      onChange(next);
    },
  }, h('span.sw-knob'));
  return btn;
}

/** Ligne de réglage : libellé à gauche, contrôle à droite. */
export function row(label, control, hint) {
  return h('div.row', h('div.row-text', h('span.row-label', label), hint && h('span.row-hint', hint)), h('div.row-control', control));
}

export function field(label, control, { hint, id, className = '' } = {}) {
  return h('div.field', { class: className }, label && h('label.field-label', { for: id }, label), control, hint && h('p.field-hint', hint));
}

export function textInput({ id, value = '', placeholder = '', onInput, maxlength = 80, autocomplete = 'off', list }) {
  return h('input.input', {
    id,
    type: 'text',
    value,
    placeholder,
    maxlength,
    autocomplete,
    list,
    spellcheck: 'false',
    oninput: (e) => onInput?.(e.target.value),
  });
}

/** Choix de couleur : palette fixe + couleur libre. */
export function swatches({ value, onChange, label = 'Couleur' }) {
  const custom = h('input', { type: 'color', value: isHex(value) && value.length === 7 ? value : '#5B94FF', 'aria-label': 'Couleur personnalisée' });
  const customLabel = h('label.sw-dot.sw-custom', { title: 'Couleur personnalisée' }, custom, icon.plus());
  const dots = PALETTE.map((p) =>
    h('button.sw-dot', { type: 'button', style: { '--c': p.hex }, title: p.name, 'aria-label': p.name, 'aria-pressed': 'false', dataset: { hex: p.hex }, onclick: () => pick(p.hex) }, icon.check()),
  );
  const root = h('div.swatches', { role: 'group', 'aria-label': label }, ...dots, customLabel);
  function paint(v) {
    let matched = false;
    dots.forEach((d) => {
      const on = d.dataset.hex.toLowerCase() === String(v).toLowerCase();
      d.setAttribute('aria-pressed', String(on));
      matched ||= on;
    });
    customLabel.classList.toggle('is-set', !matched);
    customLabel.style.setProperty('--c', !matched ? v : 'transparent');
  }
  function pick(hex) {
    paint(hex);
    onChange(hex);
  }
  custom.addEventListener('input', () => pick(custom.value.toUpperCase()));
  paint(value);
  root.setValue = paint;
  return root;
}

export function typePill(type, label) {
  return h('span.type-pill', { title: label }, type);
}
