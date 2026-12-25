/** Utilitaires de couleur : choix d'une encre lisible sur un fond de matière. */
const INK = '#0C0E14';

function rgb(hex) {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
}
function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
/** Encre sombre ou blanche, selon le meilleur contraste. */
export function inkOn(hex) {
  return contrast(hex, INK) >= contrast(hex, '#FFFFFF') ? INK : '#FFFFFF';
}
export const isHex = (s) => typeof s === 'string' && /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(s);
