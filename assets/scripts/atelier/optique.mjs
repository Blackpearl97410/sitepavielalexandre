/*
 * Optique : l'image est calculée en haute dynamique, puis photographiée.
 * 1. rendu HDR de la scène, avec sa profondeur ;
 * 2. copie en demi-définition, que les matières relisent à l'image suivante pour y lancer leurs rayons ;
 * 3. flou de mise au point d'après l'équation d'une lentille mince ;
 * 4. développement : exposition, contraste, courbe neutre, sRGB.
 */
import * as THREE from '../../vendor/three/three.min.mjs';

/** Courbe de développement et son inverse exact : le portrait ressort sans que ses couleurs changent. */
const CURVE = /* glsl */`
vec3 develop(vec3 c, float exposure, float contrast) {
  c = pow(max(c * exposure, 0.) / .18, vec3(contrast)) * .18;
  float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25 * x * x : .04;
  float peak = max(c.r, max(c.g, c.b)); if (peak < .76) return c;
  float top = 1. - .0576 / (peak - .52); c *= top / peak;
  return mix(c, vec3(top), 1. - 1. / (.15 * (peak - top) + 1.));
}`;
export const UNDEVELOP = /* glsl */`
vec3 undevelop(vec3 c, float exposure, float contrast) {
  c = min(c, vec3(.985)); float top = max(c.r, max(c.g, c.b));
  if (top >= .76) {
    float peak = .0576 / (1. - top) + .52, g = 1. - 1. / (.15 * (peak - top) + 1.);
    c = max((c - top * g) / (1. - g), 0.) * peak / top;
  }
  float y = min(c.r, min(c.g, c.b)); c += (y < .04 ? sqrt(max(y, 0.) / 6.25) : y + .04) - y;
  return pow(max(c, 0.) / .18, vec3(1. / contrast)) * .18 / exposure;
}`;

const vertex = 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LENS = /* glsl */`
uniform vec4 uLens; // ouverture, distance de mise au point, flou maximal (px), échelle
float blurOf(float offset) { return clamp(uLens.x * offset / max(offset + uLens.y, .1), -uLens.z, uLens.z); }`;
const DEPTH = /* glsl */`
uniform vec2 uRange;
float distanceAt(float d) { return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x)); }`;

function pass(uniforms, fragmentShader) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: vertex, fragmentShader: `precision highp float; in vec2 vUv; ${fragmentShader}`, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
}

export function createOptics(renderer, look, { exposure = 1, contrast = 1.12, aperture = 0, maxBlur = 7, samples = 4, reach = 3, thickness = .35, occlusion = .8 } = {}) {
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const type = THREE.HalfFloatType;
  const main = new THREE.WebGLRenderTarget(2, 2, { type, samples, depthTexture: new THREE.DepthTexture(2, 2) });
  const memory = new THREE.WebGLRenderTarget(1, 1, { type, count: 2, depthBuffer: false });
  const [memoryColor, memoryDepth] = memory.textures;
  memoryColor.generateMipmaps = true; memoryColor.minFilter = THREE.LinearMipmapLinearFilter;
  memoryDepth.minFilter = memoryDepth.magFilter = THREE.NearestFilter;
  const soft = new THREE.WebGLRenderTarget(1, 1, { type, count: 2, depthBuffer: false });

  const lens = { value: new THREE.Vector4(aperture, 10, maxBlur, 1) }, range = { value: new THREE.Vector2(.1, 100) };
  const reduce = pass({ uColor: { value: main.texture }, uDepth: { value: main.depthTexture }, uRange: range, uLens: lens }, `${DEPTH}
    uniform sampler2D uColor, uDepth; uniform vec4 uLens;
    layout(location = 0) out vec4 color; layout(location = 1) out vec4 depth;
    void main() {
      color = min(textureLod(uColor, vUv, 0.), vec4(24.));
      vec2 px = .5 / vec2(textureSize(uDepth, 0)); float d = 1.;
      for (int i = 0; i < 4; i++) d = min(d, textureLod(uDepth, vUv + px * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), 0.).r);
      depth = vec4(d >= 1. ? 6e4 : distanceAt(d) - uLens.y, 0., 0., 1.);
    }`);
  const defocus = pass({ uColor: { value: memoryColor }, uDepth: { value: memoryDepth }, uLens: lens }, `${LENS}
    uniform sampler2D uColor, uDepth;
    layout(location = 0) out vec4 color; layout(location = 1) out vec4 near;
    void main() {
      vec2 px = 1. / vec2(textureSize(uColor, 0));
      vec4 sum = textureLod(uColor, vUv, 0.); float center = textureLod(uDepth, vUv, 0.).r, own = abs(blurOf(center)), total = 1., front = 0., r = .8;
      // Spirale d'angle d'or : un disque plein, comme un diaphragme ouvert.
      for (float a = 0.; r < uLens.z; a += 2.39996323) {
        vec2 at = vUv + vec2(cos(a), sin(a)) * px * r; float d = textureLod(uDepth, at, 0.).r, size = blurOf(d);
        float width = d > center ? min(abs(size), own * 2.) : abs(size), m = smoothstep(r - .6, r + .6, width);
        sum += mix(sum / total, textureLod(uColor, at, 0.), m); if (d < center - .05) front += m * smoothstep(.5, 1.6, abs(size)); total += 1.; r += uLens.w / r;
      }
      // near : part d'un objet flou qui déborde sur ce pixel.
      color = sum / total; near = vec4(front / total);
    }`);
  const print = pass({ uSharp: { value: main.texture }, uDepth: { value: main.depthTexture }, uSoft: { value: soft.textures[0] }, uNear: { value: soft.textures[1] }, uRange: range, uLens: lens, uTone: { value: new THREE.Vector2(exposure, contrast) } }, `${DEPTH} ${LENS} ${CURVE}
    uniform sampler2D uSharp, uDepth, uSoft, uNear; uniform vec2 uTone; out vec4 color;
    void main() {
      vec4 c = textureLod(uSharp, vUv, 0.);
      if (uLens.x > 0.) {
        // Moyenne sur les pixels voisins : la limite entre net et flou reste lissée.
        vec2 px = 1. / vec2(textureSize(uDepth, 0)); float blur = 0.;
        for (int i = 0; i < 9; i++) { float d = textureLod(uDepth, vUv + px * vec2(i % 3 - 1, i / 3 - 1), 0.).r; blur += (d >= 1. ? 0. : min(abs(blurOf(distanceAt(d) - uLens.y)), 2.)) / 9.; }
        c = mix(c, textureLod(uSoft, vUv, 0.), max(smoothstep(.3, 1.5, blur), clamp(textureLod(uNear, vUv, 0.).r * 2.4, 0., 1.)));
      }
      float a = clamp(c.a, 0., 1.); if (a < .002) { color = vec4(0.); return; }
      vec3 rgb = develop(c.rgb / a, uTone.x, uTone.y);
      rgb = mix(rgb * 12.92, 1.055 * pow(max(rgb, 0.), vec3(1. / 2.4)) - .055, step(.0031308, rgb));
      // Un grain invisible évite les paliers dans les dégradés sombres.
      rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
      color = vec4(clamp(rgb, 0., 1.) * a, a);
    }`);
  const screen = new THREE.Mesh(new THREE.BufferGeometry(), print), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene();
  screen.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  screen.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  screen.frustumCulled = false; stage.add(screen);
  const run = (material, target) => { screen.material = material; renderer.setRenderTarget(target); renderer.render(stage, flat); };

  const u = look.uniforms, size = new THREE.Vector2();
  u.uMemory.value = memoryColor; u.uMemoryDepth.value = memoryDepth;
  let level = 2, fresh = true;
  const trace = { reach, thickness };

  function expose(scene, camera, again = false) {
    u.uTrace.value.set(fresh || level < 1 ? 0 : 1, trace.reach, trace.thickness, occlusion); u.uFocus.value = lens.value.y;
    // Deuxième pose d'une même image : ombres et épaisseurs sont déjà connues.
    const update = renderer.shadowMap.autoUpdate;
    if (again) renderer.shadowMap.autoUpdate = false; else look.beforeRender(renderer, scene);
    renderer.setRenderTarget(main); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = update;
    range.value.set(camera.near, camera.far);
    if (level > 0 || lens.value.x > 0) run(reduce, memory);
    u.uTraceProjection.value.copy(camera.projectionMatrix); fresh = false;
  }
  return {
    exposure, contrast, target: main, trace,
    /** Distance nette, en unités de scène depuis l'appareil. */
    focus(distance) { lens.value.y = Math.max(.1, distance); },
    setAperture(value) { lens.value.x = level > 1 ? value * renderer.getPixelRatio() / 2 : 0; },
    /** `settle` : deux poses de suite, pour une image isolée dont les reflets doivent déjà être présents. */
    render(scene, camera, settle = false) {
      renderer.getDrawingBufferSize(size);
      if (main.width !== size.x || main.height !== size.y) {
        main.setSize(size.x, size.y); const w = Math.max(1, size.x >> 1), h = Math.max(1, size.y >> 1);
        memory.setSize(w, h); soft.setSize(w, h); fresh = true;
      }
      if (settle) { fresh = true; expose(scene, camera); }
      expose(scene, camera, settle);
      if (lens.value.x > 0) run(defocus, soft);
      run(print, null);
    },
    /** 2 : tout ; 1 : sans flou de profondeur ; 0 : sans reflets tracés. */
    set level(value) { level = value; if (level < 2) lens.value.x = 0; },
    get level() { return level; },
    /** Rend la mémoire vidéo quand la scène est loin de l'écran. */
    release() { main.dispose(); memory.dispose(); soft.dispose(); fresh = true; },
    dispose() { this.release(); main.depthTexture.dispose(); for (const material of [reduce, defocus, print]) material.dispose(); screen.geometry.dispose(); }
  };
}
