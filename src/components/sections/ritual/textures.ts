import * as THREE from 'three/webgpu';
import { vec3, float, mix, smoothstep, normalize, positionLocal } from 'three/tsl';

/* ==========================================================================
   Texturas procedurais, ruído e mapa de ambiente HDR
   ========================================================================== */

const TAU = Math.PI * 2;

export type Rng = () => number;

/** Gerador pseudoaleatório determinístico. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Retorna -0.5..0.5 para espalhar pontos sem concentrar no centro. */
export function spread(value: number): number {
  return value - 0.5;
}

function makeTileNoise(gridSize: number, rng: Rng): Float32Array {
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  return grid;
}

/** Ruído bilinear tileable em u e v. */
function sampleTileNoise(grid: Float32Array, n: number, u: number, v: number): number {
  const x = (((u % 1) + 1) % 1) * n;
  const y = (((v % 1) + 1) % 1) * n;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const ix0 = x0 % n;
  const iy0 = y0 % n;
  const ix1 = (x0 + 1) % n;
  const iy1 = (y0 + 1) % n;
  const a = grid[iy0 * n + ix0];
  const b = grid[iy0 * n + ix1];
  const c = grid[iy1 * n + ix0];
  const d = grid[iy1 * n + ix1];
  return a + (b - a) * sx + (c + (d - c) * sx - (a + (b - a) * sx)) * sy;
}

function makeFbmSampler(seed: number, sizes: number[]) {
  const rng = mulberry32(seed);
  const layers = sizes.map((size, index) => ({
    grid: makeTileNoise(size, rng),
    size,
    weight: 0.5 ** index,
  }));
  const total = layers.reduce((sum, layer) => sum + layer.weight, 0);
  return (u: number, v: number) => {
    let sum = 0;
    for (const layer of layers) sum += sampleTileNoise(layer.grid, layer.size, u, v) * layer.weight;
    return sum / total;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6));
  return t * t * (3 - 2 * t);
}

/** Halo radial quente usado em sprites aditivos (chamas, braseiro). */
export function createHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 248, 224, 1)');
  grad.addColorStop(0.14, 'rgba(255, 206, 138, 0.88)');
  grad.addColorStop(0.32, 'rgba(255, 130, 48, 0.4)');
  grad.addColorStop(0.6, 'rgba(176, 44, 14, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Textura orgânica de fumaça (FBM em múltiplas oitavas com distorção e borda suave). */
export function createSmokeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const warpX = makeFbmSampler(0x3a91c1, [3, 6, 12]);
  const warpY = makeFbmSampler(0x71b82f, [3, 6, 12]);
  const billow = makeFbmSampler(0x94d215, [4, 8, 16, 32]);
  const wisp = makeFbmSampler(0x1f7e43, [8, 16, 32]);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const dx = (u - 0.5) * 2.0;
      const dy = (v - 0.5) * 2.0;
      const dist = Math.sqrt(dx * dx + dy * dy);

      const qx = (warpX(u, v) - 0.5) * 0.24;
      const qy = (warpY(u, v) - 0.5) * 0.24;
      const n1 = billow(u + qx, v + qy);
      const n2 = wisp(u - qy * 0.65, v + qx * 0.65);
      const density = clamp01(n1 * 0.72 + n2 * 0.38 - 0.14);

      // Envelope irregular macio: zero borda circular dura.
      const edgeNoise = (n1 - 0.5) * 0.24;
      const radial = 1.0 - smooth(0.18, 0.94 + edgeNoise, dist);
      const alpha = clamp01(radial * radial * smooth(0.14, 0.85, density));

      // Luminância interna sutil em cinza-carvão para modulação pela cor do material.
      const shade = Math.round((0.52 + density * 0.48) * 255);
      const i = (y * size + x) * 4;
      img.data[i] = shade;
      img.data[i + 1] = shade;
      img.data[i + 2] = shade;
      img.data[i + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Textura procedural do chão escuro, mineral, áspero e orgânico. */
export function createStoneNoiseTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const fbm = makeFbmSampler(0x51a7e, [4, 8, 16, 32, 64]);
  const macro = makeFbmSampler(0x2841f, [2, 4, 8]);
  const grain = mulberry32(0x9e3779b9);
  const crack = makeFbmSampler(0x77c0de, [12, 24, 48]);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const base = fbm(u, v) * 0.72 + macro(u, v) * 0.28;
      const speck = (grain() - 0.5) * 0.2;
      const ridge = 1.0 - Math.abs(crack(u, v) - 0.5) * 2;
      const fissure = Math.pow(ridge, 5.2) * 0.26;
      const value = Math.min(1, Math.max(0.12, 0.28 + base * 0.66 + speck - fissure));
      const i = (y * size + x) * 4;
      const c = Math.round(value * 255);
      img.data[i] = c;
      img.data[i + 1] = c;
      img.data[i + 2] = c;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

export function createCoalEmissiveTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const fbm = makeFbmSampler(0xc0a15, [4, 8, 16, 32]);
  const fbmDetail = makeFbmSampler(0x9e37, [8, 16, 32, 64]);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n = fbm(u, v);
      const detail = fbmDetail(u, v);
      const heat = Math.min(1, Math.max(0, (n - 0.34) / 0.3));
      const crack = Math.pow(1 - Math.abs(detail - 0.5) * 2, 2.4);
      const t = Math.pow(heat, 1.05) * (0.45 + 0.65 * crack);
      const r = Math.min(1, Math.max(0, t * 2.4));
      const g = Math.min(1, Math.max(0, (t - 0.16) * 1.25));
      const b = Math.min(1, Math.max(0, (t - 0.68) * 0.8));
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(r * 255);
      img.data[i + 1] = Math.round(g * 255);
      img.data[i + 2] = Math.round(b * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWaxGlowTexture(): THREE.CanvasTexture {
  const width = 8;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.03, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.09, 'rgba(255, 255, 255, 0.34)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.07)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Poça de cera derretida: centro quente junto ao pavio, âmbar nas bordas. */
export function createMeltGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgb(255, 246, 214)');
  grad.addColorStop(0.28, 'rgb(255, 176, 78)');
  grad.addColorStop(0.62, 'rgb(206, 78, 24)');
  grad.addColorStop(1.0, 'rgb(48, 12, 6)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Máscara radial para o chão dissolver na escuridão sem linha de horizonte. */
export function createRadialFadeTexture(inner: number, outer: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;
      const d = Math.sqrt(u * u + v * v) * 2;
      const t = Math.min(1, Math.max(0, (d - inner) / Math.max(outer - inner, 1e-4)));
      const a = 1 - t * t * (3 - 2 * t);
      const i = (y * size + x) * 4;
      const c = Math.round(a * 255);
      img.data[i] = c;
      img.data[i + 1] = c;
      img.data[i + 2] = c;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export interface RitualEnvironment {
  texture: THREE.Texture;
  dispose: () => void;
}

/**
 * Mapa de ambiente HDR procedural via PMREM: câmara escura com sutil fundo
 * índigo/carvão, reflexos frios no metal e clarão quente de fogo no chão.
 */
export function createRitualEnvironment(renderer: THREE.WebGPURenderer): RitualEnvironment {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const domeGeo = new THREE.SphereGeometry(30, 32, 16);
  const domeMat = new THREE.MeshBasicNodeMaterial({
    side: THREE.BackSide,
    depthWrite: false,
  });
  {
    const d = normalize(positionLocal);
    const top = vec3(0.016, 0.018, 0.044); // índigo escuro discreto
    const horizon = vec3(0.008, 0.006, 0.015);
    const ground = vec3(0.048, 0.014, 0.005); // carvão com brasa no horizonte baixo
    let col = mix(horizon, top, smoothstep(float(0.0), float(0.85), d.y));
    col = mix(col, ground, float(1.0).sub(smoothstep(float(-0.55), float(0.0), d.y)));
    domeMat.colorNode = col;
  }
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  geometries.push(domeGeo);
  materials.push(domeMat);

  const addPanel = (
    geometry: THREE.BufferGeometry,
    hex: number,
    intensity: number,
    position: [number, number, number],
    lookAt?: [number, number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(position[0], position[1], position[2]);
    if (lookAt) mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    geometries.push(geometry);
    materials.push(mat);
  };

  addPanel(new THREE.PlaneGeometry(4.4, 7.2), 0xa9c0ef, 2.8, [-7.0, 5.4, -5.0], [0, 1.2, 0]);
  addPanel(new THREE.PlaneGeometry(1.7, 4.4), 0xdce8ff, 11.5, [-6.45, 5.5, -4.55], [0, 1.2, 0]);
  addPanel(new THREE.PlaneGeometry(3.4, 4.6), 0x8da0cc, 0.85, [7.0, 3.6, 6.0], [0, 1.2, 0]);
  addPanel(new THREE.PlaneGeometry(4.2, 5.2), 0x9fb6e0, 1.5, [-6.5, 4.6, 6.0], [0, 1.4, 0]);
  addPanel(new THREE.PlaneGeometry(1.1, 5.6), 0xcfe0ff, 4.0, [5.8, 3.9, 5.6], [0, 1.4, 0]);
  addPanel(new THREE.PlaneGeometry(7.0, 5.0), 0xa8c0ee, 1.9, [0.4, 2.2, 9.0], [0, 1.4, 0]);
  addPanel(new THREE.PlaneGeometry(2.2, 1.4), 0xe6efff, 6.5, [-1.2, 2.6, 8.6], [0, 1.4, 0]);
  // Acento carmesim/índigo discreto ao fundo
  addPanel(new THREE.PlaneGeometry(5.5, 3.2), 0x6b1726, 0.85, [1.2, 2.5, -7.0], [0, 1.2, 0]);
  addPanel(new THREE.PlaneGeometry(6.0, 3.6), 0x261a42, 0.45, [-2.5, 3.6, -8.5], [0, 1.2, 0]);
  // Clarão quente do sigilo/fogueira vindo de baixo
  const emberFloor = new THREE.CircleGeometry(12, 24);
  emberFloor.rotateX(-Math.PI / 2);
  addPanel(emberFloor, 0xff6e20, 0.42, [0, -2.5, 0.2]);
  addPanel(new THREE.SphereGeometry(0.55, 16, 12), 0xff9a3a, 3.8, [0, 0.0, 3.4]);

  const candleEnv = [
    [-1.55, 0.85, 0.75],
    [-0.85, 0.85, 1.35],
    [0.85, 0.85, 1.35],
    [1.55, 0.9, 0.75],
    [-1.3, 1.0, -0.85],
    [1.3, 1.0, -0.85],
    [0.45, 1.05, -1.35],
  ];
  for (const p of candleEnv) {
    addPanel(new THREE.SphereGeometry(0.11, 8, 6), 0xffc27a, 6.8, [p[0] * 0.82, p[1], p[2] * 0.82]);
  }

  const target = pmrem.fromScene(envScene, 0.045, 0.1, 100);
  pmrem.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();

  return {
    texture: target.texture,
    dispose: () => target.dispose(),
  };
}
