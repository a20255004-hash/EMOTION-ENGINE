import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { roughen } from './orient';

const ROCKS = 700;
const PLANET_R = 60;
const RING_IN = 80;
const RING_OUT = 150;
const PLANET_POS = new THREE.Vector3(0, 20, -280);

interface Comet {
  from: THREE.Vector3;
  dir: THREE.Vector3;
  born: number;
}

/**
 * Gigante anillado: un planeta de bandas que se arremolinan con una gran
 * tormenta, anillos de hielo y polvo que proyectan su sombra, lunas en órbita
 * y un cinturón de asteroides que atraviesa la cámara. Al tocar, una
 * estrella fugaz cruza el cielo.
 */
export class PlanetWorld implements World {
  readonly id = 'planet' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;

  private sky = new SkyDome({ stars: 1.6, sunSize: 0.02, clouds: 0, sunIntensity: 3, halo: 0.6 });
  private planet: THREE.Mesh;
  private planetMat: THREE.ShaderMaterial;
  private atmo: THREE.Mesh;
  private atmoMat: THREE.ShaderMaterial;
  private ring: THREE.Mesh;
  private ringMat: THREE.ShaderMaterial;
  private moons: THREE.Mesh[] = [];
  private moonMat = new THREE.MeshStandardMaterial({ color: '#cfc9c0', roughness: 0.95 });
  private rocks: THREE.InstancedMesh;
  private rockMat = new THREE.MeshStandardMaterial({ color: '#8a8278', roughness: 0.9, flatShading: true });
  private rockData: { a: number; r: number; y: number; s: number; spin: THREE.Vector3; speed: number }[] = [];
  private comets: Comet[] = [];
  private cometMesh: THREE.InstancedMesh;
  private cometMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private dust: Particles;
  private sun = new THREE.DirectionalLight('#ffffff', 2);
  private ambient = new THREE.AmbientLight('#ffffff', 0.25);
  private tmp = new THREE.Object3D();
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 10, -150),
      distance: 80,
      height: 6,
      minY: -200,
      fly: (t, out) => {
        const a = t * 0.02;
        out.pos.set(Math.sin(a) * 70, 14 + Math.sin(t * 0.07) * 6, -100 + Math.cos(a) * 50);
        out.look.copy(PLANET_POS);
      },
    };

    this.planetMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
        uC: { value: new THREE.Color() },
        uStorm: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uTurb: { value: 0.5 },
        uBands: { value: 14 },
        uRingTilt: { value: 0.35 },
      },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vLocal; varying vec3 vWorld;
        void main(){ vN = normalize(mat3(modelMatrix) * normal); vLocal = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uStorm; uniform vec3 uLightDir; uniform float uTurb; uniform float uBands;
        varying vec3 vN; varying vec3 vLocal; varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          vec3 n = normalize(vLocal);
          float lat = n.y;
          float lon = atan(n.z, n.x);
          // Bandas de nubes que fluyen en direcciones alternas, con turbulencia entre ellas.
          float warp = fbm(vec3(lon * 2.0 + uTime * 0.02, lat * 6.0, uTime * 0.03), 4) * uTurb;
          float band = sin((lat + warp * 0.18) * uBands);
          vec3 col = mix(uA, uB, smoothstep(-0.8, 0.8, band));
          col = mix(col, uC, smoothstep(0.55, 1.0, sin((lat + warp * 0.1) * uBands * 2.3)) * 0.5);
          // La Gran Tormenta: un óvalo que gira.
          vec2 sp = vec2(lon - 0.8 - uTime * 0.01, (lat + 0.32) * 3.0);
          float storm = smoothstep(0.35, 0.0, length(vec2(sin(sp.x) * 2.2, sp.y)));
          float swirl = sin(atan(sp.y, sin(sp.x)) * 3.0 + length(sp) * 12.0 - uTime * 0.4) * 0.5 + 0.5;
          col = mix(col, uStorm * (0.8 + swirl * 0.3), storm * 0.9);
          vec3 N = normalize(vN);
          float diff = max(dot(N, uLightDir), 0.0);
          float term = smoothstep(-0.05, 0.25, dot(N, uLightDir));
          col *= 0.06 + term * (0.35 + diff * 0.9);
          vec3 V = normalize(cameraPosition - vWorld);
          col += uC * pow(1.0 - max(dot(N, V), 0.0), 3.0) * term * 0.35;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, 128, 96), this.planetMat);
    this.planet.position.copy(PLANET_POS);

    this.atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: { uColor: { value: new THREE.Color() }, uLightDir: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vWorld; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform vec3 uLightDir; varying vec3 vN; varying vec3 vWorld;
        void main(){ vec3 V = normalize(cameraPosition - vWorld); float rim = pow(1.0 - abs(dot(normalize(vN), V)), 4.0); float lit = smoothstep(-0.3, 0.6, dot(-normalize(vN), uLightDir)); gl_FragColor = vec4(uColor * rim * lit * 1.4, 1.0); }`,
    });
    this.atmo = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R * 1.06, 64, 48), this.atmoMat);
    this.atmo.position.copy(PLANET_POS);

    this.ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uCenter: { value: PLANET_POS.clone() },
        uDensity: { value: 0.8 },
      },
      vertexShader: /* glsl */ `varying vec3 vWorld; varying float vR; void main(){ vR = length(position.xy); vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uLightDir; uniform vec3 uCenter; uniform float uDensity;
        varying vec3 vWorld; varying float vR;
        ${NOISE_GLSL}
        void main(){
          float t = (vR - ${RING_IN.toFixed(1)}) / ${(RING_OUT - RING_IN).toFixed(1)};
          float rings = snoise(vec3(t * 60.0, 0.0, 0.0)) * 0.5 + 0.5;
          rings = mix(rings, snoise(vec3(t * 220.0, 3.0, 0.0)) * 0.5 + 0.5, 0.35);
          float gap = smoothstep(0.02, 0.0, abs(t - 0.62)) + smoothstep(0.01, 0.0, abs(t - 0.3)) * 0.7;
          float a = (0.25 + rings * 0.75) * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.92, t) * (1.0 - gap) * uDensity;
          vec3 col = mix(uA, uB, rings);
          // Sombra del planeta sobre los anillos.
          vec3 toC = vWorld - uCenter;
          float along = dot(toC, uLightDir);
          float perp = length(toC - along * uLightDir);
          float shadow = (along < 0.0 && perp < ${PLANET_R.toFixed(1)}) ? 0.15 : 1.0;
          gl_FragColor = vec4(col * shadow, a);
        }`,
    });
    const ringGeo = new THREE.RingGeometry(RING_IN, RING_OUT, 256, 4);
    this.ring = new THREE.Mesh(ringGeo, this.ringMat);
    this.ring.position.copy(PLANET_POS);
    this.ring.rotation.set(-Math.PI / 2 + 0.35, 0, 0.18);

    for (const [r, size, speed] of [
      [210, 7, 0.02],
      [260, 4.5, 0.013],
      [180, 3, 0.03],
    ]) {
      const moon = new THREE.Mesh(roughen(new THREE.IcosahedronGeometry(size, 4), size * 0.04, 1.5, r), this.moonMat);
      moon.userData = { r, speed, phase: r };
      this.moons.push(moon);
    }

    // Cinturón de asteroides cerca de la cámara.
    const rockGeo = roughen(new THREE.IcosahedronGeometry(1, 1), 0.35, 2.2, 9);
    this.rocks = new THREE.InstancedMesh(rockGeo, this.rockMat, ROCKS);
    this.rocks.frustumCulled = false;
    const rnd = seeded(2077);
    for (let i = 0; i < ROCKS; i++) {
      this.rockData.push({
        a: rnd() * Math.PI * 2,
        r: 60 + rnd() * 80,
        y: (rnd() - 0.5) * 14,
        s: Math.pow(rnd(), 3) * 1.6 + 0.15,
        spin: new THREE.Vector3(rnd(), rnd(), rnd()),
        speed: 0.004 + rnd() * 0.006,
      });
    }

    const trail = new THREE.CylinderGeometry(0.05, 0.6, 30, 6, 1, true);
    trail.translate(0, -15, 0);
    trail.rotateX(Math.PI / 2);
    this.cometMesh = new THREE.InstancedMesh(trail, this.cometMat, 12);
    this.cometMesh.frustumCulled = false;
    this.cometMesh.count = 0;

    this.dust = new Particles({
      max: 4000,
      baseSize: 0.6,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 160, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 160 - 60);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.x += t * 0.8;
        q.x = mod(q.x + 80.0, 160.0) - 80.0;
        p = q;
      `,
    });

    this.scene.add(this.sky.mesh, this.planet, this.atmo, this.ring, ...this.moons, this.rocks, this.cometMesh, this.dust.points, this.sun, this.ambient);
  }

  interact(point: THREE.Vector3, time: number) {
    const dir = new THREE.Vector3(Math.random() - 0.5, -0.25 - Math.random() * 0.3, Math.random() - 0.5).normalize();
    const from = point.clone().addScaledVector(dir, -60);
    from.y = Math.max(from.y, 30);
    this.comets.push({ from, dir, born: time });
    if (this.comets.length > 12) this.comets.shift();
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).multiplyScalar(0.55);
    this.horizon.copy(c.bg).lerp(c.secondary, 0.3);

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, this.horizon);
    const u = this.planetMat.uniforms;
    u.uTime.value = time;
    setColor(u.uA, c.primary);
    (u.uB.value as THREE.Color).copy(c.primary).lerp(c.light, 0.55);
    setColor(u.uC, c.accent);
    (u.uStorm.value as THREE.Color).copy(c.accent).lerp(c.primary, 0.3).multiplyScalar(0.9);
    (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    u.uTurb.value = 0.3 + p.turbulence;
    u.uBands.value = 8 + p.complexity * 18;
    this.planet.rotation.y = time * 0.01;
    this.planet.scale.setScalar(0.8 + p.scale * 0.2);
    this.atmo.scale.copy(this.planet.scale);
    setColor(this.atmoMat.uniforms.uColor, c.accent);
    (this.atmoMat.uniforms.uLightDir.value as THREE.Vector3).copy(c.lightDir).negate();

    const r = this.ringMat.uniforms;
    (r.uA.value as THREE.Color).copy(c.light).lerp(c.primary, 0.3);
    (r.uB.value as THREE.Color).copy(c.particle).lerp(c.light, 0.4);
    (r.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    r.uDensity.value = 0.5 + p.intensity * 0.3;
    this.ring.scale.copy(this.planet.scale);

    for (const m of this.moons) {
      const { r: mr, speed, phase } = m.userData as { r: number; speed: number; phase: number };
      const a = time * speed + phase;
      m.position.set(PLANET_POS.x + Math.cos(a) * mr, PLANET_POS.y + Math.sin(a) * mr * 0.25, PLANET_POS.z + Math.sin(a) * mr);
      m.rotation.y = time * 0.05;
    }

    const visible = Math.round(120 + p.particleDensity * (ROCKS - 120));
    this.rocks.count = visible;
    for (let i = 0; i < visible; i++) {
      const d = this.rockData[i];
      const a = d.a + time * d.speed * p.particleSpeed;
      this.tmp.position.set(PLANET_POS.x + Math.cos(a) * d.r, PLANET_POS.y + d.y + Math.sin(a * 3) * 1.5, PLANET_POS.z + 140 + Math.sin(a) * d.r * 0.5);
      this.tmp.rotation.set(d.spin.x * time * 0.3, d.spin.y * time * 0.2, d.spin.z);
      this.tmp.scale.setScalar(d.s);
      this.tmp.updateMatrix();
      this.rocks.setMatrixAt(i, this.tmp.matrix);
    }
    this.rocks.instanceMatrix.needsUpdate = true;
    this.rockMat.color.copy(c.secondary).lerp(c.light, 0.35);

    this.comets = this.comets.filter((k) => time - k.born < 3);
    this.cometMesh.count = this.comets.length;
    this.comets.forEach((k, i) => {
      const age = time - k.born;
      this.tmp.position.copy(k.from).addScaledVector(k.dir, age * 60);
      this.tmp.lookAt(this.tmp.position.clone().add(k.dir));
      this.tmp.scale.setScalar(1 - age / 3);
      this.tmp.updateMatrix();
      this.cometMesh.setMatrixAt(i, this.tmp.matrix);
    });
    this.cometMesh.instanceMatrix.needsUpdate = true;
    this.cometMat.color.copy(c.light).multiplyScalar(2);

    this.sun.color.copy(c.light);
    this.sun.intensity = p.lightIntensity * 2.2;
    this.sun.position.copy(c.lightDir).multiplyScalar(300);
    this.ambient.intensity = 0.15 + p.ambientIntensity * 0.4;
    this.dust.update(time, p, 0, this.horizon);
  }

  dispose() {
    this.sky.dispose();
    this.planet.geometry.dispose();
    this.planetMat.dispose();
    this.atmo.geometry.dispose();
    this.atmoMat.dispose();
    this.ring.geometry.dispose();
    this.ringMat.dispose();
    this.moons.forEach((m) => m.geometry.dispose());
    this.moonMat.dispose();
    this.rocks.geometry.dispose();
    this.rockMat.dispose();
    this.cometMesh.geometry.dispose();
    this.cometMat.dispose();
    this.dust.dispose();
  }
}
