/*
 * Boîte à outils en relief : un seul moteur WebGL dessine chaque emblème, puis recopie
 * l'image dans le petit canvas transparent de sa case. Les cases défilent donc avec la page,
 * sans décalage entre le dessin et son nom.
 */
import { THREE, studioLight, reducedMotion, lowPower, damp, clamp01, easeOut } from './studio.mjs';
import { models, useLook } from './outils-modeles.mjs';
import { createLook } from './matieres.mjs';
import { createOptics } from './optique.mjs';

const light = renderer => studioLight(renderer, {
  room: 0x728a8d,
  panels: [
    { at: [-9, 10, 6], size: [9, 5], power: 8, color: 0xfffaf0 }, { at: [12, 3, 5], size: [2.4, 14], power: 8 },
    { at: [-13, -1, 3], size: [2, 13], power: 5, color: 0xe4fff6 }, { at: [0, -11, 5], size: [16, 3], power: 2.2, color: 0xfff0d8 },
    // Fond pâle : en vue rasante, le vernis reflète la page claire et non un studio noir.
    { at: [0, 0, -15], size: [30, 30], power: .85, color: 0xedf4fc },
    { at: [4, 3, 15], size: [1.2, 9], power: 2.4 }, { at: [6, 8, 12], size: [3, 10], power: .05 }
  ]
});

/** Plateau de prise de vue commun au site et au rendu des images de secours. */
export function createBooth(size, { ratio = 1, preserve = false } = {}) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(ratio); renderer.setSize(size, size, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, .1, 30);
  camera.near = 3; camera.far = 12; camera.updateProjectionMatrix(); camera.position.set(0, .35, 6.1); camera.lookAt(0, 0, 0);
  scene.environment = light(renderer); scene.environmentIntensity = .8;
  const key = new THREE.DirectionalLight(0xfff4e2, 2); key.position.set(-2.4, 3.4, 4); key.castShadow = true;
  key.shadow.mapSize.setScalar(lowPower ? 512 : 1024); key.shadow.normalBias = .02; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: .5, far: 12 });
  scene.add(key);
  const look = createLook({ steps: lowPower ? 10 : 16, rays: lowPower ? 7 : 12 }); useLook(look);
  look.setLamp({ direction: [.55, .6, -.6], color: 0xfff1da, power: .85, radius: 1.35, size: 128 });
  const optics = createOptics(renderer, look, { exposure: 1, contrast: 1.05, maxBlur: 4, reach: 1.5, thickness: .22, occlusion: .85 });
  optics?.focus(5.95);
  const built = new Map();
  return {
    canvas, renderer,
    has: name => built.has(name),
    async build(name) {
      if (built.has(name) || !models[name]) return;
      const object = await models[name](); object.visible = false; look.register(object); scene.add(object); built.set(name, object);
    },
    resize(next, nextRatio) { renderer.setPixelRatio(nextRatio); renderer.setSize(next, next, false); },
    shoot(name, { x = 0, y = 0, z = 0, scale = 1, lift = 0 }) {
      const object = built.get(name); if (!object) return false;
      object.rotation.set(x, y, z); object.scale.setScalar(scale); object.position.y = lift; object.visible = true;
      if (optics) { optics.setAperture(5); optics.render(scene, camera, optics.level > 0); } else renderer.render(scene, camera);
      object.visible = false; return true;
    },
    /** Allège le rendu d'un cran ; renvoie false quand il n'y a plus rien à retirer. */
    ease() { if (!optics?.level) return false; optics.level--; return true; },
    dispose() {
      optics?.dispose(); look.dispose();
      scene.traverse(object => { object.geometry?.dispose(); for (const material of [object.material].flat()) material?.dispose?.(); });
      scene.environment?.dispose(); renderer.dispose(); renderer.forceContextLoss();
    }
  };
}

const idle = callback => 'requestIdleCallback' in window ? requestIdleCallback(callback, { timeout: 400 }) : setTimeout(callback, 30);

export function createTools(section) {
  const rail = section.querySelector('.tools-rail'), boxes = [...section.querySelectorAll('.tool-sketch__drawing[data-tool]')];
  const booth = createBooth(200);
  if (!booth) return null;
  const slots = boxes.map((box, index) => ({ box, name: box.dataset.tool, index: index % (boxes.length / 2 || 1), canvas: null, pen: null, turn: 0, spin: 0, spinning: false, hover: false, px: 0, py: 0, lx: 0, ly: 0, drawn: false }));
  let size = 0, ratio = 1, seen = false, frame = 0, last = 0, clock = 0, disposed = false, slow = 0, samples = 0, moved = true;
  const cleanup = [];
  const listen = (target, type, handler, options) => { target.addEventListener(type, handler, options); cleanup.push(() => target.removeEventListener(type, handler, options)); };

  function measure() {
    const next = parseFloat(getComputedStyle(boxes[0].querySelector('img')).width) || 0; if (!next) return;
    const wanted = Math.min(devicePixelRatio || 1, lowPower ? 1.75 : 2);
    if (next !== size || !frame && wanted !== ratio) { size = next; ratio = wanted; booth.resize(size, ratio); slots.forEach(slot => { slot.drawn = false; }); }
    request();
  }
  function mount(slot) {
    slot.canvas = document.createElement('canvas'); slot.canvas.className = 'tool-sketch__relief'; slot.canvas.setAttribute('aria-hidden', 'true');
    slot.pen = slot.canvas.getContext('2d'); slot.box.append(slot.canvas);
  }
  function tick(now) {
    frame = 0; if (disposed || !seen || document.hidden || !size) return;
    const elapsed = last ? now - last : 16, dt = Math.min(elapsed / 1000, .05); last = now;
    const still = reducedMotion.matches, flowing = !still && section.classList.contains('tools-is-moving');
    if (flowing) clock += dt;
    const view = rail.getBoundingClientRect(), stride = slots.length > 1 ? slots[1].box.getBoundingClientRect().left - slots[0].box.getBoundingClientRect().left : 0;
    const first = slots[0].box.getBoundingClientRect().left, width = slots[0].box.offsetWidth;
    let busy = flowing, pending = false;
    slots.forEach((slot, i) => {
      const left = first + stride * i, outside = left + width < view.left - 20 || left > view.right + 20;
      if (outside) { slot.drawn = false; return; }
      if (!booth.has(slot.name)) { pending = true; return; }
      // La position dans le bandeau oriente l'objet : on en fait le tour en défilant.
      const across = clamp01((left + width / 2 - view.left) / view.width) * 2 - 1;
      const base = still ? -.42 : -across * .62 + Math.sin(clock * .7 + slot.index * 1.7) * .2;
      if (slot.spinning) { slot.spin = Math.min(1, slot.spin + dt / 1.5); if (slot.spin === 1) { slot.spinning = false; slot.spin = 0; } }
      const wantX = slot.hover ? slot.px : 0, wantY = slot.hover ? slot.py : 0;
      slot.lx = damp(slot.lx, wantX, 7, dt); slot.ly = damp(slot.ly, wantY, 7, dt);
      const lively = slot.spinning || Math.abs(slot.lx - wantX) + Math.abs(slot.ly - wantY) > .002;
      if (!(flowing || lively || moved || !slot.drawn)) return;
      busy ||= lively;
      if (!slot.canvas) mount(slot);
      const pixels = booth.canvas.width;
      if (slot.canvas.width !== pixels || slot.canvas.height !== pixels) slot.canvas.width = slot.canvas.height = pixels;
      booth.shoot(slot.name, {
        y: base + slot.lx * .7 + easeOut(slot.spin) * Math.PI * 2, x: .1 + slot.ly * .4 + (still ? 0 : Math.sin(clock * .9 + slot.index) * .05),
        z: still ? 0 : Math.sin(clock * .5 + slot.index * 2.3) * .035, lift: still ? 0 : Math.sin(clock * 1.1 + slot.index * 1.3) * .035, scale: 1
      });
      slot.pen.clearRect(0, 0, pixels, pixels); slot.pen.drawImage(booth.canvas, 0, 0);
      if (!slot.drawn) { slot.drawn = true; slot.box.classList.add('has-relief'); }
    });
    moved = false;
    if (busy && elapsed < 200) {
      slow += elapsed; samples++;
      if (samples === 45) { if (slow / samples > 22 && !booth.ease() && ratio > 1) { ratio = Math.max(1, ratio * .8); booth.resize(size, ratio); } slow = samples = 0; }
    }
    if (busy || pending) frame = requestAnimationFrame(tick); else last = 0;
  }
  function request() { if (!frame && !disposed && seen && !document.hidden) frame = requestAnimationFrame(tick); }

  // Un modèle à la fois, pendant les temps morts : la page reste réactive.
  const queue = [...new Set(slots.map(slot => slot.name))];
  const next = async () => {
    if (disposed) return;
    const name = queue.shift(); if (!name) return;
    try { await booth.build(name); } catch (error) { console.warn(`Emblème ${name} indisponible, image conservée.`, error); }
    if (disposed) return;
    moved = true; request(); idle(next);
  };
  slots.forEach(slot => {
    listen(slot.box, 'pointerenter', event => { if (event.pointerType === 'touch' || reducedMotion.matches) return; slot.hover = slot.spinning = true; request(); });
    listen(slot.box, 'pointermove', event => {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      const box = slot.box.getBoundingClientRect(); slot.px = (event.clientX - box.left) / box.width * 2 - 1; slot.py = (event.clientY - box.top) / box.height * 2 - 1; request();
    }, { passive: true });
    listen(slot.box, 'pointerleave', () => { slot.hover = false; request(); });
  });
  listen(rail, 'scroll', () => { moved = true; request(); }, { passive: true });
  const wake = () => { last = 0; moved = true; request(); };
  listen(document, 'visibilitychange', wake); listen(reducedMotion, 'change', wake);
  const state = new MutationObserver(wake); state.observe(section, { attributes: true, attributeFilter: ['class'] });
  const sizes = new ResizeObserver(() => { moved = true; measure(); }); sizes.observe(boxes[0]); sizes.observe(rail);
  const sight = new IntersectionObserver(entries => { seen = entries.at(-1).isIntersecting; last = 0; moved = true; if (seen) { measure(); request(); } }, { rootMargin: '120px' }); sight.observe(rail);
  function dispose() {
    if (disposed) return; disposed = true; cancelAnimationFrame(frame); cleanup.forEach(undo => undo());
    state.disconnect(); sizes.disconnect(); sight.disconnect();
    slots.forEach(slot => { slot.box.classList.remove('has-relief'); slot.canvas?.remove(); }); booth.dispose();
  }
  booth.canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); dispose(); });
  measure(); next();
  return { dispose };
}
