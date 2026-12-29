/* Téléphone : châssis en titane brossé et verre noir, placé sous l'écran HTML qui reste utilisable. */
import { THREE, createStage, studioLight, lowPower, plate, roundedRect } from './studio.mjs';
import { createLook } from './matieres.mjs';
import { aimLikeCSS, followCSS } from './espace.mjs';

const DEPTH = 36;
const light = renderer => studioLight(renderer, {
  room: 0x55676c,
  panels: [
    { at: [-11, 6, 7], size: [3, 14], power: 8, color: 0xfffaf0 }, { at: [12, 4, -1], size: [4, 15], power: 7 }, { at: [0, 13, 3], size: [14, 4], power: 6 },
    { at: [13, -3, 6], size: [1.4, 12], power: 9, color: 0xe4fff6 }, { at: [0, -12, 5], size: [14, 3], power: 2.4, color: 0xffe9c8 }, { at: [6, 6, 13], size: [2, 9], power: 3 }
  ]
});

export async function createPhone({ demo, onLost }) {
  const shell = demo.querySelector('.phone-shell'), canvas = document.createElement('canvas');
  canvas.className = 'phone-relief'; canvas.setAttribute('aria-hidden', 'true'); demo.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 300, 3600), body = new THREE.Group(); scene.add(body);
  let calm = 0, origin = { x: 0, y: 0, distance: 1500 }, box = [0, 0];
  const look = createLook({ steps: lowPower ? 10 : 16, rays: lowPower ? 7 : 11 });
  const stage = createStage({ canvas, host: demo, camera, scene, exposure: 1, maxRatio: 2, look, lens: { contrast: 1.08, maxBlur: 5, reach: 260, thickness: 26, occlusion: .85 }, draw, onLost() { demo.classList.remove('has-phone'); canvas.remove(); onLost?.(); } });
  if (!stage) { canvas.remove(); return null; }
  scene.environment = light(stage.renderer); scene.environmentIntensity = .75;
  const titanium = look.real(new THREE.MeshPhysicalMaterial({ color: 0xa3a8a4, metalness: 1, roughness: .3 }), { finish: 'brushed', scale: .011, lift: .075, rough: .3, stain: .06, wear: .004 });
  const polished = look.real(new THREE.MeshPhysicalMaterial({ color: 0xb9beba, metalness: 1, roughness: .16 }), { scale: .01, lift: .04, rough: .2 });
  const glass = look.real(new THREE.MeshPhysicalMaterial({ color: 0x06090a, roughness: .2, clearcoat: 1, clearcoatRoughness: .03 }), { scale: .004, lift: .12, rough: .3, coat: .5, smudge: .16, wear: .004 });
  const back = look.real(new THREE.MeshPhysicalMaterial({ color: 0x1b3a35, roughness: .45, clearcoat: .6, clearcoatRoughness: .3 }), { finish: 'grain', scale: .02, lift: .1 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x3e4441, roughness: .7 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ color: 0x0f3027, opacity: .24, depthWrite: true })); wall.position.z = -210; wall.receiveShadow = true; scene.add(wall);
  const key = new THREE.DirectionalLight(0xfff6e8, 2.4); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.position.set(-230, 240, 1000);
  key.shadow.radius = 9; key.shadow.bias = -.0006; key.shadow.normalBias = 1.2; scene.add(key, key.target);

  function build(w, h) {
    box = [w, h]; body.traverse(item => item.geometry?.dispose()); body.clear();
    const add = (geometry, material, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; body.add(mesh); return mesh; };
    const rounded = (x, y, r, depth, bevel) => plate(roundedRect(x, y, r), depth, { bevel, segments: 7, curves: 28, angle: .7 });
    add(rounded(w, h, 48, DEPTH, 5), titanium, 0, 0, -DEPTH / 2 - .6);
    add(rounded(w - 7, h - 7, 45, 4, 1.2), glass, 0, 0, -2.2); add(rounded(w - 7, h - 7, 45, 4, 1.4), back, 0, 0, -DEPTH);
    // Touches latérales, arrondies et légèrement enfoncées dans la tranche.
    const button = (side, y, length) => { const mesh = add(rounded(9, length, 4.4, 5, 1.8), polished, side * (w / 2 + .6), y, -DEPTH / 2 - .6); mesh.rotation.y = Math.PI / 2; };
    button(-1, h / 2 - 118, 28); button(-1, h / 2 - 178, 52); button(-1, h / 2 - 242, 52); button(1, h / 2 - 192, 82);
    // Lignes d'antenne.
    for (const y of [h / 2 - 78, -h / 2 + 78]) for (const side of [-1, 1]) add(new THREE.BoxGeometry(1.2, 3.4, DEPTH - 9), seam, side * w / 2, y, -DEPTH / 2 - .6);
    look.veil(body);
    const reach = h * .85; Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 2800 }); key.shadow.camera.updateProjectionMatrix();
  }
  function place() {
    if (shell.offsetWidth !== box[0] || shell.offsetHeight !== box[1]) build(shell.offsetWidth, shell.offsetHeight);
    origin = aimLikeCSS(camera, demo, canvas); key.target.position.set(0, 0, 0);
    return followCSS(body, [shell], origin);
  }
  stage.onResize(() => { place(); });
  function draw(dt, _, optics) {
    calm = place() ? 0 : calm + 1; const e = body.matrix.elements;
    // Les reflets glissent plus vite que l'objet, comme sur un vrai poli.
    scene.environmentRotation.set(e[6] * .9, -e[8] * 1.5, 0);
    if (optics) { optics.focus(origin.distance); optics.setAperture(26); }
    return calm < 12;
  }
  const wake = () => { calm = 0; stage.request(); };
  const state = new MutationObserver(wake); state.observe(demo, { attributes: true, attributeFilter: ['style'] }); state.observe(shell, { attributes: true, attributeFilter: ['style'] });
  await stage.start(); demo.classList.add('has-phone'); wake();
  return { dispose() { state.disconnect(); stage.dispose(); canvas.remove(); demo.classList.remove('has-phone'); } };
}
