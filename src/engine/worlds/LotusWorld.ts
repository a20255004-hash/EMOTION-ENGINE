import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { RIPPLE_GLSL, Ripples, merge, ridgeMaterial, roughen, tint } from './orient';

const KOI = 26;
const PADS = 140;
const FLOWERS = 34;
const POND = 70;

interface Koi {
  angle: number;
  radius: number;
  speed: number;
  depth: number;
  phase: number;
  x: number;
  z: number;
  heading: number;
}

/** Flor de loto: coronas de pétalos curvos alrededor de un receptáculo dorado. */
function lotusGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rings: [number, number, number, number][] = [
    // pétalos, largo, apertura (rad), altura
    [10, 1.25, 1.05, 0.05],
    [8, 1.05, 0.7, 0.1],
    [6, 0.85, 0.38, 0.16],
  ];
  rings.forEach(([n, len, open, y], ri) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.SphereGeometry(0.5, 10, 8, 0, Math.PI, 0, Math.PI);
      g.scale(0.42, 1, 0.2);
      g.translate(0, 0.5, 0);
      g.scale(len, len, len);
      g.rotateX(open);
      g.rotateY((i / n) * Math.PI * 2 + ri * 0.4);
      g.translate(0, y, 0);
      const tip = new THREE.Color('#f07aa8');
      const base = new THREE.Color('#fff3f6');
      parts.push(tint(g, base.lerp(tip, 0.25 + ri * 0.25), 0.55));
    }
  });
  const pod = new THREE.CylinderGeometry(0.28, 0.2, 0.25, 12);
  pod.translate(0, 0.3, 0);
  parts.push(tint(pod, '#f2c443'));
  return merge(parts);
}

/** Koi: cuerpo fusiforme con aleta caudal; el shader ondula el cuerpo al nadar. */
function koiGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.5, 16, 10);
  body.scale(0.42, 0.28, 1.6);
  const tail = new THREE.ConeGeometry(0.3, 0.8, 8);
  tail.rotateX(-Math.PI / 2);
  tail.scale(1.2, 0.25, 1);
  tail.translate(0, 0, -1.15);
  const geo = merge([tint(body, '#ffffff'), tint(tail, '#ffffff')]);
  return geo;
}

/**
 * Estanque de lotos (荷塘) al amanecer: agua quieta que refleja el cielo,
 * hojas de nenúfar, flores de loto, carpas koi que nadan bajo la superficie,
 * un pabellón en la otra orilla y polen que flota. Al tocar el agua se abren
 * ondas y las koi acuden al lugar.
 */
export class LotusWorld implements World {
  readonly id = 'lotus' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.5;

  private sky = new SkyDome({ stars: 0.2, sunSize: 0.04, clouds: 0.35, sunIntensity: 2.2, halo: 0.8 });
  private water: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  private bed: THREE.Mesh;
  private bedMat = new THREE.MeshBasicMaterial({ color: '#2a3f2e' });
  private koi: THREE.InstancedMesh;
  private koiMat: THREE.ShaderMaterial;
  private koiData: Koi[] = [];
  private pads: THREE.InstancedMesh;
  private padMat = new THREE.MeshStandardMaterial({ color: '#4f8a3c', roughness: 0.6, side: THREE.DoubleSide });
  private padSeeds: { x: number; z: number; s: number; r: number; ph: number }[] = [];
  private flowers: THREE.InstancedMesh;
  private flowerMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: '#ff9ec4', emissiveIntensity: 0.15 });
  private shore: THREE.Mesh;
  private shoreMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 4.1, ink: true });
  private pollen: Particles;
  private hemi = new THREE.HemisphereLight('#ffffff', '#335533', 0.7);
  private sun = new THREE.DirectionalLight('#ffffff', 1.3);
  private ripples = new Ripples();
  private tmp = new THREE.Object3D();
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 0.5, 0),
      distance: 26,
      height: 7,
      minY: 1.2,
      fly: (t, out) => {
        const a = t * 0.02;
        out.pos.set(Math.sin(a) * 34, 3 + Math.sin(t * 0.1) * 0.6, Math.cos(a) * 34);
        out.look.set(Math.sin(a + 0.9) * 10, 0.5, Math.cos(a + 0.9) * 10);
      },
    };

    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uRipples: this.ripples.uniform,
        uSky: { value: new THREE.Color() },
        uTop: { value: new THREE.Color() },
        uDeep: { value: new THREE.Color() },
        uLightColor: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uLight: { value: 1 },
        uChop: { value: 0.3 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.005 },
      },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uSky; uniform vec3 uTop; uniform vec3 uDeep; uniform vec3 uLightColor; uniform vec3 uLightDir; uniform float uLight; uniform float uChop;
        uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        ${RIPPLE_GLSL}
        float H(vec2 p){
          float h = snoise(vec3(p * 0.18, uTime * 0.15)) * 0.06 * uChop + snoise(vec3(p * 0.7, uTime * 0.4)) * 0.02 * uChop;
          return h + rippleField(p, uTime, 4.5, 2.2, 7.0) * 0.12;
        }
        void main(){
          vec2 p = vWorld.xz;
          float e = 0.08;
          float h = H(p);
          vec3 N = normalize(vec3(h - H(p + vec2(e, 0.0)), e * 0.8, h - H(p + vec2(0.0, e))));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = 0.12 + 0.88 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
          vec3 R = reflect(-V, N);
          vec3 refl = mix(uSky, uTop, pow(clamp(R.y, 0.0, 1.0), 0.7));
          float spec = pow(max(dot(R, uLightDir), 0.0), 220.0) * 2.0 * uLight;
          vec3 col = mix(uDeep, refl, fres) + uLightColor * spec;
          float alpha = mix(0.62, 0.96, fres);
          float d = length(cameraPosition - vWorld);
          float fog = 1.0 - exp(-pow(d * uFogDensity, 1.5));
          col = mix(col, uFog, fog);
          gl_FragColor = vec4(col, mix(alpha, 1.0, fog));
        }`,
    });
    const wGeo = new THREE.PlaneGeometry(1600, 1600, 1, 1);
    wGeo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wGeo, this.waterMat);
    this.water.renderOrder = 2;

    const bedGeo = new THREE.PlaneGeometry(1600, 1600, 1, 1);
    bedGeo.rotateX(-Math.PI / 2);
    this.bed = new THREE.Mesh(bedGeo, this.bedMat);
    this.bed.position.y = -2.4;

    this.koiMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uDeep: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `
        uniform float uTime; attribute vec3 aKoi; varying float vPattern; varying float vDepth; varying vec3 vLocal;
        void main(){
          vec3 p = position;
          float wag = sin(uTime * (5.0 + aKoi.y * 4.0) + aKoi.x * 6.28 + p.z * 1.6) * 0.22 * smoothstep(0.6, -1.6, p.z);
          p.x += wag;
          vLocal = p;
          vPattern = aKoi.z;
          vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
          vDepth = -wp.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uDeep; varying float vPattern; varying float vDepth; varying vec3 vLocal;
        ${NOISE_GLSL}
        void main(){
          vec3 white = vec3(0.98, 0.96, 0.92);
          vec3 orange = mix(vec3(0.96, 0.42, 0.08), vec3(0.85, 0.1, 0.05), vPattern);
          float spots = smoothstep(0.0, 0.15, snoise(vLocal * 2.2 + vPattern * 17.0));
          vec3 col = mix(white, orange, vPattern > 0.8 ? 1.0 : spots);
          col *= 0.75 + 0.25 * smoothstep(-0.2, 0.2, vLocal.y);
          col = mix(col, uDeep, clamp(vDepth * 0.28, 0.0, 0.65));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const koiGeo = koiGeometry();
    const koiAttr = new Float32Array(KOI * 3);
    const rnd = seeded(99);
    for (let i = 0; i < KOI; i++) {
      koiAttr.set([rnd(), rnd(), rnd()], i * 3);
      const angle = rnd() * Math.PI * 2;
      const radius = 4 + rnd() * 24;
      this.koiData.push({ angle, radius, speed: (0.15 + rnd() * 0.2) * (rnd() < 0.5 ? -1 : 1), depth: 0.5 + rnd() * 0.8, phase: rnd() * 10, x: Math.cos(angle) * radius, z: Math.sin(angle) * radius, heading: 0 });
    }
    koiGeo.setAttribute('aKoi', new THREE.InstancedBufferAttribute(koiAttr, 3));
    this.koi = new THREE.InstancedMesh(koiGeo, this.koiMat, KOI);
    this.koi.frustumCulled = false;

    const padGeo = new THREE.CircleGeometry(1, 28, 0.25, Math.PI * 2 - 0.5);
    padGeo.rotateX(-Math.PI / 2);
    this.pads = new THREE.InstancedMesh(padGeo, this.padMat, PADS);
    this.pads.frustumCulled = false;
    for (let i = 0; i < PADS; i++) {
      // Las hojas se agrupan en manchas, como en un estanque real.
      const cluster = Math.floor(rnd() * 7);
      const ca = cluster * 0.9 + 0.4;
      const cr = 10 + (cluster % 3) * 12;
      this.padSeeds.push({ x: Math.cos(ca) * cr + (rnd() - 0.5) * 14, z: Math.sin(ca) * cr + (rnd() - 0.5) * 14, s: 0.6 + rnd() * 1.1, r: rnd() * Math.PI * 2, ph: rnd() * 10 });
    }
    this.flowers = new THREE.InstancedMesh(lotusGeometry(), this.flowerMat, FLOWERS);
    this.flowers.frustumCulled = false;

    // Orilla lejana con sauces y un pabellón de tejado curvo.
    const parts: THREE.BufferGeometry[] = [];
    const bank = new THREE.TorusGeometry(POND + 6, 6, 6, 96);
    bank.rotateX(Math.PI / 2);
    bank.scale(1, 0.35, 1);
    parts.push(tint(bank, '#6f8f52', 0.4));
    for (let i = 0; i < 54; i++) {
      const a = (i / 54) * Math.PI * 2;
      const r = POND + 8 + rnd() * 12;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const trunk = new THREE.CylinderGeometry(0.3, 0.5, 5, 6);
      trunk.translate(x, 2.5, z);
      parts.push(tint(trunk, '#4a3a2c'));
      const green = new THREE.Color('#4f7a3a').lerp(new THREE.Color('#8fb35a'), rnd());
      for (let k = 0; k < 3; k++) {
        const crown = roughen(new THREE.IcosahedronGeometry(1, 2), 0.18, 2.4, i * 3 + k);
        const rr = 2.4 + rnd() * 2;
        crown.scale(rr, rr * 0.9, rr);
        crown.translate(x + (rnd() - 0.5) * 3.5, 5.5 + rnd() * 3.5, z + (rnd() - 0.5) * 3.5);
        parts.push(tint(crown, green, 0.5));
      }
    }
    const px = -POND - 4;
    const pz = -18;
    for (const [dx, dz] of [
      [-2.4, -2.4],
      [2.4, -2.4],
      [-2.4, 2.4],
      [2.4, 2.4],
    ]) {
      const pillar = new THREE.CylinderGeometry(0.22, 0.22, 5, 8);
      pillar.translate(px + dx, 3.3, pz + dz);
      parts.push(tint(pillar, '#b8322a'));
    }
    const deck = new THREE.CylinderGeometry(4.6, 4.8, 0.8, 8);
    deck.translate(px, 0.8, pz);
    parts.push(tint(deck, '#d9cfbf', 0.3));
    const roof = new THREE.ConeGeometry(5.6, 2.6, 8);
    roof.translate(px, 7, pz);
    parts.push(tint(roof, '#3b4250'));
    const finial = new THREE.SphereGeometry(0.35, 8, 6);
    finial.translate(px, 8.5, pz);
    parts.push(tint(finial, '#d4a640'));
    this.shore = new THREE.Mesh(merge(parts), this.shoreMat);

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(650, 650, 150, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 60;
    this.ridge.frustumCulled = false;

    this.pollen = new Particles({
      max: 2200,
      baseSize: 0.8,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 90, 0.3 + Math.random() * 6, (Math.random() - 0.5) * 90);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.x += snoise(vec3(p.xz * 0.05, t * 0.05 + aRand.x)) * 5.0 + t * 0.2;
        q.z += snoise(vec3(p.zx * 0.05, t * 0.05 + aRand.y)) * 5.0;
        q.y += sin(t * 0.5 + aRand.z * 6.28) * 0.6;
        q.xz = mod(q.xz + 45.0, 90.0) - 45.0;
        p = q;
      `,
    });

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.005);
    this.scene.add(this.sky.mesh, this.ridge, this.bed, this.koi, this.water, this.pads, this.flowers, this.shore, this.pollen.points, this.hemi, this.sun);
  }

  interact(point: THREE.Vector3, time: number) {
    this.ripples.add(point.x, point.z, time, 1);
  }

  update(dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.2);
    this.horizon.copy(c.bg).lerp(c.light, 0.3);
    const fog = (0.002 + p.fogDensity * 0.01) / p.depth;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, c.bg.clone().lerp(new THREE.Color('#ffffff'), 0.5));
    const u = this.waterMat.uniforms;
    u.uTime.value = time;
    setColor(u.uSky, this.horizon);
    setColor(u.uTop, this.top);
    (u.uDeep.value as THREE.Color).copy(c.secondary).lerp(c.primary, 0.3).multiplyScalar(0.6);
    setColor(u.uLightColor, c.light);
    (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    u.uLight.value = p.lightIntensity;
    u.uChop.value = 0.3 + p.turbulence * 1.2 + p.waveAmplitude * 0.4;
    setColor(u.uFog, this.horizon);
    u.uFogDensity.value = fog;
    this.bedMat.color.copy(c.secondary).multiplyScalar(0.55);
    this.koiMat.uniforms.uTime.value = time;
    (this.koiMat.uniforms.uDeep.value as THREE.Color).copy(c.secondary).multiplyScalar(0.6);

    // Koi: nadan en círculos tranquilos y acuden al último toque durante unos segundos.
    const lure = this.ripples.latest(time, 9);
    const visibleKoi = Math.round(8 + p.complexity * (KOI - 8));
    this.koi.count = visibleKoi;
    const step = Math.min(dt, 0.05) * p.speed;
    for (let i = 0; i < visibleKoi; i++) {
      const k = this.koiData[i];
      k.angle += k.speed * step * (0.6 + p.particleSpeed * 0.4);
      let tx = Math.cos(k.angle) * k.radius;
      let tz = Math.sin(k.angle) * k.radius;
      if (lure) {
        const off = (i / visibleKoi) * Math.PI * 2;
        tx = lure.x + Math.cos(off + time * 0.5) * 2.2;
        tz = lure.y + Math.sin(off + time * 0.5) * 2.2;
      }
      const dx = tx - k.x;
      const dz = tz - k.z;
      const dist = Math.hypot(dx, dz);
      const v = Math.min(dist, (lure ? 3.5 : 1.6) * step * 3);
      if (dist > 1e-3) {
        k.x += (dx / dist) * v;
        k.z += (dz / dist) * v;
        const target = Math.atan2(dx, dz);
        let diff = target - k.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        k.heading += diff * Math.min(1, step * 4);
      }
      this.tmp.position.set(k.x, -k.depth + Math.sin(time * 0.8 + k.phase) * 0.12, k.z);
      this.tmp.rotation.set(0, k.heading, 0);
      this.tmp.scale.setScalar(0.9 + (i % 5) * 0.12);
      this.tmp.updateMatrix();
      this.koi.setMatrixAt(i, this.tmp.matrix);
    }
    this.koi.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < PADS; i++) {
      const s = this.padSeeds[i];
      this.tmp.position.set(s.x, 0.03 + Math.sin(time * 0.6 + s.ph) * 0.02, s.z);
      this.tmp.rotation.set(0, s.r + Math.sin(time * 0.1 + s.ph) * 0.08, 0);
      this.tmp.scale.setScalar(s.s * (0.8 + p.scale * 0.2));
      this.tmp.updateMatrix();
      this.pads.setMatrixAt(i, this.tmp.matrix);
      if (i < FLOWERS) {
        this.tmp.position.y = 0.12;
        this.tmp.scale.setScalar((0.9 + (i % 4) * 0.15) * (0.7 + p.scale * 0.3) * (1 + 0.03 * Math.sin(time * 0.9 + s.ph)));
        this.tmp.updateMatrix();
        this.flowers.setMatrixAt(i, this.tmp.matrix);
      }
    }
    this.pads.instanceMatrix.needsUpdate = true;
    this.flowers.instanceMatrix.needsUpdate = true;
    this.padMat.color.copy(c.primary);
    this.flowerMat.emissive.copy(c.accent);
    this.flowerMat.emissiveIntensity = 0.1 + p.intensity * 0.12;

    this.hemi.color.copy(c.bg).lerp(c.light, 0.4);
    this.hemi.groundColor.copy(c.primary).multiplyScalar(0.5);
    this.hemi.intensity = 0.55 + p.ambientIntensity * 0.8;
    this.sun.color.copy(c.light);
    this.sun.intensity = p.lightIntensity * 1.5;
    this.sun.position.copy(c.lightDir).multiplyScalar(60);
    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.8;

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.35));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.22 + p.waveAmplitude * 0.08;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.pollen.update(time, p, fog * 0.6, this.horizon);
  }

  dispose() {
    this.sky.dispose();
    this.water.geometry.dispose();
    this.waterMat.dispose();
    this.bed.geometry.dispose();
    this.bedMat.dispose();
    this.koi.geometry.dispose();
    this.koiMat.dispose();
    this.pads.geometry.dispose();
    this.padMat.dispose();
    this.flowers.geometry.dispose();
    this.flowerMat.dispose();
    this.shore.geometry.dispose();
    this.shoreMat.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
    this.pollen.dispose();
  }
}
