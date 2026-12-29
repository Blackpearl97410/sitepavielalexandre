/*
 * Matières réalistes, ajoutées au modèle physique (PBR) de Three.js :
 * - relief : une carte de hauteur déplace la surface et oriente la lumière avec la même pente ;
 * - rugosité variable : zones polies, voilées ou touchées, à l'échelle de l'objet ;
 * - reflets tracés : chaque point lance un rayon dans la scène, l'environnement ne sert que de repli ;
 * - occlusion tracée : les creux et les contacts s'assombrissent ;
 * - translucidité : la lumière entre par l'arrière et ressort selon l'épaisseur traversée.
 * Tout est calculé dans l'espace de l'objet : aucun dépliage de texture n'est nécessaire.
 */
import * as THREE from '../../vendor/three/three.min.mjs';

/* ---------- Cartes de hauteur, sans raccord visible ---------- */
const SIZE = 256;
const hash = (x, y, seed) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
/** Bruit lissé répétable ; `cx` et `cy` donnent le nombre de cellules par tuile. */
function noise(u, v, cx, cy, seed) {
  const x = u * cx, y = v * cy, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10);
  const at = (p, q) => hash(((i + p) % cx + cx) % cx, ((j + q) % cy + cy) % cy, seed);
  return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
}
/** Distance au germe le plus proche : pores et martelage. */
function cells(u, v, count, seed) {
  const x = u * count, y = v * count, i = Math.floor(x), j = Math.floor(y); let best = 9;
  for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
    const cx = ((i + p) % count + count) % count, cy = ((j + q) % count + count) % count;
    const dx = i + p + .15 + hash(cx, cy, seed) * .7 - x, dy = j + q + .15 + hash(cx, cy, seed + 9) * .7 - y; best = Math.min(best, dx * dx + dy * dy);
  }
  return Math.sqrt(best);
}
const FINISHES = {
  /** Terre ou pierre : ondulation, grain et petits pores. */
  grain: (u, v) => noise(u, v, 5, 5, 1) * .5 + noise(u, v, 17, 17, 2) * .26 + noise(u, v, 47, 47, 3) * .12 - Math.max(0, .34 - cells(u, v, 13, 4)) * 1.1,
  /** Métal satiné : fines stries dans un seul sens. */
  brushed: (u, v) => noise(u, v, 4, 118, 5) * .55 + noise(u, v, 9, 64, 6) * .3 + noise(u, v, 3, 5, 7) * .15,
  /** Laque ou verre coulé : peau à peine ondulée. */
  peel: (u, v) => noise(u, v, 7, 7, 8) * .7 + noise(u, v, 15, 15, 9) * .3,
  /** Métal martelé à la main. */
  hammer: (u, v) => Math.min(.62, cells(u, v, 9, 10)) + noise(u, v, 23, 23, 11) * .05
};
const cache = new Map();
function finishMap(name) {
  if (cache.has(name)) return cache.get(name);
  const heights = new Float32Array(SIZE * SIZE), data = new Uint16Array(SIZE * SIZE * 4), half = THREE.DataUtils.toHalfFloat, at = (x, y) => heights[(y & SIZE - 1) * SIZE + (x & SIZE - 1)];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) heights[y * SIZE + x] = FINISHES[name](x / SIZE, y / SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = (y * SIZE + x) * 4, u = x / SIZE, v = y / SIZE;
    // Pente en x et y, hauteur, puis voile : traces de doigts et usure.
    data[i] = half((at(x + 1, y) - at(x - 1, y)) * SIZE / 2); data[i + 1] = half((at(x, y + 1) - at(x, y - 1)) * SIZE / 2); data[i + 2] = half(at(x, y));
    data[i + 3] = half(noise(u, v, 4, 4, 21) * .5 + noise(u, v, 11, 11, 22) * .3 + noise(u, v, 37, 37, 23) * .2);
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true; texture.anisotropy = 8; texture.needsUpdate = true;
  cache.set(name, texture); return texture;
}

/* ---------- Programmes ---------- */
const VERTEX_HEAD = /* glsl */`
varying vec3 vRealPosition, vRealNormal, vRealWorld;
uniform sampler2D uFinish; uniform vec4 uSurface;
float liftAt(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; p = p * uSurface.x + uSurface.w;
  return dot(w, vec3(textureLod(uFinish, p.yz, 1.).b, textureLod(uFinish, p.zx, 1.).b, textureLod(uFinish, p.xy, 1.).b)) - .45;
}
#include <common>`;
const VERTEX_BODY = /* glsl */`#include <begin_vertex>
vRealPosition = position; vRealNormal = objectNormal;
#ifdef REAL_DISPLACE
  transformed += normalize(objectNormal) * uSurface.y * liftAt(position, normalize(objectNormal));
#endif
vec4 realWorld = vec4(transformed, 1.);
#ifdef USE_INSTANCING
  realWorld = instanceMatrix * realWorld;
#endif
vRealWorld = (modelMatrix * realWorld).xyz;`;

const FRAGMENT_HEAD = /* glsl */`
varying vec3 vRealPosition, vRealNormal, vRealWorld;
uniform highp mat3 normalMatrix;
uniform sampler2D uFinish; uniform vec4 uSurface; uniform vec4 uWear;
uniform sampler2D uMemory, uMemoryDepth; uniform mat4 uTraceProjection; uniform vec4 uTrace; uniform float uFocus;
#include <common>
float realNoise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 realScreen(vec3 p) { vec4 c = uTraceProjection * vec4(p, 1.); return vec3(c.xy / c.w * .5 + .5, -p.z - uFocus); }

/** Rayon réfléchi, suivi pas à pas dans la profondeur de la scène, puis affiné par dichotomie. */
vec4 traceReflection(vec3 origin, vec3 ray, vec3 normal, float rough) {
  // Un rayon qui revient vers l'appareil ne rencontrerait que l'arrière des pièces, invisible d'ici.
  if (uTrace.x < .5 || rough > .55 || ray.z > .85) return vec4(0.);
  vec3 start = origin + normal * uTrace.z * .12; float before = 0., jitter = realNoise(gl_FragCoord.xy);
  for (int i = 0; i < REAL_STEPS; i++) {
    float t = uTrace.y * pow((float(i) + .25 + jitter * .75) / float(REAL_STEPS), 1.7); vec3 s = realScreen(start + ray * t);
    if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) break;
    float gap = s.z - textureLod(uMemoryDepth, s.xy, 0.).r;
    if (gap > 0. && gap < uTrace.z + (t - before) * abs(ray.z)) {
      float a = before, b = t;
      for (int k = 0; k < 5; k++) { float m = (a + b) * .5; s = realScreen(start + ray * m); if (s.z > textureLod(uMemoryDepth, s.xy, 0.).r) b = m; else a = m; }
      s = realScreen(start + ray * b); vec2 border = smoothstep(vec2(0.), vec2(.08), s.xy) * smoothstep(vec2(0.), vec2(.08), 1. - s.xy);
      vec4 hit = textureLod(uMemory, s.xy, clamp(rough * 7. * sqrt(b / uTrace.y) , 0., 5.));
      return vec4(hit.rgb / max(hit.a, .05), hit.a * border.x * border.y * (1. - smoothstep(.3, .6, rough)) * (1. - smoothstep(.55, 1., b / uTrace.y)) * (1. - smoothstep(.35, .9, ray.z)));
    }
    before = t;
  }
  return vec4(0.);
}
/** Lumière ambiante masquée par ce qui se trouve tout près. */
float traceOcclusion(vec3 origin, vec3 normal) {
  if (uTrace.x < .5 || uTrace.w <= 0.) return 1.;
  float turn = realNoise(gl_FragCoord.xy + 7.) * 6.2831853, hidden = 0., radius = uTrace.y * .16;
  vec3 side = normalize(abs(normal.z) < .9 ? cross(normal, vec3(0., 0., 1.)) : cross(normal, vec3(1., 0., 0.))), up = cross(normal, side);
  for (int i = 0; i < REAL_RAYS; i++) {
    float f = (float(i) + .5) / float(REAL_RAYS), a = turn + float(i) * 2.39996323, h = sqrt(1. - f * .92), r = sqrt(f * .92), l = radius * mix(.18, 1., fract(float(i) * .618 + .3));
    vec3 s = realScreen(origin + normal * radius * .06 + (side * cos(a) * r + up * sin(a) * r + normal * h) * l);
    float gap = s.z - textureLod(uMemoryDepth, clamp(s.xy, 0., 1.), 0.).r;
    hidden += step(.004 * uTrace.y, gap) * (1. - smoothstep(radius, radius * 3., gap));
  }
  return 1. - uTrace.w * hidden / float(REAL_RAYS);
}
#ifdef REAL_TRANSLUCENT
uniform vec4 uScatter; uniform vec3 uScatterDepth; uniform vec3 uLampDirection, uLampColor; uniform float uBody;
#ifdef REAL_THICKNESS
uniform sampler2D uLampMap; uniform mat4 uLampMatrix; uniform float uLampRange;
#endif
/** Loi de Beer-Lambert : chaque couleur s'éteint à sa vitesse en traversant la matière. */
vec3 crossing(vec3 normal, vec3 view) {
  #ifdef REAL_THICKNESS
    vec4 p = uLampMatrix * vec4(vRealWorld, 1.); vec2 uv = p.xy * .5 + .5; float depth = p.z * .5 + .5, turn = realNoise(gl_FragCoord.xy) * 6.2831853; vec3 sum = vec3(0.);
    for (int i = 0; i < 7; i++) {
      float a = turn + float(i) * 2.39996323; vec2 at = uv + vec2(cos(a), sin(a)) * .022 * sqrt((float(i) + .5) / 7.);
      sum += exp(-max(0., depth - textureLod(uLampMap, at, 0.).r) * uLampRange / uScatterDepth);
    }
    return sum / 7.;
  #else
    return exp(-uBody * (.25 + .75 * saturate(dot(normal, view))) / uScatterDepth);
  #endif
}
#endif`;

const WEAR = /* glsl */`#include <roughnessmap_fragment>
vec3 realN = normalize(vRealNormal), realW = pow(abs(realN), vec3(4.)); realW /= realW.x + realW.y + realW.z;
vec3 realP = vRealPosition * uSurface.x + uSurface.w, realQ = vRealPosition * uWear.y + uSurface.w * 1.7;
vec4 realX = texture2D(uFinish, realP.yz), realY = texture2D(uFinish, realP.zx), realZ = texture2D(uFinish, realP.xy);
float realWear = texture2D(uFinish, realQ.xy + realQ.z * vec2(.71, .43)).a * 2. - 1.;
float realHeight = dot(realW, vec3(realX.b, realY.b, realZ.b)) - .45;
vec3 realSlope = vec3(realY.g * realW.y + realZ.r * realW.z, realX.r * realW.x + realZ.g * realW.z, realX.g * realW.x + realY.r * realW.y) * uSurface.x * uSurface.y;
realSlope -= realN * dot(realSlope, realN);
realSlope = normalize(normalMatrix * realN) - normalize(normalMatrix * (realN - realSlope));
roughnessFactor = clamp(roughnessFactor * (1. + uSurface.z * realWear * 1.6) + uSurface.z * max(0., -realHeight) * .5, .03, 1.);
diffuseColor.rgb *= 1. + uWear.x * (realHeight * 1.2 + realWear * .5);`;

const NORMAL = /* glsl */`#include <normal_fragment_maps>
normal = normalize(normal - realSlope);`;
const COAT_NORMAL = /* glsl */`#include <clearcoat_normal_fragment_maps>
#ifdef USE_CLEARCOAT
  clearcoatNormal = normalize(clearcoatNormal - realSlope * uWear.z);
#endif`;
const COAT = /* glsl */`#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoatRoughness = clamp(material.clearcoatRoughness + uWear.w * smoothstep(-.1, .7, realWear), .045, 1.);
#endif`;
const TRACE = /* glsl */`#include <lights_fragment_maps>
#if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
  float realOpen = traceOcclusion(geometryPosition, nonPerturbedNormal);
  #ifdef USE_CLEARCOAT
    vec4 realHit = traceReflection(geometryPosition, reflect(-geometryViewDir, geometryClearcoatNormal), geometryClearcoatNormal, material.clearcoatRoughness);
    clearcoatRadiance = mix(clearcoatRadiance * mix(1., realOpen, .7), realHit.rgb, realHit.a);
    realHit.a *= 1. - smoothstep(.12, .5, material.roughness);
  #else
    vec4 realHit = traceReflection(geometryPosition, reflect(-geometryViewDir, geometryNormal), geometryNormal, material.roughness);
  #endif
  radiance = mix(radiance * mix(1., realOpen, .85), realHit.rgb, realHit.a);
  irradiance *= realOpen; iblIrradiance *= realOpen;
#endif`;
const SCATTER = /* glsl */`#include <lights_fragment_end>
#ifdef REAL_TRANSLUCENT
  vec3 realLamp = normalize((viewMatrix * vec4(uLampDirection, 0.)).xyz);
  vec3 realGlow = crossing(geometryNormal, geometryViewDir) * (.3 + .7 * saturate(.45 - dot(geometryNormal, realLamp)));
  float realBeam = pow(saturate(dot(geometryViewDir, -normalize(realLamp + geometryNormal * .35))), 3.);
  reflectedLight.directDiffuse += uLampColor * material.diffuseContribution * realGlow * uScatter.x * (1. + realBeam * 1.6);
  #if NUM_DIR_LIGHTS > 0
    // Lumière qui dépasse la limite d'ombre : la peau de la matière diffuse avant de renvoyer.
    float realNL = dot(geometryNormal, directionalLights[0].direction), realWrap = saturate((realNL + uScatter.y) / pow2(1. + uScatter.y)) - saturate(realNL);
    reflectedLight.directDiffuse += max(0., realWrap) * directionalLights[0].color * RECIPROCAL_PI * material.diffuseContribution * mix(vec3(1.), normalize(uScatterDepth) * 1.7, .8);
  #endif
#endif`;

/** Réglages partagés par toutes les matières d'une même scène. */
export function createLook({ steps = 22, rays = 7 } = {}) {
  const uniforms = {
    uMemory: { value: null }, uMemoryDepth: { value: null }, uTraceProjection: { value: new THREE.Matrix4() }, uTrace: { value: new THREE.Vector4() }, uFocus: { value: 0 },
    uLampDirection: { value: new THREE.Vector3(.5, .5, -.7) }, uLampColor: { value: new THREE.Color(1, 1, 1) }, uLampMap: { value: null }, uLampMatrix: { value: new THREE.Matrix4() }, uLampRange: { value: 1 }
  };
  let lamp = null, count = 0, veil = null;

  /**
   * finish : carte de hauteur ; scale : tuiles par unité ; lift : hauteur réelle du relief ;
   * rough : variation de rugosité ; stain : variation de teinte ; coat : ondulation du vernis ; smudge : voile du vernis ;
   * scatter : { depth: [r, v, b], force, wrap, body } pour les matières translucides.
   */
  function real(material, { finish = 'peel', scale = 1, lift = .004, rough = .35, stain = .04, wear = scale * .3, coat = .35, smudge = .08, displace = false, scatter = null } = {}) {
    const own = {
      uFinish: { value: finishMap(finish) }, uSurface: { value: new THREE.Vector4(scale, lift, rough, (count++ * .317) % 1) }, uWear: { value: new THREE.Vector4(stain, wear, coat, smudge) },
      ...scatter && { uScatter: { value: new THREE.Vector4(scatter.force ?? 1, scatter.wrap ?? .35, 0, 0) }, uScatterDepth: { value: new THREE.Vector3(...scatter.depth) }, uBody: { value: scatter.body ?? .3 } }
    };
    material.defines = { ...material.defines, REAL_STEPS: steps, REAL_RAYS: rays, ...displace && { REAL_DISPLACE: '' }, ...scatter && { REAL_TRANSLUCENT: '' }, ...scatter && lamp && !scatter.body && { REAL_THICKNESS: '' } };
    material.customProgramCacheKey = () => 'atelier-reel';
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms, own);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX_BODY);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', FRAGMENT_HEAD).replace('#include <roughnessmap_fragment>', WEAR)
        .replace('#include <normal_fragment_maps>', NORMAL).replace('#include <clearcoat_normal_fragment_maps>', COAT_NORMAL).replace('#include <lights_physical_fragment>', COAT)
        .replace('#include <lights_fragment_maps>', TRACE).replace('#include <lights_fragment_end>', SCATTER)
        .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(5.));\n#include <opaque_fragment>');
    };
    material.userData.translucent = Boolean(scatter && lamp && !scatter.body);
    return material;
  }

  /** Lampe arrière : elle mesure l'épaisseur des objets translucides vus de son côté. */
  function setLamp({ direction, color = 0xffffff, power = 3, center = [0, 0, 0], radius = 1.4, size = 256, measure = true }) {
    const at = new THREE.Vector3(...direction).normalize(); uniforms.uLampDirection.value.copy(at); uniforms.uLampColor.value.set(color).multiplyScalar(power);
    if (!measure) return;
    const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0, radius * 2); camera.layers.set(2);
    const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType });
    const material = new THREE.ShaderMaterial({ vertexShader: 'varying float vD; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); vD = gl_Position.z * .5 + .5; }', fragmentShader: 'varying float vD; void main() { gl_FragColor = vec4(vD, 0., 0., 1.); }', side: THREE.DoubleSide, toneMapped: false });
    lamp = { camera, target, material, center: new THREE.Vector3(...center), at, radius };
    uniforms.uLampMap.value = target.texture; uniforms.uLampRange.value = radius * 2;
  }
  const clear = new THREE.Color();
  return {
    uniforms, real, setLamp,
    /** À appeler une fois les objets posés : seuls les translucides sont mesurés. */
    register(object) { object.traverse(item => { if ([item.material].flat().some(material => material?.userData?.translucent)) item.layers.enable(2); }); },
    /** Pose d'abord la profondeur des pièces : les surfaces cachées ne lancent alors aucun rayon. */
    veil(root) {
      const twins = []; veil ||= new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
      root.traverse(item => { if (item.isMesh && !item.isInstancedMesh && ![item.material].flat().some(material => material.transparent || material.displacementMap || material.defines?.REAL_DISPLACE !== undefined)) twins.push(item); });
      for (const item of twins) { const twin = new THREE.Mesh(item.geometry, veil); twin.renderOrder = -5; item.add(twin); }
    },
    moveLamp(center) { lamp?.center.copy(center); },
    beforeRender(renderer, scene) {
      if (!lamp) return;
      const { camera, target, material, center, at, radius } = lamp;
      camera.position.copy(center).addScaledVector(at, radius); camera.lookAt(center); camera.updateMatrixWorld();
      uniforms.uLampMatrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.enabled, update = renderer.shadowMap.autoUpdate, override = scene.overrideMaterial; renderer.getClearColor(clear);
      renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0xffffff, 1); scene.overrideMaterial = material;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      scene.overrideMaterial = override; renderer.setClearColor(clear, alpha); renderer.shadowMap.autoUpdate = update; renderer.shadowMap.enabled = shadows;
    },
    dispose() { lamp?.target.dispose(); lamp?.material.dispose(); }
  };
}
