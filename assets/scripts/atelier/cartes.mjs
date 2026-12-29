/*
 * Offres : huit cartons épais à tranche dorée. Les illustrations et les titres sont en bas-relief,
 * tirés des images d'origine. Les cartes HTML restent en place pour les textes, les clics et le clavier.
 */
import { THREE, createStage, studioLight, lowPower, plate, roundedRect, faceGrid, heightMaps, smooth } from './studio.mjs';
import { createLook } from './matieres.mjs';
import { aimLikeCSS, followCSS } from './espace.mjs';

const THICK = 13;
const light = renderer => studioLight(renderer, {
  room: 0x8a9ba3,
  panels: [
    { at: [-9, 11, 8], size: [9, 5], power: 6, color: 0xfffaf0 }, { at: [13, 3, 3], size: [3, 14], power: 6 }, { at: [-13, -2, 2], size: [2, 12], power: 4, color: 0xffe9c8 },
    { at: [0, -12, 6], size: [16, 3], power: 1.6, color: 0xfff0d8 }, { at: [8, 9, 9], size: [3, 9], power: .05 }
  ]
});

/** Image imprimée et relief : ce qui s'écarte de la couleur du fond se soulève. */
function print(card, width, height) {
  const W = 760, H = Math.round(W * height / width), art = card.querySelector('img'), button = card.querySelector('.offer-card__discover');
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const pen = canvas.getContext('2d', { willReadFrequently: true }), k = W / width, tall = art.offsetHeight * k;
  pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, W, H); pen.drawImage(art, 0, 0, W, tall);
  const style = getComputedStyle(button), bar = H - tall; pen.fillStyle = style.backgroundColor; pen.fillRect(0, tall, W, bar);
  const w = W >> 1, h = H >> 1, small = document.createElement('canvas'); small.width = w; small.height = h;
  const thin = small.getContext('2d', { willReadFrequently: true }); thin.filter = 'blur(2px)'; thin.drawImage(canvas, 0, 0, w, h);
  const pixels = thin.getImageData(0, 0, w, h).data, field = new Float32Array(w * h), sample = (Math.round(h * .015) * w + Math.round(w * .5)) * 4, [r, g, b] = pixels.slice(sample, sample + 3), edge = tall / 2 - 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, far = y < edge ? Math.hypot(pixels[i] - r, pixels[i + 1] - g, pixels[i + 2] - b) / 255 : 0, luma = (pixels[i] * .3 + pixels[i + 1] * .59 + pixels[i + 2] * .11) / 255;
    // Les titres, à l'encre sombre et neutre, ne sont qu'à peine gaufrés : ils restent faciles à lire.
    const ink = y < edge * .3 && luma < .75 && Math.abs(pixels[i] - pixels[i + 1]) < 26;
    // Le relief s'éteint près du bord pour ne jamais dépasser de la tranche.
    const rim = smooth(Math.min(x, w - 1 - x, y, h - 1 - y) / 9);
    field[(h - 1 - y) * w + x] = smooth((far - .05) / .3) * (.86 + .14 * luma) * (ink ? .3 : 1) * rim;
  }
  // Le bouton est imprimé aussi : il reste visible quand la carte pivote.
  pen.fillStyle = '#d5dfe6'; pen.fillRect(0, tall, W, 1.5); pen.fillStyle = style.color; pen.textBaseline = 'middle'; pen.font = `600 ${parseFloat(style.fontSize) * k}px Onest, sans-serif`;
  const pad = parseFloat(style.paddingLeft) * k; pen.fillText('En savoir plus', pad, tall + bar / 2);
  pen.strokeStyle = '#0b7f74'; pen.lineWidth = 1.6 * k; pen.beginPath(); const cx = W - pad - 12 * k, cy = tall + bar / 2, s = 6 * k; pen.moveTo(cx - s, cy); pen.lineTo(cx + s, cy); pen.moveTo(cx, cy - s); pen.lineTo(cx, cy + s); pen.stroke();
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return { map, ...heightMaps(field, w, h, 1.35) };
}

export async function createCards({ section, onLost }) {
  await Promise.all([document.fonts.load('600 14px Onest'), document.fonts.ready]);
  const frame = section.querySelector('.work__window'), track = section.querySelector('.work__track'), cards = [...section.querySelectorAll('.offer-card')];
  const canvas = document.createElement('canvas'); canvas.className = 'offers-relief'; canvas.setAttribute('aria-hidden', 'true'); frame.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 300, 3200);
  let calm = 0, origin = { x: 0, y: 0, distance: 1300 }, box = [0, 0];
  const look = createLook({ steps: lowPower ? 10 : 18, rays: lowPower ? 7 : 12 });
  const stage = createStage({ canvas, host: section, camera, scene, exposure: 1, maxRatio: 2, look, lens: { contrast: 1.04, maxBlur: 6, reach: 420, thickness: 34, occlusion: .8 }, draw, onLost() { section.classList.remove('has-cards'); canvas.remove(); onLost?.(); } });
  if (!stage) { canvas.remove(); return null; }
  scene.environment = light(stage.renderer); scene.environmentIntensity = .5;

  const paper = look.real(new THREE.MeshPhysicalMaterial({ color: 0xe9edf0, roughness: .7 }), { finish: 'grain', scale: .012, lift: .4, rough: .2, stain: .06, scatter: { depth: [.5, .42, .34], force: .2, wrap: .4, body: .5 } });
  const gilt = look.real(new THREE.MeshPhysicalMaterial({ color: 0xd8ab5c, metalness: 1, roughness: .24 }), { finish: 'brushed', scale: .02, lift: .05, rough: .3, wear: .006 });
  const items = cards.map(card => ({ card, group: new THREE.Group(), body: null, face: null, ready: false, loading: false }));
  items.forEach(item => { item.group.visible = false; scene.add(item.group); });
  // Mur invisible derrière la pile : il ne reçoit que les ombres.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ color: 0x12303d, opacity: .26, depthWrite: true })); wall.position.z = -345; wall.receiveShadow = true; scene.add(wall);
  const key = new THREE.DirectionalLight(0xfff6e8, 2.1); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.position.set(-170, 300, 1000);
  key.shadow.radius = 9; key.shadow.bias = -.0006; key.shadow.normalBias = 1.4; scene.add(key, key.target);

  let shapes = null;
  function build(width, height) {
    box = [width, height]; shapes?.forEach(shape => shape.dispose());
    const radius = parseFloat(getComputedStyle(cards[0]).borderTopLeftRadius) || 14;
    shapes = [plate(roundedRect(width, height, radius), THICK, { bevel: 1.6, segments: 4, curves: 14, angle: .8 }), faceGrid(width - 4, height - 4, radius - 2, lowPower ? 90 : 180, lowPower ? 130 : 260)];
    items.forEach(item => { if (item.body) { item.body.geometry = shapes[0]; item.face.geometry = shapes[1]; } });
    const reach = Math.max(width, height) * 1.15; Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 2600 }); key.shadow.camera.updateProjectionMatrix();
  }
  async function load(item) {
    if (item.loading || !box[0]) return; item.loading = true;
    const art = item.card.querySelector('img'); art.loading = 'eager'; await art.decode().catch(() => {});
    if (!art.naturalWidth) return;
    const { map, normalMap, displacementMap } = print(item.card, ...box);
    item.body = new THREE.Mesh(shapes[0], [paper, gilt]); item.body.position.z = -THICK / 2 - .4;
    item.face = new THREE.Mesh(shapes[1], look.real(new THREE.MeshPhysicalMaterial({ map, normalMap, normalScale: new THREE.Vector2(1, 1), displacementMap, displacementScale: 7, roughness: .68, clearcoat: .14, clearcoatRoughness: .3, envMapIntensity: .75, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .2 }), { finish: 'grain', scale: .013, lift: .22, rough: .35, stain: .03, coat: .5 }));
    for (const mesh of [item.body, item.face]) { mesh.castShadow = mesh === item.body; mesh.receiveShadow = true; }
    item.group.add(item.body, item.face); item.ready = true; stage.request();
  }
  const rankOf = item => (Number(item.card.style.zIndex) ? cards.length - Number(item.card.style.zIndex) : 0);
  function place() {
    const [front] = cards; if (front.offsetWidth !== box[0] || Math.abs(front.offsetHeight - box[1]) > 1) build(front.offsetWidth, front.offsetHeight);
    origin = aimLikeCSS(camera, frame, canvas); let moved = false;
    for (const item of items) {
      const opacity = Number(getComputedStyle(item.card).getPropertyValue('--offer-opacity')) || 0, near = rankOf(item) < 5;
      if (near) load(item);
      item.group.visible = item.ready && (opacity > 0 || item.card.classList.contains('is-dealing'));
      if (item.group.visible) moved = followCSS(item.group, [track, item.card], origin) || moved;
    }
    return moved;
  }
  stage.onResize(() => { place(); });

  function draw(dt, _, optics) {
    const moved = place(); calm = moved ? 0 : calm + 1;
    const tilt = track ? new DOMMatrix(getComputedStyle(track).transform) : null;
    scene.environmentRotation.set((tilt?.m23 ?? 0) * 1.4, -(tilt?.m13 ?? 0) * 2.2, 0);
    if (optics) { optics.focus(origin.distance - 4); optics.setAperture(18); }
    return calm < 12;
  }
  const wake = () => { calm = 0; stage.request(); };
  const state = new MutationObserver(wake); [section, frame, ...cards].forEach(element => state.observe(element, { attributes: true, attributeFilter: ['style', 'class'] }));
  await Promise.all([document.fonts.ready, ...items.filter(item => rankOf(item) < 4).map(item => item.card.querySelector('img').decode().catch(() => {}))]);
  canvas.style.opacity = '0'; await stage.start(); place();
  // Les quatre premières cartes sont prêtes avant l'échange avec la version HTML.
  await Promise.all(items.filter(item => rankOf(item) < 4).map(load)); wake();
  requestAnimationFrame(() => requestAnimationFrame(() => { canvas.style.opacity = ''; section.classList.add('has-cards'); wake(); }));
  return { dispose() { state.disconnect(); stage.dispose(); canvas.remove(); section.classList.remove('has-cards'); } };
}
