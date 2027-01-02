import * as THREE from 'three';
import type { VisualParams } from '../../../shared/params';
import { NOISE_GLSL } from '../glsl';
import { Particles } from '../Particles';
import { SkyDome } from '../SkyDome';
import type { CameraFraming, World } from '../types';
import { Palette, seeded, setColor } from './common';
import { RIPPLE_GLSL, Ripples, merge, ridgeMaterial, roughen, tint } from './orient';

interface Bolt {
  mesh: THREE.Mesh;
  born: number;
}

/**
 * Tormenta en el mar: olas oscuras salpicadas por la lluvia, nubes bajas que
 * corren, un faro sobre un islote cuyo haz barre la bruma, relámpagos que
 * iluminan todo de golpe. Al tocar cae un rayo en ese punto.
 */
export class StormWorld implements World {
  readonly id = 'storm' as const;
  readonly scene = new THREE.Scene();
  readonly framing: CameraFraming;
  readonly bloomScale = 0.6;

  private sky = new SkyDome({ stars: 0, sunSize: 0.02, clouds: 1, sunIntensity: 0.4, halo: 0.2 });
  private water: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  private clouds: THREE.Mesh;
  private cloudMat: THREE.ShaderMaterial;
  private island: THREE.Mesh;
  private islandMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  private lamp: THREE.Mesh;
  private lampMat = new THREE.MeshBasicMaterial({ color: '#fff3c0' });
  private beam: THREE.Mesh;
  private beamMat: THREE.ShaderMaterial;
  private ridge: THREE.Mesh;
  private ridgeMat = ridgeMaterial({ seed: 5.2 });
  private rain: Particles;
  private boltMat = new THREE.MeshBasicMaterial({ color: '#f2f4ff', transparent: true, fog: false });
  private bolts: Bolt[] = [];
  private nextStrike = 4;
  private flash = 0;
  private hemi = new THREE.HemisphereLight('#ffffff', '#223344', 0.6);
  private ripples = new Ripples();
  private c = new Palette();
  private top = new THREE.Color();
  private horizon = new THREE.Color();
  private rnd = seeded(71);

  constructor() {
    this.framing = {
      target: new THREE.Vector3(0, 4, -20),
      distance: 30,
      height: 2,
      minY: 2.5,
      fly: (t, out) => {
        out.pos.set(Math.sin(t * 0.03) * 20, 4 + Math.sin(t * 0.2) * 0.6, 40 - t * 0.9);
        out.look.set(out.pos.x * 0.3, 5, out.pos.z - 50);
      },
    };

    this.waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRipples: this.ripples.uniform,
        uDeep: { value: new THREE.Color() },
        uSky: { value: new THREE.Color() },
        uFoam: { value: new THREE.Color() },
        uAmp: { value: 1 },
        uRain: { value: 0.6 },
        uFlash: { value: 0 },
        uFog: { value: new THREE.Color() },
        uFogDensity: { value: 0.01 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uAmp;
        varying vec3 vWorld; varying float vH;
        ${NOISE_GLSL}
        float wave(vec2 p){
          return (sin(p.x * 0.09 + uTime * 0.9) * 0.9 + sin(p.y * 0.13 - uTime * 1.1) * 0.7 + snoise(vec3(p * 0.05, uTime * 0.25)) * 1.2) * uAmp;
        }
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float h = wave(wp.xz);
          wp.y += h; vH = h; vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uDeep; uniform vec3 uSky; uniform vec3 uFoam; uniform float uAmp; uniform float uRain; uniform float uFlash;
        uniform vec3 uFog; uniform float uFogDensity;
        varying vec3 vWorld; varying float vH;
        ${NOISE_GLSL}
        ${RIPPLE_GLSL}
        // Salpicaduras de lluvia: pequeños anillos en una rejilla que cambia con el tiempo.
        float drops(vec2 p){
          vec2 g = floor(p * 0.9);
          vec2 f = fract(p * 0.9) - 0.5;
          float h = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
          float t = fract(uTime * (0.6 + h) + h);
          float r = length(f - (vec2(h, fract(h * 7.0)) - 0.5) * 0.5);
          return smoothstep(0.03, 0.0, abs(r - t * 0.45)) * (1.0 - t);
        }
        void main(){
          vec2 p = vWorld.xz;
          vec3 dx = dFdx(vWorld), dy = dFdy(vWorld);
          vec3 N = normalize(cross(dx, dy));
          if (N.y < 0.0) N = -N;
          float rip = rippleField(p, uTime, 6.0, 1.6, 7.0);
          N = normalize(N + vec3(rip * 0.3, 0.0, rip * 0.2));
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          vec3 col = mix(uDeep, uSky, 0.15 + fres * 0.75);
          float crest = smoothstep(0.6, 1.0, vH / max(uAmp * 2.2, 0.2) + snoise(vec3(p * 0.3, uTime * 0.4)) * 0.2);
          col = mix(col, uFoam, crest * 0.6);
          col += uFoam * drops(p) * uRain * 0.5;
          col += uSky * uFlash * 0.8;
          float d = length(cameraPosition - vWorld);
          col = mix(col, uFog, 1.0 - exp(-pow(d * uFogDensity, 1.4)));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const wGeo = new THREE.PlaneGeometry(700, 700, 220, 220);
    wGeo.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wGeo, this.waterMat);
    this.water.frustumCulled = false;

    // Techo de nubes bajas que corren con el viento.
    this.cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uDark: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uFlash: { value: 0 }, uCover: { value: 0.6 } },
      vertexShader: /* glsl */ `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uDark; uniform vec3 uLight; uniform float uFlash; uniform float uCover; varying vec3 vWorld;
        ${NOISE_GLSL}
        void main(){
          vec2 p = vWorld.xz * 0.006 + vec2(uTime * 0.03, uTime * 0.01);
          float n = fbm(vec3(p, uTime * 0.02), 5) * 0.5 + 0.5;
          float a = smoothstep(0.55 - uCover * 0.35, 0.9, n);
          vec3 col = mix(uLight, uDark, n) + vec3(0.9, 0.92, 1.0) * uFlash * 0.6;
          float d = length(cameraPosition.xz - vWorld.xz);
          a *= 1.0 - smoothstep(250.0, 420.0, d);
          gl_FragColor = vec4(col, a * 0.92);
        }`,
    });
    const cGeo = new THREE.PlaneGeometry(900, 900, 1, 1);
    cGeo.rotateX(Math.PI / 2);
    this.clouds = new THREE.Mesh(cGeo, this.cloudMat);
    this.clouds.position.y = 60;
    this.clouds.frustumCulled = false;

    // Islote con faro.
    const parts: THREE.BufferGeometry[] = [];
    const rock = roughen(new THREE.IcosahedronGeometry(1, 3), 0.22, 2.2, 4);
    rock.scale(16, 7, 12);
    rock.translate(0, -1, -90);
    parts.push(tint(rock, '#4a4a50', 0.4));
    const tower = new THREE.CylinderGeometry(1.6, 2.4, 16, 20);
    tower.translate(0, 12, -90);
    parts.push(tint(tower, '#eeeae2', 0.2));
    for (const y of [7, 12, 17]) {
      const band = new THREE.CylinderGeometry(2.45 - (y - 7) * 0.08, 2.5 - (y - 7) * 0.08, 1.6, 20);
      band.translate(0, y, -90);
      parts.push(tint(band, '#b8322a'));
    }
    const gallery = new THREE.CylinderGeometry(2.4, 2.4, 0.5, 20);
    gallery.translate(0, 20.2, -90);
    parts.push(tint(gallery, '#2e2f36'));
    const cap = new THREE.ConeGeometry(2, 2.6, 20);
    cap.translate(0, 23.9, -90);
    parts.push(tint(cap, '#2e2f36'));
    this.island = new THREE.Mesh(merge(parts), this.islandMat);
    this.lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 16), this.lampMat);
    this.lamp.position.set(0, 21.5, -90);

    // Haz del faro: cono aditivo que gira.
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color() }, uStrength: { value: 0.6 } },
      vertexShader: /* glsl */ `varying float vT; void main(){ vT = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uStrength; varying float vT;
        void main(){ float a = pow(vT, 1.6) * uStrength * 0.35; gl_FragColor = vec4(uColor * a, a); }`,
    });
    const beamGeo = new THREE.ConeGeometry(14, 160, 24, 1, true);
    beamGeo.translate(0, -80, 0);
    beamGeo.rotateZ(Math.PI / 2);
    this.beam = new THREE.Mesh(beamGeo, this.beamMat);
    this.beam.position.copy(this.lamp.position);
    this.beam.frustumCulled = false;

    this.ridge = new THREE.Mesh(new THREE.CylinderGeometry(650, 650, 140, 96, 1, true), this.ridgeMat);
    this.ridge.position.y = 55;
    this.ridge.frustumCulled = false;

    this.rain = new Particles({
      max: 12000,
      baseSize: 2.4,
      additive: false,
      shape: 'streak',
      seed: (_i, p, r) => {
        p.set((Math.random() - 0.5) * 90, Math.random() * 50, (Math.random() - 0.5) * 90);
        r.set(Math.random(), Math.random(), Math.random(), Math.random());
      },
      motion: /* glsl */ `
        float t = uTime * uSpeed;
        vec3 q = p;
        q.y = mod(p.y - t * (22.0 + aRand.y * 10.0), 50.0) + uCenter.y - 20.0;
        q.x += t * 3.0;
        q.xz = mod(q.xz - uCenter.xz + 45.0, 90.0) - 45.0 + uCenter.xz;
        p = q;
      `,
    });

    this.scene.fog = new THREE.FogExp2(0xffffff, 0.01);
    this.scene.add(this.sky.mesh, this.ridge, this.water, this.clouds, this.island, this.lamp, this.beam, this.rain.points, this.hemi);
  }

  /** Dibuja un rayo quebrado desde las nubes hasta `to`. */
  private strike(to: THREE.Vector3, time: number) {
    const pts: THREE.Vector3[] = [];
    const from = new THREE.Vector3(to.x + (this.rnd() - 0.5) * 40, 60, to.z + (this.rnd() - 0.5) * 40);
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = from.clone().lerp(to, t);
      if (i > 0 && i < steps) p.add(new THREE.Vector3((this.rnd() - 0.5) * 7, (this.rnd() - 0.5) * 2, (this.rnd() - 0.5) * 7));
      pts.push(p);
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 60, 0.35, 5, false);
    const mesh = new THREE.Mesh(geo, this.boltMat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.bolts.push({ mesh, born: time });
    this.flash = 1;
    this.ripples.add(to.x, to.z, time, 1.4);
  }

  interact(point: THREE.Vector3, time: number) {
    this.strike(new THREE.Vector3(point.x, 0, point.z), time);
  }

  update(dt: number, time: number, p: VisualParams, camera: THREE.PerspectiveCamera) {
    const c = this.c.update(p);
    this.top.copy(c.bg).lerp(c.secondary, 0.35);
    this.horizon.copy(c.bg).lerp(c.light, 0.1);
    const fog = (0.004 + p.fogDensity * 0.012) / p.depth;

    // Relámpagos automáticos: más frecuentes con más turbulencia.
    if (time > this.nextStrike) {
      const a = this.rnd() * Math.PI * 2;
      const r = 60 + this.rnd() * 140;
      this.strike(new THREE.Vector3(camera.position.x + Math.cos(a) * r, 0, camera.position.z + Math.sin(a) * r), time);
      this.nextStrike = time + (5 + this.rnd() * 10) / (0.4 + p.turbulence);
    }
    this.flash *= Math.exp(-Math.min(dt, 0.1) * 7);
    // Parpadeo del relámpago: dos o tres destellos seguidos.
    const flicker = this.flash * (0.6 + 0.4 * Math.sin(time * 60));
    for (const b of this.bolts) (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - (time - b.born) * 3);
    this.bolts = this.bolts.filter((b) => {
      if (time - b.born < 0.5 && time >= b.born) return true;
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      return false;
    });

    const flashCol = this.top.clone().lerp(new THREE.Color('#ffffff'), flicker * 0.7);
    this.sky.update(camera, time, flashCol, this.horizon.clone().lerp(new THREE.Color('#ffffff'), flicker * 0.5), c.lightDir, c.light, p.lightIntensity * 0.3, c.secondary.clone().lerp(c.bg, 0.4));
    const u = this.waterMat.uniforms;
    u.uTime.value = time;
    (u.uDeep.value as THREE.Color).copy(c.secondary).multiplyScalar(0.7);
    setColor(u.uSky, this.horizon);
    (u.uFoam.value as THREE.Color).copy(c.accent).lerp(new THREE.Color('#ffffff'), 0.5);
    u.uAmp.value = 0.6 + p.waveAmplitude * 1.6;
    u.uRain.value = p.particleDensity;
    u.uFlash.value = flicker;
    setColor(u.uFog, this.horizon);
    u.uFogDensity.value = fog;
    const step = 700 / 220;
    this.water.position.set(Math.round(camera.position.x / step) * step, 0, Math.round(camera.position.z / step) * step);

    const cu = this.cloudMat.uniforms;
    cu.uTime.value = time * (0.5 + p.turbulence);
    (cu.uDark.value as THREE.Color).copy(c.secondary).lerp(c.bg, 0.35);
    (cu.uLight.value as THREE.Color).copy(c.bg).lerp(new THREE.Color('#ffffff'), 0.2);
    cu.uFlash.value = flicker;
    cu.uCover.value = 0.4 + p.complexity * 0.6;
    this.clouds.position.x = camera.position.x;
    this.clouds.position.z = camera.position.z;

    this.beam.rotation.y = time * 0.6;
    setColor(this.beamMat.uniforms.uColor, c.light);
    this.beamMat.uniforms.uStrength.value = 0.4 + p.intensity * 0.4 + p.fogDensity * 0.4;
    this.lampMat.color.copy(c.light).multiplyScalar(1.4 + p.intensity * 0.6);

    this.hemi.color.copy(c.bg).lerp(new THREE.Color('#ffffff'), flicker);
    this.hemi.groundColor.copy(c.secondary);
    this.hemi.intensity = 0.5 + p.ambientIntensity * 0.6 + flicker * 2;
    (this.scene.fog as THREE.FogExp2).color.copy(this.horizon);
    (this.scene.fog as THREE.FogExp2).density = fog * 0.7;

    setColor(this.ridgeMat.uniforms.uColor, c.secondary.clone().lerp(this.horizon, 0.4));
    setColor(this.ridgeMat.uniforms.uFog, this.horizon);
    this.ridgeMat.uniforms.uHeight.value = 0.2;
    this.ridgeMat.uniforms.uHaze.value = 0.6 + p.fogDensity * 0.4;
    this.ridge.position.x = camera.position.x;
    this.ridge.position.z = camera.position.z;

    this.rain.update(time, { ...p, particleSpeed: 0.7 + p.particleSpeed * 0.3 }, fog * 0.5, this.horizon, camera.position);
  }

  dispose() {
    this.sky.dispose();
    this.water.geometry.dispose();
    this.waterMat.dispose();
    this.clouds.geometry.dispose();
    this.cloudMat.dispose();
    this.island.geometry.dispose();
    this.islandMat.dispose();
    this.lamp.geometry.dispose();
    this.lampMat.dispose();
    this.beam.geometry.dispose();
    this.beamMat.dispose();
    this.ridge.geometry.dispose();
    this.ridgeMat.dispose();
    this.rain.dispose();
    this.bolts.forEach((b) => b.mesh.geometry.dispose());
    this.boltMat.dispose();
  }
}
