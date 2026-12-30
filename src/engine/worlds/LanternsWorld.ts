import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { RIPPLE_GLSL, Ripples, merge, ridgeMaterial, tint } from './orient';

const SKY = 300;
const RIVER = 70;
const WISHES = 24;
const CEILING = 150;

interface Sky {
  x: number;
  z: number;
  y0: number;
  rise: number;
  sway: number;
  phase: number;
}
interface Wish {
  x: number;
  z: number;
  born: number;
}

/**
 * Linternas del lago (灯): crepúsculo violeta sobre un lago quieto, cientos
 * de faroles de papel que ascienden, otros que flotan a la deriva, un puente
 * de arco y colinas en penumbra. El agua refleja las luces. Al tocar el
 * lago, sueltas una linterna con tu deseo.
 */
export class LanternsWorld implements World {
  readonly id = 'lanterns' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;

  private sky = new SkyDome({ stars: 0.7, sunSize: 0.02, clouds: 0.2, sunIntensity: 1.4, halo: 0.6 });
  private water: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  private glowMat: THREE.ShaderMaterial;
  private lanterns: THREE.InstancedMesh;
  private mirror: THREE.InstancedMesh;
  private floaters: THREE.InstancedMesh;
  private skyData: Sky[] = [];
  private riverData: { x: number; z: number; drift: number; phase: number }[] = [];
  private wishes: Wish[] = [];
  private shore: THREE.Mesh;
  private shoreMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 1.9 });
  private sparks: Particles;
  private ripples = new Ripples();
  private tmp = new THREE.Object3D();
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 9, 0),
      distance: 30,
      height: -4,
      minY: 1.4,
      fly: (t, out) => {
        const a = t * 0.018;
        out.pos.set(Math.sin(a) * 26, 2.4 + Math.sin(t * 0.1) * 0.4, Math.cos(a) * 26);
        out.look.set(Math.sin(a + 2.6) * 30, 14, Math.cos(a + 2.6) * 30);
      },
    };

    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uRipples: this.ripples.uniform,
        uSky: { value: new THREE.Color() },
        uTop: { value: new THREE.Color() },
        uDeep: { value: new THREE.Color() },
        uGlow: { value: new THREE.Color() },
        uChop: { value: 0.4 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.004 },
      },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uSky; uniform vec3 uTop; uniform vec3 uDeep; uniform vec3 uGlow; uniform float uChop; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        ${RIPPLE_GLSL}
        float H(vec2 p){ return snoise(vec3(p * 0.12, uTime * 0.12)) * 0.08 * uChop + snoise(vec3(p * 0.5, uTime * 0.3)) * 0.03 * uChop + rippleField(p, uTime, 4.0, 2.0, 8.0) * 0.1; }
        void main(){
          vec2 p = vWorld.xz;
          float e = 0.1;
          float h = H(p);
          vec3 N = normalize(vec3(h - H(p + vec2(e, 0.0)), e * 0.7, h - H(p + vec2(0.0, e))));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = 0.08 + 0.92 * pow(1.0 - max(dot(N, V), 0.0), 3.0);
          vec3 R = reflect(-V, N);
          vec3 refl = mix(uSky, uTop, pow(clamp(R.y, 0.0, 1.0), 0.6));
          vec3 col = mix(uDeep, refl, fres * 0.8);
          float shimmer = smoothstep(0.55, 1.0, snoise(vec3(p * 0.6, uTime * 0.5))) * 0.15;
          col += uGlow * shimmer * (1.0 - fres);
          float d = length(cameraPosition - vWorld);
          float fog = 1.0 - exp(-pow(d * uFogDensity, 1.5));
          col = mix(col, uFog, fog);
          // Semitransparente: deja ver los reflejos de las linternas dibujados bajo la superficie.
          gl_FragColor = vec4(col, mix(0.58, 0.95, max(fres * 0.6, fog)));
        }`,
    });
    const wGeo = new THREE.PlaneGeometry(1800, 1800, 1, 1);
    wGeo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wGeo, this.waterMat);
    this.water.renderOrder = 2;

    this.glowMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPaper: { value: new THREE.Color() },
        uCore: { value: new THREE.Color() },
        uGain: { value: 1.6 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.004 },
        uDim: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime; varying float vY; varying float vFlick; varying vec3 vWorld; varying vec3 vN;
        void main(){
          vY = position.y + 0.5;
          float seed = fract(instanceMatrix[3].x * 0.173 + instanceMatrix[3].z * 0.311);
          vFlick = 0.82 + 0.18 * sin(uTime * (7.0 + seed * 5.0) + seed * 40.0) * sin(uTime * 2.3 + seed * 11.0);
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uPaper; uniform vec3 uCore; uniform float uGain; uniform vec3 uFog; uniform float uFogDensity; uniform float uDim;
        varying float vY; varying float vFlick; varying vec3 vWorld; varying vec3 vN;
        void main(){
          vec3 V = normalize(cameraPosition - vWorld);
          float through = 0.55 + 0.45 * abs(dot(normalize(vN), V));
          vec3 col = mix(uCore, uPaper, smoothstep(0.0, 1.0, vY)) * (1.0 - smoothstep(0.85, 1.0, vY) * 0.5);
          col *= uGain * vFlick * through * uDim;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, (1.0 - exp(-pow(d * uFogDensity, 1.4))) * 0.85);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const lanternGeo = new THREE.CylinderGeometry(0.42, 0.32, 1, 12, 1, false);
    this.lanterns = new THREE.InstancedMesh(lanternGeo, this.glowMat, SKY + WISHES);
    this.lanterns.frustumCulled = false;
    const mirrorMat = this.glowMat.clone();
    this.mirror = new THREE.InstancedMesh(lanternGeo, mirrorMat, SKY + WISHES);
    this.mirror.frustumCulled = false;
    this.mirror.scale.y = -1;
    const floatGeo = new THREE.CylinderGeometry(0.5, 0.6, 0.45, 6);
    this.floaters = new THREE.InstancedMesh(floatGeo, this.glowMat, RIVER);
    this.floaters.frustumCulled = false;

    const rnd = seeded(515);
    for (let i = 0; i < SKY; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 5 + Math.pow(rnd(), 1.3) * 130;
      this.skyData.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y0: rnd() * CEILING, rise: 0.8 + rnd() * 1.2, sway: 0.5 + rnd() * 2, phase: rnd() * 10 });
    }
    for (let i = 0; i < RIVER; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 5 + rnd() * 55;
      this.riverData.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, drift: 0.2 + rnd() * 0.5, phase: rnd() * 10 });
    }

    // Puente de arco, pabellones y colinas en silueta sobre la orilla.
    const parts: THREE.BufferGeometry[] = [];
    const ink = '#2d2440';
    const bridge = new THREE.TorusGeometry(16, 1, 6, 40, Math.PI);
    bridge.translate(30, 0, -95);
    parts.push(tint(bridge, ink));
    const deck = new THREE.BoxGeometry(40, 0.6, 3);
    deck.translate(30, 13.5, -95);
    parts.push(tint(deck, ink));
    for (const [x, z, s] of [
      [-70, -80, 1.2],
      [85, -40, 0.9],
      [-95, 30, 1],
    ] as const) {
      const base = new THREE.BoxGeometry(8 * s, 6 * s, 8 * s);
      base.translate(x, 3 * s, z);
      parts.push(tint(base, ink));
      const roof = new THREE.ConeGeometry(7.5 * s, 4 * s, 4);
      roof.rotateY(Math.PI / 4);
      roof.translate(x, 8 * s, z);
      parts.push(tint(roof, '#1f1a2e'));
    }
    const bank = new THREE.TorusGeometry(120, 10, 6, 96);
    bank.rotateX(Math.PI / 2);
    bank.scale(1, 0.3, 1);
    parts.push(tint(bank, '#3a2f4f'));
    this.shore = new THREE.Mesh(merge(parts), this.shoreMat);

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 160, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 70;
    this.ridge.frustumCulled = false;

    this.sparks = new Particles({
      max: 900,
      baseSize: 0.6,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 120, Math.random() * 40, (Math.random() - 0.5) * 120);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.y = mod(p.y + t * (0.6 + aRand.y), 40.0) + 0.5;
        q.x += sin(t * 0.8 + aRand.x * 6.28) * 1.5;
        q.z += cos(t * 0.6 + aRand.z * 6.28) * 1.5;
        p = q;
      `,
    });

    this.scene.add(this.sky.mesh, this.ridge, this.mirror, this.water, this.shore, this.floaters, this.lanterns, this.sparks.points);
  }

  interact(point: THREE.Vector3, time: number) {
    this.wishes.push({ x: point.x, z: point.z, born: time });
    if (this.wishes.length > WISHES) this.wishes.shift();
    this.ripples.add(point.x, point.z, time, 1);
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.6);
    this.horizon.copy(c.bg).lerp(c.accent, 0.12);
    const fog = (0.002 + p.fogDensity * 0.008) / p.depth;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, this.horizon.clone().lerp(c.secondary, 0.3));
    const u = this.waterMat.uniforms;
    u.uTime.value = time;
    setColor(u.uSky, this.horizon);
    setColor(u.uTop, this.top);
    (u.uDeep.value as THREE.Color).copy(c.secondary).multiplyScalar(0.55);
    setColor(u.uGlow, c.primary);
    u.uChop.value = 0.3 + p.turbulence + p.waveAmplitude * 0.4;
    setColor(u.uFog, this.horizon);
    u.uFogDensity.value = fog;

    for (const mat of [this.glowMat, this.mirror.material as THREE.ShaderMaterial]) {
      const g = mat.uniforms;
      g.uTime.value = time;
      setColor(g.uPaper, c.primary);
      (g.uCore.value as THREE.Color).copy(c.accent).lerp(new THREE.Color('#ffffff'), 0.35);
      g.uGain.value = 1.2 + p.intensity * 0.7 + p.lightIntensity * 0.2;
      setColor(g.uFog, this.horizon);
      g.uFogDensity.value = fog;
    }
    (this.mirror.material as THREE.ShaderMaterial).uniforms.uDim.value = 0.55;

    // Linternas que ascienden: su número depende de la densidad de partículas.
    const visible = Math.round(40 + p.particleDensity * (SKY - 40));
    const rise = p.particleSpeed;
    let n = 0;
    const place = (x: number, y: number, z: number, s: number) => {
      this.tmp.position.set(x, y, z);
      this.tmp.rotation.set(Math.sin(time + x) * 0.05, 0, Math.cos(time * 0.8 + z) * 0.05);
      this.tmp.scale.set(s, s * 1.25, s);
      this.tmp.updateMatrix();
      this.lanterns.setMatrixAt(n, this.tmp.matrix);
      this.mirror.setMatrixAt(n, this.tmp.matrix);
      n++;
    };
    for (let i = 0; i < visible; i++) {
      const l = this.skyData[i];
      const y = ((l.y0 + time * l.rise * rise) % CEILING) + 1.5;
      const x = l.x + Math.sin(time * 0.15 + l.phase) * l.sway + time * 0.3 * (p.turbulence + 0.2);
      place(((x + 140) % 280) - 140, y, l.z + Math.cos(time * 0.12 + l.phase) * l.sway, 1.5 * p.scale);
    }
    this.wishes = this.wishes.filter((w) => time - w.born < 140);
    for (const w of this.wishes) {
      const age = time - w.born;
      place(w.x + Math.sin(age * 0.4) * 0.6, 0.6 + age * 1.1 * Math.min(1, age * 0.5 + 0.2), w.z, 1.6 * p.scale);
    }
    this.lanterns.count = n;
    this.mirror.count = n;
    this.lanterns.instanceMatrix.needsUpdate = true;
    this.mirror.instanceMatrix.needsUpdate = true;

    const floats = Math.round(20 + p.complexity * (RIVER - 20));
    this.floaters.count = floats;
    for (let i = 0; i < floats; i++) {
      const f = this.riverData[i];
      const a = time * 0.01 * f.drift;
      const x = f.x * Math.cos(a) - f.z * Math.sin(a);
      const z = f.x * Math.sin(a) + f.z * Math.cos(a);
      this.tmp.position.set(x, 0.25 + Math.sin(time * 0.9 + f.phase) * 0.05, z);
      this.tmp.rotation.set(0, f.phase, 0);
      this.tmp.scale.setScalar(p.scale);
      this.tmp.updateMatrix();
      this.floaters.setMatrixAt(i, this.tmp.matrix);
    }
    this.floaters.instanceMatrix.needsUpdate = true;

    this.shoreMat.color.copy(new THREE.Color('#ffffff')).lerp(this.horizon, 0.35);
    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.3));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.25 + p.waveAmplitude * 0.1;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.sparks.update(time, { ...p, particleColor: p.accentColor }, fog * 0.5, this.horizon);
  }

  dispose() {
    this.sky.dispose();
    this.water.geometry.dispose();
    this.waterMat.dispose();
    this.lanterns.geometry.dispose();
    this.glowMat.dispose();
    (this.mirror.material as THREE.Material).dispose();
    this.floaters.geometry.dispose();
    this.shore.geometry.dispose();
    this.shoreMat.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
    this.sparks.dispose();
  }
}
