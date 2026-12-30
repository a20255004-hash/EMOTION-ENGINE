import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';

const STALKS = 520;
const LEAVES_PER = 26;
const RADIUS = 95;

/** Viento compartido por tallos y hojas: balanceo, ráfagas y el soplo de un toque. */
const SWAY_GLSL = /* glsl */ `
  uniform float uTime; uniform float uWind; uniform vec4 uGust;
  vec2 sway(vec3 base, float h, float phase){
    float t = uTime;
    vec2 dir = normalize(vec2(1.0, 0.35));
    float s = sin(t * 0.9 + phase) * 0.6 + snoise(vec3(base.xz * 0.02, t * 0.18)) * 1.2;
    float age = t - uGust.z;
    float g = 0.0;
    if (age > 0.0 && age < 6.0) {
      float d = length(base.xz - uGust.xy);
      g = exp(-d * 0.06) * sin(age * 3.0) * exp(-age * 0.7) * uGust.w * 3.0;
    }
    float k = h * h;
    return dir * (s * uWind + g) * k;
  }
`;

/**
 * Bosque de bambú (竹林): cientos de cañas altas que se mecen con el viento,
 * copas de hojas finas, haces de luz que atraviesan la niebla y un sendero
 * de piedra. Al tocar, una ráfaga recorre el bosque desde ese punto.
 */
export class BambooWorld implements World {
  readonly id = 'bamboo' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.35;

  private sky = new SkyDome({ stars: 0, sunSize: 0.035, clouds: 0.3, sunIntensity: 2, halo: 1 });
  private stalks: THREE.InstancedMesh;
  private stalkMat: THREE.ShaderMaterial;
  private leaves: THREE.InstancedMesh;
  private leafMat: THREE.ShaderMaterial;
  private ground: THREE.Mesh;
  private groundMat: THREE.ShaderMaterial;
  private rays = new THREE.Group();
  private rayMat: THREE.ShaderMaterial;
  private motes: Particles;
  private gust = new THREE.Vector4(0, 0, -100, 0);
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 7, 0),
      distance: 16,
      height: -3,
      minY: 1.6,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.04) * 3, 2.4 + Math.sin(t * 0.2) * 0.2, 60 - ((t * 1.1) % 120));
        out.look.set(Math.sin(t * 0.04 + 0.5) * 4, 5, out.pos.z - 20);
      },
    };

    const common = {
      uTime: { value: 0 },
      uWind: { value: 1 },
      uGust: { value: this.gust },
      uLightDir: { value: new THREE.Vector3() },
      uLightColor: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uFogDensity: { value: 0.01 },
      uLight: { value: 1 },
    };

    // Caña: cilindro unitario (0..1 de alto) escalado por instancia; nudos y balanceo en el shader.
    const stalkGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 24, true);
    stalkGeo.translate(0, 0.5, 0);
    this.stalkMat = new THREE.ShaderMaterial({
      uniforms: { ...common, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uNode: { value: 1.6 } },
      vertexShader: /* glsl */ `
        ${NOISE_GLSL}
        ${SWAY_GLSL}
        varying vec3 vWorld; varying vec3 vN; varying float vY; varying float vHeight; varying float vSeed;
        void main(){
          vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          float height = length(instanceMatrix[1].xyz);
          vSeed = fract(base.x * 0.137 + base.z * 0.71);
          wp.xz += sway(base.xyz, position.y, vSeed * 6.28);
          vY = position.y; vHeight = height;
          vN = normalize(mat3(instanceMatrix) * normal);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform float uNode; uniform vec3 uLightDir; uniform vec3 uLightColor; uniform vec3 uFog; uniform float uFogDensity; uniform float uLight;
        varying vec3 vWorld; varying vec3 vN; varying float vY; varying float vHeight; varying float vSeed;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          float y = vY * vHeight;
          float seg = fract(y / uNode + vSeed);
          float node = smoothstep(0.03, 0.0, abs(seg - 0.5) - 0.47);
          float streak = snoise(vec3(atan(N.z, N.x) * 3.0, y * 0.4, vSeed * 10.0)) * 0.5 + 0.5;
          vec3 col = mix(uA, uB, clamp(vY * 1.2 + vSeed * 0.3 - 0.2, 0.0, 1.0));
          col *= 0.85 + streak * 0.2;
          col = mix(col, col * 0.62, node);
          float diff = max(dot(N, uLightDir), 0.0) * 0.7 + 0.35;
          vec3 V = normalize(cameraPosition - vWorld);
          float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          col = col * diff * (0.55 + 0.45 * uLight) + uLightColor * rim * 0.25 * uLight;
          col *= mix(0.55, 1.0, smoothstep(0.0, 4.0, y));
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.stalks = new THREE.InstancedMesh(stalkGeo, this.stalkMat, STALKS);
    this.stalks.frustumCulled = false;

    // Hojas: lámina alargada con silueta en el shader, agrupadas en la parte alta de cada caña.
    const leafGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    leafGeo.translate(0.5, 0, 0);
    const leafBase = new Float32Array(STALKS * LEAVES_PER * 4);
    this.leafMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...common, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `
        ${NOISE_GLSL}
        ${SWAY_GLSL}
        attribute vec4 aBase;
        varying vec2 vUv; varying vec3 vWorld; varying float vShade;
        void main(){
          vUv = uv;
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          float flutter = sin(uTime * 3.0 + aBase.w * 30.0 + position.x * 2.0) * 0.08 * position.x;
          wp.y += flutter;
          wp.xz += sway(aBase.xyz, clamp(aBase.w, 0.0, 1.0), fract(aBase.x * 0.137 + aBase.z * 0.71) * 6.28);
          vShade = aBase.w;
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uLightColor; uniform vec3 uFog; uniform float uFogDensity; uniform float uLight;
        varying vec2 vUv; varying vec3 vWorld; varying float vShade;
        void main(){
          float w = sin(vUv.x * 3.14159) * (1.0 - vUv.x * 0.6) * 0.5;
          if (abs(vUv.y - 0.5) > w) discard;
          vec3 col = mix(uA, uB, vShade) * (0.5 + 0.5 * uLight);
          col += uLightColor * 0.12 * vShade * uLight;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.leaves = new THREE.InstancedMesh(leafGeo, this.leafMat, STALKS * LEAVES_PER);
    this.leaves.frustumCulled = false;

    const rnd = seeded(2024);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    for (let i = 0; i < STALKS; i++) {
      // Distribución en matas, dejando libre el sendero que cruza el bosque (x ≈ 0).
      let x = 0;
      let z = 0;
      do {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * RADIUS;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      } while (Math.abs(x + Math.sin(z * 0.05) * 3) < 3.2);
      const h = 14 + rnd() * 14;
      const rad = 0.12 + rnd() * 0.12;
      pos.set(x, 0, z);
      e.set((rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.06);
      q.setFromEuler(e);
      s.set(rad, h, rad);
      m.compose(pos, q, s);
      this.stalks.setMatrixAt(i, m);
      for (let k = 0; k < LEAVES_PER; k++) {
        const t = 0.45 + rnd() * 0.55;
        const len = 0.9 + rnd() * 1.1;
        pos.set(x, h * t, z);
        e.set((rnd() - 0.5) * 0.8, rnd() * Math.PI * 2, -0.35 - rnd() * 0.6);
        q.setFromEuler(e);
        s.set(len, 0.22 * len, 1);
        m.compose(pos, q, s);
        const idx = i * LEAVES_PER + k;
        this.leaves.setMatrixAt(idx, m);
        leafBase.set([x, 0, z, t], idx * 4);
      }
    }
    this.leaves.geometry.setAttribute('aBase', new THREE.InstancedBufferAttribute(leafBase, 4));

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: { ...common, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uPath: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uPath; uniform vec3 uFog; uniform float uFogDensity; uniform float uLight; uniform float uTime;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          vec2 p = vWorld.xz;
          float n = fbm(vec3(p * 0.15, 0.0), 4) * 0.5 + 0.5;
          vec3 col = mix(uA, uB, n);
          float path = smoothstep(2.6, 1.6, abs(p.x + sin(p.y * 0.05) * 3.0));
          vec2 cell = vec2(p.x + sin(p.y * 0.05) * 3.0, p.y) * vec2(1.1, 0.9);
          float stones = smoothstep(0.42, 0.3, length(fract(cell) - 0.5)) * path;
          col = mix(col, uPath * 0.8, path * 0.6);
          col = mix(col, uPath * 1.05, stones);
          float dapple = smoothstep(0.2, 0.8, snoise(vec3(p * 0.12, uTime * 0.05)));
          col *= (0.55 + dapple * 0.5) * (0.55 + 0.45 * uLight);
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const groundGeo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(groundGeo, this.groundMat);

    // Haces de luz: láminas aditivas inclinadas con polvo en suspensión.
    this.rayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uStrength: { value: 0.5 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
        void main(){
          float edge = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
          float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
          float flick = 0.75 + 0.25 * sin(uTime * 0.5 + vUv.x * 9.0);
          float a = edge * fade * flick * uStrength * 0.09;
          gl_FragColor = vec4(uColor * a, a);
        }`,
    });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(3 + rnd() * 4, 46);
      const ray = new THREE.Mesh(g, this.rayMat);
      ray.position.set((rnd() - 0.5) * 60, 18, (rnd() - 0.5) * 60);
      ray.rotation.set(0, rnd() * Math.PI, 0.45);
      ray.frustumCulled = false;
      this.rays.add(ray);
    }

    this.motes = new Particles({
      max: 2600,
      baseSize: 0.7,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 70, Math.random() * 20, (Math.random() - 0.5) * 70);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.x += snoise(vec3(p.xz * 0.04, t * 0.06 + aRand.x)) * 4.0;
        q.y += sin(t * 0.3 + aRand.y * 6.28) * 1.5;
        q.z += snoise(vec3(p.zx * 0.04, t * 0.06 + aRand.z)) * 4.0;
        q.xz = mod(q.xz - uCenter.xz + 35.0, 70.0) - 35.0 + uCenter.xz;
        p = q;
      `,
    });

    this.scene.add(this.sky.mesh, this.ground, this.stalks, this.leaves, this.rays, this.motes.points);
  }

  interact(point: THREE.Vector3, time: number) {
    this.gust.set(point.x, point.z, time, 1);
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.light, 0.2);
    this.horizon.copy(c.bg).lerp(c.primary, 0.18);
    const fog = (0.004 + p.fogDensity * 0.014) / p.depth;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity);
    for (const mat of [this.stalkMat, this.leafMat, this.groundMat]) {
      const u = mat.uniforms;
      u.uTime.value = time;
      u.uWind.value = 0.15 + p.turbulence * 0.5 + p.waveAmplitude * 0.15;
      (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
      setColor(u.uLightColor, c.light);
      setColor(u.uFog, this.horizon);
      u.uFogDensity.value = fog;
      u.uLight.value = p.lightIntensity;
    }
    const su = this.stalkMat.uniforms;
    (su.uA.value as THREE.Color).copy(c.primary).lerp(c.secondary, 0.35);
    (su.uB.value as THREE.Color).copy(c.primary).lerp(c.light, 0.2);
    su.uNode.value = 2.2 - p.complexity;
    const lu = this.leafMat.uniforms;
    (lu.uA.value as THREE.Color).copy(c.primary).lerp(c.secondary, 0.4);
    (lu.uB.value as THREE.Color).copy(c.primary).lerp(c.accent, 0.35);
    const gu = this.groundMat.uniforms;
    (gu.uA.value as THREE.Color).copy(c.secondary).lerp(c.primary, 0.25).multiplyScalar(0.8);
    (gu.uB.value as THREE.Color).copy(c.secondary).lerp(c.accent, 0.25);
    (gu.uPath.value as THREE.Color).set('#c9c1ad').lerp(c.light, 0.2);
    this.stalks.count = Math.round(STALKS * (0.45 + p.complexity * 0.55));
    this.leaves.count = this.stalks.count * LEAVES_PER;

    this.rayMat.uniforms.uTime.value = time;
    setColor(this.rayMat.uniforms.uColor, c.light);
    this.rayMat.uniforms.uStrength.value = p.lightIntensity * (0.4 + p.fogDensity) * (0.5 + p.intensity * 0.5);
    this.rays.visible = p.lightIntensity > 0.05;

    this.motes.update(time, p, fog * 0.6, this.horizon, camera.position);
  }

  dispose() {
    this.sky.dispose();
    this.stalks.geometry.dispose();
    this.stalkMat.dispose();
    this.leaves.geometry.dispose();
    this.leafMat.dispose();
    this.ground.geometry.dispose();
    this.groundMat.dispose();
    this.rays.children.forEach((r) => (r as THREE.Mesh).geometry.dispose());
    this.rayMat.dispose();
    this.motes.dispose();
  }
}
