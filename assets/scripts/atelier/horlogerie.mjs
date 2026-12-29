/* Pièces d'horlogerie modélisées : rouages, ponts, vis, rubis, balancier, lunette, aiguilles. */
import { THREE, TAU, creased, plate, planarUV, turnedMap, genevaMap, reliefMaps, clamp01, lowPower } from './studio.mjs';

export const MODULE = .075;
export const gearRadius = teeth => teeth * MODULE / 2;

/** Guillochage flinqué : vagues gravées qui rayonnent du centre. */
const guilloche = (u, v) => {
  const x = u - .5, y = v - .5, r = Math.hypot(x, y) * 2, a = Math.atan2(y, x);
  const wave = .5 + .5 * Math.sin(a * 108 + Math.sin(r * 21) * .85), ring = .5 + .5 * Math.sin(r * 190);
  return (wave * .8 + ring * .2) * clamp01((r - .12) * 7) * clamp01((1 - r) * 30);
};

export function createMaterials(look) {
  const turned = turnedMap(), geneva = genevaMap(5), engraved = reliefMaps(lowPower ? 512 : 1024, guilloche, lowPower ? 1.3 : 2.6);
  geneva.repeat.set(.42, .42);
  const metal = (options, surface) => look.real(new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: .28, ...options }), { finish: 'peel', scale: .5, lift: .0016, rough: .16, stain: .02, wear: .22, ...surface });
  return {
    gold: metal({ color: 0xd9b26a, roughness: .3, anisotropy: .75, anisotropyMap: turned }, { finish: 'grain', scale: 3, lift: .0005, rough: .2 }),
    goldPolished: metal({ color: 0xe8c27c, roughness: .12 }),
    rose: metal({ color: 0xd09a78, roughness: .3, anisotropy: .75, anisotropyMap: turned }, { finish: 'grain', scale: 3, lift: .0005, rough: .2 }),
    steel: metal({ color: 0xc4d3d2, roughness: .25, anisotropy: .7, anisotropyMap: turned }, { finish: 'grain', scale: 3, lift: .0005, rough: .2 }),
    steelPolished: metal({ color: 0xdfeae8, roughness: .1 }),
    bridge: metal({ color: 0x6b7877, roughness: .27, normalMap: geneva, normalScale: new THREE.Vector2(.75, .75) }, { finish: 'grain', scale: 3, lift: .0004, rough: .14 }),
    // Platine : le guillochage est un vrai relief, déplacé dans la géométrie.
    main: metal({ color: 0x3b484c, roughness: .4, ...engraved, displacementScale: .03, normalScale: new THREE.Vector2(.15, .15) }, { finish: 'grain', scale: 4, lift: .0006, rough: .18 }),
    ring: metal({ color: 0x26343a, roughness: .46, metalness: .9 }, { finish: 'grain', scale: 5, lift: .0017, rough: .15 }),
    blued: metal({ color: 0x0c4260, roughness: .17 }, { scale: 2 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x04090a, roughness: .9 }),
    gem: look.real(new THREE.MeshPhysicalMaterial({ color: 0x0f9a75, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, emissive: 0x0b7f63, emissiveIntensity: .1, ior: 1.77 }), { scale: 2.4, lift: .003, rough: .3, stain: .3, scatter: { depth: [.1, .62, .4], force: .75, wrap: .5, body: .5 } }),
    lume: look.real(new THREE.MeshPhysicalMaterial({ color: 0xdffff2, emissive: 0x86f3c9, emissiveIntensity: 1.15, roughness: .55 }), { finish: 'grain', scale: 5, lift: .003, scatter: { depth: [.3, .6, .5], force: .5, body: .08 } })
  };
}

export function part(geometry, material, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = cast; mesh.receiveShadow = receive;
  return mesh;
}

/** Roue dentée : profil de dent arrondi, serge ajourée, moyeu et bras. */
export function gear(teeth, material, { arms = 5, depth = .16, open = true } = {}) {
  const pitch = gearRadius(teeth), tip = pitch + MODULE * .95, root = pitch - MODULE * 1.2, step = TAU / teeth;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const center = i * step;
    const profile = [[root, -.36], [root + MODULE * .3, -.3], [pitch, -.23], [tip - MODULE * .25, -.13], [tip, -.05], [tip, .05], [tip - MODULE * .25, .13], [pitch, .23], [root + MODULE * .3, .3], [root, .36]];
    profile.forEach(([radius, offset], k) => {
      const angle = center + offset * step;
      shape[i || k ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
    });
  }
  shape.closePath();
  const rim = root - Math.max(.1, pitch * .11), hub = Math.max(.14, pitch * .22), width = Math.max(.04, pitch * .05);
  if (open) for (let i = 0; i < arms; i++) {
    const start = i * TAU / arms, end = start + TAU / arms, hole = new THREE.Path();
    const outer = Math.asin(width / rim), inner = Math.asin(Math.min(.9, width * 1.35 / hub));
    hole.absarc(0, 0, rim, start + outer, end - outer, false);
    hole.absarc(0, 0, hub, end - inner, start + inner, true);
    hole.closePath(); shape.holes.push(hole);
  }
  const wheel = part(planarUV(plate(shape, depth, { bevel: .018, segments: 2, curves: 18, angle: .5 }), tip), material);
  const group = new THREE.Group(); group.add(wheel);
  group.userData = { teeth, pitch };
  return group;
}

/** Angle de la roue menée pour que ses dents tombent dans les creux de la roue menante. */
export function meshAngle(driver, driven, direction) {
  const phase = (direction - driver.rotation.z) * driver.userData.teeth / TAU;
  return direction + Math.PI - (.5 - phase) * TAU / driven.userData.teeth;
}

/** Le tour n'est visible que d'un côté : le profil doit être parcouru sommet vers l'intérieur. */
function outward(profile) {
  const floor = Math.min(...profile.map(([, z]) => z));
  let sum = 0;
  for (let i = 1; i < profile.length; i++) sum += (profile[i][0] - profile[i - 1][0]) * ((profile[i][1] + profile[i - 1][1]) / 2 - floor);
  return sum > 0 ? [...profile].reverse() : profile;
}

/** Profil tourné (axe Z), avec cannelures facultatives. */
export function turnedRing(source, material, { segments = 160, flutes = 0, depth = 0, raw = false } = {}) {
  const profile = raw ? source : outward(source);
  const geometry = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), flutes ? flutes * 6 : segments);
  if (flutes) {
    const position = geometry.attributes.position, widest = Math.max(...profile.map(([r]) => r));
    const inner = Math.min(...profile.map(([r]) => r));
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i), radius = Math.hypot(x, z);
      const wave = Math.abs(Math.sin(Math.atan2(z, x) * flutes / 2));
      const amount = depth * wave * Math.sin(Math.PI * (radius - inner) / (widest - inner));
      position.setY(i, position.getY(i) - amount);
    }
  }
  geometry.rotateX(Math.PI / 2);
  return part(creased(geometry, flutes ? .35 : .5), material);
}

export function pinion(materials, radius = .1, height = .5) {
  const group = new THREE.Group();
  const axle = part(new THREE.CylinderGeometry(radius * .55, radius * .55, height, 20), materials.steelPolished);
  axle.rotation.x = Math.PI / 2; group.add(axle);
  return group;
}

/** Pierre sertie dans son chaton d'or. */
export function jewel(materials, radius = .17) {
  const group = new THREE.Group();
  group.add(turnedRing([[radius * .82, -.03], [radius * .86, .035], [radius * 1.05, .06], [radius * 1.38, .045], [radius * 1.45, 0], [radius * 1.45, -.05]], materials.goldPolished, { segments: 48 }));
  const stone = part(new THREE.SphereGeometry(radius * .88, 28, 14, 0, TAU, 0, Math.PI / 2), materials.gem, { cast: false });
  stone.rotation.x = Math.PI / 2; stone.scale.set(1, .42, 1); stone.position.z = -.005; group.add(stone);
  return group;
}

/** Toutes les vis partagent deux géométries instanciées. */
export function screws(places, materials) {
  const head = new THREE.LatheGeometry([[.115, -.07], [.115, 0], [.11, .03], [.085, .05], [0, .05]].map(([r, y]) => new THREE.Vector2(r, y)), 28).rotateX(Math.PI / 2);
  const group = new THREE.Group();
  const heads = new THREE.InstancedMesh(creased(head, .5), materials.blued, places.length);
  const slots = new THREE.InstancedMesh(new THREE.BoxGeometry(.19, .03, .02), materials.slot, places.length);
  const dummy = new THREE.Object3D();
  places.forEach(([x, y, z, scale = 1], i) => {
    dummy.position.set(x, y, z); dummy.rotation.z = i * 2.4; dummy.scale.setScalar(scale); dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
    dummy.position.z += .043 * scale; dummy.updateMatrix(); slots.setMatrixAt(i, dummy.matrix);
  });
  heads.castShadow = heads.receiveShadow = true;
  group.add(heads, slots);
  return group;
}

/** Pont effilé entre deux portées, percé pour recevoir les pierres. */
export function bridge(a, b, material, { depth = .2, hole = .16, holes = 1 } = {}) {
  const [ax, ay, ar] = a, [bx, by, br] = b;
  const direction = Math.atan2(by - ay, bx - ax), distance = Math.hypot(bx - ax, by - ay);
  const tangent = Math.acos((ar - br) / distance);
  const shape = new THREE.Shape();
  shape.absarc(ax, ay, ar, direction + tangent, direction + TAU - tangent, false);
  // Une taille marquée allège le pont, comme sur un mouvement squelette.
  const mid = [(ax + bx) / 2, (ay + by) / 2], waist = (ar + br) * .29;
  const nx = -Math.sin(direction), ny = Math.cos(direction);
  shape.quadraticCurveTo(mid[0] - nx * waist, mid[1] - ny * waist, bx + Math.cos(direction - tangent) * br, by + Math.sin(direction - tangent) * br);
  shape.absarc(bx, by, br, direction - tangent, direction + tangent, false);
  shape.quadraticCurveTo(mid[0] + nx * waist, mid[1] + ny * waist, ax + Math.cos(direction + tangent) * ar, ay + Math.sin(direction + tangent) * ar);
  for (const [x, y] of [a, b].slice(0, holes)) { const path = new THREE.Path(); path.absarc(x, y, hole, 0, TAU, true); shape.holes.push(path); }
  return part(plate(shape, depth, { bevel: .05, segments: 4, curves: 40, angle: .45 }), material);
}

/** Balancier à vis et spiral. `update(angle)` fait respirer le spiral avec l'oscillation. */
export function balance(materials, radius = 1.25) {
  const group = new THREE.Group(), wheel = new THREE.Group();
  wheel.add(turnedRing([[radius * .86, -.07], [radius * .86, .07], [radius * .9, .1], [radius, .1], [radius * 1.03, .06], [radius * 1.03, -.06], [radius, -.1], [radius * .9, -.1], [radius * .86, -.07]], materials.goldPolished));
  const arm = new THREE.Shape();
  arm.moveTo(-radius * .9, -.05); arm.quadraticCurveTo(0, -.24, radius * .9, -.05);
  arm.lineTo(radius * .9, .05); arm.quadraticCurveTo(0, .24, -radius * .9, .05); arm.closePath();
  for (const turn of [0, Math.PI / 2]) { const bar = part(plate(arm, .09, { bevel: .02 }), materials.goldPolished); bar.rotation.z = turn; wheel.add(bar); }
  const weights = new THREE.InstancedMesh(new THREE.CylinderGeometry(.055, .055, .15, 16), materials.steelPolished, 16);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 16; i++) {
    const angle = (i + .5) * TAU / 16;
    dummy.position.set(Math.cos(angle) * radius * 1.08, Math.sin(angle) * radius * 1.08, 0); dummy.rotation.z = angle - Math.PI / 2;
    dummy.updateMatrix(); weights.setMatrixAt(i, dummy.matrix);
  }
  weights.castShadow = true; wheel.add(weights); group.add(wheel);
  class Spiral extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      const angle = t * TAU * 6.5, r = radius * (.12 + t * .52);
      return target.set(Math.cos(angle) * r, Math.sin(angle) * r, 0);
    }
  }
  const spring = part(new THREE.TubeGeometry(new Spiral(), 420, .014, 6), materials.blued, { receive: false });
  spring.position.z = .2; group.add(spring);
  return {
    group, wheel,
    update(angle) { wheel.rotation.z = angle; const breath = 1 + angle * .045; spring.scale.set(breath, breath, 1); spring.rotation.z = angle * .28; }
  };
}

/** Aiguille facettée : l'arête centrale sépare un versant clair et un versant sombre. */
export function hand(length, width, tail, materials, { lume = true } = {}) {
  const group = new THREE.Group(), rise = width * .42;
  const outline = [[0, -tail], [width * .55, -tail * .4], [width * .5, 0], [width, length * .62], [0, length], [-width, length * .62], [-width * .5, 0], [-width * .55, -tail * .4]];
  const positions = [];
  outline.forEach(([x, y], i) => {
    const [nx, ny] = outline[(i + 1) % outline.length];
    const spine = [0, THREE.MathUtils.clamp((y + ny) / 2, -tail * .7, length * .86)];
    positions.push(x, y, 0, nx, ny, 0, spine[0], spine[1], rise);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.computeVertexNormals();
  group.add(part(geometry, materials.steelPolished));
  const body = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const base = part(new THREE.ExtrudeGeometry(body, { depth: .04, bevelEnabled: false }), materials.steelPolished); base.position.z = -.04; group.add(base);
  if (lume) {
    const strip = part(new THREE.BoxGeometry(width * .34, length * .4, .03), materials.lume, { cast: false });
    strip.position.set(0, length * .5, rise * .86); group.add(strip);
  }
  return group;
}
