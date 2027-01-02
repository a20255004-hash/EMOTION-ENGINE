import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { RIPPLE_GLSL, Ripples, merge, ridgeMaterial, roughen, tint } from './orient';

const FALL_Z = -40;
const FALL_H = 48;
const FALL_W = 16;

/**
 * Cascada en la selva: un salto de agua que cae desde un acantilado de roca
 * con musgo, espuma y bruma en la base, un arcoíris suspendido en el rocío,
 * una poza que se ondula y vegetación tropical alrededor. Al tocar, el agua
 * salpica y el arcoíris se enciende.
 */
export class WaterfallWorld implements World {
  readonly id = 'waterfall' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.45;

  private sky = new SkyDome({ stars: 0, sunSize: 0.035, clouds: 0.5, sunIntensity: 2, halo: 0.8 });
  private cliff: THREE.Mesh;
  private cliffMat: THREE.ShaderMaterial;
  private fall: THREE.Mesh;
  private fallMat: THREE.ShaderMaterial;
  private pool: THREE.Mesh;
  private poolMat: THREE.ShaderMaterial;
  private rainbow: THREE.Mesh;
  private rainbowMat: THREE.ShaderMaterial;
  private jungle: THREE.Mesh;
  private jungleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private mist: Particles;
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 6.6 });
  private hemi = new THREE.HemisphereLight('#ffffff', '#335533', 0.7);
  private sun = new THREE.DirectionalLight('#ffffff', 1.2);
  private ripples = new Ripples();
  private glow = 0;
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 20, FALL_Z),
      distance: 74,
      height: -8,
      minY: 2,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.05) * 14, 6 + Math.sin(t * 0.1) * 2, 40 - ((t * 0.5) % 50));
        out.look.set(0, 20, FALL_Z);
      },
    };

    const rockUniforms = {
      uTime: { value: 0 },
      uRock: { value: new THREE.Color() },
      uMoss: { value: new THREE.Color() },
      uLightDir: { value: new THREE.Vector3() },
      uLight: { value: 1 },
      uFog: { value: new THREE.Color() },
      uFogDensity: { value: 0.004 },
    };
    // Acantilado en arco que abraza la poza.
    this.cliffMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: rockUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorld; varying vec3 vN;
        ${NOISE_GLSL}
        void main(){
          vec3 p = position;
          float n = snoise(p * 0.05) * 4.0 + snoise(p * 0.18) * 1.2;
          p += normal * n;
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uRock; uniform vec3 uMoss; uniform vec3 uLightDir; uniform float uLight; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld; varying vec3 vN;
        ${NOISE_GLSL}
        void main(){
          vec3 N = normalize(vN);
          float strata = snoise(vec3(vWorld.x * 0.02, vWorld.y * 0.35, vWorld.z * 0.02)) * 0.5 + 0.5;
          float moss = smoothstep(0.1, 0.6, snoise(vWorld * 0.06) * 0.5 + 0.5) * (1.0 - smoothstep(30.0, 52.0, vWorld.y) * 0.5);
          vec3 col = mix(uRock * (0.7 + strata * 0.4), uMoss, moss * 0.75);
          float diff = abs(dot(N, uLightDir));
          col *= 0.35 + diff * 0.6 * uLight;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const cliffGeo = new THREE.CylinderGeometry(70, 80, 60, 64, 24, true, Math.PI * 0.62, Math.PI * 0.76);
    cliffGeo.translate(0, 26, FALL_Z + 70);
    this.cliff = new THREE.Mesh(cliffGeo, this.cliffMat);

    // Cortina de agua: franjas que bajan deprisa, espuma en los bordes.
    this.fallMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uWater: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() }, uSpeed: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += (1.0 - uv.y) * (1.0 - uv.y) * 6.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uWater; uniform vec3 uFoam; uniform float uSpeed; varying vec2 vUv;
        ${NOISE_GLSL}
        void main(){
          float streak = snoise(vec3(vUv.x * 28.0, vUv.y * 3.0 + uTime * 2.6 * uSpeed, 0.0)) * 0.5 + 0.5;
          float fine = snoise(vec3(vUv.x * 80.0, vUv.y * 10.0 + uTime * 4.0 * uSpeed, 3.0)) * 0.5 + 0.5;
          float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          float foam = smoothstep(0.55, 0.9, streak * 0.7 + fine * 0.3) + smoothstep(0.25, 0.0, vUv.y) * 0.8;
          vec3 col = mix(uWater, uFoam, clamp(foam, 0.0, 1.0));
          float a = edge * (0.55 + foam * 0.45);
          gl_FragColor = vec4(col, a);
        }`,
    });
    const fallGeo = new THREE.PlaneGeometry(FALL_W, FALL_H, 20, 30);
    fallGeo.translate(0, FALL_H / 2, 0);
    this.fall = new THREE.Mesh(fallGeo, this.fallMat);
    this.fall.position.set(0, 0, FALL_Z);

    this.poolMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRipples: this.ripples.uniform,
        uDeep: { value: new THREE.Color() },
        uSky: { value: new THREE.Color() },
        uFoam: { value: new THREE.Color() },
        uLightDir: { value: new THREE.Vector3() },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.004 },
      },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uDeep; uniform vec3 uSky; uniform vec3 uFoam; uniform vec3 uLightDir; uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld;
        ${NOISE_GLSL}
        ${RIPPLE_GLSL}
        float H(vec2 p){
          float d = length(p - vec2(0.0, ${FALL_Z.toFixed(1)}));
          float churn = sin(d * 1.4 - uTime * 5.0) * 0.06 * exp(-d * 0.05);
          return churn + snoise(vec3(p * 0.2, uTime * 0.3)) * 0.05 + rippleField(p, uTime, 5.0, 2.0, 6.0) * 0.12;
        }
        void main(){
          vec2 p = vWorld.xz;
          float e = 0.1;
          float h = H(p);
          vec3 N = normalize(vec3(h - H(p + vec2(e, 0.0)), e * 0.7, h - H(p + vec2(0.0, e))));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = 0.1 + 0.9 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
          vec3 col = mix(uDeep, uSky, fres * 0.55);
          float d = length(p - vec2(0.0, ${FALL_Z.toFixed(1)}));
          float foam = smoothstep(14.0, 2.0, d) * (0.6 + 0.4 * snoise(vec3(p * 0.6, uTime * 1.5)));
          col = mix(col, uFoam, clamp(foam, 0.0, 1.0));
          col += pow(max(dot(reflect(-V, N), uLightDir), 0.0), 120.0) * 0.8;
          float fd = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(fd * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const poolGeo = new THREE.PlaneGeometry(900, 900, 1, 1);
    poolGeo.rotateX(-Math.PI / 2);
    this.pool = new THREE.Mesh(poolGeo, this.poolMat);

    // Arcoíris: arco aditivo con el espectro, suspendido en la bruma.
    this.rainbowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uStrength: { value: 0.5 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uStrength; varying vec2 vUv;
        vec3 spectrum(float t){ return clamp(vec3(abs(t * 6.0 - 3.0) - 1.0, 2.0 - abs(t * 6.0 - 2.0), 2.0 - abs(t * 6.0 - 4.0)), 0.0, 1.0); }
        void main(){
          float band = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
          float ends = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          vec3 col = spectrum(1.0 - vUv.y) * band * ends * uStrength;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const rbGeo = new THREE.RingGeometry(18, 21, 80, 1, 0, Math.PI);
    // Reasigna las coordenadas: x recorre el arco, y cruza la banda.
    const uv = rbGeo.attributes.uv;
    const pos = rbGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      uv.setXY(i, Math.atan2(y, x) / Math.PI, (Math.hypot(x, y) - 18) / 3);
    }
    this.rainbow = new THREE.Mesh(rbGeo, this.rainbowMat);
    this.rainbow.position.set(0, 2, FALL_Z + 14);

    // Selva: copas redondas, palmeras y helechos alrededor de la poza.
    const rnd = seeded(404);
    const parts: THREE.BufferGeometry[] = [];
    const bank = new THREE.TorusGeometry(44, 8, 6, 64, Math.PI * 1.5);
    bank.rotateX(Math.PI / 2);
    bank.rotateY(-Math.PI * 0.25);
    bank.scale(1, 0.35, 1);
    bank.translate(0, 0.2, FALL_Z + 20);
    parts.push(tint(bank, '#5b6b3a', 0.4));
    for (let i = 0; i < 90; i++) {
      // Lejos, fuera del recorrido de la cámara; unos pocos enmarcan la poza a ambos lados del salto.
      let x: number;
      let z: number;
      if (i < 16) {
        x = (i % 2 ? 1 : -1) * (24 + rnd() * 14);
        z = FALL_Z + 2 + rnd() * 18;
      } else {
        const a = rnd() * Math.PI * 2;
        const r = 110 + rnd() * 40;
        x = Math.cos(a) * r;
        z = FALL_Z + 20 + Math.sin(a) * r;
      }
      const palm = rnd() < 0.3;
      const trunkH = palm ? 12 + rnd() * 8 : 4 + rnd() * 4;
      const trunk = new THREE.CylinderGeometry(0.3, 0.55, trunkH, 6);
      trunk.rotateZ((rnd() - 0.5) * (palm ? 0.35 : 0.1));
      trunk.translate(x, trunkH / 2, z);
      parts.push(tint(trunk, palm ? '#6e5a40' : '#4a3a2c'));
      const green = new THREE.Color('#2f6e34').lerp(new THREE.Color('#79a843'), rnd());
      if (palm) {
        for (let f = 0; f < 7; f++) {
          const frond = new THREE.ConeGeometry(0.9, 7, 4);
          frond.rotateZ(Math.PI / 2 + 0.5);
          frond.translate(3.2, 0, 0);
          frond.rotateY((f / 7) * Math.PI * 2);
          frond.translate(x, trunkH, z);
          parts.push(tint(frond, green, 0.3));
        }
      } else {
        for (let k = 0; k < 3; k++) {
          const crown = roughen(new THREE.IcosahedronGeometry(1, 2), 0.2, 2.4, i * 3 + k);
          const rr = 3 + rnd() * 3;
          crown.scale(rr, rr * 0.8, rr);
          crown.translate(x + (rnd() - 0.5) * 4, trunkH + 2 + rnd() * 3, z + (rnd() - 0.5) * 4);
          parts.push(tint(crown, green, 0.5));
        }
      }
    }
    // Vegetación sobre el borde del acantilado.
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * 0.62 + rnd() * Math.PI * 0.76;
      const x = Math.sin(a) * 74;
      const z = FALL_Z + 70 + Math.cos(a) * 74;
      const crown = roughen(new THREE.IcosahedronGeometry(1, 2), 0.2, 2.4, 90 + i);
      const rr = 4 + rnd() * 4;
      crown.scale(rr, rr * 0.7, rr);
      crown.translate(x, 56 + rnd() * 4, z);
      parts.push(tint(crown, new THREE.Color('#3b7a3a').lerp(new THREE.Color('#8ab84f'), rnd()), 0.4));
    }
    this.jungle = new THREE.Mesh(merge(parts), this.jungleMat);

    this.mist = new Particles({
      max: 1200,
      baseSize: 2.6,
      additive: false,
      seed: (_i, p, r) => {
        p.set(0, 0, 0);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed * 0.6 + aRand.x * 8.0;
        float life = fract(t / 8.0);
        float ang = aRand.y * 6.2831;
        float rr = 2.0 + life * (10.0 + aRand.z * 14.0);
        vec3 q = vec3(cos(ang) * rr, 0.5 + life * (6.0 + aRand.w * 14.0), ${FALL_Z.toFixed(1)} + 3.0 + abs(sin(ang)) * rr);
        p = q;
      `,
    });

    this.mist.material.uniforms.uOpacity.value = 0.45;
    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(700, 700, 160, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 60;
    this.ridge.frustumCulled = false;

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.004);
    this.scene.add(this.sky.mesh, this.ridge, this.pool, this.cliff, this.jungle, this.fall, this.mist.points, this.rainbow, this.hemi, this.sun);
  }

  interact(point: THREE.Vector3, time: number) {
    this.ripples.add(point.x, point.z, time, 1.2);
    this.glow = 1;
  }

  update(dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.2);
    this.horizon.copy(c.bg).lerp(c.light, 0.3);
    const fog = (0.002 + p.fogDensity * 0.008) / p.depth;
    this.glow *= Math.exp(-Math.min(dt, 0.1) * 0.35);

    this.sky.update(camera, time, this.top, this.horizon, c.lightDir, c.light, p.lightIntensity, c.bg.clone().lerp(new THREE.Color('#ffffff'), 0.5));
    const ru = this.cliffMat.uniforms;
    ru.uTime.value = time;
    (ru.uRock.value as THREE.Color).copy(c.secondary);
    (ru.uMoss.value as THREE.Color).copy(c.primary).lerp(c.secondary, 0.3);
    (ru.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    ru.uLight.value = p.lightIntensity;
    setColor(ru.uFog, this.horizon);
    ru.uFogDensity.value = fog;

    const fu = this.fallMat.uniforms;
    fu.uTime.value = time;
    (fu.uWater.value as THREE.Color).copy(c.accent).lerp(c.secondary, 0.3);
    (fu.uFoam.value as THREE.Color).set('#ffffff').lerp(c.light, 0.2);
    fu.uSpeed.value = 0.6 + p.waveAmplitude * 0.6;
    this.fall.scale.set(0.8 + p.scale * 0.2, 1, 1);

    const pu = this.poolMat.uniforms;
    pu.uTime.value = time;
    (pu.uDeep.value as THREE.Color).copy(c.accent).lerp(c.secondary, 0.55).multiplyScalar(0.7);
    (pu.uSky.value as THREE.Color).copy(this.horizon).lerp(c.accent, 0.35);
    (pu.uFoam.value as THREE.Color).set('#ffffff');
    (pu.uLightDir.value as THREE.Vector3).copy(c.lightDir);
    setColor(pu.uFog, this.horizon);
    pu.uFogDensity.value = fog;

    this.rainbowMat.uniforms.uStrength.value = (0.15 + p.lightIntensity * 0.2 + this.glow * 0.8) * (0.5 + p.intensity * 0.5);
    this.rainbow.lookAt(camera.position.x, this.rainbow.position.y, camera.position.z);

    this.hemi.color.copy(c.bg).lerp(c.light, 0.4);
    this.hemi.groundColor.copy(c.primary).multiplyScalar(0.5);
    this.hemi.intensity = 0.55 + p.ambientIntensity * 0.8;
    this.sun.color.copy(c.light);
    this.sun.intensity = p.lightIntensity * 1.4;
    this.sun.position.copy(c.lightDir).multiplyScalar(60);
    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.8;

    setColor(this.ridgeMat.uniforms.uColor, c.primary.clone().lerp(this.horizon, 0.5));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.3 + p.waveAmplitude * 0.1;
    this.ridgeMat.uniforms.uHaze.value = p.fogDensity;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.mist.update(time, { ...p, particleDensity: Math.min(1, p.particleDensity + this.glow * 0.3), particleColor: '#ffffff', accentColor: p.lightColor }, fog * 0.5, this.horizon);
  }

  dispose() {
    this.sky.dispose();
    this.cliff.geometry.dispose();
    this.cliffMat.dispose();
    this.fall.geometry.dispose();
    this.fallMat.dispose();
    this.pool.geometry.dispose();
    this.poolMat.dispose();
    this.rainbow.geometry.dispose();
    this.rainbowMat.dispose();
    this.jungle.geometry.dispose();
    this.jungleMat.dispose();
    this.mist.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
  }
}
