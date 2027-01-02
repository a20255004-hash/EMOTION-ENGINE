import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, setColor } from './common';
import { ridgeMaterial } from './orient';

const BOMBS = 90;
const PEAK = 46;

interface Bomb {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
}

/** Perfil del cono volcánico (radio según altura) compartido por la geometría y el shader. */
function coneProfile(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const y = t * PEAK;
    const r = 8 + Math.pow(1 - t, 1.6) * 92;
    pts.push(new THREE.Vector2(r, y));
  }
  // Borde y cráter hundido.
  pts.push(new THREE.Vector2(6, PEAK - 3), new THREE.Vector2(0.5, PEAK - 6));
  return pts;
}

/**
 * Volcán: un cono de basalto con ríos de lava que bajan brillando, un cráter
 * incandescente, columna de humo y ceniza, brasas que suben y un campo de
 * lava agrietada alrededor. Al tocar, el volcán entra en erupción y lanza
 * bombas de lava.
 */
export class VolcanoWorld implements World {
  readonly id = 'volcano' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.9;

  private sky = new SkyDome({ stars: 0.2, sunSize: 0.03, clouds: 0.4, sunIntensity: 1.2, halo: 0.6 });
  private cone: THREE.Mesh;
  private coneMat: THREE.ShaderMaterial;
  private field: THREE.Mesh;
  private fieldMat: THREE.ShaderMaterial;
  private bombs: THREE.InstancedMesh;
  private bombMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private bombData: Bomb[] = [];
  private smoke: Particles;
  private embers: Particles;
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 8.8 });
  private eruption = 0;
  private tmp = new THREE.Object3D();
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 22, 0),
      distance: 150,
      height: -8,
      minY: 4,
      fly: (t, out) => {
        const a = t * 0.02;
        out.pos.set(Math.sin(a) * 160, 20 + Math.sin(t * 0.1) * 4, Math.cos(a) * 160);
        out.look.set(0, 26, 0);
      },
    };

    const lavaUniforms = {
      uTime: { value: 0 },
      uRock: { value: new THREE.Color() },
      uAsh: { value: new THREE.Color() },
      uLava: { value: new THREE.Color() },
      uHot: { value: new THREE.Color() },
      uFlow: { value: 0.5 },
      uHeat: { value: 1 },
      uLightDir: { value: new THREE.Vector3() },
      uLight: { value: 1 },
      uFog: { value: new THREE.Color() },
      uFogDensity: { value: 0.003 },
    };
    this.coneMat = new THREE.ShaderMaterial({
      uniforms: lavaUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorld; varying vec3 vN;
        ${NOISE_GLSL}
        void main(){
          vec3 p = position;
          float n = snoise(p * 0.06) * 3.0 + snoise(p * 0.2) * 0.8;
          p += normal * n * smoothstep(${(PEAK - 2).toFixed(1)}, 10.0, p.y);
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uRock; uniform vec3 uAsh; uniform vec3 uLava; uniform vec3 uHot; uniform float uFlow; uniform float uHeat;
        uniform vec3 uLightDir; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld; varying vec3 vN;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          float ang = atan(vWorld.z, vWorld.x);
          float h = vWorld.y / ${PEAK.toFixed(1)};
          // Ríos de lava: canales que serpentean hacia abajo y fluyen con el tiempo.
          float channel = abs(sin(ang * 5.0 + snoise(vec3(ang * 2.0, h * 3.0, 1.0)) * 1.8));
          float river = smoothstep(0.12, 0.0, channel) * smoothstep(0.02, 0.35, h) * uFlow;
          float flow = snoise(vec3(ang * 8.0, vWorld.y * 0.15 + uTime * 0.6, 2.0)) * 0.5 + 0.5;
          float crater = smoothstep(0.86, 1.0, h);
          vec3 rock = mix(uRock, uAsh, smoothstep(0.3, 1.0, snoise(vWorld * 0.08) * 0.5 + 0.5 + h * 0.3));
          float diff = max(dot(N, uLightDir), 0.0);
          vec3 col = rock * (0.25 + diff * 0.55 * uLight);
          vec3 lava = mix(uLava, uHot, flow);
          col = mix(col, lava * (1.6 + uHeat), max(river * (0.6 + flow * 0.4), crater * 0.9));
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, (1.0 - exp(-pow(d * uFogDensity, 1.4))) * (1.0 - river * 0.6));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.cone = new THREE.Mesh(new THREE.LatheGeometry(coneProfile(), 160), this.coneMat);

    this.fieldMat = new THREE.ShaderMaterial({
      uniforms: lavaUniforms,
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uRock; uniform vec3 uAsh; uniform vec3 uLava; uniform vec3 uHot; uniform float uHeat; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          vec2 p = vWorld.xz;
          // Corteza de lava enfriada con grietas incandescentes (celdas de Voronoi aproximadas).
          float n = snoise(vec3(p * 0.08, 0.0));
          float cracks = smoothstep(0.08, 0.0, abs(snoise(vec3(p * 0.12, uTime * 0.03)))) * smoothstep(0.0, 0.3, snoise(vec3(p * 0.02, 5.0)) + 0.2);
          vec3 col = mix(uRock, uAsh, n * 0.5 + 0.5) * (0.3 + 0.3 * uLight);
          float pulse = 0.7 + 0.3 * sin(uTime * 1.5 + n * 6.0);
          col += mix(uLava, uHot, pulse) * cracks * (0.9 + uHeat) * pulse;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const fGeo = new THREE.PlaneGeometry(1600, 1600, 1, 1);
    fGeo.rotateX(-Math.PI / 2);
    this.field = new THREE.Mesh(fGeo, this.fieldMat);

    this.bombs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.bombMat, BOMBS);
    this.bombs.frustumCulled = false;
    this.bombs.count = 0;

    this.smoke = new Particles({
      max: 1400,
      baseSize: 22,
      additive: false,
      seed: (_i, p, r) => {
        p.set(0, Math.random(), 0);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed * 0.35 + aRand.x * 40.0;
        float life = fract(t / 40.0);
        float hgt = life * 160.0;
        vec3 q = vec3(0.0, ${PEAK.toFixed(1)} + hgt, 0.0);
        float spread = 4.0 + hgt * 0.35;
        q.x += (aRand.y - 0.5) * spread + hgt * 0.5;
        q.z += (aRand.z - 0.5) * spread;
        q += vec3(snoise(vec3(aRand.xy * 10.0, t * 0.05)), 0.0, snoise(vec3(aRand.zw * 10.0, t * 0.05))) * spread * 0.3;
        p = q;
      `,
    });
    this.smoke.material.uniforms.uOpacity.value = 0.35;
    this.embers = new Particles({
      max: 2200,
      baseSize: 1.4,
      seed: (_i, p, r) => {
        p.set(0, 0, 0);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed + aRand.x * 12.0;
        float life = fract(t / 12.0);
        float ang = aRand.y * 6.2831;
        float rr = aRand.z * 9.0 + life * 20.0;
        vec3 q = vec3(cos(ang) * rr, ${PEAK.toFixed(1)} - 2.0 + life * 70.0 - life * life * 30.0, sin(ang) * rr);
        q.x += life * 18.0;
        p = q;
      `,
    });

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(800, 800, 160, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 60;
    this.ridge.frustumCulled = false;

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.003);
    this.scene.add(this.sky.mesh, this.ridge, this.field, this.cone, this.bombs, this.smoke.points, this.embers.points);
  }

  interact(_point: THREE.Vector3, _time: number) {
    this.eruption = 1;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 18 + Math.random() * 26;
      const b: Bomb = { x: 0, y: PEAK - 2, z: 0, vx: Math.cos(a) * speed * 0.45, vy: 30 + Math.random() * 30, vz: Math.sin(a) * speed * 0.45, life: 0, size: 0.6 + Math.random() * 1.4 };
      if (this.bombData.length >= BOMBS) this.bombData.shift();
      this.bombData.push(b);
    }
  }

  update(dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.45);
    this.horizon.copy(c.bg).lerp(c.primary, 0.15);
    const fog = (0.0012 + p.fogDensity * 0.004) / p.depth;
    const step = Math.min(dt, 0.05) * p.speed;
    this.eruption *= Math.exp(-step * 0.5);

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, c.secondary.clone().lerp(c.bg, 0.3));
    const u = this.coneMat.uniforms;
    u.uTime.value = time;
    (u.uRock.value as THREE.Color).copy(c.secondary).multiplyScalar(0.5);
    (u.uAsh.value as THREE.Color).copy(c.secondary).lerp(c.bg, 0.25);
    setColor(u.uLava, c.primary);
    setColor(u.uHot, c.accent);
    u.uFlow.value = 0.35 + p.complexity * 0.65;
    u.uHeat.value = p.intensity * 0.6 + this.eruption * 1.5;
    (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    u.uLight.value = p.lightIntensity;
    setColor(u.uFog, this.horizon);
    u.uFogDensity.value = fog;
    this.cone.scale.setScalar(0.8 + p.scale * 0.2);

    // Bombas de lava: tiro parabólico, se enfrían y desaparecen al caer.
    let n = 0;
    this.bombData = this.bombData.filter((b) => b.y > -2 && b.life < 8);
    for (const b of this.bombData) {
      b.life += step;
      b.vy -= 22 * step;
      b.x += b.vx * step;
      b.y += b.vy * step;
      b.z += b.vz * step;
      this.tmp.position.set(b.x, b.y, b.z);
      this.tmp.scale.setScalar(b.size * (1 - b.life / 10));
      this.tmp.updateMatrix();
      this.bombs.setMatrixAt(n++, this.tmp.matrix);
    }
    this.bombs.count = n;
    this.bombs.instanceMatrix.needsUpdate = true;
    this.bombMat.color.copy(c.accent).lerp(c.primary, 0.3).multiplyScalar(2);

    this.smoke.update(time, { ...p, particleColor: '#' + c.secondary.clone().lerp(c.bg, 0.55).getHexString(), accentColor: '#' + c.bg.getHexString() }, fog * 0.4, this.horizon);
    this.embers.update(time, { ...p, particleDensity: Math.min(1, p.particleDensity + this.eruption * 0.6), particleSpeed: p.particleSpeed * (1 + this.eruption), particleColor: p.accentColor, accentColor: p.primaryColor }, fog * 0.4, this.horizon);

    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.8;
    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.4));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.22 + p.waveAmplitude * 0.08;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;
  }

  dispose() {
    this.sky.dispose();
    this.cone.geometry.dispose();
    this.coneMat.dispose();
    this.field.geometry.dispose();
    this.fieldMat.dispose();
    this.bombs.geometry.dispose();
    this.bombMat.dispose();
    this.smoke.dispose();
    this.embers.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
  }
}
