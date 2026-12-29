/*
 * Raccord entre la page et la scène : une unité vaut un pixel, et l'appareil photo reprend
 * la perspective CSS. Un objet WebGL suit ainsi exactement l'élément HTML posé dessus.
 */
import { THREE } from './studio.mjs';

const matrix = new THREE.Matrix4(), shift = new THREE.Matrix4();
/** Transformation CSS (y vers le bas) convertie dans le repère de la scène (y vers le haut). */
function readTransform(element, out) {
  const value = getComputedStyle(element).transform;
  if (value === 'none') return out.identity();
  out.fromArray(new DOMMatrix(value).toFloat64Array());
  for (const i of [1, 4, 6, 9, 13]) out.elements[i] *= -1;
  return out;
}

/** Cadre l'appareil sur `canvas`, avec la perspective de `parent`. */
export function aimLikeCSS(camera, parent, canvas) {
  const style = getComputedStyle(parent), distance = parseFloat(style.perspective) || 1300, [x, y] = style.perspectiveOrigin.split(' ').map(parseFloat);
  const left = canvas.offsetLeft - x, top = y - canvas.offsetTop, k = camera.near / distance;
  camera.projectionMatrix.makePerspective(left * k, (left + canvas.offsetWidth) * k, top * k, (top - canvas.offsetHeight) * k, camera.near, camera.far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.position.set(0, 0, distance); camera.rotation.set(0, 0, 0);
  return { x, y, distance };
}

/** Place `object` (centré sur lui-même) sur un élément, à travers ses parents transformés. */
export function followCSS(object, chain, origin) {
  let x = -origin.x, y = origin.y; matrix.identity();
  for (const element of chain) {
    const w = element.offsetWidth, h = element.offsetHeight, [ox, oy] = getComputedStyle(element).transformOrigin.split(' ').map(parseFloat);
    // Du repère du parent (coin haut gauche) au pivot, rotation, puis retour au coin de l'élément.
    matrix.multiply(shift.makeTranslation(x + element.offsetLeft + ox, y - element.offsetTop - oy, 0)).multiply(readTransform(element, shift));
    x = -ox; y = oy; object.userData.size = [w, h];
  }
  const [w, h] = object.userData.size;
  matrix.multiply(shift.makeTranslation(x + w / 2, y - h / 2, 0));
  const old = object.matrix.elements, next = matrix.elements; let moved = false;
  for (let i = 0; i < 16; i++) if (Math.abs(old[i] - next[i]) > .0004) { moved = true; break; }
  object.matrixAutoUpdate = false; object.matrix.copy(matrix); object.matrixWorldNeedsUpdate = true;
  return moved;
}
