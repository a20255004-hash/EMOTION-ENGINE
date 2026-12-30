import * as THREE from 'three';
import { mergeGeometries as mergeKeep } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE_GLSL } from '../glsl';

/**
 * Utilidades compartidas por los escenarios orientales: geometrías con color
 * por vértice, ondas que dejan los toques y la cordillera lejana pintada.
 */

/** Pinta una geometría con un color por vértice (para fusionar piezas de colores distintos). */
export function tint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, shade = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const pos = g.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minY = Math.min(minY, pos.getY(i));
    maxY = Math.max(maxY, pos.getY(i));
  }
  for (let i = 0; i < n; i++) {
    // Oscurece ligeramente la base de cada pieza: oclusión ambiental barata.
    const k = shade > 0 ? 1 - shade * (1 - (pos.getY(i) - minY) / Math.max(1e-4, maxY - minY)) : 1;
    arr.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** Fusiona geometrías ya pintadas con `tint` en una sola (una llamada de dibujo). */
export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeKeep(parts, false);
  if (!out) throw new Error('No se pudieron fusionar las geometrías');
  parts.forEach((p) => p.dispose());
  return out;
}

/** Desplaza los vértices de una geometría con ruido determinista (rocas, picos). */
export function roughen(geo: THREE.BufferGeometry, amount: number, freq: number, seed = 1) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * freq + seed) * Math.cos(v.y * freq * 1.3 + seed * 2.1) * Math.sin(v.z * freq * 0.9 + seed * 0.7) + 0.5 * Math.sin(v.x * freq * 2.7 + v.z * freq * 2.1 + seed);
    v.addScaledVector(v.clone().normalize(), n * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export const MAX_RIPPLES = 8;

/**
 * Ondas producidas por toques: cada una guarda centro (x, z), instante y
 * fuerza. Los shaders las leen como `uniform vec4 uRipples[8]`.
 */
export class Ripples {
  readonly uniform = { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -1000, 0)) };
  private next = 0;

  add(x: number, z: number, time: number, strength = 1) {
    this.uniform.value[this.next].set(x, z, time, strength);
    this.next = (this.next + 1) % MAX_RIPPLES;
  }

  /** Último toque todavía «vivo» (para que los peces o las grullas acudan). */
  latest(time: number, maxAge: number): THREE.Vector4 | null {
    let best: THREE.Vector4 | null = null;
    for (const r of this.uniform.value) if (time - r.z < maxAge && time >= r.z && (!best || r.z > best.z)) best = r;
    return best;
  }
}

/** GLSL: altura de las ondas de toque en el punto `p` (anillos que se expanden y se apagan). */
export const RIPPLE_GLSL = /* glsl */ `
  uniform vec4 uRipples[${MAX_RIPPLES}];
  float rippleField(vec2 p, float t, float speed, float k, float life){
    float h = 0.0;
    for (int i = 0; i < ${MAX_RIPPLES}; i++){
      vec4 r = uRipples[i];
      float age = t - r.z;
      if (age < 0.0 || age > life) continue;
      float d = length(p - r.xy);
      float front = age * speed;
      float env = exp(-pow((d - front) * 0.35, 2.0)) * (1.0 - age / life) * r.w;
      env *= smoothstep(front + 2.0, front - 1.0, d);
      h += sin((d - front) * k) * env / (1.0 + d * 0.05);
    }
    return h;
  }
`;

/**
 * Cordillera lejana pintada en el interior de un cilindro: silueta con ruido,
 * degradado hacia la niebla y, opcionalmente, cumbres nevadas o trazo de tinta.
 */
export function ridgeMaterial(opts: { snow?: boolean; ink?: boolean; seed?: number } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uSnow: { value: new THREE.Color('#ffffff') },
      uHeight: { value: 0.5 },
      uHaze: { value: 0.5 },
    },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform vec3 uFog; uniform vec3 uSnow; uniform float uHeight; uniform float uHaze; varying vec2 vUv;
      ${NOISE_GLSL}
      void main(){
        float a = vUv.x * 6.2831;
        float s = ${(opts.seed ?? 0.5).toFixed(2)};
        float n = fbm(vec3(cos(a) * 2.4 + s, sin(a) * 2.4, s), 5) * 0.5 + 0.5;
        float ridge = 0.08 + pow(n, 1.6) * uHeight;
        if (vUv.y > ridge) discard;
        float rel = vUv.y / max(ridge, 1e-3);
        vec3 col = mix(uFog, uColor, smoothstep(0.0, 0.9, rel) * (1.0 - uHaze * 0.5));
        ${opts.snow ? 'col = mix(col, uSnow, smoothstep(0.78, 0.86, rel + fbm(vec3(a * 6.0, vUv.y * 30.0, s), 3) * 0.08) * step(0.55, n));' : ''}
        ${opts.ink ? 'col = mix(col, uColor * 0.7, smoothstep(0.94, 1.0, rel) * 0.7); col *= 0.92 + 0.08 * snoise(vec3(a * 40.0, vUv.y * 90.0, s));' : ''}
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** Elementos con silueta pintada que siguen a la cámara para no acercarse nunca. */
export function followCamera(obj: THREE.Object3D, camera: THREE.Camera) {
  obj.position.x = camera.position.x;
  obj.position.z = camera.position.z;
}
