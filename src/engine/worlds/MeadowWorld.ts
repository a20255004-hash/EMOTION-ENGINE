import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { merge, ridgeMaterial, roughen, tint } from './orient';

const STALKS = 26000;
const FIELD = 140;

function ground(x: number, z: number) {
  return Math.sin(x * 0.02) * 3 + Math.cos(z * 0.025) * 2.4 + Math.sin((x - z) * 0.045) * 0.9;
}
const GROUND_GLSL = /* glsl */ `float ground(vec2 p){ return sin(p.x * 0.02) * 3.0 + cos(p.y * 0.025) * 2.4 + sin((p.x - p.y) * 0.045) * 0.9; }`;

/**
 * Pradera de lavanda al atardecer: hileras de lavanda que ondulan con el
 * viento sobre colinas suaves, un árbol solitario, una casa de piedra a lo
 * lejos, luz dorada y mariposas. Al tocar, una ráfaga levanta una nube de
 * mariposas desde ese punto.
 */
export class MeadowWorld implements World {
  readonly id = 'meadow' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.5;

  private sky = new SkyDome({ stars: 0, sunSize: 0.045, clouds: 0.35, sunIntensity: 2.2, halo: 1.1 });
  private field: THREE.Mesh;
  private fieldMat: THREE.ShaderMaterial;
  private stalks: THREE.InstancedMesh;
  private stalkMat: THREE.ShaderMaterial;
  private props: THREE.Mesh;
  private propsMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private butterflies: Particles;
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 9.4 });
  private gust = new THREE.Vector4(0, 0, -100, 0);
  private hemi = new THREE.HemisphereLight('#ffffff', '#664488', 0.7);
  private sun = new THREE.DirectionalLight('#ffffff', 1.3);
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 3, 0),
      distance: 24,
      height: 2,
      minY: 1.5,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.03) * 8, 0, 60 - ((t * 0.9) % 120));
        out.pos.y = ground(out.pos.x, out.pos.z) + 2.6;
        out.look.set(out.pos.x * 0.5, 3, out.pos.z - 24);
      },
    };

    const common = {
      uTime: { value: 0 },
      uWind: { value: 0.5 },
      uGust: { value: this.gust },
      uA: { value: new THREE.Color() },
      uB: { value: new THREE.Color() },
      uSoil: { value: new THREE.Color() },
      uLightDir: { value: new THREE.Vector3() },
      uLightColor: { value: new THREE.Color() },
      uLight: { value: 1 },
      uFog: { value: new THREE.Color() },
      uFogDensity: { value: 0.006 },
    };

    this.fieldMat = new THREE.ShaderMaterial({
      uniforms: common,
      vertexShader: /* glsl */ `
        ${GROUND_GLSL}
        varying vec3 vWorld; varying vec3 vN;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y = ground(wp.xz);
          float e = 0.6;
          vN = normalize(vec3(ground(wp.xz - vec2(e, 0.0)) - ground(wp.xz + vec2(e, 0.0)), 2.0 * e, ground(wp.xz - vec2(0.0, e)) - ground(wp.xz + vec2(0.0, e))));
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uSoil; uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld; varying vec3 vN;
        ${NOISE_GLSL}
        void main(){
          vec2 p = vWorld.xz;
          // Hileras de lavanda vistas de lejos: franjas moradas separadas por tierra.
          float rows = smoothstep(0.25, 0.55, abs(sin(p.x * 0.9 + sin(p.y * 0.02) * 2.0)));
          float wave = snoise(vec3(p * 0.04 - uTime * 0.1, uTime * 0.05)) * 0.5 + 0.5;
          vec3 col = mix(uSoil, mix(uA, uB, wave), rows);
          float diff = max(dot(normalize(vN), uLightDir), 0.0);
          col *= 0.5 + diff * 0.6 * uLight;
          col += uLightColor * pow(1.0 - diff, 3.0) * 0.08 * uLight;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const fGeo = new THREE.PlaneGeometry(1000, 1000, 250, 250);
    fGeo.rotateX(-Math.PI / 2);
    this.field = new THREE.Mesh(fGeo, this.fieldMat);
    this.field.frustumCulled = false;

    // Tallos de lavanda cerca de la cámara: láminas con espiga morada que se mecen.
    const stalkGeo = new THREE.PlaneGeometry(0.09, 1, 1, 4);
    stalkGeo.translate(0, 0.5, 0);
    this.stalkMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: common,
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uWind; uniform vec4 uGust;
        ${GROUND_GLSL}
        ${NOISE_GLSL}
        varying float vY; varying vec3 vWorld; varying float vSeed;
        void main(){
          vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          float k = position.y * position.y;
          float sway = sin(uTime * 1.6 + base.x * 0.3 + base.z * 0.2) * 0.25 + snoise(vec3(base.xz * 0.05, uTime * 0.3)) * 0.35;
          float age = uTime - uGust.z;
          float g = (age > 0.0 && age < 5.0) ? exp(-length(base.xz - uGust.xy) * 0.12) * sin(age * 5.0) * exp(-age) * uGust.w * 2.0 : 0.0;
          wp.x += (sway * uWind + g) * k;
          wp.z += sway * uWind * 0.4 * k;
          wp.y += ground(base.xz);
          vY = position.y; vWorld = wp.xyz; vSeed = fract(base.x * 0.31 + base.z * 0.17);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA; uniform vec3 uB; uniform vec3 uSoil; uniform vec3 uLightColor; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying float vY; varying vec3 vWorld; varying float vSeed;
        void main(){
          vec3 stem = mix(vec3(0.2, 0.3, 0.18), vec3(0.34, 0.44, 0.26), vY);
          float spike = smoothstep(0.32, 0.45, vY);
          vec3 col = mix(stem, mix(uA, uB, vSeed), spike) * (0.55 + 0.45 * uLight);
          col += uLightColor * spike * 0.15 * uLight;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.stalks = new THREE.InstancedMesh(stalkGeo, this.stalkMat, STALKS);
    this.stalks.frustumCulled = false;
    const rnd = seeded(321);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < STALKS; i++) {
      // En hileras, como la pradera vista de lejos.
      const row = Math.round((rnd() - 0.5) * FIELD * 0.9 / 3.49) * 3.49;
      const x = row + (rnd() - 0.5) * 1.2;
      const z = (rnd() - 0.5) * FIELD;
      e.set((rnd() - 0.5) * 0.3, rnd() * Math.PI, (rnd() - 0.5) * 0.3);
      q.setFromEuler(e);
      const h = 0.7 + rnd() * 0.6;
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(1, h, 1));
      this.stalks.setMatrixAt(i, m);
    }

    // Árbol solitario y casa de piedra lejana.
    const parts: THREE.BufferGeometry[] = [];
    const tx = 24;
    const tz = -30;
    const ty = ground(tx, tz);
    const trunk = new THREE.CylinderGeometry(0.6, 1, 7, 8);
    trunk.translate(tx, ty + 3.5, tz);
    parts.push(tint(trunk, '#4a3a2c'));
    for (let k = 0; k < 7; k++) {
      const crown = roughen(new THREE.IcosahedronGeometry(1, 2), 0.2, 2.4, k);
      const rr = 3 + rnd() * 2.5;
      crown.scale(rr, rr * 0.75, rr);
      crown.translate(tx + (rnd() - 0.5) * 7, ty + 8 + rnd() * 3, tz + (rnd() - 0.5) * 7);
      parts.push(tint(crown, new THREE.Color('#4f6e34').lerp(new THREE.Color('#8aa24f'), rnd()), 0.45));
    }
    const hx = -60;
    const hz = -110;
    const hy = ground(hx, hz);
    const house = new THREE.BoxGeometry(12, 7, 9);
    house.translate(hx, hy + 3.5, hz);
    parts.push(tint(house, '#d9c4a0', 0.25));
    const roof = new THREE.CylinderGeometry(0.01, 8, 4, 4, 1);
    roof.rotateY(Math.PI / 4);
    roof.scale(1.1, 1, 0.85);
    roof.translate(hx, hy + 9, hz);
    parts.push(tint(roof, '#b55a3a'));
    for (let i = 0; i < 18; i++) {
      const cx = hx + 20 + (rnd() - 0.5) * 80;
      const cz = hz - 10 - rnd() * 60;
      const cypress = new THREE.ConeGeometry(1.4, 10 + rnd() * 5, 8);
      cypress.translate(cx, ground(cx, cz) + 6, cz);
      parts.push(tint(cypress, '#3d5a2e', 0.4));
    }
    this.props = new THREE.Mesh(merge(parts), this.propsMat);

    this.butterflies = new Particles({
      max: 1400,
      baseSize: 1.4,
      additive: false,
      shape: 'petal',
      uniforms: { uGust: { value: this.gust } },
      header: /* glsl */ `uniform vec4 uGust;`,
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 80, 0.6 + Math.random() * 4, (Math.random() - 0.5) * 80);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.x += snoise(vec3(p.xz * 0.05, t * 0.15 + aRand.x)) * 6.0;
        q.z += snoise(vec3(p.zx * 0.05, t * 0.15 + aRand.y)) * 6.0;
        q.y += abs(sin(t * (3.0 + aRand.z * 3.0) + aRand.w * 6.28)) * 0.5 + 1.2;
        float age = uTime - uGust.z;
        if (age > 0.0 && age < 8.0) {
          vec2 dir = q.xz - uGust.xy;
          float d = length(dir);
          float lift = exp(-d * 0.06) * (1.0 - age / 8.0) * uGust.w;
          q.xz += normalize(dir + 1e-3) * lift * age * 2.5;
          q.y += lift * age * 2.0;
        }
        q.xz = mod(q.xz - uCenter.xz + 40.0, 80.0) - 40.0 + uCenter.xz;
        p = q;
      `,
    });

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 140, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 50;
    this.ridge.frustumCulled = false;

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.006);
    this.scene.add(this.sky.mesh, this.ridge, this.field, this.stalks, this.props, this.butterflies.points, this.hemi, this.sun);
  }

  interact(point: THREE.Vector3, time: number) {
    this.gust.set(point.x, point.z, time, 1);
  }

  update(_dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.3);
    this.horizon.copy(c.bg).lerp(c.light, 0.4);
    const fog = (0.002 + p.fogDensity * 0.01) / p.depth;

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, c.bg.clone().lerp(c.light, 0.5));
    const u = this.fieldMat.uniforms; // compartidos con los tallos
    u.uTime.value = time;
    u.uWind.value = 0.3 + p.turbulence * 0.8 + p.waveAmplitude * 0.3;
    setColor(u.uA, c.primary);
    (u.uB.value as THREE.Color).copy(c.primary).lerp(c.accent, 0.45);
    (u.uSoil.value as THREE.Color).set('#6b7a44').lerp(c.secondary, 0.25);
    (u.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    setColor(u.uLightColor, c.light);
    u.uLight.value = p.lightIntensity;
    setColor(u.uFog, this.horizon);
    u.uFogDensity.value = fog;
    this.stalks.count = Math.round(STALKS * (0.35 + p.complexity * 0.65));

    this.hemi.color.copy(c.bg).lerp(c.light, 0.5);
    this.hemi.groundColor.copy(c.primary).multiplyScalar(0.5);
    this.hemi.intensity = 0.55 + p.ambientIntensity * 0.8;
    this.sun.color.copy(c.light);
    this.sun.intensity = p.lightIntensity * 1.5;
    this.sun.position.copy(c.lightDir).multiplyScalar(60);
    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.8;

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.45));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.2 + p.waveAmplitude * 0.08;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.butterflies.update(time, p, fog * 0.6, this.horizon, camera.position);
  }

  dispose() {
    this.sky.dispose();
    this.field.geometry.dispose();
    this.fieldMat.dispose();
    this.stalks.geometry.dispose();
    this.stalkMat.dispose();
    this.props.geometry.dispose();
    this.propsMat.dispose();
    this.butterflies.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
  }
}
