import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { merge, ridgeMaterial, roughen, tint } from './orient';

const PEAKS = 64;
const FLOCKS = 4;
const PER_FLOCK = 9;

interface Flock {
  x: number;
  y: number;
  z: number;
  heading: number;
  turn: number;
  speed: number;
  born: number;
  /** Bandada nacida de un toque: se aleja y desaparece. */
  transient: boolean;
}

/**
 * Montañas de tinta (山水, shan shui): pilares kársticos pintados con
 * aguada, más pálidos cuanto más lejos, bancos de niebla que fluyen entre
 * ellos, una pagoda en una cumbre, pinos, un río quieto y bandadas de
 * grullas. Al tocar, una bandada levanta el vuelo desde ese punto.
 */
export class InkMountainsWorld implements World {
  readonly id = 'inkmountains' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.2;
  readonly interactY = 10;

  private sky = new SkyDome({ stars: 0, sunSize: 0.06, clouds: 0.15, sunIntensity: 1.25, halo: 0.25 });
  private peaks: THREE.InstancedMesh;
  private peakMat: THREE.ShaderMaterial;
  private pines: THREE.InstancedMesh;
  private props: THREE.Mesh;
  private river: THREE.Mesh;
  private riverMat: THREE.ShaderMaterial;
  private mist: THREE.Mesh[] = [];
  private mistMat: THREE.ShaderMaterial;
  private cranes: THREE.InstancedMesh;
  private craneMat: THREE.ShaderMaterial;
  private flocks: Flock[] = [];
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 7.7, ink: true });
  private petals: Particles;
  private tmp = new THREE.Object3D();
  private c = new Palette();
  private top = new THREE.Color();
  private paper = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 18, 0),
      distance: 38,
      height: 6,
      minY: 3,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.03) * 10, 9 + Math.sin(t * 0.08) * 3, 120 - ((t * 1.6) % 240));
        out.look.set(Math.sin(t * 0.03 + 0.4) * 14, 14, out.pos.z - 50);
      },
    };

    const inkUniforms = {
      uInk: { value: new THREE.Color() },
      uWash: { value: new THREE.Color() },
      uPaper: { value: new THREE.Color() },
      uFogDensity: { value: 0.004 },
      uMistLine: { value: 8 },
      uLightDir: { value: new THREE.Vector3() },
    };
    this.peakMat = new THREE.ShaderMaterial({
      uniforms: { ...inkUniforms, uDetail: { value: 0.5 } },
      vertexShader: /* glsl */ `
        varying vec3 vWorld; varying vec3 vN; varying float vRel;
        void main(){
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vRel = position.y + 0.5;
          vN = normalize(mat3(instanceMatrix) * normal);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uInk; uniform vec3 uWash; uniform vec3 uPaper; uniform float uFogDensity; uniform float uMistLine; uniform vec3 uLightDir; uniform float uDetail;
        varying vec3 vWorld; varying vec3 vN; varying float vRel;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vWorld);
          float ang = atan(N.z, N.x);
          // Trazos verticales de pincel (cun) y lavado de tinta más denso en las aristas y la cima.
          float strokes = snoise(vec3(ang * 5.0, vWorld.y * 0.05, vWorld.x * 0.01)) * 0.5 + 0.5;
          float fine = snoise(vec3(vWorld.xz * 0.15, vWorld.y * 0.6)) * 0.5 + 0.5;
          float rim = pow(1.0 - abs(dot(N, V)), 1.6);
          float shade = 1.0 - max(dot(N, uLightDir), 0.0);
          float ink = 0.25 + rim * 0.55 + shade * 0.25 + strokes * 0.25 * (0.5 + uDetail) + fine * 0.1;
          ink *= smoothstep(0.0, 0.55, vRel) * 0.6 + 0.4;
          vec3 col = mix(uWash, uInk, clamp(ink, 0.0, 1.0));
          // La base se disuelve en la niebla; la distancia aclara (perspectiva aérea de la pintura china).
          float mist = 1.0 - smoothstep(uMistLine - 6.0, uMistLine + 14.0, vWorld.y);
          float d = length(cameraPosition - vWorld);
          float aerial = 1.0 - exp(-pow(d * uFogDensity, 1.25));
          col = mix(col, uPaper, clamp(max(mist * 0.92, aerial), 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const peakGeo = roughen(new THREE.CylinderGeometry(0.32, 1, 1, 18, 26), 0.09, 4, 3);
    this.peaks = new THREE.InstancedMesh(peakGeo, this.peakMat, PEAKS);
    this.peaks.frustumCulled = false;

    const pineGeo = merge([tint(new THREE.ConeGeometry(1, 2.2, 7), '#ffffff')]);
    this.pines = new THREE.InstancedMesh(pineGeo, this.peakMat, PEAKS * 3);
    this.pines.frustumCulled = false;

    const rnd = seeded(808);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const tops: THREE.Vector3[] = [];
    let pineCount = 0;
    for (let i = 0; i < PEAKS; i++) {
      let x = 0;
      let z = 0;
      do {
        const a = rnd() * Math.PI * 2;
        const r = 26 + Math.pow(rnd(), 0.8) * 320;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      } while (Math.hypot(x, z) < 48 || (Math.abs(x) < 16 && Math.abs(z) < 300));
      const h = 26 + rnd() * 60 * (i < 8 ? 0.6 : 1);
      const rad = 5 + rnd() * 9;
      pos.set(x, h / 2 - 2, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
      s.set(rad, h, rad);
      m.compose(pos, q, s);
      this.peaks.setMatrixAt(i, m);
      tops.push(new THREE.Vector3(x, h - 2, z));
      if (i < 40) {
        for (let k = 0; k < 3; k++) {
          const pa = rnd() * Math.PI * 2;
          pos.set(x + Math.cos(pa) * rad * 0.25, h - 2 + 0.6 + rnd() * 0.6, z + Math.sin(pa) * rad * 0.25);
          const ps = 0.9 + rnd() * 1.2;
          s.set(ps, ps * 1.3, ps);
          q.identity();
          m.compose(pos, q, s);
          this.pines.setMatrixAt(pineCount++, m);
        }
      }
    }
    this.pines.count = pineCount;

    // Pagoda de siete aleros en la cumbre más cercana al río.
    const near = tops.reduce((a, b) => (Math.hypot(a.x, a.z) < Math.hypot(b.x, b.z) ? a : b));
    const parts: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) {
      const w = 2.6 - k * 0.28;
      const body = new THREE.CylinderGeometry(w * 0.55, w * 0.6, 1.1, 8);
      body.translate(near.x, near.y + 0.6 + k * 1.45, near.z);
      parts.push(tint(body, '#a33a2c'));
      const eave = new THREE.ConeGeometry(w * 1.15, 0.7, 8, 1, true);
      eave.translate(near.x, near.y + 1.45 + k * 1.45, near.z);
      parts.push(tint(eave, '#2b2d33'));
    }
    const spire = new THREE.ConeGeometry(0.25, 2.2, 6);
    spire.translate(near.x, near.y + 11.6, near.z);
    parts.push(tint(spire, '#c29a45'));
    this.props = new THREE.Mesh(merge(parts), new THREE.MeshBasicMaterial({ vertexColors: true }));

    this.riverMat = new THREE.ShaderMaterial({
      uniforms: { ...inkUniforms, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uInk; uniform vec3 uPaper; uniform vec3 uWash; uniform float uTime; uniform float uFogDensity; varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          float lines = smoothstep(0.65, 1.0, snoise(vec3(vWorld.x * 0.08, vWorld.z * 0.6 + uTime * 0.3, 0.0)));
          vec3 col = mix(uPaper, uWash, 0.18 + lines * 0.18);
          float d = length(cameraPosition - vWorld);
          col = mix(col, uPaper, 1.0 - exp(-pow(d * uFogDensity, 1.3)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const rGeo = new THREE.PlaneGeometry(1800, 1800, 1, 1);
    rGeo.rotateX(-Math.PI / 2);
    this.river = new THREE.Mesh(rGeo, this.riverMat);

    this.mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uDensity: { value: 0.6 }, uLayer: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColor; uniform float uDensity; varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          vec2 p = vWorld.xz * 0.012 + vec2(uTime * 0.012, vWorld.y * 0.3);
          float n = fbm(vec3(p, uTime * 0.02 + vWorld.y), 5) * 0.5 + 0.5;
          float a = smoothstep(0.5, 0.9, n) * uDensity;
          float d = length(cameraPosition.xz - vWorld.xz);
          a *= smoothstep(4.0, 30.0, d);
          gl_FragColor = vec4(uColor, a * 0.55);
        }`,
    });
    for (const y of [4, 11, 19]) {
      const g = new THREE.PlaneGeometry(1200, 1200, 1, 1);
      g.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(g, this.mistMat);
      mesh.position.y = y;
      mesh.frustumCulled = false;
      this.mist.push(mesh);
    }

    // Grulla: cuerpo y dos alas triangulares; el shader las bate.
    const crane = new THREE.BufferGeometry();
    const v = new Float32Array([
      // cuerpo (rombo alargado)
      0, 0, 1.4, -0.12, 0, 0, 0.12, 0, 0, 0, 0, -1.2, -0.12, 0, 0, 0.12, 0, 0,
      // ala izquierda
      -0.1, 0, 0.35, -2.4, 0, -0.2, -0.1, 0, -0.35,
      // ala derecha
      0.1, 0, 0.35, 0.1, 0, -0.35, 2.4, 0, -0.2,
    ]);
    crane.setAttribute('position', new THREE.BufferAttribute(v, 3));
    this.craneMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uPaper: { value: new THREE.Color() }, uFogDensity: { value: 0.004 } },
      vertexShader: /* glsl */ `
        uniform float uTime; varying vec3 vWorld;
        void main(){
          vec3 p = position;
          float phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;
          float flap = sin(uTime * 4.2 + phase);
          p.y += abs(p.x) * flap * 0.55;
          vec4 wp = instanceMatrix * vec4(p, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform vec3 uPaper; uniform float uFogDensity; varying vec3 vWorld;
        void main(){
          float d = length(cameraPosition - vWorld);
          gl_FragColor = vec4(mix(uColor, uPaper, 1.0 - exp(-pow(d * uFogDensity, 1.3))), 1.0);
        }`,
    });
    this.cranes = new THREE.InstancedMesh(crane, this.craneMat, FLOCKS * PER_FLOCK + PER_FLOCK);
    this.cranes.frustumCulled = false;
    for (let f = 0; f < FLOCKS; f++) {
      this.flocks.push({ x: (rnd() - 0.5) * 200, y: 34 + rnd() * 18, z: (rnd() - 0.5) * 200, heading: rnd() * Math.PI * 2, turn: (rnd() - 0.5) * 0.12, speed: 7 + rnd() * 4, born: 0, transient: false });
    }

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(800, 800, 200, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 90;
    this.ridge.frustumCulled = false;

    this.petals = new Particles({
      max: 900,
      baseSize: 1.6,
      additive: false,
      shape: 'petal',
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 80, Math.random() * 30, (Math.random() - 0.5) * 80);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.y = mod(p.y - t * (0.5 + aRand.y * 0.6), 30.0) + uCenter.y - 18.0;
        q.x += sin(t * 0.6 + aRand.x * 6.28) * 2.0 + t * 0.5;
        q.xz = mod(q.xz - uCenter.xz + 40.0, 80.0) - 40.0 + uCenter.xz;
        p = q;
      `,
    });

    this.scene.add(this.sky.mesh, this.ridge, this.river, this.peaks, this.pines, this.props, ...this.mist, this.cranes, this.petals.points);
  }

  interact(point: THREE.Vector3, time: number) {
    // Una sola bandada «de toque» a la vez: la nueva reemplaza a la anterior.
    this.flocks = this.flocks.filter((f) => !f.transient);
    this.flocks.push({ x: point.x, y: Math.max(point.y, 12), z: point.z, heading: Math.random() * Math.PI * 2, turn: 0.02, speed: 11, born: time, transient: true });
  }

  update(dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.paper.copy(c.bg).lerp(new THREE.Color('#ffffff'), 0.1);
    this.top.copy(c.bg).lerp(c.secondary, 0.12);
    const fog = (0.0009 + p.fogDensity * 0.0026) / p.depth;

    this.sky.update(camera, time, this.top, this.paper, c.lightDir, c.accent, p.lightIntensity, this.paper);
    for (const mat of [this.peakMat, this.riverMat]) {
      const u = mat.uniforms;
      setColor(u.uInk, c.primary);
      setColor(u.uWash, c.secondary);
      setColor(u.uPaper, this.paper);
      u.uFogDensity.value = fog;
      u.uMistLine.value = 1 + p.fogDensity * 10;
      (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    }
    this.peakMat.uniforms.uDetail.value = p.complexity;
    this.riverMat.uniforms.uTime.value = time;
    this.peaks.scale.set(1, 0.75 + p.scale * 0.25, 1);
    this.pines.scale.copy(this.peaks.scale);
    this.props.scale.copy(this.peaks.scale);

    this.mistMat.uniforms.uTime.value = time * (0.5 + p.turbulence);
    setColor(this.mistMat.uniforms.uColor, this.paper);
    this.mistMat.uniforms.uDensity.value = 0.25 + p.fogDensity * 0.8;
    for (const mesh of this.mist) {
      mesh.position.x = camera.position.x;
      mesh.position.z = camera.position.z;
    }

    // Grullas: vuelo en V con giros suaves; la bandada de un toque se aleja y se pierde.
    const step = Math.min(dt, 0.05) * p.speed;
    let n = 0;
    this.flocks = this.flocks.filter((f) => !f.transient || time - f.born < 30);
    for (const f of this.flocks) {
      f.heading += f.turn * step;
      f.x += Math.sin(f.heading) * f.speed * step;
      f.z += Math.cos(f.heading) * f.speed * step;
      if (f.transient) f.y += step * 1.5;
      if (!f.transient && Math.hypot(f.x - camera.position.x, f.z - camera.position.z) > 260) f.heading += Math.PI * 0.6;
      for (let k = 0; k < PER_FLOCK && n < this.cranes.instanceMatrix.count; k++) {
        const side = k === 0 ? 0 : k % 2 ? -1 : 1;
        const rank = Math.ceil(k / 2);
        const lx = side * rank * 3.2;
        const lz = -rank * 2.6;
        const sin = Math.sin(f.heading);
        const cos = Math.cos(f.heading);
        this.tmp.position.set(f.x + lx * cos + lz * sin, f.y + Math.sin(time * 0.7 + k) * 0.6, f.z - lx * sin + lz * cos);
        this.tmp.rotation.set(0, f.heading, 0);
        this.tmp.scale.setScalar(1.1);
        this.tmp.updateMatrix();
        this.cranes.setMatrixAt(n++, this.tmp.matrix);
      }
    }
    this.cranes.count = n;
    this.cranes.instanceMatrix.needsUpdate = true;
    this.craneMat.uniforms.uTime.value = time;
    setColor(this.craneMat.uniforms.uColor, c.primary);
    setColor(this.craneMat.uniforms.uPaper, this.paper);
    this.craneMat.uniforms.uFogDensity.value = fog;

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.paper, 0.55));
    setColor(this.ridgeMat.uniforms.uFog, this.paper);
    this.ridgeMat.uniforms.uHeight.value = 0.3 + p.waveAmplitude * 0.12;
    this.ridgeMat.uniforms.uHaze.value = 0.6 + p.fogDensity * 0.4;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.petals.update(time, p, fog, this.paper, camera.position);
  }

  dispose() {
    this.sky.dispose();
    this.peaks.geometry.dispose();
    this.pines.geometry.dispose();
    this.peakMat.dispose();
    this.props.geometry.dispose();
    (this.props.material as THREE.Material).dispose();
    this.river.geometry.dispose();
    this.riverMat.dispose();
    this.mist.forEach((m) => m.geometry.dispose());
    this.mistMat.dispose();
    this.cranes.geometry.dispose();
    this.craneMat.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
    this.petals.dispose();
  }
}
