/*
 * Vue éclatée : cinq plaques laquées serties d'or, chacune surmontée d'un objet modelé.
 * Même interface que la version précédente (setOpen, select, dispose), avec en plus
 * setProgress() pour que l'ouverture suive le défilement.
 */
import { THREE, TAU, createStage, dayStudio, trackPointer, reducedMotion, lowPower, damp, smooth, easeOut, clamp01, plate, roundedRect, turnedMap, heightMaps, faceGrid } from './atelier/studio.mjs';
import { turnedRing, part } from './atelier/horlogerie.mjs';
import { createLook } from './atelier/matieres.mjs';

const UP = new THREE.Vector3(0, 1, 0), focus = new THREE.Vector3();
const WIDTH = 4.5, DEPTH = 2.15, STEP = 1.62;
// Carte de face : elle avance devant la pile, puis se redresse parallèlement à l'écran.
const ADVANCE = 3, UPRIGHT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
const spot = new THREE.Vector3(), turn = new THREE.Quaternion(), unturn = new THREE.Quaternion();

function createMaterials(look) {
  const turned = turnedMap();
  const metal = (options, surface) => look.real(new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: .22, ...options }), { scale: 1.1, lift: .0016, rough: .2, stain: .02, wear: .5, ...surface });
  const lacquer = (color, options, surface) => look.real(new THREE.MeshPhysicalMaterial({ color, roughness: .42, clearcoat: 1, clearcoatRoughness: .05, ...options }), { scale: 1.3, lift: .0022, rough: .3, stain: .05, wear: .45, coat: .7, smudge: .1, ...surface });
  return {
    gold: metal({ color: 0xd6a95a, roughness: .17 }),
    goldSatin: metal({ color: 0xd2a962, roughness: .32, anisotropy: .7, anisotropyMap: turned }, { finish: 'grain', scale: 3, lift: .0006 }),
    steel: metal({ color: 0xcfdcdb, roughness: .2 }),
    // Laque émeraude : la lumière y pénètre un peu, comme dans un émail.
    emerald: lacquer(0x0a6c60, {}, { scatter: { depth: [.05, .2, .15], force: .5, wrap: .25 } }),
    facet: lacquer(0x0a6c60, { flatShading: true }),
    deep: lacquer(0x0b2f30),
    // Porcelaine tendre et cuir grainé.
    ivory: lacquer(0xd8d0bd, { roughness: .5, clearcoat: .7, clearcoatRoughness: .16 }, { scatter: { depth: [.42, .27, .16], force: .75, wrap: .5 } }),
    leather: look.real(new THREE.MeshPhysicalMaterial({ color: 0x0c5a50, roughness: .52, clearcoat: .25, clearcoatRoughness: .4 }), { finish: 'grain', scale: 3.6, lift: .0085, rough: .3, stain: .22, wear: .8, coat: 1 }),
    wood: look.real(new THREE.MeshPhysicalMaterial({ color: 0xd9ac77, roughness: .72 }), { finish: 'brushed', scale: 2.4, lift: .006, stain: .5, rough: .3, scatter: { depth: [.16, .09, .04], force: .5, wrap: .4 } }),
    graphite: metal({ color: 0x2a3335, roughness: .38 }, { finish: 'grain', scale: 4, lift: .002 }),
    ceramic: lacquer(0xd2dad7, { roughness: .44, clearcoat: .8, clearcoatRoughness: .1 }, { scale: .9, lift: .003, scatter: { depth: [.3, .26, .22], force: .05, wrap: .3, body: .6 } })
  };
}

/** Tige polie entre deux points. */
function rod(group, from, to, radius, material, segments = 24) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), axis = b.clone().sub(a);
  const mesh = part(new THREE.CylinderGeometry(radius, radius, axis.length(), segments), material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  group.add(mesh); return mesh;
}
const lying = mesh => { mesh.rotation.x = -Math.PI / 2; return mesh; };
function tube(points, radius, material, closed = false) {
  return part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed), 80, radius, 14, closed), material);
}
/** Capsule arrondie posée à plat, pour les coins et fermoirs. */
const pad = (w, d, h, r, material, bevel = .04) => lying(part(plate(roundedRect(w, d, r), h, { bevel, segments: 5, angle: .7 }), material));

const OBJECTS = [
  // Votre besoin : cible tournée dans la masse, flèche plantée au centre.
  m => {
    const g = new THREE.Group(), target = new THREE.Group(); g.add(target);
    const ring = (inner, outer, height, material) => lying(turnedRing([[inner, 0], [inner, height - .03], [inner + .03, height], [outer - .03, height], [outer, height - .03], [outer, 0]], material, { segments: 96 }));
    target.add(ring(.62, .76, .12, m.gold), ring(.44, .62, .17, m.ivory), ring(.26, .44, .23, m.emerald), ring(.11, .26, .29, m.ivory), ring(0, .11, .35, m.gold));
    const arrow = new THREE.Group(); g.add(arrow);
    rod(arrow, [0, 0, 0], [0, 1.18, 0], .028, m.gold);
    const tip = part(new THREE.ConeGeometry(.07, .2, 24), m.steel); tip.rotation.x = Math.PI; tip.position.y = -.04; arrow.add(tip);
    const fin = new THREE.Shape([[0, 0], [.17, .1], [.17, .4], [0, .28]].map(p => new THREE.Vector2(...p)));
    for (let i = 0; i < 3; i++) { const feather = part(plate(fin, .024, { bevel: .006 }), m.emerald); feather.position.y = .84; feather.rotation.y = i * TAU / 3; arrow.add(feather); }
    arrow.position.set(0, .42, 0); arrow.rotation.set(-.42, 0, -.52);
    return { g, animate(t, on) { target.rotation.y = t * .25 * on; arrow.position.y = .42 + Math.sin(t * 1.7) * .025 * on; } };
  },
  // Les bons outils : mallette gainée, coins et fermoirs métalliques.
  m => {
    const g = new THREE.Group(), lid = new THREE.Group();
    const lower = pad(1.42, .92, .26, .15, m.leather, .06); lower.position.y = .15; g.add(lower);
    const belt = pad(1.46, .96, .05, .16, m.gold, .015); belt.position.y = .3; g.add(belt);
    const upper = pad(1.42, .92, .24, .15, m.leather, .07); upper.position.y = .12; lid.add(upper);
    const crest = lying(turnedRing([[0, .03], [.13, .03], [.16, .015], [.17, -.03]], m.goldSatin, { segments: 48 })); crest.position.set(0, .25, .02); lid.add(crest);
    lid.position.set(0, .32, 0); g.add(lid);
    for (const x of [-.4, .4]) { const clasp = pad(.17, .13, .22, .03, m.gold, .02); clasp.position.set(x, .3, .46); g.add(clasp); }
    const grip = tube([[-.27, .3, .5], [-.25, .3, .68], [-.12, .3, .76], [.12, .3, .76], [.25, .3, .68], [.27, .3, .5]], .042, m.gold); g.add(grip);
    for (const x of [-.6, .6]) for (const z of [-.36, .36]) { const stud = part(new THREE.SphereGeometry(.055, 20, 12), m.gold); stud.position.set(x, .235, z); stud.scale.y = .5; lid.add(stud); }
    return { g, animate(t, on) { lid.position.y = .32 + .05 * on + Math.sin(t * 1.5) * .012 * on; } };
  },
  // La pratique : crayon hexagonal, virole et trait doré qui vient d'être tracé.
  m => {
    const g = new THREE.Group(), pencil = new THREE.Group();
    const barrel = part(new THREE.CylinderGeometry(.115, .115, 1.02, 6), m.emerald); barrel.material = m.facet; barrel.position.y = .82; pencil.add(barrel);
    const cone = part(new THREE.CylinderGeometry(.108, .034, .25, 6), m.wood); cone.position.y = .185; pencil.add(cone);
    const lead = part(new THREE.CylinderGeometry(.034, .004, .08, 16), m.graphite); lead.position.y = .02; pencil.add(lead);
    const ferrule = turnedRing([[.118, -.1], [.128, -.08], [.118, -.05], [.128, -.02], [.118, .01], [.128, .04], [.118, .08]], m.gold, { segments: 40 }); ferrule.rotation.x = -Math.PI / 2; ferrule.position.y = 1.41; pencil.add(ferrule);
    const eraser = part(new THREE.CapsuleGeometry(.105, .06, 8, 24), m.ivory); eraser.position.y = 1.5; pencil.add(eraser);
    pencil.position.set(.33, .06, .3); pencil.rotation.set(-.5, 0, .72); g.add(pencil);
    const line = tube([[-.68, .05, .42], [-.48, .05, .12], [-.3, .05, .42], [-.12, .05, .12], [.06, .05, .42], [.33, .05, .3]], .024, m.gold); g.add(line);
    return { g, animate(t, on) { pencil.position.x = .33 + Math.sin(t * 2.1) * .03 * on; pencil.rotation.z = .72 + Math.sin(t * 2.1) * .035 * on; } };
  },
  // Le tutorat : deux bulles qui se répondent.
  m => {
    const g = new THREE.Group();
    const bubble = (w, d, side, material) => {
      const x = w / 2, y = d / 2, r = .2, shape = roundedRect(w, d, r), tail = new THREE.Shape();
      const body = part(plate(shape, .24, { bevel: .09, segments: 7, angle: .8 }), material);
      tail.moveTo(side * (x - .5), -y + .12); tail.lineTo(side * (x - .14), -y - .2); tail.lineTo(side * (x - .16), -y + .16); tail.closePath();
      const point = part(plate(tail, .17, { bevel: .035, segments: 4 }), material);
      const group = new THREE.Group(); group.add(body, point); group.rotation.x = -Math.PI / 2;
      const holder = new THREE.Group(); holder.add(group); return holder;
    };
    const first = bubble(1.12, .72, -1, m.emerald); first.position.set(-.14, .17, .16); g.add(first);
    const dots = [-.25, 0, .25].map(x => { const dot = part(new THREE.SphereGeometry(.068, 28, 18), m.gold); dot.position.set(x, .14, 0); first.add(dot); return dot; });
    const second = bubble(.82, .5, 1, m.ivory); second.position.set(.38, .5, -.32); g.add(second);
    for (const [z, w] of [[-.08, .44], [.07, .3]]) { const bar = rod(second, [-w / 2, .13, z], [w / 2, .13, z], .024, m.gold); bar.castShadow = false; }
    return { g, animate(t, on) { dots.forEach((dot, i) => { dot.position.y = .14 + Math.max(0, Math.sin(t * 3.2 - i * .7)) * .09 * on; }); second.position.y = .5 + Math.sin(t * 1.4) * .03 * on; } };
  },
  // Votre autonomie : écu bombé, cerclage d'or et coche en relief.
  m => {
    const g = new THREE.Group();
    const outline = k => {
      const s = new THREE.Shape(); s.moveTo(0, .72 * k); s.bezierCurveTo(.2 * k, .6 * k, .42 * k, .54 * k, .62 * k, .53 * k);
      s.bezierCurveTo(.66 * k, .02 * k, .46 * k, -.5 * k, 0, -.76 * k); s.bezierCurveTo(-.46 * k, -.5 * k, -.66 * k, .02 * k, -.62 * k, .53 * k); s.bezierCurveTo(-.42 * k, .54 * k, -.2 * k, .6 * k, 0, .72 * k); return s;
    };
    const shield = new THREE.Group(); g.add(shield);
    const layer = (k, height, y, material, bevel) => { const mesh = lying(part(plate(outline(k), height, { bevel, segments: 6, curves: 36, angle: .75 }), material)); mesh.position.y = y; shield.add(mesh); };
    layer(1, .2, .12, m.gold, .06); layer(.87, .2, .19, m.emerald, .09);
    const check = new THREE.Shape([[-.31, .03], [-.22, .13], [-.07, -.03], [.24, .3], [.33, .2], [-.07, -.23]].map(p => new THREE.Vector2(...p)));
    const tick = lying(part(plate(check, .1, { bevel: .03, segments: 4 }), m.ivory)); tick.position.y = .325; shield.add(tick);
    return { g, animate(t, on) { shield.rotation.z = Math.sin(t * 1.3) * .05 * on; shield.position.y = .04 * on; } };
  }
];

function faceTextures(index, title, anisotropy) {
  const W = 1536, H = Math.round(W * (DEPTH - .16) / (WIDTH - .16));
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [colorCanvas, color] = make(), [finishCanvas, finish] = make(), [reliefCanvas, relief] = make();
  const sheen = color.createLinearGradient(0, 0, W, H); sheen.addColorStop(0, '#17695f'); sheen.addColorStop(1, '#0d453f');
  color.fillStyle = sheen; color.fillRect(0, 0, W, H);
  finish.fillStyle = 'rgb(0,110,0)'; finish.fillRect(0, 0, W, H); // vert : rugosité ; bleu : métal
  relief.fillStyle = '#404040'; relief.fillRect(0, 0, W, H); relief.filter = 'blur(2.2px)';
  // Filets et numéro en or appliqué ; le titre est un émail posé en relief.
  for (const [ctx, style] of [[color, '#f0cd8a'], [finish, 'rgb(0,60,255)'], [relief, '#a8a8a8']]) {
    ctx.strokeStyle = ctx.fillStyle = style; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(34, 34, W - 68, H - 68, 46); ctx.stroke();
    ctx.font = '600 44px Onest, sans-serif'; ctx.fillText(String(index + 1).padStart(2, '0'), 78, 112);
    ctx.fillRect(728, H / 2 + (title.length === 1 ? 74 : 122), 74, 7);
  }
  for (const [ctx, style] of [[color, '#fbf8ef'], [finish, 'rgb(0,70,0)'], [relief, '#ffffff']]) {
    ctx.fillStyle = style; ctx.font = '700 128px Gabarito, sans-serif'; ctx.textBaseline = 'middle';
    title.forEach((line, i) => ctx.fillText(line, 724, H / 2 + (i - (title.length - 1) / 2) * 126 - (title.length === 1 ? 0 : 14), 740));
  }
  const map = new THREE.CanvasTexture(colorCanvas); map.colorSpace = THREE.SRGBColorSpace;
  const finishMap = new THREE.CanvasTexture(finishCanvas);
  map.anisotropy = finishMap.anisotropy = anisotropy;
  // Hauteur lue à moitié de définition, de bas en haut comme les textures.
  const w = W / 2, h = H >> 1, small = document.createElement('canvas'); small.width = w; small.height = h;
  const pen = small.getContext('2d', { willReadFrequently: true }); pen.drawImage(reliefCanvas, 0, 0, w, h);
  const pixels = pen.getImageData(0, 0, w, h).data, field = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) field[(h - 1 - y) * w + x] = pixels[(y * w + x) * 4] / 255;
  return { map, finishMap, ...heightMaps(field, w, h, 5) };
}

export async function createLearningScene({ demo, toggle, steps, onFallback }) {
  await Promise.all([document.fonts.load('700 128px Gabarito'), document.fonts.load('600 44px Onest'), document.fonts.ready]);
  const canvas = document.createElement('canvas'); canvas.className = 'learning-webgl'; canvas.setAttribute('aria-hidden', 'true');
  toggle.prepend(canvas); demo.classList.add('has-webgl');
  const map = demo.querySelector('.learning-map');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(21, 1, 1, 140);
  let targetOpen = 0, selected = 0, faced = -1, open = 0, arrival = reducedMotion.matches ? 1 : 0, clock = 0, disposed = false, size = [1, 1], shift = 0;
  const view = { yaw: 0, pitch: 0 };
  const restore = () => { if (disposed) return; disposed = true; demo.classList.remove('has-webgl'); canvas.remove(); onFallback?.(); };
  const look = createLook({ steps: lowPower ? 12 : 20, rays: lowPower ? 7 : 14 });
  const stage = createStage({ canvas, host: demo, camera, scene, exposure: .92, maxRatio: 1.75, look, lens: { contrast: 1.12, maxBlur: 6, reach: 3.2, thickness: .3, occlusion: .9 }, draw, onLost: restore });
  if (!stage) { restore(); return null; }
  scene.environment = dayStudio(stage.renderer); scene.environmentIntensity = .62;

  look.setLamp({ direction: [.45, .5, -.75], color: 0xfff0d2, power: 1.15, radius: 5.2, size: lowPower ? 256 : 512 });
  const materials = createMaterials(look), assembly = new THREE.Group(); scene.add(assembly);
  const key = new THREE.DirectionalLight(0xfff4e0, 2.6); key.position.set(-3.6, 15, 6); key.castShadow = true;
  key.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 9, bottom: -6, near: 1, far: 32 });
  key.shadow.bias = -.0004; key.shadow.normalBias = .025; key.shadow.radius = 5; scene.add(key);
  const accent = new THREE.PointLight(0xa5ffdc, 0, 7, 1.8); assembly.add(accent);

  const anisotropy = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy());
  const body = plate(roundedRect(WIDTH, DEPTH, .3), .2, { bevel: .05, segments: 5, curves: 20 });
  const frame = plate(roundedRect(WIDTH + .07, DEPTH + .07, .33), .07, { bevel: .025, segments: 4, curves: 20 });
  const face = faceGrid(WIDTH - .16, DEPTH - .16, .23, lowPower ? 120 : 220, lowPower ? 56 : 104);
  const dim = new THREE.Color(0x9ab0ac), bright = new THREE.Color(0xffffff);
  const cards = steps.map((step, index) => {
    const group = new THREE.Group(); assembly.add(group);
    group.add(lying(part(body, materials.deep)), lying(part(frame, materials.gold)));
    const words = step.dataset.title.split(' '), split = words.length === 3 ? 2 : 1;
    const { map: texture, finishMap, normalMap, displacementMap } = faceTextures(index, [words.slice(0, split).join(' '), words.slice(split).join(' ')].filter(Boolean), anisotropy);
    const material = look.real(new THREE.MeshPhysicalMaterial({ map: texture, metalnessMap: finishMap, roughnessMap: finishMap, normalMap, normalScale: new THREE.Vector2(.8, .8), displacementMap, displacementScale: .026, displacementBias: -.0065, metalness: 1, roughness: 1, clearcoat: .55, clearcoatRoughness: .09, clearcoatNormalMap: normalMap, clearcoatNormalScale: new THREE.Vector2(.5, .5), envMap: scene.environment, envMapIntensity: .3, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0 }), { scale: .8, lift: .0016, rough: .3, wear: .3, coat: .8, smudge: .14 });
    const label = lying(part(face, material, { cast: false })); label.position.y = .1005; group.add(label);
    const object = OBJECTS[index](materials); object.g.position.set(-1.22, .1, 0); group.add(object.g);
    return { group, object, material, on: index === 0 ? 1 : 0, face: 0, rest: new THREE.Vector3() };
  });

  // Présentoir tourné : tranche cannelée comme la lunette de l'accueil.
  const stand = new THREE.Group(); scene.add(stand);
  const rim = lying(turnedRing([[2.56, .16], [2.67, .13], [2.74, .03], [2.74, -.1], [2.67, -.17]], materials.gold, { flutes: 150, depth: .05 }));
  const top = lying(turnedRing([[0, .15], [2.52, .15], [2.58, .13]], materials.ceramic, { segments: 200 }));
  const groove = lying(turnedRing([[2.36, .15], [2.38, .165], [2.41, .165], [2.43, .15]], materials.gold, { segments: 200 }));
  const foot = lying(turnedRing([[2.45, -.3], [2.5, -.24], [2.66, -.16]], materials.steel, { segments: 200, raw: true }));
  stand.add(rim, top, groove, foot); stand.position.y = -.42;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: 0x0d3037, opacity: .24 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.73; ground.receiveShadow = true; scene.add(ground);

  look.register(scene); look.veil(scene);

  const pointer = trackPointer(demo.closest('section') ?? demo, () => stage.request());
  const measure = () => { shift = getComputedStyle(map).position === 'absolute' ? map.offsetWidth + 18 : 0; };
  stage.onResize((width, height) => { size = [width, height]; measure(); });

  function draw(dt, _, optics) {
    const still = reducedMotion.matches;
    if (still) { open = targetOpen; arrival = 1; view.yaw = view.pitch = 0; }
    else {
      clock += dt; arrival = Math.min(1, arrival + dt / 1.7); open = damp(open, targetOpen, 5.5, dt);
      view.yaw = damp(view.yaw, pointer.x * .2, 3.5, dt); view.pitch = damp(view.pitch, pointer.y * .07, 3.5, dt);
    }
    if (Math.abs(open - targetOpen) < .0005) open = targetOpen;
    assembly.rotation.y = -.42 + view.yaw + (still ? 0 : Math.sin(clock * .35) * .05) + open * .1;
    stand.rotation.y = clock * .12; ground.material.opacity = .26 - .15 * open;
    scene.environmentRotation.y = view.yaw * 1.8 + (still ? 0 : Math.sin(clock * .3) * .18) + open * .5;

    const [width, height] = size, aspect = width / height, offset = shift * smooth(open), spread = smooth(clamp01(open * 1.35));
    const usable = Math.max(.3, (width - offset) / height);
    const tall = Math.max(6.1 + 3.9 * spread, (6.5 - .4 * spread) / usable), distance = tall / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const elevation = .6 - spread * .2 + view.pitch, heading = .1, target = .45 + spread * 2.85;
    camera.position.set(Math.sin(heading) * Math.cos(elevation) * distance, target + Math.sin(elevation) * distance, Math.cos(heading) * Math.cos(elevation) * distance);
    look.moveLamp({ x: 0, y: target, z: 0 });
    camera.lookAt(0, target, 0); camera.aspect = aspect; camera.setViewOffset(width, height, offset / 2, 0, width, height);
    camera.updateMatrixWorld(); assembly.updateMatrixWorld(); unturn.copy(assembly.quaternion).invert();
    const landing = 1 - easeOut(arrival);
    // Cadre court : les plaques tombent de moins haut, pour rester entières dans le canvas.
    const drop = canvas.closest('.is-scrolly') ? .8 : .22;
    cards.forEach((card, i) => {
      const goal = i === selected ? 1 : 0; card.on = still ? goal : damp(card.on, goal, 6, dt);
      // Les plaques se séparent de haut en bas, avec un léger retard entre chacune.
      const lift = smooth(clamp01(open * 1.35 - i * .0875)), on = smooth(card.on), rank = 4 - i;
      const float = still ? 0 : Math.sin(clock * .9 + i * 1.1) * .035 * lift;
      card.group.position.set((i - 2) * -.16 * lift + .22 * on * lift, rank * (.27 + lift * (STEP - .27)) + float + .1 * on * lift + landing * (rank + 1) * drop, .42 * on * lift);
      card.group.rotation.set(-.05 * on * lift, (i - 2) * .05 * lift + landing * (i % 2 ? .7 : -.7), Math.sin(clock * .7 + i) * .012 * lift);
      card.rest.copy(card.group.position);
      const facing = i === faced && open > .6 ? 1 : 0; card.face = still ? facing : damp(card.face, facing, 6.5, dt);
      if (card.face > .001) {
        // Avancer d'abord, pivoter ensuite : la carte ne traverse jamais ses voisines.
        const forth = smooth(clamp01(card.face * 1.7)), upright = smooth(clamp01(card.face * 1.45 - .4));
        const depth = distance - ADVANCE, half = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        assembly.localToWorld(spot.copy(card.rest)).applyMatrix4(camera.matrixWorldInverse);
        // Bornée au cadre : la première et la dernière carte restent entières.
        const room = Math.max(0, half - DEPTH / 2);
        spot.x *= .35; spot.y = THREE.MathUtils.clamp(spot.y, -Math.max(0, room - half * 130 / height), Math.max(0, room - half * 28 / height)); spot.z = -depth;
        assembly.worldToLocal(spot.applyMatrix4(camera.matrixWorld));
        card.group.position.lerp(spot, forth);
        card.group.quaternion.slerp(turn.copy(unturn).multiply(camera.quaternion).multiply(UPRIGHT), upright);
      }
      const visible = i === 0 ? 1 : smooth(open * 2.4 - .35);
      card.object.g.scale.setScalar(Math.max(.001, visible)); card.object.g.visible = visible > .01;
      card.object.animate(clock, on * (still ? 0 : 1));
      card.material.color.copy(dim).lerp(bright, on); card.material.emissiveIntensity = .07 + .12 * on;
    });
    const active = cards[selected].group.position;
    accent.position.lerp(new THREE.Vector3(active.x - .4, active.y + 1.05, active.z + 1.3), still ? 1 : 1 - Math.exp(-6 * dt)); accent.intensity = 6 * open;
    // Le point suit l'étape choisie ; le reste de la pile s'estompe à peine.
    if (optics) { optics.focus(camera.position.distanceTo(focus.set(-.6, active.y + .35, active.z + .7).applyAxisAngle(UP, assembly.rotation.y))); optics.setAperture(9 + 7 * open); }
    return !still;
  }
  /** Carte visée par le pointeur, ou -1. Les bandes suivent la pile au repos : une carte qui se tourne ne fuit pas le curseur. */
  function pick(clientX, clientY) {
    if (open < .6) return -1;
    const box = canvas.getBoundingClientRect(), x = clientX - box.left, y = clientY - box.top;
    const at = (card, side) => { assembly.localToWorld(spot.set(card.rest.x + side * WIDTH / 2, card.rest.y + .15, card.rest.z)).project(camera); return [(spot.x + 1) / 2 * box.width, (1 - spot.y) / 2 * box.height]; };
    const lines = cards.map(card => {
      const [x0, y0] = at(card, -1), [x1, y1] = at(card, 1), margin = (x1 - x0) * .06;
      return { inside: x > x0 - margin && x < x1 + margin, y: y0 + (y1 - y0) * (x - x0) / (x1 - x0) };
    });
    const band = (lines[4].y - lines[0].y) / 8;
    return lines.findIndex(line => line.inside && Math.abs(y - line.y) <= band);
  }
  await stage.start();
  return {
    setOpen(value) { targetOpen = value ? 1 : 0; measure(); stage.request(); },
    setProgress(value) { targetOpen = clamp01(value); stage.request(); },
    select(index) { selected = index; stage.request(); },
    /** Tourne une carte face au visiteur ; -1 la remet à sa place. */
    face(index) { faced = index; stage.request(); },
    pick,
    dispose() { stage.dispose(); restore(); }
  };
}
