/*
 * Scène d'accueil : un mouvement mécanique qui donne l'heure du visiteur.
 * Le portrait est un plan placé dans la scène : il reçoit la profondeur, projette son ombre
 * sur les rouages et passe derrière la cage qui tourne devant lui.
 */
import { THREE, TAU, createStage, nightStudio, trackPointer, reducedMotion, lowPower, damp, smooth, easeOut, clamp01 } from './studio.mjs';
import { createMaterials, gear, gearRadius, meshAngle, bridge, jewel, screws, balance, hand, turnedRing, pinion, part } from './horlogerie.mjs';
import { createLook } from './matieres.mjs';
import { UNDEVELOP } from './optique.mjs';

const DIAL = 11.6;

function buildMovement(materials) {
  const root = new THREE.Group(), layers = [];
  const layer = (z, spread) => { const group = new THREE.Group(); group.position.z = z; layers.push({ group, z, spread }); root.add(group); return group; };

  const base = layer(-1.35, -6.4);
  base.add(turnedRing([[0, -.2], [4.72, -.2], [4.78, -.14], [4.78, .02], [4.7, .1], [0, .1]], materials.steelPolished, { segments: 180 }));
  const plateFace = part(new THREE.RingGeometry(.01, 4.68, lowPower ? 336 : 588, lowPower ? 40 : 76), materials.main, { cast: false });
  plateFace.position.z = .102;
  base.add(plateFace);
  // Filets polis : ils donnent l'échelle et renvoient la lumière entre les roues.
  for (const radius of [4.45, 3.1, 1.75]) base.add(turnedRing([[radius, .1], [radius + .025, .15], [radius + .07, .15], [radius + .095, .1]], materials.steelPolished, { segments: 200 }));

  // Rouage : chaque roue est placée à la somme des rayons primitifs de la précédente.
  const train = layer(-.92, -4.3);
  const wheels = [];
  const place = (teeth, material, options, driver, direction) => {
    const wheel = gear(teeth, material, options);
    if (driver) {
      const distance = gearRadius(teeth) + driver.userData.pitch;
      wheel.position.set(driver.position.x + Math.cos(direction) * distance, driver.position.y + Math.sin(direction) * distance, 0);
    } else wheel.position.set(-1.62, 1.3, 0);
    train.add(wheel); wheels.push({ wheel, driver, direction });
    const axle = pinion(materials, .16, .56); axle.position.z = .06; wheel.add(axle);
    return wheel;
  };
  const barrel = place(58, materials.gold, { arms: 6, depth: .2 });
  const center = place(32, materials.steel, { arms: 5 }, barrel, .36);
  const third = place(44, materials.gold, { arms: 5 }, center, -1.12);
  const fourth = place(26, materials.rose, { arms: 4 }, third, -1.93);
  const intermediate = place(30, materials.steel, { arms: 5 }, barrel, -1.78);
  place(20, materials.rose, { arms: 4 }, intermediate, -.35);

  const bridges = layer(-.42, -2.5);
  const p = wheel => [wheel.position.x, wheel.position.y];
  const arms = [
    [[...p(barrel), .62], [-3.75, -.35, .42]],
    [[...p(center), .5], [-.35, 4.0, .42]],
    [[...p(third), .5], [3.95, -1.95, .42]],
    [[...p(intermediate), .46], [-3.9, -1.1, .36]],
    [[...p(fourth), .42], [.35, -3.95, .4]]
  ];
  for (const [a, b] of arms) bridges.add(bridge(a, b, materials.bridge));
  for (const [a] of arms) { const stone = jewel(materials, .17); stone.position.set(a[0], a[1], .1); bridges.add(stone); }
  bridges.add(screws([
    ...arms.map(([, b]) => [b[0], b[1], .13, 1.35]),
    ...arms.flatMap(([a]) => { const r = a[2] * .68; return [[a[0] + r, a[1] + .06, .13, .62], [a[0] - r, a[1] - .06, .13, .62]]; })
  ], materials));

  // Balancier sous son coq, la partie la plus vivante du mouvement.
  const escapement = layer(.02, -1.1);
  const oscillator = balance(materials, 1.22);
  oscillator.group.position.set(2.72, 2.0, 0); escapement.add(oscillator.group);
  const cock = bridge([2.72, 2.0, .34], [4.1, .72, .4], materials.bridge, { depth: .16 }); cock.position.z = .42; escapement.add(cock);
  const crown = jewel(materials, .19); crown.position.set(2.72, 2.0, .52); escapement.add(crown);
  escapement.add(screws([[4.1, .72, .53, 1.3]], materials));

  // Réhaut, index appliqués et lunette cannelée.
  const chapter = layer(.12, -.3);
  chapter.add(turnedRing([[4.42, -.16], [4.42, .02], [4.48, .08], [5.12, .2], [5.18, .16], [5.18, -.16]], materials.ring, { segments: 220 }));
  chapter.add(turnedRing([[4.36, -.1], [4.36, .08], [4.4, .115], [4.45, .08], [4.45, -.1]], materials.goldPolished, { segments: 220 }));
  const dummy = new THREE.Object3D();
  const index = (count, geometry, material, radius, z, skip) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count); let n = 0;
    for (let i = 0; i < 60; i++) {
      if (skip(i)) continue;
      const angle = i * TAU / 60;
      dummy.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius, z); dummy.rotation.set(.17 * Math.cos(angle), -.17 * Math.sin(angle), -angle);
      dummy.updateMatrix(); mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.castShadow = true; chapter.add(mesh);
  };
  const hours = i => i % 5 !== 0;
  index(12, new THREE.BoxGeometry(.17, .5, .14), materials.goldPolished, 4.8, .17, hours);
  index(12, new THREE.BoxGeometry(.075, .38, .05), materials.lume, 4.8, .25, hours);
  index(48, new THREE.BoxGeometry(.032, .2, .04), materials.steelPolished, 4.92, .19, i => i % 5 === 0);

  const bezel = layer(.2, .5);
  bezel.add(turnedRing([[5.16, -.42], [5.16, .2], [5.22, .3], [5.3, .3]], materials.goldPolished, { segments: 220 }));
  bezel.add(turnedRing([[5.28, .32], [5.4, .3], [5.55, .22], [5.7, .06], [5.78, -.14]], materials.steelPolished, { flutes: 96, depth: .1 }));
  bezel.add(turnedRing([[5.76, -.1], [5.8, -.2], [5.8, -.5], [5.6, -.56]], materials.steelPolished, { segments: 220 }));

  const dial = layer(.62, .4);
  const hands = { hour: hand(2.55, .17, .6, materials), minute: hand(4.05, .13, .75, materials), second: new THREE.Group() };
  const needle = part(new THREE.BoxGeometry(.035, 5.2, .03), materials.lume, { receive: false }); needle.position.y = 1.75; hands.second.add(needle);
  const counter = turnedRing([[.13, -.02], [.13, .02], [.2, .02], [.2, -.02], [.13, -.02]], materials.goldPolished, { segments: 40 }); counter.position.y = -.95; hands.second.add(counter);
  hands.minute.position.z = .14; hands.second.position.z = .28;
  dial.add(hands.hour, hands.minute, hands.second);
  const cap = turnedRing([[0, .2], [.14, .19], [.2, .13], [.22, 0], [.22, -.4]], materials.goldPolished, { segments: 48 }); cap.position.z = .22; dial.add(cap);

  return { root, layers, wheels, barrel, oscillator, hands };
}

/** Cage orbitale : deux anneaux fins et des masses qui passent devant le portrait. */
function buildCage(materials) {
  const group = new THREE.Group(), spin = new THREE.Group(); group.add(spin);
  spin.add(turnedRing([[3.5, -.035], [3.5, .035], [3.53, .055], [3.6, .055], [3.63, .035], [3.63, -.035], [3.6, -.055], [3.53, -.055], [3.5, -.035]], materials.goldPolished, { segments: 260 }));
  const dummy = new THREE.Object3D();
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(.018, .1, .02), materials.steelPolished, 180);
  for (let i = 0; i < 180; i++) {
    const angle = i * TAU / 180; dummy.position.set(Math.cos(angle) * 3.4, Math.sin(angle) * 3.4, 0); dummy.rotation.z = angle - Math.PI / 2;
    dummy.scale.setScalar(i % 15 ? 1 : 1.9); dummy.updateMatrix(); marks.setMatrixAt(i, dummy.matrix);
  }
  spin.add(marks);
  for (const [angle, radius] of [[.3, .15], [2.5, .1], [4.4, .12]]) {
    const pearl = part(new THREE.SphereGeometry(radius, 32, 20), materials.gem); pearl.position.set(Math.cos(angle) * 3.565, Math.sin(angle) * 3.565, 0);
    const seat = turnedRing([[radius * .98, -.03], [radius * .98, .03], [radius * 1.25, .03], [radius * 1.25, -.03], [radius * .98, -.03]], materials.goldPolished, { segments: 40 }); seat.position.copy(pearl.position);
    spin.add(pearl, seat);
  }
  return { group, spin };
}

/** Le détourage est fondu vers le bas dans un canvas ; les pixels du portrait ne sont pas retouchés. */
function portraitTexture(image) {
  const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
  context.globalCompositeOperation = 'destination-in';
  const fade = context.createLinearGradient(0, 0, 0, canvas.height);
  fade.addColorStop(0, '#000'); fade.addColorStop(.9, '#000'); fade.addColorStop(1, '#0000');
  context.fillStyle = fade; context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

function glowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d'), glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff'); glow.addColorStop(.35, '#fff6'); glow.addColorStop(1, '#fff0');
  context.fillStyle = glow; context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export async function createMovement({ figure, onLost }) {
  const frameBox = figure.querySelector('.tempo-orb__stage'), image = figure.querySelector('.tempo-orb__portrait');
  await image.decode();
  const canvas = document.createElement('canvas'); canvas.className = 'tempo-orb__movement'; canvas.setAttribute('aria-hidden', 'true');
  figure.prepend(canvas);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 120);
  let paused = false, scroll = 0, intro = reducedMotion.matches ? 1 : 0, clock = 0, distance = 24;
  const view = { yaw: 0, pitch: 0, scroll: 0 };
  const look = createLook({ steps: lowPower ? 10 : 15 });
  const stage = createStage({ canvas, host: figure, camera, scene, exposure: 1.02, maxRatio: 1.5, look, lens: { contrast: 1.1, maxBlur: 7, reach: 3.4, thickness: .4, occlusion: .85 }, draw, onLost: () => { canvas.remove(); onLost?.(); } });
  if (!stage) { canvas.remove(); return null; }
  scene.environment = nightStudio(stage.renderer); scene.environmentIntensity = .9;
  scene.fog = new THREE.Fog(0x08171d, 20, 60);

  look.setLamp({ direction: [.5, .55, -.65], color: 0xc9ffe6, power: 2.6, measure: false });
  const materials = createMaterials(look), movement = buildMovement(materials), cage = buildCage(materials);
  scene.add(movement.root, cage.group); look.veil(scene);

  const key = new THREE.DirectionalLight(0xfff3df, 3.4); key.position.set(-6.5, 8.5, 11); key.castShadow = true;
  key.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 2, far: 32 });
  key.shadow.bias = -.0006; key.shadow.normalBias = .03; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = new THREE.PointLight(0xbfe9dc, 11, 22, 1.7); rim.position.set(1, 1.4, 1.5); scene.add(rim);

  const texture = portraitTexture(image), ratio = image.naturalWidth / image.naturalHeight;
  const portrait = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false, depthWrite: false, fog: false }));
  const optics = stage.optics;
  if (optics) portrait.material.onBeforeCompile = shader => {
    // Le développement de l'image est annulé d'avance : les couleurs du portrait restent celles du fichier.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${UNDEVELOP}`)
      .replace('#include <opaque_fragment>', `diffuseColor.a = smoothstep(.03, .9, diffuseColor.a);\noutgoingLight = undevelop(outgoingLight, ${optics.exposure.toFixed(3)}, ${optics.contrast.toFixed(3)});\n#include <opaque_fragment>`);
  };
  // Silhouette invisible, dessinée en premier : elle place le portrait à sa distance et évite de calculer le rouage caché derrière lui.
  const silhouette = new THREE.Mesh(portrait.geometry, new THREE.MeshBasicMaterial({ map: texture, alphaTest: .9, colorWrite: false }));
  silhouette.renderOrder = -10; portrait.add(silhouette);
  portrait.renderOrder = 2; portrait.castShadow = true;
  portrait.customDepthMaterial = new THREE.MeshDepthMaterial({ map: texture, alphaTest: .5 });
  scene.add(portrait);

  const glow = glowTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x5fd8ae, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.renderOrder = 1; scene.add(halo);
  const count = lowPower ? 90 : 220, dust = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { dust[i * 3] = (Math.random() - .5) * 17; dust[i * 3 + 1] = (Math.random() - .5) * 12; dust[i * 3 + 2] = -1 + Math.random() * 9; }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)), new THREE.PointsMaterial({ map: glow, color: 0xa8f5d6, size: .1, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.renderOrder = 3; scene.add(motes);

  // Assez en avant pour que les aiguilles ne traversent jamais le portrait, même incliné.
  const PLANE = 3.1;
  const seat = { x: 0, y: 0 };
  stage.onResize((width, height) => {
    // Les points de rupture restent dans la feuille de style : la scène s'aligne sur le cadre HTML.
    const frame = canvas.getBoundingClientRect(), box = frameBox.getBoundingClientRect(), face = image.getBoundingClientRect();
    const cx = box.left + box.width / 2 - frame.left, cy = box.top + box.height / 2 - frame.top;
    const unit = DIAL / Math.min(box.width * .82, height * 1.2);
    camera.aspect = width / height; distance = height * unit / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);
    const near = unit * (distance - PLANE) / distance, top = face.top - frame.top;
    // Le buste descend jusqu'au bord bas de l'accueil : pas de coupe visible devant les rouages.
    const tall = Math.min(height - top + 24, width * .98 / ratio);
    portrait.scale.set(tall * ratio * near, tall * near, 1);
    seat.x = (face.left + face.width / 2 - frame.left - cx) * near; seat.y = -(top + tall / 2 - cy) * near;
    halo.position.set(seat.x, seat.y + tall * near * .18, PLANE - .25); halo.scale.setScalar(tall * near * 1.25);
    cage.group.position.set(seat.x, seat.y - tall * near * .13, PLANE);
  });
  const pointer = trackPointer(figure.parentElement, () => stage.request());

  function draw(dt, _, optics) {
    const still = reducedMotion.matches;
    if (still) { intro = 1; view.yaw = view.pitch = 0; view.scroll = 0; }
    else {
      intro = Math.min(1, intro + dt / 2.9);
      view.yaw = damp(view.yaw, pointer.x * .16, 3.2, dt); view.pitch = damp(view.pitch, pointer.y * .1, 3.2, dt);
      view.scroll = damp(view.scroll, scroll, 7, dt);
      if (!paused) clock += dt;
    }
    const out = smooth(view.scroll), now = new Date();
    // Battement à quatre alternances par seconde, amorti comme une vraie trotteuse mécanique.
    const beat = value => { const n = value * 4, whole = Math.floor(n); return (whole + easeOut((n - whole) * 1.7)) / 4; };
    const seconds = beat(now.getSeconds() + now.getMilliseconds() / 1000), minutes = now.getMinutes() + seconds / 60;
    if (!paused) {
      movement.hands.second.rotation.z = -seconds * TAU / 60; movement.hands.minute.rotation.z = -minutes * TAU / 60;
      movement.hands.hour.rotation.z = -(now.getHours() % 12 + minutes / 60) * TAU / 12;
    }
    movement.barrel.rotation.z = beat(clock) * .1 + easeOut(intro) * 1.4;
    for (const { wheel, driver, direction } of movement.wheels) if (driver) wheel.rotation.z = meshAngle(driver, wheel, direction);
    movement.oscillator.update(Math.sin(clock * Math.PI * 2.2) * 1.9);

    movement.layers.forEach(({ group, z, spread }, i) => {
      const arrive = 1 - easeOut((intro - i * .05) / .72);
      group.position.z = z + spread * (out * 1.15) + (i - 1) * 2.1 * arrive;
      group.rotation.z = arrive * (i % 2 ? .9 : -.7);
    });
    const settle = 1 - easeOut(intro);
    movement.root.rotation.set(-.1 + view.pitch - out * .5 + settle * .35, -.3 + view.yaw + out * .62 - settle * .8, 0);
    cage.group.rotation.set(-1.22 + view.pitch * .6 + out * .5, view.yaw * .5, .14 + settle * .6); cage.spin.rotation.z = clock * .16 + settle * 3;
    cage.group.scale.setScalar(.55 + .45 * easeOut(intro * 1.1));

    const lit = smooth(intro * 1.6);
    key.intensity = 3.4 * lit; rim.intensity = 11 * lit; scene.environmentIntensity = .1 + 1 * lit;
    scene.environmentRotation.set(view.pitch * 1.6, view.yaw * 2.4 + settle * 2.2 + Math.sin(clock * .22) * .22, 0);
    portrait.material.opacity = 1;
    portrait.position.set(seat.x + view.yaw * 1.1, seat.y - out * 1.1, PLANE); halo.material.opacity = .2 * lit;
    motes.rotation.z = clock * .012; motes.position.y = Math.sin(clock * .2) * .25 + out * 2.4;
    camera.position.set(0, 0, distance * (1 - out * .2) + settle * 3); camera.lookAt(0, 0, 0);
    // Mise au point sur le visage : le rouage recule doucement dans le flou quand il s'ouvre.
    if (optics) { optics.focus(camera.position.z - PLANE + .9); optics.setAperture(8.5); }
    return !still && (!paused || intro < 1 || Math.abs(view.scroll - scroll) > .001 || Math.abs(view.yaw - pointer.x * .16) > .001);
  }

  await stage.start();
  return {
    pause(value) { paused = value; stage.request(); },
    setScroll(value) { scroll = clamp01(value); stage.request(); },
    dispose() { stage.dispose(); canvas.remove(); }
  };
}
