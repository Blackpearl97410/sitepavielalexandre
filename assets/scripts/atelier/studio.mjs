/*
 * Atelier 3D partagé : éclairage studio, matières et cycle de vie des scènes.
 * Tout est procédural : aucun fichier HDR, modèle ou service externe (la CSP interdit connect-src).
 */
import * as THREE from '../../vendor/three/three.min.mjs';
import { createOptics } from './optique.mjs';
export { THREE };

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp01 = value => Math.min(1, Math.max(0, value));
export const smooth = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };
export const easeOut = value => 1 - Math.pow(1 - clamp01(value), 4);
export const damp = THREE.MathUtils.damp;
const TAU = Math.PI * 2;

/** Appareils modestes : moins de pixels, ombres plus légères. */
export const lowPower = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;

/* ---------- Géométrie ---------- */

/** Lisse les normales sous un angle donné : arêtes nettes, courbes sans facettes. */
export function creased(source, angle = .6) {
  const geometry = source.index ? source.toNonIndexed() : source;
  const position = geometry.attributes.position;
  const count = position.count, limit = Math.cos(angle);
  const faces = new Float32Array(count);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const normals = new Float32Array(count * 3);
  const buckets = new Map();
  for (let i = 0; i < count; i += 3) {
    a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, i + 1); c.fromBufferAttribute(position, i + 2);
    b.sub(a); c.sub(a); b.cross(c);
    const area = b.length(); if (area) b.divideScalar(area);
    for (let k = i; k < i + 3; k++) {
      faces[k] = area; normals[k * 3] = b.x; normals[k * 3 + 1] = b.y; normals[k * 3 + 2] = b.z;
      const key = `${Math.round(position.getX(k) * 2e3)},${Math.round(position.getY(k) * 2e3)},${Math.round(position.getZ(k) * 2e3)}`;
      const bucket = buckets.get(key); if (bucket) bucket.push(k); else buckets.set(key, [k]);
    }
  }
  const result = new Float32Array(count * 3);
  for (const bucket of buckets.values()) {
    for (const i of bucket) {
      const x = normals[i * 3], y = normals[i * 3 + 1], z = normals[i * 3 + 2];
      let sx = 0, sy = 0, sz = 0;
      for (const j of bucket) {
        const nx = normals[j * 3], ny = normals[j * 3 + 1], nz = normals[j * 3 + 2];
        if (x * nx + y * ny + z * nz < limit) continue;
        sx += nx * faces[j]; sy += ny * faces[j]; sz += nz * faces[j];
      }
      const length = Math.hypot(sx, sy, sz) || 1;
      result[i * 3] = sx / length; result[i * 3 + 1] = sy / length; result[i * 3 + 2] = sz / length;
    }
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(result, 3));
  return geometry;
}

/** Extrusion centrée en profondeur, avec un chanfrein poli (« anglage »). */
export function plate(shape, depth, { bevel = .035, segments = 3, curves = 24, angle = .6 } = {}) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelOffset: -bevel, bevelSegments: segments, steps: 1, curveSegments: curves
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  return creased(geometry, angle);
}

export function roundedRect(w, h, r) {
  const shape = new THREE.Shape(), x = w / 2, y = h / 2;
  shape.moveTo(-x + r, -y); shape.lineTo(x - r, -y); shape.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  shape.lineTo(x, y - r); shape.absarc(x - r, y - r, r, 0, Math.PI / 2);
  shape.lineTo(-x + r, y); shape.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(-x, -y + r); shape.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return shape;
}

/** Face plane : grille dense aux coins arrondis, que la carte de hauteur vient déplacer. */
export function faceGrid(w, h, r, columns, rows) {
  const geometry = new THREE.PlaneGeometry(w, h, columns, rows), position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), cx = Math.sign(x) * (w / 2 - r), cy = Math.sign(y) * (h / 2 - r), dx = x - cx, dy = y - cy;
    if (dx * cx <= 0 || dy * cy <= 0) continue;
    // Le carré du coin est ramené dans son arc, sans plier la grille.
    const long = Math.max(Math.abs(dx), Math.abs(dy)) / Math.hypot(dx, dy); position.setXY(i, cx + dx * long, cy + dy * long);
  }
  const uv = geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / w + .5, position.getY(i) / h + .5);
  return geometry;
}

/** Coordonnées de texture 0-1 sur le plan XY : utile aux finitions soleillées. */
export function planarUV(geometry, radius) {
  const position = geometry.attributes.position, uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) / radius / 2 + .5;
    uv[i * 2 + 1] = position.getY(i) / radius / 2 + .5;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/* ---------- Finitions procédurales ---------- */

function dataTexture(size, write, repeat = false) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = write(x / size, y / size), i = (y * size + x) * 4;
    data[i] = r * 255; data[i + 1] = g * 255; data[i + 2] = b * 255; data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true; texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** Direction des micro-rayures concentriques : reflet en éventail d'un cadran soleillé. */
export const turnedMap = () => dataTexture(256, (u, v) => {
  const x = u - .5, y = v - .5, length = Math.hypot(x, y) || 1;
  return [-y / length / 2 + .5, x / length / 2 + .5, 1];
});

/** Côtes de Genève : chaque bande est légèrement cintrée et accroche la lumière à son tour. */
export const genevaMap = (bands = 6) => {
  let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const grain = Array.from({ length: 512 }, () => (random() - .5) * .05);
  return dataTexture(512, (u, v) => {
    const local = (u * bands) % 1;
    const nx = (local - .5) * .62 + grain[Math.floor(v * 511)] * .4;
    const ny = grain[Math.floor(((v + Math.sin(local * Math.PI) * .03) % 1) * 511)];
    return [nx / 2 + .5, ny / 2 + .5, 1];
  }, true);
};

/** Relief gravé : une fonction de hauteur (0 à 1) donne la carte de déplacement et la carte de normales. */
export function reliefMaps(size, height, slope = 1) {
  const field = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) field[y * size + x] = height((x + .5) / size, (y + .5) / size);
  return heightMaps(field, size, size, slope);
}
export function heightMaps(field, width, height, slope = 1) {
  const normal = new Uint8Array(width * height * 4), lift = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, k = i * 4, l = field[x ? i - 1 : i], r = field[x < width - 1 ? i + 1 : i], b = field[y ? i - width : i], t = field[y < height - 1 ? i + width : i];
    const nx = (l - r) * slope, ny = (b - t) * slope, n = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    normal[k] = (nx * n * .5 + .5) * 255; normal[k + 1] = (ny * n * .5 + .5) * 255; normal[k + 2] = (n * .5 + .5) * 255; normal[k + 3] = 255;
    lift[k] = lift[k + 1] = lift[k + 2] = field[i] * 255; lift[k + 3] = 255;
  }
  const make = data => { const texture = new THREE.DataTexture(data, width, height); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 8; texture.needsUpdate = true; return texture; };
  return { normalMap: make(normal), displacementMap: make(lift) };
}

/* ---------- Éclairage studio ---------- */

/**
 * Boîte à lumière convertie en environnement PMREM.
 * Les reflets des métaux viennent de panneaux lumineux, comme en photo produit.
 */
export function studioLight(renderer, { room, panels }) {
  const scene = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: room, side: THREE.BackSide }));
  scene.add(box);
  for (const { at, size, color = 0xffffff, power = 5 } of panels) {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    panel.position.set(...at); panel.lookAt(0, 0, 0); scene.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, .015);
  generator.dispose();
  scene.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });
  return target.texture;
}

export const nightStudio = renderer => studioLight(renderer, {
  room: 0x16272b,
  panels: [
    { at: [-9, 9, 9], size: [10, 5], power: 9, color: 0xfffdf7 },
    { at: [11, 3, 6], size: [2.4, 15], power: 11, color: 0xe6fff5 },
    { at: [-12, -2, 5], size: [2, 14], power: 8, color: 0xffdfae },
    { at: [0, -11, 8], size: [16, 2.6], power: 6, color: 0xffe8c4 },
    { at: [3, 12, -2], size: [16, 2.4], power: 7 },
    { at: [-3, 3, 16], size: [2, 9], power: 3.2, color: 0xfff4de },
    { at: [7, -5, 13], size: [6, 1.2], power: 4, color: 0xb9f5df }
  ]
});

export const dayStudio = renderer => studioLight(renderer, {
  room: 0x5f7a7d,
  panels: [
    { at: [-9, 12, 3], size: [9, 6], power: 7, color: 0xfffaf0 },
    { at: [13, 5, 4], size: [3, 14], power: 7 },
    { at: [-13, 2, 2], size: [2.4, 14], power: 6, color: 0xe4fff6 },
    { at: [0, 3, -14], size: [18, 2], power: 2.4, color: 0xffeccc },
    // Volets noirs : ils dessinent les bords des laques et des métaux.
    { at: [6, 9, 12], size: [3, 14], power: .02 },
    { at: [-4, -8, 9], size: [22, 7], power: .12, color: 0x1c3a3a }
  ]
});

/* ---------- Cycle de vie ---------- */

/**
 * Rendu, dimensions, mise en veille hors écran et ajustement de la définition.
 * `draw(dt, now, optics)` renvoie true tant que la scène doit continuer à s'animer.
 * `look` et `lens` activent le rendu réaliste ; sans eux ou sans HDR, le rendu direct prend le relais.
 */
export function createStage({ canvas, host = canvas, camera, scene, draw, onLost, exposure = 1, shadows = true, maxRatio = 2, look = null, lens = {} }) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, lowPower ? 1.5 : maxRatio);
  let width = 0, height = 0, frame = 0, last = 0, visible = false, disposed = false, slow = 0, samples = -45;
  const listeners = [], optics = look && createOptics(renderer, look, { exposure, ...lens });
  let parked = 0;
  const paint = settle => { if (optics) optics.render(scene, camera, settle); else renderer.render(scene, camera); };

  function tick(now) {
    frame = 0;
    if (disposed || !visible || document.hidden || !width) return;
    const elapsed = last ? now - last : 16;
    const dt = Math.min(elapsed / 1000, .05); last = now;
    const running = draw(dt, now / 1000, optics);
    paint(!running);
    // Une définition un peu plus basse vaut mieux qu'un mouvement saccadé.
    if (running && elapsed < 200) {
      // Les premières images paient encore le chargement de la page : elles ne comptent pas.
      if (samples++ >= 0) slow += elapsed;
      if (samples === 45) {
        if (slow / samples > 22) {
          // On retire d'abord des pixels, puis le flou, puis les reflets tracés.
          if (ratio > 1.1) { ratio = Math.max(1.1, ratio * .8); resize(true); }
          else if (optics?.level > 0) optics.level--;
          else if (ratio > .8) { ratio = Math.max(.8, ratio * .8); resize(true); }
        }
        slow = samples = 0;
      }
    }
    // request() ne réserve qu'une image à la fois, même si un changement de taille en a déjà demandé une.
    if (running) request(); else last = 0;
  }
  function request() { if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(tick); }
  function resize(force = false) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (force !== true && w === width && h === height)) return;
    width = w; height = h;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    listeners.forEach(listener => listener(w, h));
    // setSize vide le canvas : un rendu immédiat évite un clignotement.
    if (visible && !disposed) { draw(0, performance.now() / 1000, optics); paint(true); }
    request();
  }
  const sizes = new ResizeObserver(() => resize());
  // Une scène proche est préparée une fois, sans s'animer : deux scènes ne se partagent jamais la carte graphique pour rien.
  const near = new IntersectionObserver(entries => {
    clearTimeout(parked);
    if (!entries.at(-1).isIntersecting) parked = setTimeout(() => optics?.release(), 4000);
    else if (!visible && width && !disposed) { draw(0, performance.now() / 1000, optics); paint(true); }
  }, { rootMargin: '160px' });
  const sight = new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting; last = 0;
    if (visible) request(); else { cancelAnimationFrame(frame); frame = 0; }
  }, { rootMargin: '-2px' });
  const wake = () => { last = 0; request(); };
  function dispose() {
    if (disposed) return;
    disposed = true; cancelAnimationFrame(frame); clearTimeout(parked); sizes.disconnect(); near.disconnect(); sight.disconnect();
    document.removeEventListener('visibilitychange', wake); reducedMotion.removeEventListener('change', wake);
    scene.traverse(object => {
      object.geometry?.dispose();
      for (const material of [object.material].flat()) if (material) {
        for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
        material.dispose();
      }
    });
    scene.environment?.dispose(); optics?.dispose(); look?.dispose(); renderer.dispose();
  }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); dispose(); onLost?.(); });
  document.addEventListener('visibilitychange', wake); reducedMotion.addEventListener('change', wake);

  return {
    renderer, optics, request, resize, dispose,
    onResize(listener) { listeners.push(listener); if (width) listener(width, height); },
    /** Compile les matières avant l'affichage : pas d'à-coup à l'apparition. */
    async start() {
      resize(); renderer.setRenderTarget(optics?.target ?? null);
      const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await ready;
      if (disposed) return;
      sizes.observe(canvas); near.observe(host); sight.observe(host);
    },
    get size() { return { width, height }; }
  };
}

/** Pointeur normalisé (-1 à 1), souris et stylet uniquement. */
export function trackPointer(element, onMove) {
  const pointer = { x: 0, y: 0 };
  element.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const box = element.getBoundingClientRect();
    pointer.x = (event.clientX - box.left) / box.width * 2 - 1;
    pointer.y = (event.clientY - box.top) / box.height * 2 - 1;
    onMove?.();
  }, { passive: true });
  element.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; onMove?.(); });
  return pointer;
}

export { TAU };
