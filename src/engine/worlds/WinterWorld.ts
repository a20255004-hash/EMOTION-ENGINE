import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { merge, ridgeMaterial, tint } from './orient';

const PINES = 280;

function snowGround(x: number, z: number) {
  return Math.sin(x * 0.03) * 1.6 + Math.cos(z * 0.035 + 0.5) * 1.4 + Math.sin((x + z) * 0.08) * 0.4;
}
const SNOW_GLSL = /* glsl */ `float snowGround(vec2 p){ return sin(p.x * 0.03) * 1.6 + cos(p.y * 0.035 + 0.5) * 1.4 + sin((p.x + p.y) * 0.08) * 0.4; }`;

/**
 * Bosque nevado al anochecer: abetos cargados de nieve, un lago helado, una
 * cabaña con las ventanas encendidas y humo en la chimenea, nieve que cae
 * despacio y un cielo azul de hora azul. Al tocar, una ventisca levanta un
 * remolino de nieve desde ese punto.
 */
export class WinterWorld implements World {
  readonly id = 'winter' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.45;

  private sky = new SkyDome({ stars: 0.6, sunSize: 0.03, clouds: 0.25, sunIntensity: 1.2, halo: 0.6 });
  private ground: THREE.Mesh;
  private groundMat: THREE.ShaderMaterial;
  private pines: THREE.InstancedMesh;
  private pineMat: THREE.ShaderMaterial;
  private cabin: THREE.Mesh;
  private cabinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private windows: THREE.Mesh;
  private windowMat = new THREE.MeshBasicMaterial({ color: '#ffc46b' });
  private smoke: Particles;
  private snow: Particles;
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 2.2, snow: true });
  private gust = new THREE.Vector4(0, 0, -100, 0);
  private hemi = new THREE.HemisphereLight('#ffffff', '#8899bb', 0.8);
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 4, -6),
      distance: 30,
      height: 3,
      minY: 2,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.03) * 12, 0, 70 - ((t * 0.8) % 140));
        out.pos.y = snowGround(out.pos.x, out.pos.z) + 3;
        out.look.set(out.pos.x * 0.5, 4, out.pos.z - 26);
      },
    };

    this.groundMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSnow: { value: new THREE.Color() },
        uShade: { value: new THREE.Color() },
        uIce: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uLight: { value: 1 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.006 },
      },
      vertexShader: /* glsl */ `
        ${SNOW_GLSL}
        varying vec3 vWorld; varying vec3 vN; varying float vLake;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float lake = smoothstep(26.0, 20.0, length(wp.xz - vec2(-10.0, 34.0)));
          wp.y = mix(snowGround(wp.xz), -1.6, lake);
          float e = 0.6;
          vN = normalize(vec3(snowGround(wp.xz - vec2(e, 0.0)) - snowGround(wp.xz + vec2(e, 0.0)), 2.0 * e, snowGround(wp.xz - vec2(0.0, e)) - snowGround(wp.xz + vec2(0.0, e))));
          vN = normalize(mix(vN, vec3(0.0, 1.0, 0.0), lake));
          vLake = lake; vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uSnow; uniform vec3 uShade; uniform vec3 uIce; uniform vec3 uLightDir; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld; varying vec3 vN; varying float vLake;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          float diff = max(dot(N, uLightDir), 0.0);
          vec3 col = mix(uShade, uSnow, 0.45 + diff * 0.55 * uLight);
          // Destellos de cristales de nieve.
          float sparkle = step(0.992, fract(sin(dot(floor(vWorld.xz * 9.0), vec2(12.9898, 78.233))) * 43758.5453)) * (0.5 + 0.5 * sin(uTime * 4.0 + vWorld.x * 3.0));
          col += sparkle * 0.6 * uLight;
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(V.y, 0.0), 3.0);
          float cracks = smoothstep(0.05, 0.0, abs(snoise(vec3(vWorld.xz * 0.25, 1.0)))) * 0.3;
          vec3 ice = mix(uIce, uSnow, fres * 0.6) + cracks;
          col = mix(col, ice, vLake);
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const gGeo = new THREE.PlaneGeometry(900, 900, 280, 280);
    gGeo.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(gGeo, this.groundMat);
    this.ground.frustumCulled = false;

    // Abeto: tres conos apilados; el shader pone nieve en las caras de arriba.
    const pineGeo = merge(
      [
        [3, 4.2, 2.6],
        [2.3, 3.6, 5],
        [1.5, 3, 7.2],
      ].map(([r, h, y]) => {
        const g = new THREE.ConeGeometry(r, h, 9);
        g.translate(0, y, 0);
        return tint(g, '#ffffff');
      }),
    );
    const trunkPart = new THREE.CylinderGeometry(0.3, 0.4, 2, 6);
    trunkPart.translate(0, 1, 0);
    const fullPine = merge([pineGeo, tint(trunkPart, '#5a4030')]);
    this.pineMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGreen: { value: new THREE.Color() }, uSnow: { value: new THREE.Color() }, uLightDir: { value: new THREE.Vector3() }, uLight: { value: 1 }, uFog: { value: new THREE.Color() }, uFogDensity: { value: 0.006 }, uWind: { value: 0.3 } },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uWind;
        attribute vec3 color;
        varying vec3 vN; varying vec3 vWorld; varying vec3 vColor; varying float vY;
        void main(){
          vec3 p = position;
          vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          p.x += sin(uTime * 0.8 + base.x * 0.2) * 0.04 * p.y * uWind;
          vec4 wp = instanceMatrix * vec4(p, 1.0);
          vN = normalize(mat3(instanceMatrix) * normal);
          vWorld = wp.xyz; vColor = color; vY = position.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uGreen; uniform vec3 uSnow; uniform vec3 uLightDir; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vN; varying vec3 vWorld; varying vec3 vColor; varying float vY;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          bool trunk = vColor.r < 0.9;
          float snowy = smoothstep(0.35, 0.7, N.y + snoise(vWorld * 0.9) * 0.25);
          vec3 col = trunk ? vColor : mix(uGreen * (0.7 + 0.3 * smoothstep(0.0, 8.0, vY)), uSnow, snowy);
          col *= 0.5 + max(dot(N, uLightDir), 0.0) * 0.5 * uLight + 0.15;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.pines = new THREE.InstancedMesh(fullPine, this.pineMat, PINES);
    this.pines.frustumCulled = false;
    const rnd = seeded(1212);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < PINES; i++) {
      let x = 0;
      let z = 0;
      do {
        x = (rnd() - 0.5) * 200;
        z = (rnd() - 0.5) * 200;
      } while (Math.hypot(x, z + 6) < 40 || Math.hypot(x + 10, z - 34) < 28);
      const s = 0.8 + rnd() * 1.1;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, snowGround(x, z) - 0.3, z), q, new THREE.Vector3(s, s * (0.9 + rnd() * 0.4), s));
      this.pines.setMatrixAt(i, m);
    }

    // Cabaña de troncos con tejado nevado y chimenea.
    const cx = 14;
    const cz = -18;
    const cy = snowGround(cx, cz);
    const parts: THREE.BufferGeometry[] = [];
    const walls = new THREE.BoxGeometry(10, 5, 8);
    walls.translate(cx, cy + 2.5, cz);
    parts.push(tint(walls, '#7a5234', 0.3));
    for (const side of [-1, 1]) {
      const slope = new THREE.BoxGeometry(11.5, 0.6, 6);
      slope.rotateX(side * 0.62);
      slope.translate(cx, cy + 6.3, cz + side * 2.3);
      parts.push(tint(slope, '#f4f7fb'));
    }
    const chimney = new THREE.BoxGeometry(1.2, 4, 1.2);
    chimney.translate(cx + 3, cy + 7, cz - 1.5);
    parts.push(tint(chimney, '#8a8a8a', 0.3));
    this.cabin = new THREE.Mesh(merge(parts), this.cabinMat);
    const winGeo = merge(
      [
        [cx - 2.5, cz + 4.02],
        [cx + 2.5, cz + 4.02],
      ].map(([x, z]) => {
        const g = new THREE.PlaneGeometry(1.8, 1.6);
        g.translate(x, cy + 2.6, z);
        return tint(g, '#ffffff');
      }),
    );
    this.windows = new THREE.Mesh(winGeo, this.windowMat);

    this.smoke = new Particles({
      max: 300,
      baseSize: 7,
      additive: false,
      seed: (_i, p, r) => {
        p.set(0, 0, 0);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed * 0.4 + aRand.x * 10.0;
        float life = fract(t / 10.0);
        vec3 q = vec3(${(cx + 3).toFixed(1)}, ${(cy + 9).toFixed(1)} + life * 22.0, ${(cz - 1.5).toFixed(1)});
        q.x += life * 8.0 + (aRand.y - 0.5) * life * 5.0;
        q.z += (aRand.z - 0.5) * life * 5.0;
        p = q;
      `,
    });
    this.smoke.material.uniforms.uOpacity.value = 0.4;

    this.snow = new Particles({
      max: 9000,
      baseSize: 1,
      additive: false,
      uniforms: { uGust: { value: this.gust } },
      header: /* glsl */ `uniform vec4 uGust;`,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 100, Math.random() * 40, (Math.random() - 0.5) * 100);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.y = mod(p.y - t * (0.8 + aRand.y * 0.8), 40.0) + uCenter.y - 14.0;
        q.x += sin(t * 0.5 + aRand.x * 6.28) * 1.5 + snoise(vec3(p.xz * 0.04, t * 0.1)) * 2.5;
        float age = uTime - uGust.z;
        if (age > 0.0 && age < 6.0) {
          vec2 dir = q.xz - uGust.xy;
          float d = length(dir);
          float swirl = exp(-d * 0.08) * (1.0 - age / 6.0) * uGust.w;
          float ang = swirl * age * 3.0;
          q.xz = uGust.xy + mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * dir * (1.0 + swirl * 0.5);
          q.y += swirl * age * 3.0;
        }
        q.xz = mod(q.xz - uCenter.xz + 50.0, 100.0) - 50.0 + uCenter.xz;
        p = q;
      `,
    });

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 200, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 80;
    this.ridge.frustumCulled = false;

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.006);
    this.scene.add(this.sky.mesh, this.ridge, this.ground, this.pines, this.cabin, this.windows, this.smoke.points, this.snow.points, this.hemi);
  }

  interact(point: THREE.Vector3, time: number) {
    this.gust.set(point.x, point.z, time, 1);
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.4);
    this.horizon.copy(c.bg).lerp(c.light, 0.25);
    const fog = (0.0012 + p.fogDensity * 0.005) / p.depth;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, c.bg.clone().lerp(new THREE.Color('#ffffff'), 0.4));
    const g = this.groundMat.uniforms;
    g.uTime.value = time;
    (g.uSnow.value as THREE.Color).set('#ffffff').lerp(c.light, 0.15);
    (g.uShade.value as THREE.Color).copy(c.bg).lerp(c.secondary, 0.6);
    (g.uIce.value as THREE.Color).copy(c.primary).lerp(c.secondary, 0.3);
    (g.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    g.uLight.value = p.lightIntensity;
    setColor(g.uFog, this.horizon);
    g.uFogDensity.value = fog;

    const pu = this.pineMat.uniforms;
    pu.uTime.value = time;
    (pu.uGreen.value as THREE.Color).set('#1f3d2c').lerp(c.secondary, 0.15);
    (pu.uSnow.value as THREE.Color).set('#f5f8ff');
    (pu.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    pu.uLight.value = p.lightIntensity;
    setColor(pu.uFog, this.horizon);
    pu.uFogDensity.value = fog;
    pu.uWind.value = 0.2 + p.turbulence;
    this.pines.count = Math.round(PINES * (0.4 + p.complexity * 0.6));

    this.windowMat.color.copy(c.accent).multiplyScalar(1.3 + p.intensity * 0.8 + 0.1 * Math.sin(time * 7) * Math.sin(time * 3.1));
    this.hemi.color.copy(c.bg).lerp(new THREE.Color('#ffffff'), 0.4);
    this.hemi.groundColor.copy(c.secondary);
    this.hemi.intensity = 0.7 + p.ambientIntensity * 0.7;
    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.8;

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.35));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.32 + p.waveAmplitude * 0.1;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.smoke.update(time, { ...p, particleDensity: 1, particleColor: '#d8dde6', accentColor: '#ffffff' }, fog * 0.5, this.horizon);
    this.snow.update(time, p, fog * 0.6, this.horizon, camera.position);
  }

  dispose() {
    this.sky.dispose();
    this.ground.geometry.dispose();
    this.groundMat.dispose();
    this.pines.geometry.dispose();
    this.pineMat.dispose();
    this.cabin.geometry.dispose();
    this.cabinMat.dispose();
    this.windows.geometry.dispose();
    this.windowMat.dispose();
    this.smoke.dispose();
    this.snow.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
  }
}
