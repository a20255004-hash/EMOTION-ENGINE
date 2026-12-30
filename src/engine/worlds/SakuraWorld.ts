import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { merge, ridgeMaterial, roughen, tint } from './orient';

const TREES = 70;
const PUFFS = 14;

/** Relieve de colinas suaves compartido por el suelo (GLSL) y la colocación de árboles (JS). */
function hill(x: number, z: number) {
  return Math.sin(x * 0.035) * 2.2 + Math.cos(z * 0.028 + 1) * 2.6 + Math.sin((x + z) * 0.06) * 0.8 - 1.5;
}
const HILL_GLSL = /* glsl */ `float hill(vec2 p){ return sin(p.x * 0.035) * 2.2 + cos(p.y * 0.028 + 1.0) * 2.6 + sin((p.x + p.y) * 0.06) * 0.8 - 1.5; }`;

/**
 * Cerezos en flor (桜): colinas de hierba con caminos, cerezos con copas
 * rosadas que respiran con el viento, un torii bermellón, una montaña
 * nevada en el horizonte y una lluvia constante de pétalos. Al tocar, un
 * soplo de viento arranca una ráfaga de pétalos desde ese punto.
 */
export class SakuraWorld implements World {
  readonly id = 'sakura' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.4;

  private sky = new SkyDome({ stars: 0, sunSize: 0.035, clouds: 0.55, sunIntensity: 2, halo: 0.8 });
  private ground: THREE.Mesh;
  private groundMat: THREE.ShaderMaterial;
  private trunks: THREE.Mesh;
  private trunkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private canopy: THREE.InstancedMesh;
  private canopyMat: THREE.ShaderMaterial;
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 3.3, snow: true });
  private petals: Particles;
  private gust = new THREE.Vector4(0, 0, -100, 0);
  private hemi = new THREE.HemisphereLight('#ffffff', '#557744', 0.7);
  private sun = new THREE.DirectionalLight('#ffffff', 1.3);
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 4, 0),
      distance: 30,
      height: 3,
      minY: 2,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.03) * 6, hill(0, 0) + 4.5, 70 - ((t * 1.0) % 140));
        out.pos.y = hill(out.pos.x, out.pos.z) + 3.4;
        out.look.set(Math.sin(t * 0.03 + 0.6) * 8, 4, out.pos.z - 24);
      },
    };

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
        uPetal: { value: new THREE.Color() },
        uPath: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uLight: { value: 1 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.006 },
      },
      vertexShader: /* glsl */ `
        ${HILL_GLSL}
        varying vec3 vWorld; varying vec3 vN;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y = hill(wp.xz);
          float e = 0.5;
          vN = normalize(vec3(hill(wp.xz - vec2(e, 0.0)) - hill(wp.xz + vec2(e, 0.0)), 2.0 * e, hill(wp.xz - vec2(0.0, e)) - hill(wp.xz + vec2(0.0, e))));
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uPetal; uniform vec3 uPath; uniform vec3 uLightDir; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld; varying vec3 vN;
        ${NOISE_GLSL}
        void main(){
          vec2 p = vWorld.xz;
          float n = fbm(vec3(p * 0.08, 0.0), 4) * 0.5 + 0.5;
          float wave = snoise(vec3(p * 0.05 - uTime * 0.12, uTime * 0.05)) * 0.5 + 0.5;
          vec3 col = mix(uA, uB, n * 0.7 + wave * 0.3);
          // Alfombra de pétalos caídos y un camino de tierra clara.
          float fallen = smoothstep(0.62, 0.8, snoise(vec3(p * 0.9, 3.0)) * 0.5 + 0.5 + snoise(vec3(p * 0.04, 1.0)) * 0.25);
          col = mix(col, uPetal, fallen * 0.6);
          float path = smoothstep(2.4, 1.4, abs(p.x - sin(p.y * 0.04) * 6.0));
          col = mix(col, uPath, path * 0.85);
          float diff = max(dot(normalize(vN), uLightDir), 0.0);
          col *= 0.55 + diff * 0.55 * uLight;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const gGeo = new THREE.PlaneGeometry(900, 900, 300, 300);
    gGeo.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(gGeo, this.groundMat);
    this.ground.frustumCulled = false;

    // Troncos y torii en una malla; copas como racimos instanciados.
    const rnd = seeded(31);
    const parts: THREE.BufferGeometry[] = [];
    const puffs: THREE.Matrix4[] = [];
    const puffSeeds: number[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < TREES; i++) {
      let x = 0;
      let z = 0;
      do {
        x = (rnd() - 0.5) * 170;
        z = (rnd() - 0.5) * 170;
      } while (Math.abs(x - Math.sin(z * 0.04) * 6) < 6 || Math.hypot(x, z) < 30);
      const y = hill(x, z);
      const s = 0.8 + rnd() * 0.6;
      const trunk = new THREE.CylinderGeometry(0.28 * s, 0.6 * s, 5 * s, 8);
      trunk.rotateZ((rnd() - 0.5) * 0.3);
      trunk.translate(x, y + 2.4 * s, z);
      parts.push(tint(trunk, '#4b3226', 0.3));
      for (let b = 0; b < 3; b++) {
        const br = new THREE.CylinderGeometry(0.1 * s, 0.2 * s, 3.4 * s, 6);
        br.translate(0, 1.7 * s, 0);
        br.rotateZ(0.7 + rnd() * 0.4);
        br.rotateY(rnd() * Math.PI * 2);
        br.translate(x, y + 4 * s, z);
        parts.push(tint(br, '#4b3226'));
      }
      for (let k = 0; k < PUFFS; k++) {
        const a = rnd() * Math.PI * 2;
        const r = rnd() * 3.4 * s;
        const pos = new THREE.Vector3(x + Math.cos(a) * r, y + (5.2 + rnd() * 2.8) * s, z + Math.sin(a) * r);
        const size = (1.5 + rnd() * 1.3) * s;
        puffs.push(m.clone().compose(pos, q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd())), new THREE.Vector3(size, size * 0.8, size)));
        puffSeeds.push(rnd());
      }
    }
    // Torii en la colina central.
    const ty = hill(0, -6);
    const ver = '#d2402d';
    const add = (g: THREE.BufferGeometry, color = ver) => {
      g.translate(0, ty, -6);
      parts.push(tint(g, color, 0.15));
    };
    for (const dx of [-3.3, 3.3]) {
      const pillar = new THREE.CylinderGeometry(0.32, 0.36, 7, 12);
      pillar.translate(dx, 3.5, 0);
      add(pillar);
      const foot = new THREE.CylinderGeometry(0.45, 0.45, 0.6, 12);
      foot.translate(dx, 0.3, 0);
      add(foot, '#2a2a2a');
    }
    const nuki = new THREE.BoxGeometry(8.4, 0.45, 0.4);
    nuki.translate(0, 5.6, 0);
    add(nuki);
    const kasagi = new THREE.BoxGeometry(10.2, 0.5, 0.8);
    kasagi.translate(0, 7.15, 0);
    add(kasagi);
    const top = new THREE.BoxGeometry(10.8, 0.35, 1);
    top.translate(0, 7.55, 0);
    add(top, '#2a2a2a');
    this.trunks = new THREE.Mesh(merge(parts), this.trunkMat);

    this.canopyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWind: { value: 0.5 },
        uGust: { value: this.gust },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uLightColor: { value: new THREE.Color() },
        uLight: { value: 1 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.006 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uWind; uniform vec4 uGust; attribute float aSeed;
        varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vLocal;
        ${NOISE_GLSL}
        void main(){
          vec3 p = position;
          vec4 center = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float breathe = 1.0 + snoise(vec3(center.xz * 0.1, uTime * 0.4 + aSeed * 5.0)) * 0.05 * uWind;
          p *= breathe;
          vec4 wp = instanceMatrix * vec4(p, 1.0);
          float age = uTime - uGust.z;
          float g = (age > 0.0 && age < 5.0) ? exp(-length(center.xz - uGust.xy) * 0.08) * sin(age * 4.0) * exp(-age) * uGust.w : 0.0;
          wp.x += (sin(uTime * 0.8 + aSeed * 6.0) * 0.25 * uWind + g * 1.2) * (position.y + 1.0);
          vN = normalize(mat3(instanceMatrix) * normal);
          vWorld = wp.xyz; vSeed = aSeed; vLocal = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vLocal;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          float blossom = snoise(vLocal * 4.0 + vSeed * 9.0) * 0.5 + 0.5;
          vec3 col = mix(uA, uB, blossom * 0.7 + vSeed * 0.3);
          float diff = max(dot(N, uLightDir), 0.0);
          // Translucidez: la luz atraviesa los pétalos por detrás.
          vec3 V = normalize(cameraPosition - vWorld);
          float back = pow(max(dot(-V, uLightDir), 0.0), 3.0) * 0.4;
          col = col * (0.6 + diff * 0.5 * uLight) + uLightColor * back * uLight;
          col *= 0.86 + 0.14 * smoothstep(-1.0, 1.0, vLocal.y);
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const puffGeo = roughen(new THREE.IcosahedronGeometry(1, 3), 0.12, 3.5, 5);
    puffGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(puffSeeds), 1));
    this.canopy = new THREE.InstancedMesh(puffGeo, this.canopyMat, puffs.length);
    puffs.forEach((mm, i) => this.canopy.setMatrixAt(i, mm));
    this.canopy.frustumCulled = false;

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 220, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 100;
    this.ridge.frustumCulled = false;

    this.petals = new Particles({
      max: 7000,
      baseSize: 1.5,
      additive: false,
      shape: 'petal',
      uniforms: { uGust: { value: this.gust }, uWind: { value: 0.5 } },
      header: /* glsl */ `uniform vec4 uGust; uniform float uWind;`,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 100, Math.random() * 24, (Math.random() - 0.5) * 100);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.y = mod(p.y - t * (0.7 + aRand.y * 0.7), 24.0) + uCenter.y - 8.0;
        q.x += sin(t * 0.6 + aRand.x * 6.28) * 2.0 + t * (0.6 + uWind * 1.5);
        q.z += cos(t * 0.5 + aRand.z * 6.28) * 1.5;
        q.xz = mod(q.xz - uCenter.xz + 50.0, 100.0) - 50.0 + uCenter.xz;
        float age = uTime - uGust.z;
        if (age > 0.0 && age < 6.0) {
          vec2 dir = q.xz - uGust.xy;
          float d = length(dir);
          float push = exp(-d * 0.12) * (1.0 - age / 6.0) * uGust.w;
          q.xz += normalize(dir + 1e-3) * push * age * 5.0;
          q.y += push * age * 2.5;
        }
        p = q;
      `,
    });

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.005);
    this.scene.add(this.sky.mesh, this.ridge, this.ground, this.trunks, this.canopy, this.petals.points, this.hemi, this.sun);
  }

  interact(point: THREE.Vector3, time: number) {
    this.gust.set(point.x, point.z, time, 1);
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.25);
    this.horizon.copy(c.bg).lerp(c.light, 0.35).lerp(c.primary, 0.08);
    const fog = (0.0015 + p.fogDensity * 0.006) / p.depth;
    const wind = 0.2 + p.turbulence * 0.6 + p.waveAmplitude * 0.2;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, new THREE.Color('#ffffff'));
    const g = this.groundMat.uniforms;
    g.uTime.value = time;
    (g.uA.value as THREE.Color).set('#6f9a4a').lerp(c.secondary, 0.25);
    (g.uB.value as THREE.Color).set('#a9c96a').lerp(c.light, 0.15);
    (g.uPetal.value as THREE.Color).copy(c.primary).lerp(new THREE.Color('#ffffff'), 0.35);
    (g.uPath.value as THREE.Color).set('#d9c7a5');
    (g.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    g.uLight.value = p.lightIntensity;
    setColor(g.uFog, this.horizon);
    g.uFogDensity.value = fog;

    const u = this.canopyMat.uniforms;
    u.uTime.value = time;
    u.uWind.value = wind;
    setColor(u.uA, c.primary);
    (u.uB.value as THREE.Color).copy(c.primary).lerp(c.accent, 0.5).lerp(new THREE.Color('#ffffff'), 0.25);
    (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    setColor(u.uLightColor, c.light);
    u.uLight.value = p.lightIntensity;
    setColor(u.uFog, this.horizon);
    u.uFogDensity.value = fog;
    this.canopy.count = Math.round(this.canopy.instanceMatrix.count * (0.55 + p.complexity * 0.45));

    this.hemi.color.copy(c.bg).lerp(c.light, 0.5);
    this.hemi.intensity = 0.55 + p.ambientIntensity * 0.8;
    this.sun.color.copy(c.light);
    this.sun.intensity = p.lightIntensity * 1.5;
    this.sun.position.copy(c.lightDir).multiplyScalar(60);
    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.8;

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.45));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.34 + p.waveAmplitude * 0.1;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.petals.material.uniforms.uWind.value = wind;
    this.petals.update(time, { ...p, particleColor: p.particleColor, accentColor: p.primaryColor }, fog * 0.6, this.horizon, camera.position);
  }

  dispose() {
    this.sky.dispose();
    this.ground.geometry.dispose();
    this.groundMat.dispose();
    this.trunks.geometry.dispose();
    this.trunkMat.dispose();
    this.canopy.geometry.dispose();
    this.canopyMat.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
    this.petals.dispose();
  }
}
