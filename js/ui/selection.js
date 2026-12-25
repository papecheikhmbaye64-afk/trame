/** Séance « active » (menu ouvert) : simple repère visuel, hors du store pour ne pas redessiner la grille. */
let activeKey = null;

export const getActiveKey = () => activeKey;

export function setActiveKey(key) {
  activeKey = key;
  document.querySelectorAll('.blk.is-selected').forEach((el) => el.classList.remove('is-selected'));
  if (key) document.querySelectorAll(`.blk[data-key="${CSS.escape(key)}"]`).forEach((el) => el.classList.add('is-selected'));
}
