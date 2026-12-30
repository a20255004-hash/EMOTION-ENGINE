import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { MAX_RIPPLES, Ripples, merge, ridgeMaterial, roughen, tint } from './orient';

/** Rocas del jardín: x, z, radio de la roca y radio de los círculos rastrillados a su alrededor. */
const ROCKS: [number, number, number, number][] = [
  [-14, -8, 3.2, 9.5],
  [-6, -12, 1.6, 5.2],
  [12, 6, 3.6, 10.5],
  [20, -14, 1.8, 5.5],
  [-18, 16, 2.4, 7.5],
  [2, 20, 1.4, 4.6],
];
const HALF = 34;

/**
 * Jardín zen (枯山水, karesansui): arena rastrillada en líneas y círculos
 * alrededor de islas de roca y musgo, muro de barro con tejas, linterna de
 * piedra, arces rojos y hojas que caen. Al tocar la arena se rastrillan
 * nuevos círculos concéntricos que el tiempo vuelve a borrar.
 */
export class ZenWorld implements World {
  readonly id = 'zen' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.35;

  private sky = new SkyDome({ stars: 0, sunSize: 0.03, clouds: 0.45, sunIntensity: 1.8, halo: 0.6 });
  private sand: THREE.Mesh;
  private sandMat: THREE.ShaderMaterial;
  private moss: THREE.Mesh;
  private mossMat: THREE.ShaderMaterial;
  private props: THREE.Mesh;
  private propsMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  private glow: THREE.Mesh;
  private glowMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 2.3 });
  private leaves: Particles;
  private hemi = new THREE.HemisphereLight('#ffffff', '#887766', 0.6);
  private sun = new THREE.DirectionalLight('#ffffff', 1.4);
  private ripples = new Ripples();
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 0, 0),
      distance: 42,
      height: 20,
      minY: 2,
      fly: (t, out) => {
        const a = t * 0.025;
        out.pos.set(Math.sin(a) * 30, 5.5 + Math.sin(t * 0.07) * 1.2, Math.cos(a) * 30);
        out.look.set(Math.sin(a + 1.2) * 6, 0, Math.cos(a + 1.2) * 6);
      },
    };

    const rockUniform = { value: ROCKS.map(([x, z, r, ring]) => new THREE.Vector4(x, z, r, ring)) };
    this.sandMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRocks: rockUniform,
        uRipples: this.ripples.uniform,
        uSpacing: { value: 0.9 },
        uDepth: { value: 1 },
        uSand: { value: new THREE.Color() },
        uShadow: { value: new THREE.Color() },
        uLightColor: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uLight: { value: 1 },
        uAmbient: { value: 0.4 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec4 uRocks[${ROCKS.length}]; uniform vec4 uRipples[${MAX_RIPPLES}];
        uniform float uSpacing; uniform float uDepth; uniform vec3 uSand; uniform vec3 uShadow;
        uniform vec3 uLightColor; uniform vec3 uLightDir; uniform float uLight; uniform float uAmbient;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        const float TAU = 6.2831853;
        float rake(vec2 p){
          // Líneas rectas por defecto; círculos concéntricos cerca de cada isla de roca.
          float ph = p.y + snoise(vec3(p * 0.05, 1.0)) * 0.25;
          float inside = 0.0;
          for (int i = 0; i < ${ROCKS.length}; i++){
            vec4 r = uRocks[i];
            float d = length(p - r.xy) - r.z;
            if (d < r.w - r.z) { ph = d; inside = 1.0; }
          }
          float h = 0.5 + 0.5 * cos(ph * TAU / uSpacing);
          // Círculos nuevos dibujados con un toque: crecen y se borran despacio.
          for (int i = 0; i < ${MAX_RIPPLES}; i++){
            vec4 q = uRipples[i];
            float age = uTime - q.z;
            if (age < 0.0 || age > 40.0) continue;
            float R = min(age * 5.0, 7.5);
            float d = length(p - q.xy);
            float w = smoothstep(R, R - 0.8, d) * (1.0 - smoothstep(25.0, 40.0, age)) * q.w;
            h = mix(h, 0.5 + 0.5 * cos(d * TAU / uSpacing), w);
          }
          return h * uDepth;
        }
        void main(){
          vec2 p = vWorld.xz;
          float e = 0.05;
          float h = rake(p);
          float hx = rake(p + vec2(e, 0.0));
          float hz = rake(p + vec2(0.0, e));
          vec3 N = normalize(vec3((h - hx) * 0.34 / e, 1.0, (h - hz) * 0.34 / e));
          float diff = max(dot(N, uLightDir), 0.0);
          float grain = snoise(vec3(p * 14.0, 0.0)) * 0.5 + 0.5;
          vec3 col = mix(uShadow, uSand, 0.3 + 0.7 * h / max(uDepth, 0.01));
          col *= 0.32 + uAmbient * 0.25 + uLight * diff * 0.5;
          col *= 0.94 + grain * 0.1;
          col += uLightColor * pow(max(dot(reflect(-uLightDir, N), normalize(cameraPosition - vWorld)), 0.0), 24.0) * 0.06 * uLight;
          // Borde húmedo junto al muro.
          float edge = max(abs(p.x), abs(p.y));
          col *= mix(1.0, 0.82, smoothstep(${(HALF - 2).toFixed(1)}, ${HALF.toFixed(1)}, edge));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sandGeo = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 1, 1);
    sandGeo.rotateX(-Math.PI / 2);
    this.sand = new THREE.Mesh(sandGeo, this.sandMat);

    this.mossMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogDensity: { value: 0.004 }, uLight: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uFog; uniform float uFogDensity; uniform float uLight; varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          float n = fbm(vec3(vWorld.xz * 0.08, 0.0), 4) * 0.5 + 0.5;
          vec3 col = mix(uA, uB, n) * (0.55 + 0.35 * uLight);
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.5)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const mossGeo = new THREE.PlaneGeometry(1600, 1600, 1, 1);
    mossGeo.rotateX(-Math.PI / 2);
    this.moss = new THREE.Mesh(mossGeo, this.mossMat);
    this.moss.position.y = -0.05;

    // Piezas estáticas fusionadas en una sola malla con color por vértice.
    const rnd = seeded(77);
    const parts: THREE.BufferGeometry[] = [];
    ROCKS.forEach(([x, z, r], i) => {
      const count = r > 2.5 ? 3 : r > 1.6 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const rr = k === 0 ? r : r * (0.35 + rnd() * 0.3);
        const g = roughen(new THREE.IcosahedronGeometry(1, 3), 0.18, 2.2, i * 3 + k);
        g.scale(rr * (0.9 + rnd() * 0.3), rr * (k === 0 ? 1.1 + rnd() * 0.6 : 0.7), rr * (0.8 + rnd() * 0.3));
        const a = rnd() * Math.PI * 2;
        const off = k === 0 ? 0 : r * 0.9;
        g.rotateY(rnd() * Math.PI);
        g.translate(x + Math.cos(a) * off, rr * 0.25, z + Math.sin(a) * off);
        parts.push(tint(g, new THREE.Color('#6d6a66').lerp(new THREE.Color('#3f3d3b'), rnd()), 0.45));
      }
      const mossMound = new THREE.SphereGeometry(r * 1.55, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      mossMound.scale(1, 0.16, 1);
      mossMound.translate(x, -0.02, z);
      parts.push(tint(mossMound, '#5f7d3a', 0.35));
    });
    // Muro de barro encalado con tejas, abierto por un lado.
    const wallColor = '#efe6d6';
    const tileColor = '#4a4f5a';
    const wall = (cx: number, cz: number, len: number, rotY: number) => {
      const body = new THREE.BoxGeometry(len, 2.6, 0.7);
      body.rotateY(rotY);
      body.translate(cx, 1.3, cz);
      parts.push(tint(body, wallColor, 0.25));
      const cap = new THREE.CylinderGeometry(0.9, 0.9, len + 0.6, 4, 1);
      cap.rotateZ(Math.PI / 2);
      cap.rotateX(Math.PI / 4);
      cap.scale(1, 0.45, 1);
      cap.rotateY(rotY);
      cap.translate(cx, 2.85, cz);
      parts.push(tint(cap, tileColor));
    };
    wall(0, -HALF - 0.4, HALF * 2 + 1.6, 0);
    wall(-HALF - 0.4, 0, HALF * 2 + 1.6, Math.PI / 2);
    wall(HALF + 0.4, -HALF / 2 - 2, HALF + 4, Math.PI / 2);
    // Linterna de piedra (tōrō).
    const lx = 26;
    const lz = 24;
    const stone = '#9a958c';
    const add = (g: THREE.BufferGeometry, y: number, color = stone) => {
      g.translate(lx, y, lz);
      parts.push(tint(g, color, 0.2));
    };
    add(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 6), 0.25);
    add(new THREE.CylinderGeometry(0.32, 0.4, 2.2, 8), 1.6);
    add(new THREE.CylinderGeometry(0.9, 0.7, 0.4, 6), 2.9);
    add(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 6), 3.6);
    add(new THREE.ConeGeometry(1.5, 0.9, 6), 4.6);
    add(new THREE.SphereGeometry(0.28, 10, 8), 5.2);
    // Arces japoneses: tronco y copa en racimos rojos.
    for (const [tx, tz, s] of [
      [-27, -26, 1.2],
      [27, -27, 1],
      [-28, 24, 0.9],
    ] as const) {
      const trunk = new THREE.CylinderGeometry(0.25 * s, 0.45 * s, 5 * s, 7);
      trunk.rotateZ(0.12);
      trunk.translate(tx, 2.5 * s, tz);
      parts.push(tint(trunk, '#4a3426'));
      for (let k = 0; k < 9; k++) {
        const g = roughen(new THREE.IcosahedronGeometry(1, 2), 0.2, 3, k + tx);
        const rr = (1.4 + rnd() * 1.2) * s;
        g.scale(rr, rr * 0.7, rr);
        g.translate(tx + (rnd() - 0.5) * 5 * s, (4.8 + rnd() * 2.4) * s, tz + (rnd() - 0.5) * 5 * s);
        parts.push(tint(g, new THREE.Color('#c8362b').lerp(new THREE.Color('#ee8a3a'), rnd() * 0.6), 0.35));
      }
    }
    // Bosque que rodea el jardín: copas redondeadas en racimos.
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 + rnd() * 0.05;
      const r = 62 + rnd() * 40;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const maple = rnd() < 0.14;
      const green = new THREE.Color('#3f6b3a').lerp(new THREE.Color('#7a9a4a'), rnd());
      const trunk = new THREE.CylinderGeometry(0.3, 0.5, 6, 6);
      trunk.translate(x, 3, z);
      parts.push(tint(trunk, '#4a3a2c'));
      for (let k = 0; k < 3; k++) {
        const g = roughen(new THREE.IcosahedronGeometry(1, 2), 0.18, 2.4, i * 3 + k);
        const rr = 2.6 + rnd() * 2.2;
        g.scale(rr, rr * 0.85, rr);
        g.translate(x + (rnd() - 0.5) * 4, 6 + rnd() * 4, z + (rnd() - 0.5) * 4);
        parts.push(tint(g, maple ? new THREE.Color('#c0452e').lerp(new THREE.Color('#e88a3a'), rnd() * 0.5) : green, 0.5));
      }
    }
    this.props = new THREE.Mesh(merge(parts), this.propsMat);

    this.glow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), this.glowMat);
    this.glow.position.set(lx, 3.6, lz);

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 160, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 70;
    this.ridge.frustumCulled = false;

    this.leaves = new Particles({
      max: 1400,
      baseSize: 2.2,
      additive: false,
      shape: 'petal',
      seed: (_i, pos, r) => {
        pos.set((Math.random() - 0.5) * 80, Math.random() * 22, (Math.random() - 0.5) * 80);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.y = mod(p.y - t * (0.6 + aRand.y * 0.8), 22.0) + 0.15;
        q.x += sin(t * 0.7 + aRand.x * 6.28) * 1.6 + t * 0.4;
        q.z += cos(t * 0.5 + aRand.z * 6.28) * 1.2;
        q.xz = mod(q.xz + 40.0, 80.0) - 40.0;
        p = q;
      `,
    });

    this.sun.position.set(30, 40, 20);
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.004);
    this.scene.add(this.sky.mesh, this.ridge, this.moss, this.sand, this.props, this.glow, this.leaves.points, this.hemi, this.sun);
  }

  interact(point: THREE.Vector3, time: number) {
    if (Math.abs(point.x) < HALF && Math.abs(point.z) < HALF) this.ripples.add(point.x, point.z, time, 1);
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.25).multiplyScalar(0.92);
    this.horizon.copy(c.bg).lerp(c.light, 0.25);
    const fog = (0.0015 + p.fogDensity * 0.008) / p.depth;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, c.bg.clone().lerp(new THREE.Color('#ffffff'), 0.6));
    const u = this.sandMat.uniforms;
    u.uTime.value = time;
    u.uSpacing.value = 1.25 - p.complexity * 0.7;
    u.uDepth.value = 0.35 + p.waveAmplitude * 0.65;
    setColor(u.uSand, c.primary);
    (u.uShadow.value as THREE.Color).copy(c.primary).lerp(c.secondary, 0.45);
    setColor(u.uLightColor, c.light);
    (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    u.uLight.value = p.lightIntensity;
    u.uAmbient.value = 0.45 + p.ambientIntensity * 0.4;

    const m = this.mossMat.uniforms;
    (m.uA.value as THREE.Color).set('#3e5a2c').lerp(c.secondary, 0.2);
    (m.uB.value as THREE.Color).set('#7d9650').lerp(c.primary, 0.15);
    setColor(m.uFog, this.horizon);
    m.uFogDensity.value = fog;
    m.uLight.value = p.lightIntensity;

    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.6;
    this.hemi.color.copy(c.bg).lerp(c.light, 0.4);
    this.hemi.groundColor.copy(c.primary).multiplyScalar(0.6);
    this.hemi.intensity = 0.5 + p.ambientIntensity * 0.8;
    this.sun.color.copy(c.light);
    this.sun.intensity = p.lightIntensity * 1.6;
    this.sun.position.copy(c.lightDir).multiplyScalar(60);
    this.glowMat.color.copy(c.light).lerp(c.accent, 0.2).multiplyScalar(0.9 + 0.25 * Math.sin(time * 2.3) + p.intensity * 0.3);

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.45));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.3 + p.waveAmplitude * 0.1;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.leaves.update(time, { ...p, particleColor: p.accentColor, accentColor: p.lightColor }, fog * 0.5, this.horizon);
  }

  dispose() {
    this.sky.dispose();
    this.sand.geometry.dispose();
    this.sandMat.dispose();
    this.moss.geometry.dispose();
    this.mossMat.dispose();
    this.props.geometry.dispose();
    this.propsMat.dispose();
    this.glow.geometry.dispose();
    this.glowMat.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
    this.leaves.dispose();
  }
}
