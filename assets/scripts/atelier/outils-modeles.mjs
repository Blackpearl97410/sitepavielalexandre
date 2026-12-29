/*
 * Boîte à outils : treize emblèmes modelés par le code, sans fichier 3D externe.
 * Repère commun : chaque objet tient dans une sphère de rayon 1 environ, face vers +Z.
 */
import { THREE, plate, creased, roundedRect, lowPower, clamp01, smooth, TAU } from './studio.mjs';

const v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const tint = value => new THREE.Color(value);
const at = (value, t) => typeof value === 'function' ? value(t) : value;

/* ---------- Matières ---------- */
let look = null;
/** Réglages optiques du plateau de prise de vue, à fournir avant de modeler. */
export const useLook = value => { look = value; };
const skin = ({ color = 0xffffff, rough = .34, metal = 0, coat = 1, veil = .06, painted = false, glow = 0, ...surface } = {}) => look.real(new THREE.MeshPhysicalMaterial({
  color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: veil, vertexColors: painted,
  emissive: glow ? color : 0x000000, emissiveIntensity: glow
}), { scale: 1.2, lift: .003, rough: .3, stain: .05, wear: .5, coat: .7, smudge: .1, ...surface });
/* Finitions : chaque emblème a sa propre matière. */
const jade = { scale: .8, lift: .004, stain: .22, wear: .35 }, vinyl = { finish: 'grain', scale: 3.4, lift: .0022, coat: .3 };
const clay = { finish: 'grain', scale: .8, lift: .012, stain: .16, rough: .2, displace: true };
const brushed = { finish: 'brushed', scale: 1.3, lift: .0032, rough: .35, stain: .06, coat: 0 }, anodised = { finish: 'grain', scale: 4.5, lift: .0011, rough: .22, coat: .2 };
const mesh = (geometry, material) => { const object = new THREE.Mesh(geometry, material); object.castShadow = object.receiveShadow = true; return object; };
const group = (...items) => { const object = new THREE.Group(); object.add(...items.flat()); return object; };

/** Couleur par sommet, d'après la position. */
function paint(geometry, colorAt) {
  const position = geometry.attributes.position, colors = new Float32Array(position.count * 3), p = v(0, 0), c = tint(0);
  for (let i = 0; i < position.count; i++) { colorAt(p.fromBufferAttribute(position, i), c).toArray(colors, i * 3); }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
/** Dégradé : mélange pondéré par la distance à des points de couleur. */
const spots = list => {
  const colors = list.map(([, , hex]) => tint(hex));
  return (p, out) => {
    let total = 0, r = 0, g = 0, b = 0;
    list.forEach(([x, y, , force = 1], i) => { const w = force / (.012 + ((p.x - x) ** 2 + (p.y - y) ** 2) ** 1.5); total += w; r += colors[i].r * w; g += colors[i].g * w; b += colors[i].b * w; });
    return out.setRGB(r / total, g / total, b / total);
  };
};

/* ---------- Modelage ---------- */
/** Ruban ou jonc : une section arrondie suit une trajectoire, à bouts ronds. */
function sweep(path, { width = .2, thick = width, round = 1, caps = true } = {}) {
  const count = path.length, rings = [], tangent = v(0, 0), side = v(0, 0), up = v(0, 0), Z = v(0, 0, 1);
  const frame = (i, slide, shrink) => {
    const t = i / (count - 1);
    tangent.subVectors(path[Math.min(count - 1, i + 1)], path[Math.max(0, i - 1)]).normalize();
    side.crossVectors(tangent, Z).normalize(); up.crossVectors(side, tangent);
    const w = at(width, t) / 2, h = at(thick, t) / 2, r = Math.min(w, h) * round, ring = [];
    for (let corner = 0; corner < 4; corner++) for (let k = 0; k < 6; k++) {
      const a = (corner + k / 5) * Math.PI / 2, sx = corner === 0 || corner === 3 ? 1 : -1, sy = corner < 2 ? 1 : -1;
      const x = (sx * (w - r) + Math.cos(a) * r) * shrink, y = (sy * (h - r) + Math.sin(a) * r) * shrink;
      ring.push(path[i].clone().addScaledVector(tangent, slide * Math.min(w, h * 1.6)).addScaledVector(side, x).addScaledVector(up, y));
    }
    rings.push(ring);
  };
  const cap = 6;
  if (caps) for (let k = 0; k <= cap; k++) { const a = Math.PI / 2 * (1 - k / (cap + 1)); frame(0, -Math.sin(a), Math.max(.002, Math.cos(a))); }
  for (let i = 0; i < count; i++) frame(i, 0, 1);
  if (caps) for (let k = cap; k >= 0; k--) { const a = Math.PI / 2 * (1 - k / (cap + 1)); frame(count - 1, Math.sin(a), Math.max(.002, Math.cos(a))); }
  const size = rings[0].length, points = [], index = [];
  rings.forEach(ring => ring.forEach(p => points.push(p.x, p.y, p.z)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < size; j++) {
    const a = i * size + j, b = i * size + (j + 1) % size, c = a + size, d = b + size;
    index.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); geometry.setIndex(index); geometry.computeVertexNormals();
  return geometry;
}
const curve = (points, samples = 48) => new THREE.CatmullRomCurve3(points, false, 'centripetal').getPoints(samples);
const bar = (x1, y1, x2, y2, z = 0, samples = 6) => Array.from({ length: samples + 1 }, (_, i) => v(x1 + (x2 - x1) * i / samples, y1 + (y2 - y1) * i / samples, z));

/** Polygone aux coins adoucis. */
function polygon(points, radius) {
  const shape = new THREE.Shape(), n = points.length;
  points.forEach(([x, y], i) => {
    const [px, py] = points[(i + n - 1) % n], [nx, ny] = points[(i + 1) % n];
    const lp = Math.hypot(px - x, py - y), ln = Math.hypot(nx - x, ny - y), r = Math.min(Array.isArray(radius) ? radius[i] : radius, lp / 2, ln / 2);
    const ax = x + (px - x) / lp * r, ay = y + (py - y) / lp * r;
    if (i) shape.lineTo(ax, ay); else shape.moveTo(ax, ay);
    shape.quadraticCurveTo(x, y, x + (nx - x) / ln * r, y + (ny - y) / ln * r);
  });
  shape.closePath();
  return shape;
}
/** Étoile à quatre branches aux flancs creusés. */
const star = (radius, waist, Path = THREE.Shape) => {
  const shape = new Path();
  for (let i = 0; i <= 4; i++) {
    const a = Math.PI / 2 + i * TAU / 4, x = Math.cos(a) * radius, y = Math.sin(a) * radius;
    if (!i) { shape.moveTo(x, y); continue; }
    const b = a - TAU / 8;
    shape.quadraticCurveTo(Math.cos(b) * waist, Math.sin(b) * waist, x, y);
  }
  return shape;
};
/** Coussin : une forme rayonnante gonflée des deux côtés, avec des arêtes vers les pointes. */
function cushion(radiusAt, height, rings = 26, sectors = 128) {
  const points = [], index = [];
  for (const face of [1, -1]) {
    const base = points.length / 3;
    for (let i = 0; i <= rings; i++) for (let j = 0; j < sectors; j++) {
      const rho = Math.sin(i / rings * Math.PI / 2), a = j / sectors * TAU, r = radiusAt(a) * rho;
      points.push(Math.cos(a) * r, Math.sin(a) * r, face * height(rho, a));
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < sectors; j++) {
      const a = base + i * sectors + j, b = base + i * sectors + (j + 1) % sectors, c = a + sectors, d = b + sectors;
      if (face > 0) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); geometry.setIndex(index); geometry.computeVertexNormals();
  return geometry;
}

/** Taille en gradins autour d'un centre : `profile` donne [échelle, profondeur]. */
function facet(shape, [cx, cy], profile, angle = .3) {
  const outline = shape.getPoints(6), n = outline.length, points = [], index = [];
  if (outline[0].distanceTo(outline[n - 1]) < 1e-6) outline.pop();
  const size = outline.length;
  profile.forEach(([k, z]) => outline.forEach(p => points.push(cx + (p.x - cx) * k, cy + (p.y - cy) * k, z)));
  const ccw = THREE.ShapeUtils.area(outline) > 0, tri = (a, b, c) => ccw ? index.push(a, b, c) : index.push(a, c, b);
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < size; j++) { const a = i * size + j, b = i * size + (j + 1) % size; tri(a, b, a + size); tri(b, b + size, a + size); }
  const front = (profile.length - 1) * size;
  for (let j = 1; j < size - 1; j++) { tri(0, j + 1, j); tri(front, front + j, front + j + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); geometry.setIndex(index);
  return creased(geometry, angle);
}

/* Volumes organiques : fonctions de distance fondues entre elles, puis converties en maillage. */
const blend = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const ellipsoid = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = x - cx, py = y - cy, pz = z - cz, k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / rx / rx, py / ry / ry, pz / rz / rz);
  return k1 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
};
/** Chaîne de points [x, y, z, rayon] ; `flat` aplatit le volume en profondeur. */
const limb = (nodes, flat = 1) => {
  nodes = nodes.map(([x, y, z, r]) => [x, y, z * flat, r]);
  return (x, y, z) => {
    let best = 1e9; const qz = z * flat;
    for (let i = 1; i < nodes.length; i++) {
      const [ax, ay, az, ar] = nodes[i - 1], [bx, by, bz, br] = nodes[i];
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const t = clamp01(((x - ax) * dx + (y - ay) * dy + (qz - az) * dz) / (dx * dx + dy * dy + dz * dz));
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t, qz - az - dz * t) - ar - (br - ar) * t);
    }
    return best / (flat > 1 ? flat * .75 : 1);
  };
};
const strand = (points, samples = 10) => {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)), false, 'centripetal');
  return Array.from({ length: samples + 1 }, (_, i) => {
    const p = path.getPoint(i / samples), f = i / samples * (points.length - 1), k = Math.min(points.length - 2, Math.floor(f));
    return [p.x, p.y, p.z, points[k][3] + (points[k + 1][3] - points[k][3]) * (f - k)];
  });
};
/** Rend la main au navigateur dès qu'un calcul dépasse quelques millisecondes. */
let slice = 0;
const breathe = async () => { if (performance.now() - slice < 7) return; await new Promise(done => setTimeout(done)); slice = performance.now(); };

async function sculpt(distance, { min, max, step, soften = .6 }) {
  if (lowPower) step *= 1.3;
  slice = performance.now();
  const nx = Math.ceil((max[0] - min[0]) / step) + 1, ny = Math.ceil((max[1] - min[1]) / step) + 1, nz = Math.ceil((max[2] - min[2]) / step) + 1;
  const field = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), block = 4;
  // Les blocs loin de la surface sont remplis sans calcul détaillé.
  for (let K = 0; K < nz; K += block) for (let J = 0; J < ny; J += block, await breathe()) for (let I = 0; I < nx; I += block) {
    const mid = (block - 1) / 2, d = distance(min[0] + (I + mid) * step, min[1] + (J + mid) * step, min[2] + (K + mid) * step), far = Math.abs(d) > step * block * 1.6;
    for (let k = K; k < Math.min(K + block, nz); k++) for (let j = J; j < Math.min(J + block, ny); j++) for (let i = I; i < Math.min(I + block, nx); i++)
      field[id(i, j, k)] = far ? d : distance(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  }
  const cells = new Int32Array(field.length).fill(-1), points = [], index = [];
  const corners = Array.from({ length: 8 }, (_, c) => [c & 1, c >> 1 & 1, c >> 2]);
  for (let k = 0; k < nz - 1; k++, await breathe()) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 8; a++) for (let axis = 1; axis < 8; axis <<= 1) {
      if (a & axis) continue;
      const p = corners[a], q = corners[a | axis], da = field[id(i + p[0], j + p[1], k + p[2])], db = field[id(i + q[0], j + q[1], k + q[2])];
      if (da < 0 === db < 0) continue;
      const t = da / (da - db); n++; x += p[0] + (q[0] - p[0]) * t; y += p[1] + (q[1] - p[1]) * t; z += p[2] + (q[2] - p[2]) * t;
    }
    if (n) { cells[id(i, j, k)] = points.length / 3; points.push(min[0] + (i + x / n) * step, min[1] + (j + y / n) * step, min[2] + (k + z / n) * step); }
  }
  const quad = (a, b, c, d, flip) => flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = field[id(i, j, k)] < 0;
    if (s !== field[id(i + 1, j, k)] < 0) quad(cells[id(i, j - 1, k - 1)], cells[id(i, j, k - 1)], cells[id(i, j, k)], cells[id(i, j - 1, k)], !s);
    if (s !== field[id(i, j + 1, k)] < 0) quad(cells[id(i - 1, j, k - 1)], cells[id(i - 1, j, k)], cells[id(i, j, k)], cells[id(i, j, k - 1)], !s);
    if (s !== field[id(i, j, k + 1)] < 0) quad(cells[id(i - 1, j - 1, k)], cells[id(i, j - 1, k)], cells[id(i, j, k)], cells[id(i - 1, j, k)], !s);
  }
  const normals = new Float32Array(points.length), e = step * soften;
  for (let i = 0; i < points.length; i += 3) {
    if (i % 900 === 0) await breathe();
    const x = points[i], y = points[i + 1], z = points[i + 2];
    const a = distance(x + e, y, z) - distance(x - e, y, z), b = distance(x, y + e, z) - distance(x, y - e, z), c = distance(x, y, z + e) - distance(x, y, z - e), l = Math.hypot(a, b, c) || 1;
    normals[i] = a / l; normals[i + 1] = b / l; normals[i + 2] = c / l;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3)); geometry.setIndex(index);
  return geometry;
}

/* ---------- Les treize emblèmes ---------- */
export const models = {
  /** Nœud à six brins : chaque ruban passe dessus, puis dessous. */
  chatgpt() {
    const x = .33, r = .35, y = -.47, path = [];
    for (let i = 0; i <= 14; i++) path.push(v(x, .3 + (y - .3) * i / 14));
    for (let i = 1; i <= 26; i++) { const a = -Math.PI * 1.06 * i / 26; path.push(v(x - r + Math.cos(a) * r, y + Math.sin(a) * r)); }
    const last = path.at(-1); for (let i = 1; i <= 6; i++) path.push(v(last.x - .02 * i, last.y + .055 * i));
    path.forEach((p, i) => { const t = i / (path.length - 1); p.z = .13 * Math.sin(clamp01(t / .42) * Math.PI * 1.5 - Math.PI / 2) * (t < .42 ? 1 : 0) + (t >= .42 ? -.13 * Math.pow((t - .42) / .58, 2) * 1.1 : 0); });
    const geometry = sweep(path, { width: .285, thick: .17, round: .85 }), material = skin({ color: 0x0b7a52, rough: .26, ...jade, scatter: { depth: [.04, .18, .1], force: .55, wrap: .35 } });
    return group(Array.from({ length: 6 }, (_, i) => { const item = mesh(geometry, material); item.rotation.z = i * TAU / 6; return item; }));
  },
  /** Soleil d'argile : douze rayons irréguliers. */
  claude() {
    const rays = [[0, .98], [.55, .9], [1.05, .97], [1.5, .86], [2.08, .99], [2.62, .9], [3.1, .98], [3.68, .9], [4.18, .97], [4.72, .92], [5.22, .99], [5.78, .88]];
    const material = skin({ color: 0xc8653f, rough: .66, coat: .12, veil: .4, ...clay, scatter: { depth: [.22, .09, .05], force: .42, wrap: .4 } });
    return group(rays.map(([a, l], i) => {
      const bend = (i % 2 ? 1 : -1) * .05, c = Math.cos(a), s = Math.sin(a);
      const path = curve([v(0, 0), v(c * l * .5 - s * bend, s * l * .5 + c * bend, .02), v(c * (l - .07), s * (l - .07), 0)], lowPower ? 22 : 40);
      return mesh(sweep(path, { width: t => .125 + .075 * t, thick: t => .3 - .09 * t, round: 1 }), material);
    }), mesh(new THREE.SphereGeometry(.27, 48, 32).scale(1, 1, .62), material));
  },
  /** Étincelle à quatre branches, dégradé peint dans la masse. */
  gemini() {
    const shape = star(1, .14).getPoints(40), radius = a => {
      const x = Math.cos(a), y = Math.sin(a); let best = 0;
      for (let i = 1; i < shape.length; i++) {
        const p = shape[i - 1], q = shape[i], ex = q.x - p.x, ey = q.y - p.y, d = x * ey - y * ex; if (Math.abs(d) < 1e-9) continue;
        const t = (p.x * ey - p.y * ex) / d, u = (p.x * y - p.y * x) / d; if (t > 0 && u >= -.001 && u <= 1.001) best = Math.max(best, t);
      }
      return best || 1;
    };
    const cache = Array.from({ length: 256 }, (_, i) => radius(i / 256 * TAU));
    const geometry = cushion(a => cache[Math.round(a / TAU * 256) % 256], rho => .3 * Math.pow(Math.max(0, 1 - rho * rho), .62), 30, 256);
    paint(geometry, spots([[0, .9, 0x3b7bff], [0, .35, 0x4a86ff], [-.9, 0, 0x34a853, .5], [-.45, 0, 0xfbbc04, .45], [0, -.9, 0x9b72ff], [0, -.4, 0x7a5cf5], [.9, 0, 0xea4335, .5], [.4, .02, 0xd96570, .6], [0, 0, 0x6f7bff, 1.2]]));
    return group(mesh(geometry, skin({ painted: true, rough: .2, scale: .7, scatter: { depth: [.2, .2, .24], force: .8, wrap: .4 } })));
  },
  /** Treillis plié, d'après la construction du signe d'origine. */
  perplexity() {
    const n = (x, y) => [(x - 12) / 12.4, (12 - y) / 12.4], material = skin({ color: 0x2b97a1, rough: .32, metal: .9, coat: 0, ...brushed });
    const line = (x1, y1, x2, y2, z = 0) => mesh(sweep(bar(...n(x1, y1), ...n(x2, y2), z), { width: .125, thick: .2, round: .45 }), material);
    return group(line(12, .7, 12, 23.3, .02),
      [1, -1].flatMap(s => { const m = x => 12 + (x - 12) * s; return [
        line(m(5), 1.2, m(5), 7.7), line(m(5), 1.2, m(12), 7.7, .01), line(m(12), 7.7, m(2.2), 7.7), line(m(2.2), 7.7, m(2.2), 16.9), line(m(2.2), 16.9, m(5), 16.9),
        line(m(5), 14.6, m(5), 22.7), line(m(12), 7.7, m(5), 14.6, .01), line(m(5), 22.7, m(12), 16.4, .01)
      ]; }));
  },
  /** Baleine sculptée : dos bleu, gorge claire striée. */
  async deepseek() {
    const spine = strand([[-.62, .52, 0, .08], [-.8, .16, 0, .15], [-.66, -.2, 0, .24], [-.26, -.36, 0, .35], [.18, -.16, 0, .4], [.56, .12, 0, .33], [.84, .3, 0, .17]], 44);
    const body = limb(spine), flukeA = limb(strand([[-.62, .5, 0, .07], [-.8, .7, .05, .13], [-.72, .96, .1, .03]], 14), 1.7), flukeB = limb(strand([[-.62, .5, 0, .07], [-.34, .62, .05, .13], [-.06, .86, .1, .03]], 14), 1.7);
    const near = limb(strand([[.0, -.36, .3, .13], [-.2, -.62, .46, .13], [-.5, -.9, .5, .03]], 14), 1.5), far = limb(strand([[.34, -.3, -.28, .12], [.56, -.55, -.42, .11], [.6, -.86, -.46, .03]], 14), 1.5);
    const distance = (x, y, z) => {
      let d = blend(blend(body(x, y, z), flukeA(x, y, z), .1), flukeB(x, y, z), .1);
      d = blend(blend(d, near(x, y, z), .07), far(x, y, z), .07);
      return d + .012 * smooth((x - .05) * 3) * smooth((x * .62 - y - .1) * 6) * smooth((Math.min(near(x, y, z), far(x, y, z)) - .02) * 14) * Math.cos((x * .55 + y * -.84) * 48);
    };
    const back = tint(0x2f56e8), deep = tint(0x1b349c), belly = tint(0xe9f0ff), geometry = await sculpt(distance, { min: [-1.1, -1.1, -.62], max: [1.12, 1.12, .7], step: .026, soften: 1.7 });
    paint(geometry, (p, out) => {
      const fin = Math.min(near(p.x, p.y, p.z), far(p.x, p.y, p.z)), under = smooth((p.x * .62 - p.y - .1) * 9 + .5) * smooth((p.x + .16) * 4) * smooth((fin - .015) * 40);
      return out.copy(back).lerp(deep, smooth(.5 - p.y * .7) * .55).lerp(belly, under);
    });
    const drop = skin({ color: 0x8fc4ff, rough: .12, scatter: { depth: [.1, .2, .4], force: .9, wrap: .5 } }), eye = skin({ color: 0x0c1230, rough: .1 });
    const spray = (points, w) => mesh(sweep(curve(points, 16), { width: t => .03 + w * t, thick: t => .03 + w * t }), drop);
    const pupil = mesh(new THREE.SphereGeometry(.045, 20, 14), eye); pupil.position.set(.5, .22, .315);
    return group(mesh(geometry, skin({ painted: true, rough: .36, coat: .55, veil: .16, ...vinyl, scatter: { depth: [.08, .11, .22], force: .75, wrap: .35 } })), pupil, spray([v(.3, .42), v(.3, .58), v(.42, .7), v(.56, .7)], .09), spray([v(.26, .42), v(.24, .6), v(.12, .68), v(.0, .64)], .07));
  },
  /** G en rubans superposés, du violet profond au lilas. */
  gamma() {
    const colors = [0xa259e6, 0x8544d2, 0x6c30b8, 0x54219a];
    return group(colors.map((color, i) => {
      const r = .7, start = .62 + i * .16, path = [], top = v(.72, .56);
      if (!i) path.push(top, v(.45, .6));
      for (let k = 0; k <= 40; k++) { const from = i ? start : 1.15, to = i ? TAU - .3 : TAU - .28, a = from + (to - from) * k / 40; path.push(v(Math.cos(a) * r, Math.sin(a) * r)); }
      if (!i) path.push(v(.7, -.02), v(.6, .1), v(.36, .1), v(.06, .1));
      const item = mesh(sweep(curve(path, 70), { width: .31, thick: .13, round: .7 }), skin({ color, rough: .3, ...jade, scatter: { depth: [.14, .05, .18], force: .4, wrap: .35 } }));
      item.position.set(-.02 - i * .025, i * .05, .17 - i * .125); item.scale.setScalar(1 + i * .035); return item;
    }));
  },
  /** Tuile laquée noire, étincelle ajourée et lumière bleue au revers. */
  genspark() {
    const tile = roundedRect(1.62, 1.62, .42); tile.holes.push(star(.56, .1, THREE.Path));
    const black = skin({ color: 0x16181f, rough: .3, scale: .7, smudge: .22 }), blue = skin({ color: 0x2f7dff, rough: .3, glow: .4, scatter: { depth: [.05, .16, .4], force: 1.2, wrap: .5 } });
    const rib = sweep(curve([v(0, .55, 0), v(.16, .66, .01), v(.42, .6, .02), v(.6, .4, .01), v(.69, .02, 0)], 36), { width: t => .015 + .16 * Math.sin(t * Math.PI) ** .8, thick: t => .02 + .12 * Math.sin(t * Math.PI), round: 1 });
    const back = mesh(plate(roundedRect(1.66, 1.66, .44), .1, { bevel: .03 }), blue); back.position.z = -.17;
    const spark = mesh(plate(star(.6, .12), .06, { bevel: .015 }), skin({ color: 0xe9f1ff, rough: .3, glow: .1, scatter: { depth: [.3, .34, .4], force: .25, wrap: .5 } })); spark.position.z = -.1;
    return group(mesh(plate(tile, .3, { bevel: .06, segments: 5 }), black), back, spark, Array.from({ length: 4 }, (_, i) => { const item = mesh(rib, black); item.position.z = .15; const turn = group(item); turn.rotation.z = i * TAU / 4; return turn; }));
  },
  /** Deux branches croisées tenues par un montant plié. */
  vscode() {
    const s = (points, r) => polygon(points.map(([x, y]) => [(x - 822) / 132, (866 - y) / 132]), r);
    const slab = mesh(plate(s([[884, 748], [948, 779], [948, 953], [884, 984]], [.06, .16, .16, .06]), .4, { bevel: .05, segments: 4 }), skin({ color: 0x35a7f5, rough: .3, metal: .55, coat: .35, ...anodised }));
    const front = mesh(plate(s([[735, 797], [698, 828], [876, 978], [896, 966], [896, 925]], [.1, .12, .1, .05, .05]), .2, { bevel: .045, segments: 4 }), skin({ color: 0x0f86dd, rough: .3, metal: .55, coat: .35, ...anodised }));
    const rear = mesh(plate(s([[698, 903], [735, 938], [896, 806], [896, 766], [876, 754]], [.12, .1, .05, .05, .1]), .2, { bevel: .045, segments: 4 }), skin({ color: 0x0a5fb4, rough: .32, metal: .55, coat: .35, ...anodised }));
    front.position.z = .07; rear.position.z = -.09;
    return group(slab, front, rear);
  },
  /** Arche en apesanteur, couleurs fondues. */
  antigravity() {
    const path = Array.from({ length: 81 }, (_, i) => { const x = (i / 40 - 1) * .88; return v(x, 1.42 * Math.exp(-(x * x) / .3) - .78); });
    const geometry = sweep(path, { width: t => .3 + .12 * Math.sin(t * Math.PI) ** 2, thick: t => .26 + .1 * Math.sin(t * Math.PI) });
    paint(geometry, spots([[-.9, -.7, 0x2f7bff, 1.4], [.9, -.7, 0x2f7bff, 1.4], [-.5, -.1, 0x23a9c9], [.52, -.1, 0x6a5cf0], [-.36, .42, 0x3cc45e], [-.12, .85, 0xffc51f], [.16, .8, 0xff7a29], [.4, .38, 0xf0405a], [0, .4, 0x9a6be8, .8]]));
    return group(mesh(geometry, skin({ painted: true, rough: .16, scale: .8, scatter: { depth: [.26, .26, .28], force: .9, wrap: .45 } })));
  },
  /** Pieuvre-chat : tête, visage en creux clair, tentacules enroulés. */
  async github() {
    const arms = [
      strand([[-.16, -.3, .06, .13], [-.3, -.6, .14, .1], [-.5, -.8, .16, .075], [-.7, -.74, .16, .05], [-.66, -.62, .16, .035]], 18), strand([[-.05, -.35, .1, .13], [-.1, -.68, .2, .1], [-.2, -.94, .22, .065], [-.34, -.92, .22, .035]], 18),
      strand([[.08, -.35, .1, .13], [.14, -.68, .2, .1], [.24, -.94, .22, .065], [.38, -.9, .22, .035]], 18), strand([[.18, -.3, .06, .13], [.34, -.58, .1, .1], [.56, -.74, .12, .075], [.78, -.64, .12, .05], [.74, -.52, .12, .035]], 18),
      strand([[-.16, -.28, -.02, .11], [-.5, -.5, -.02, .09], [-.82, -.42, 0, .075], [-.92, -.12, .02, .06], [-.74, -.02, .03, .045], [-.68, -.16, .03, .03]], 18)
    ].map(nodes => limb(nodes));
    const ears = [1, -1].map(s => limb([[s * .36, .48, 0, .24], [s * .55, .88, 0, .05]], 1.2));
    const distance = (x, y, z) => {
      let d = ellipsoid(x, y, z, 0, .3, 0, .72, .56, .5);
      for (const ear of ears) d = blend(d, ear(x, y, z), .08);
      d = blend(d, ellipsoid(x, y, z, 0, -.3, .02, .27, .26, .23), .1);
      for (const arm of arms) d = blend(d, arm(x, y, z), .06);
      return d;
    };
    const geometry = await sculpt(distance, { min: [-1.08, -1.08, -.58], max: [1.0, 1.06, .62], step: .026, soften: 1.2 }), face = mesh(new THREE.SphereGeometry(1, 48, 32).scale(.53, .33, .3), skin({ color: 0xa9b6c8, rough: .42, coat: .5, veil: .2, ...vinyl, scatter: { depth: [.3, .24, .22], force: .3, wrap: .5 } }));
    face.position.set(0, .2, .225);
    const white = skin({ color: 0xffffff, rough: .1, glow: .06 }), eyes = [-.24, .24].map(x => { const eye = mesh(new THREE.SphereGeometry(1, 28, 20).scale(.085, .15, .06), white); eye.position.set(x, .2, .48); return eye; });
    return group(mesh(geometry, skin({ color: 0x343b49, rough: .4, coat: .5, veil: .18, ...vinyl, scatter: { depth: [.05, .06, .09], force: .5, wrap: .3 } })), face, eyes);
  },
  /** Prisme noir poli, large anglage. */
  vercel() {
    const shape = polygon([[0, .88], [1, -.82], [-1, -.82]], .07);
    const base = mesh(facet(shape, [0, -.24], [[.95, -.2], [1, -.15], [1, -.02], [.97, .02], [.7, .17], [.665, .18]]), skin({ color: 0x5a6478, rough: .3, metal: .6, coat: .8, scale: .6, lift: .002, smudge: .14 }));
    return group(base);
  },
  /** Losange taillé, réseau de liaisons en relief. */
  netlify() {
    const gem = mesh(plate(polygon([[0, .97], [.97, 0], [0, -.97], [-.97, 0]], .1), .32, { bevel: .1, segments: 4 }), skin({ color: 0x058f86, rough: .26, metal: .25, ...jade }));
    const light = skin({ color: 0x93e6c0, rough: .28, scatter: { depth: [.1, .24, .18], force: .25, wrap: .5 } }), hub = [-.1, 0], ends = [[-.46, .42], [.36, .52], [.72, .05], [.28, -.6], [-.42, -.4], [-.72, -.1]];
    const node = mesh(new THREE.SphereGeometry(.13, 28, 18).scale(1, 1, .7), light); node.position.set(...hub, .17);
    return group(gem, node, ends.map(([x, y]) => mesh(sweep(bar(...hub, x, y, .17), { width: .115, thick: .13, round: .8 }), light)));
  },
  /** Éclair en deux lames, l'une devant l'autre. */
  supabase() {
    const blade = points => plate(polygon(points.map(([x, y]) => [(x - 12) / 12.2, (12 - y) / 12.2]), [.12, .2, .2, .06]), .22, { bevel: .035, segments: 4 });
    const light = mesh(blade([[12.9, -.4], [.9, 14.7], [12.4, 14.7], [12.9, 13.6]]), skin({ color: 0x35bd80, rough: .22, ...jade, scatter: { depth: [.07, .22, .14], force: .4, wrap: .4 } })), dark = mesh(blade([[11.1, 24.4], [23.1, 9.3], [11.6, 9.3], [11.1, 10.4]]), skin({ color: 0x128a5a, rough: .3, ...jade, scatter: { depth: [.05, .24, .13], force: .8, wrap: .35 } }));
    light.position.z = .11; dark.position.z = -.11;
    return group(light, dark);
  }
};
