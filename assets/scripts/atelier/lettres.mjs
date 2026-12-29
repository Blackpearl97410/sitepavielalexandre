/*
 * Signature : le nom en lettres extrudées, posées au-dessus de la page.
 * La scène est réglée pour qu'une unité vaille un pixel à z = 0 : chaque lettre reprend
 * exactement la place de la lettre HTML, à toutes les tailles d'écran.
 */
import { THREE, createStage, studioLight, trackPointer, reducedMotion, lowPower, damp, easeOut, clamp01, creased } from './studio.mjs';
import { glyphs, metrics } from './lettres-gabarito.mjs';
import { createLook } from './matieres.mjs';

function glyphShapes(glyph) {
  const path = new THREE.ShapePath();
  for (const [op, ...v] of glyph.d) {
    if (op === 'M') path.moveTo(...v);
    else if (op === 'L') path.lineTo(...v);
    else if (op === 'Q') path.quadraticCurveTo(...v);
    else if (op === 'C') path.bezierCurveTo(...v);
    else path.currentPath.closePath();
  }
  // TrueType : contour extérieur horaire, contreformes antihoraires.
  return path.toShapes(false);
}

const light = renderer => studioLight(renderer, {
  room: 0x2c4446,
  panels: [
    { at: [-10, 9, 8], size: [12, 3], power: 7, color: 0xfffaf0 },
    { at: [12, 4, 6], size: [2, 14], power: 10 },
    { at: [-12, -4, 5], size: [2, 10], power: 6, color: 0xffe0ae },
    { at: [1, -11, 6], size: [18, 2], power: 5, color: 0xc4ffe8 },
    { at: [4, 6, 15], size: [1.4, 12], power: 5 }, { at: [-6, 2, 15], size: [1, 12], power: 3 }
  ]
});

export async function createLetters({ scene: host, lines, onLost }) {
  const canvas = document.createElement('canvas'); canvas.className = 'signature__letters'; canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 10, 20000);
  let time = 0, arrival = reducedMotion.matches ? 1 : 0, shown = reducedMotion.matches, scroll = .5;
  const view = { x: 0, y: 0, scroll: .5 };
  const look = createLook({ steps: lowPower ? 12 : 18, rays: lowPower ? 7 : 11 });
  const stage = createStage({ canvas, host, camera, scene, exposure: 1, maxRatio: 1.75, look, lens: { contrast: 1.12, maxBlur: 6, occlusion: .9 }, draw, onLost: () => { canvas.remove(); onLost?.(); } });
  if (!stage) { canvas.remove(); return null; }
  scene.environment = light(stage.renderer); scene.environmentIntensity = .85;

  look.setLamp({ direction: [.4, .7, -.6], color: 0xd8ffee, power: .5, measure: false });
  // Unités de police : une lettre mesure environ 700, d'où les échelles réduites et les reliefs plus grands.
  const face = (color, depth) => look.real(new THREE.MeshPhysicalMaterial({ color, metalness: .55, roughness: .36, clearcoat: 1, clearcoatRoughness: .05 }), { scale: .0016, lift: 2, rough: .14, stain: .035, wear: .0005, coat: .8, smudge: .04, scatter: { depth, force: .16, wrap: .3, body: .3 } });
  const edge = look.real(new THREE.MeshPhysicalMaterial({ color: 0xd8ad62, metalness: 1, roughness: .2 }), { finish: 'brushed', scale: .0042, lift: .7, rough: .3, wear: .002 });
  const materials = [face(0x055a4e, [.06, .3, .2]), face(0x16262c, [.08, .12, .16])];
  const cache = new Map();
  const geometryOf = letter => {
    if (!cache.has(letter)) {
      const depth = 150, bevel = 15, geometry = new THREE.ExtrudeGeometry(glyphShapes(glyphs[letter]), { depth, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 18, steps: 1 });
      const width = glyphs[letter].w, position = geometry.attributes.position, uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / width, position.getY(i) / 700);
      geometry.translate(-width / 2, -350, 0);
      // Faces d'un côté, chanfrein et tranche dorés de l'autre.
      const groups = geometry.groups.map(group => ({ ...group })), smoothed = creased(geometry, .7);
      smoothed.clearGroups(); groups.forEach(group => smoothed.addGroup(group.start, group.count, group.materialIndex));
      cache.set(letter, smoothed);
    }
    return cache.get(letter);
  };
  const letters = [];
  lines.forEach((line, row) => [...line.textContent.trim().toUpperCase()].forEach((letter, column) => {
    const mesh = new THREE.Mesh(geometryOf(letter), [materials[row], edge]);
    mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    letters.push({ mesh, row, column, line, letter, x: 0, y: 0, scale: 1, turn: 0 });
  }));
  const page = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: 0x0c2b33, opacity: .2 }));
  page.receiveShadow = true; scene.add(page);
  const key = new THREE.DirectionalLight(0xfff5e2, 2.2); key.castShadow = true; key.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
  key.shadow.radius = 3; key.shadow.normalBias = 1.2; key.shadow.bias = -.0008; scene.add(key, key.target);
  const lamp = new THREE.PointLight(0xc9ffe9, 0, 0, 0); scene.add(lamp);

  let size = [1, 1], unit = 1;
  stage.onResize((width, height) => {
    size = [width, height];
    const frame = canvas.getBoundingClientRect();
    for (const line of lines) {
      const style = getComputedStyle(line), font = parseFloat(style.fontSize), spacing = parseFloat(style.letterSpacing) || 0;
      const box = line.getBoundingClientRect(), own = letters.filter(item => item.line === line), scale = font / metrics.unitsPerEm;
      const leading = box.height, content = (metrics.ascent - metrics.descent) * scale;
      const translate = parseFloat((style.translate || '').split(' ')[1]) || 0;
      const baseline = box.top - translate - frame.top + (leading - content) / 2 + metrics.ascent * scale;
      // La position vient du navigateur : crénage et interlettrage sont ceux du vrai titre.
      const text = line.firstChild, range = document.createRange(), offset = text.data.search(/\S/);
      for (const item of own) {
        range.setStart(text, offset + item.column); range.setEnd(text, offset + item.column + 1);
        const slot = range.getBoundingClientRect();
        item.x = slot.left + (slot.width - spacing) / 2 - frame.left - width / 2;
        item.y = height / 2 - (baseline - 350 * scale); item.scale = scale;
      }
    }
    unit = Math.max(...letters.map(item => item.scale));
    page.scale.set(width * 1.6, height * 1.6, 1); page.position.z = -unit * 40;
    const across = width * .56, tall = height * .62;
    Object.assign(key.shadow.camera, { left: -across, right: across, top: tall, bottom: -tall, near: 1, far: 6000 }); key.shadow.camera.updateProjectionMatrix();
    key.position.set(-width * .22, height * .6, 1700);
    camera.aspect = width / height; camera.position.z = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); camera.far = camera.position.z * 3; camera.updateProjectionMatrix();
  });
  look.veil(scene);
  const pointer = trackPointer(host, () => stage.request());

  function draw(dt, _, optics) {
    const still = reducedMotion.matches, [width, height] = size;
    if (still) { arrival = 1; view.x = view.y = 0; view.scroll = .5; }
    else {
      time += dt; if (shown) arrival = Math.min(1, arrival + dt / 2.2);
      view.x = damp(view.x, pointer.x, 4, dt); view.y = damp(view.y, pointer.y, 4, dt); view.scroll = damp(view.scroll, scroll, 6, dt);
    }
    for (const item of letters) {
      const rise = easeOut((arrival - (item.column * .045 + item.row * .1)) / .55), hidden = 1 - rise;
      // Chaque lettre s'incline vers le pointeur, davantage quand il est proche.
      const px = view.x * width / 2 - item.x, py = -view.y * height / 2 - item.y, near = Math.exp(-(px * px + py * py) / (width * width * .035));
      const active = Math.abs(view.x) + Math.abs(view.y) > .01 ? near : 0;
      item.turn = still ? 0 : damp(item.turn, active, 5, dt || .016);
      const wave = still ? 0 : Math.sin(time * .8 + item.column * .5 + item.row) * .012;
      item.mesh.position.set(item.x, item.y - hidden * height * .32, -hidden * 420 * unit + item.turn * 120 * unit);
      item.mesh.rotation.set(hidden * -1.5 + wave + view.y * .05 + (view.scroll - .5) * -.22, view.x * .09 + wave + item.turn * Math.sign(px) * .1, 0);
      item.mesh.scale.setScalar(item.scale * Math.max(.001, .6 + .4 * rise)); item.mesh.visible = rise > .001;
    }
    lamp.position.set(view.x * width / 2, -view.y * height / 2, unit * 520); lamp.intensity = still ? 0 : 1.1 * Math.min(1, Math.hypot(view.x, view.y) * 3);
    scene.environmentRotation.set(view.y * .25, view.x * .7 + (still ? 0 : Math.sin(time * .35) * .2) + (view.scroll - .5) * .9, 0);
    camera.position.x = view.x * width * .035; camera.position.y = -view.y * height * .02; camera.lookAt(camera.position.x * .3, camera.position.y * .3, 0);
    if (optics) {
      // La scène est en pixels : la portée des rayons et la mise au point suivent la taille des lettres.
      Object.assign(optics.trace, { reach: unit * 620, thickness: unit * 90 });
      optics.focus(camera.position.z - unit * 150); optics.setAperture(26);
    }
    return !still;
  }
  await stage.start();
  return {
    reveal() { shown = true; stage.request(); },
    setScroll(value) { scroll = clamp01(value); stage.request(); },
    dispose() { stage.dispose(); canvas.remove(); }
  };
}
