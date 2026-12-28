import * as THREE from "three/webgpu";

import {
  uniform,
  uv,
  vec2,
  vec3,
  float,
  sin,
  cos,
  abs,
  pow,
  max,
  clamp,
  mix,
  smoothstep,
  fract,
  positionLocal,
  attribute,
  mx_noise_float,
  exp,
  length,
  cameraPosition,
} from "three/tsl";

import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import {
  createCoalEmissiveTexture,
  createHaloTexture,
  createMeltGlowTexture,
  createRadialFadeTexture,
  createRitualEnvironment,
  createSmokeTexture,
  createStoneNoiseTexture,
  createWaxGlowTexture,
  mulberry32,
} from "./textures";

import {
  createEmberField,
  createFlameField,
  createGroundGlowMaterial,
  createHaloSprite,
  type FlameInstance,
} from "./fire";

import { createSigilFireMaterial, createSigilFireVolume } from "./sigilFire";

import { createPostPipeline } from "./post";

const TAU = Math.PI * 2;

const CANDLE_LAYOUT = [
  { x: -1.68, z: 0.72, h: 0.5, wax: "black" },

  { x: -0.92, z: 1.46, h: 0.48, wax: "wine" },

  { x: 0.92, z: 1.46, h: 0.52, wax: "black" },

  { x: 1.68, z: 0.72, h: 0.5, wax: "wine" },

  { x: -1.42, z: -0.96, h: 0.54, wax: "black" },

  { x: 1.42, z: -0.96, h: 0.52, wax: "wine" },

  { x: 0.48, z: -1.52, h: 0.56, wax: "black" },
] as const;

type CandleLayoutEntry = Omit<(typeof CANDLE_LAYOUT)[number], "x" | "z"> & {
  x: number;
  z: number;
};

const BRAZIER_FLAMES = [
  { x: 0.02, z: 0.02, w: 0.58, h: 1.22, heat: 1.0 },

  { x: -0.17, z: 0.09, w: 0.44, h: 0.86, heat: 0.88 },

  { x: 0.18, z: 0.11, w: 0.42, h: 0.78, heat: 0.86 },

  { x: -0.07, z: -0.14, w: 0.38, h: 0.64, heat: 0.8 },

  { x: 0.11, z: -0.12, w: 0.36, h: 0.58, heat: 0.78 },

  { x: -0.27, z: -0.02, w: 0.3, h: 0.42, heat: 0.72 },

  { x: 0.28, z: 0.0, w: 0.28, h: 0.38, heat: 0.72 },
] as const;

const TRIDENT_BAR_Y = 2.4;

const TRIDENT_BURIED = 0.75;

function resolveSigilUrl(): string {
  const base = (import.meta as any).env?.BASE_URL;

  if (typeof base === "string" && base.length > 0) {
    return `${base.endsWith("/") ? base : `${base}/`}images/logo-emissive.png`;
  }

  return "/images/logo-emissive.png";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-6));

  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;

  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);

  const iy = Math.floor(y);

  const fx = x - ix;

  const fy = y - iy;

  const sx = fx * fx * (3 - 2 * fx);

  const sy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);

  const b = hash2(ix + 1, iy);

  const c = hash2(ix, iy + 1);

  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
}

function sampleBilinear(
  field: Float32Array,

  size: number,

  u: number,

  vCanvas: number,
): number {
  const x = clamp01(u) * (size - 1);

  const y = clamp01(vCanvas) * (size - 1);

  const x0 = Math.floor(x);

  const y0 = Math.floor(y);

  const x1 = Math.min(size - 1, x0 + 1);

  const y1 = Math.min(size - 1, y0 + 1);

  const fx = x - x0;

  const fy = y - y0;

  const a = field[y0 * size + x0];

  const b = field[y0 * size + x1];

  const c = field[y1 * size + x0];

  const d = field[y1 * size + x1];

  return a + (b - a) * fx + (c + (d - c) * fx - (a + (b - a) * fx)) * fy;
}

function boxBlurField(
  src: Float32Array,

  size: number,

  radius: number,

  passes: number,
): Float32Array {
  let curr = new Float32Array(src);

  let next = new Float32Array(size * size);

  for (let p = 0; p < passes; p++) {
    // Horizontal

    for (let y = 0; y < size; y++) {
      const row = y * size;

      let sum = 0;

      let count = 0;

      for (let x = 0; x <= radius && x < size; x++) {
        sum += curr[row + x];

        count++;
      }

      for (let x = 0; x < size; x++) {
        next[row + x] = sum / count;

        const addIdx = x + radius + 1;

        const remIdx = x - radius;

        if (addIdx < size) {
          sum += curr[row + addIdx];

          count++;
        }

        if (remIdx >= 0) {
          sum -= curr[row + remIdx];

          count--;
        }
      }
    }

    // Vertical

    for (let x = 0; x < size; x++) {
      let sum = 0;

      let count = 0;

      for (let y = 0; y <= radius && y < size; y++) {
        sum += next[y * size + x];

        count++;
      }

      for (let y = 0; y < size; y++) {
        curr[y * size + x] = sum / count;

        const addIdx = y + radius + 1;

        const remIdx = y - radius;

        if (addIdx < size) {
          sum += next[addIdx * size + x];

          count++;
        }

        if (remIdx >= 0) {
          sum -= next[remIdx * size + x];

          count--;
        }
      }
    }
  }

  return curr;
}

interface AnalyzedSigil {
  size: number;

  mask: Float32Array;

  heat: Float32Array;

  scorch: Float32Array;

  normalCanvas: HTMLCanvasElement;

  alphaCanvas: HTMLCanvasElement;

  scorchCanvas: HTMLCanvasElement;

  interiorPoints: Array<{ u: number; v: number; heat: number }>;

  isoLevel: number;
}

function analyzeSigilImage(img: HTMLImageElement, size: number): AnalyzedSigil {
  const work = document.createElement("canvas");

  work.width = size;

  work.height = size;

  const ctx = work.getContext("2d", { willReadFrequently: true })!;

  ctx.clearRect(0, 0, size, size);

  ctx.drawImage(img, 0, 0, size, size);

  const rgba = ctx.getImageData(0, 0, size, size).data;

  const total = size * size;

  let transparentCount = 0;

  let opaqueLumSum = 0;

  let opaqueCount = 0;

  let borderLumSum = 0;

  let borderCount = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;

      const r = rgba[i] / 255;

      const g = rgba[i + 1] / 255;

      const b = rgba[i + 2] / 255;

      const a = rgba[i + 3] / 255;

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      if (a < 0.92) transparentCount++;

      if (a > 0.5) {
        opaqueLumSum += lum;

        opaqueCount++;
      }

      if (x === 0 || y === 0 || x === size - 1 || y === size - 1) {
        borderLumSum += lum;

        borderCount++;
      }
    }
  }

  const hasAlpha = transparentCount > total * 0.01;

  const avgOpaqueLum = opaqueCount > 0 ? opaqueLumSum / opaqueCount : 1;

  const borderAvgLum = borderCount > 0 ? borderLumSum / borderCount : 0;

  const raw = new Float32Array(total);

  const hist = new Uint32Array(256);

  let maxVal = 0;

  for (let i = 0; i < total; i++) {
    const p = i * 4;

    const r = rgba[p] / 255;

    const g = rgba[p + 1] / 255;

    const b = rgba[p + 2] / 255;

    const a = rgba[p + 3] / 255;

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    let val: number;

    if (hasAlpha) {
      val = avgOpaqueLum < 0.25 ? a : lum * a;
    } else if (borderAvgLum > 0.65) {
      val = 1 - lum;
    } else {
      val = lum;
    }

    raw[i] = val;

    if (val > maxVal) maxVal = val;

    const bin = Math.min(255, Math.max(0, Math.round(val * 255)));

    hist[bin]++;
  }

  // Percentil superior dos pixels ativos para normalizacao de contraste sem estourar fundo.

  let activeCount = 0;

  for (let b = 8; b < 256; b++) activeCount += hist[b];

  let hi = maxVal;

  if (activeCount > 32) {
    let acc = 0;

    const target = Math.floor(activeCount * 0.96);

    for (let b = 8; b < 256; b++) {
      acc += hist[b];

      if (acc >= target) {
        hi = b / 255;

        break;
      }
    }
  }

  const needsStretch = maxVal > 0.06 && hi < 0.86;

  const mask = new Float32Array(total);

  const interiorPoints: Array<{ u: number; v: number; heat: number }> = [];

  for (let i = 0; i < total; i++) {
    let v = raw[i];

    if (needsStretch) {
      v = clamp01((v - 0.025) / Math.max(hi - 0.025, 0.08));
    } else if (v < 0.018) {
      v = 0;
    }

    mask[i] = v;
  }

  // Campos derivados: densidade (interseccoes mais quentes), leito chamuscado e suavizacao do relevo.

  const heightSmooth = boxBlurField(
    mask,

    size,

    Math.max(1, Math.round(size / 256)),

    1,
  );

  const heatRaw = boxBlurField(
    mask,

    size,

    Math.max(4, Math.round(size / 36)),

    2,
  );

  const scorch = boxBlurField(
    mask,

    size,

    Math.max(5, Math.round(size / 30)),

    3,
  );

  let heatMax = 0.001;

  for (let i = 0; i < total; i++) {
    if (heatRaw[i] > heatMax) heatMax = heatRaw[i];
  }

  const heat = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    heat[i] = clamp01(heatRaw[i] / heatMax);
  }

  const stepSample = Math.max(2, Math.round(size / 110));

  for (let y = 0; y < size; y += stepSample) {
    for (let x = 0; x < size; x += stepSample) {
      const idx = y * size + x;

      if (mask[idx] > 0.22) {
        interiorPoints.push({
          u: x / (size - 1),

          v: y / (size - 1),

          heat: heat[idx],
        });
      }
    }
  }

  // Normal map (tangent-space Sobel) para captar luar e luz quente nas arestas do relevo.

  const normalCanvas = document.createElement("canvas");

  normalCanvas.width = size;

  normalCanvas.height = size;

  const nCtx = normalCanvas.getContext("2d")!;

  const nImg = nCtx.createImageData(size, size);

  const nData = nImg.data;

  const nStrength = 5.4;

  const alphaCanvas = document.createElement("canvas");

  alphaCanvas.width = size;

  alphaCanvas.height = size;

  const aCtx = alphaCanvas.getContext("2d")!;

  const aImg = aCtx.createImageData(size, size);

  const aData = aImg.data;

  const scorchCanvas = document.createElement("canvas");

  scorchCanvas.width = size;

  scorchCanvas.height = size;

  const sCtx = scorchCanvas.getContext("2d")!;

  const sImg = sCtx.createImageData(size, size);

  const sData = sImg.data;

  const sampleH = (x: number, y: number) => {
    const cx = x < 0 ? 0 : x >= size ? size - 1 : x;

    const cy = y < 0 ? 0 : y >= size ? size - 1 : y;

    return heightSmooth[cy * size + cx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;

      const p = idx * 4;

      const tl = sampleH(x - 1, y - 1);

      const t = sampleH(x, y - 1);

      const tr = sampleH(x + 1, y - 1);

      const l = sampleH(x - 1, y);

      const r = sampleH(x + 1, y);

      const bl = sampleH(x - 1, y + 1);

      const b = sampleH(x, y + 1);

      const br = sampleH(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);

      // Y do canvas desce enquanto UV.v sobe: inverte sinal para tangente +Y.

      const dV = tl + 2 * t + tr - (bl + 2 * b + br);

      const nx = -dX * nStrength;

      const ny = dV * nStrength;

      const nz = 1.0;

      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

      nData[p] = Math.round((nx * invLen * 0.5 + 0.5) * 255);

      nData[p + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);

      nData[p + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);

      nData[p + 3] = 255;

      const reliefAlpha = smoothstepJS(
        0.015,

        0.14,

        Math.max(mask[idx], scorch[idx] * 0.65),
      );

      const aByte = Math.round(reliefAlpha * 255);

      aData[p] = aByte;

      aData[p + 1] = aByte;

      aData[p + 2] = aByte;

      aData[p + 3] = 255;

      const scorchAlpha = smoothstepJS(0.02, 0.42, scorch[idx]) * 0.72;

      const sByte = Math.round(scorchAlpha * 255);

      sData[p] = 10;

      sData[p + 1] = 6;

      sData[p + 2] = 5;

      sData[p + 3] = sByte;
    }
  }

  nCtx.putImageData(nImg, 0, 0);

  aCtx.putImageData(aImg, 0, 0);

  sCtx.putImageData(sImg, 0, 0);

  return {
    size,

    mask,

    heat,

    scorch,

    normalCanvas,

    alphaCanvas,

    scorchCanvas,

    interiorPoints,

    isoLevel: 0.24,
  };
}

interface ContourVertex {
  x: number;

  z: number;

  nx: number;

  nz: number;

  arcLen: number;

  heat: number;

  reliefY: number;
}

interface ContourPolyline {
  points: ContourVertex[];

  seed: number;

  length: number;
}

function extractSigilContours(
  analyzed: AnalyzedSigil,

  sigilSize: number,

  gridRes: number,

  targetStep: number,

  brazierLocalZ: number,

  maxTotalSegments: number,

  rng: () => number,
): ContourPolyline[] {
  const field = new Float32Array(gridRes * gridRes);

  for (let y = 0; y < gridRes; y++) {
    const v = y / (gridRes - 1);

    for (let x = 0; x < gridRes; x++) {
      const u = x / (gridRes - 1);

      field[y * gridRes + x] = sampleBilinear(
        analyzed.mask,

        analyzed.size,

        u,

        v,
      );
    }
  }

  const iso = analyzed.isoLevel;

  const interp = (a: number, b: number) => {
    const denom = b - a;

    if (Math.abs(denom) < 1e-6) return 0.5;

    return clamp01((iso - a) / denom);
  };

  const toWorld = (gx: number, gy: number): [number, number] => [
    (gx / (gridRes - 1) - 0.5) * sigilSize,

    (gy / (gridRes - 1) - 0.5) * sigilSize,
  ];

  const rawSegs: Array<[number, number, number, number]> = [];

  const pushSeg = (x0: number, y0: number, x1: number, y1: number) => {
    const [wx0, wz0] = toWorld(x0, y0);

    const [wx1, wz1] = toWorld(x1, y1);

    rawSegs.push([wx0, wz0, wx1, wz1]);
  };

  for (let y = 0; y < gridRes - 1; y++) {
    for (let x = 0; x < gridRes - 1; x++) {
      const tl = field[y * gridRes + x];

      const tr = field[y * gridRes + x + 1];

      const br = field[(y + 1) * gridRes + x + 1];

      const bl = field[(y + 1) * gridRes + x];

      const code =
        (tl >= iso ? 8 : 0) |
        (tr >= iso ? 4 : 0) |
        (br >= iso ? 2 : 0) |
        (bl >= iso ? 1 : 0);

      if (code === 0 || code === 15) continue;

      const topX = x + interp(tl, tr);

      const rightY = y + interp(tr, br);

      const botX = x + interp(bl, br);

      const leftY = y + interp(tl, bl);

      const center = (tl + tr + br + bl) * 0.25;

      switch (code) {
        case 1:
          pushSeg(x, leftY, botX, y + 1);

          break;

        case 2:
          pushSeg(botX, y + 1, x + 1, rightY);

          break;

        case 3:
          pushSeg(x, leftY, x + 1, rightY);

          break;

        case 4:
          pushSeg(topX, y, x + 1, rightY);

          break;

        case 5:
          if (center >= iso) {
            pushSeg(x, leftY, topX, y);

            pushSeg(botX, y + 1, x + 1, rightY);
          } else {
            pushSeg(x, leftY, botX, y + 1);

            pushSeg(topX, y, x + 1, rightY);
          }

          break;

        case 6:
          pushSeg(topX, y, botX, y + 1);

          break;

        case 7:
          pushSeg(x, leftY, topX, y);

          break;

        case 8:
          pushSeg(topX, y, x, leftY);

          break;

        case 9:
          pushSeg(topX, y, botX, y + 1);

          break;

        case 10:
          if (center >= iso) {
            pushSeg(topX, y, x + 1, rightY);

            pushSeg(x, leftY, botX, y + 1);
          } else {
            pushSeg(topX, y, x, leftY);

            pushSeg(botX, y + 1, x + 1, rightY);
          }

          break;

        case 11:
          pushSeg(topX, y, x + 1, rightY);

          break;

        case 12:
          pushSeg(x, leftY, x + 1, rightY);

          break;

        case 13:
          pushSeg(botX, y + 1, x + 1, rightY);

          break;

        case 14:
          pushSeg(botX, y + 1, x, leftY);

          break;
      }
    }
  }

  // Encadeamento dos segmentos em polilinhas continuas.

  const qScale = 2048 / sigilSize;

  const keyOf = (x: number, z: number) =>
    `${Math.round((x + sigilSize * 0.5) * qScale)}_${Math.round((z + sigilSize * 0.5) * qScale)}`;

  const adj = new Map<string, number[]>();

  const addAdj = (k: string, idx: number) => {
    let list = adj.get(k);

    if (!list) {
      list = [];

      adj.set(k, list);
    }

    list.push(idx);
  };

  for (let i = 0; i < rawSegs.length; i++) {
    const s = rawSegs[i];

    addAdj(keyOf(s[0], s[1]), i);

    addAdj(keyOf(s[2], s[3]), i);
  }

  const used = new Uint8Array(rawSegs.length);

  const chains: Array<Array<[number, number]>> = [];

  const nextFrom = (x: number, z: number): [number, number] | null => {
    const list = adj.get(keyOf(x, z));

    if (!list) return null;

    for (let i = 0; i < list.length; i++) {
      const idx = list[i];

      if (used[idx]) continue;

      used[idx] = 1;

      const s = rawSegs[idx];

      const d0 = (s[0] - x) * (s[0] - x) + (s[1] - z) * (s[1] - z);

      const d1 = (s[2] - x) * (s[2] - x) + (s[3] - z) * (s[3] - z);

      return d0 <= d1 ? [s[2], s[3]] : [s[0], s[1]];
    }

    return null;
  };

  const minLen = sigilSize * 0.032;

  let totalRawLen = 0;

  for (let i = 0; i < rawSegs.length; i++) {
    if (used[i]) continue;

    used[i] = 1;

    const s = rawSegs[i];

    const chain: Array<[number, number]> = [
      [s[0], s[1]],

      [s[2], s[3]],
    ];

    // Estende para frente

    while (true) {
      const tail = chain[chain.length - 1];

      const nxt = nextFrom(tail[0], tail[1]);

      if (!nxt) break;

      chain.push(nxt);
    }

    // Estende para tras

    chain.reverse();

    while (true) {
      const tail = chain[chain.length - 1];

      const nxt = nextFrom(tail[0], tail[1]);

      if (!nxt) break;

      chain.push(nxt);
    }

    if (chain.length < 3) continue;

    let len = 0;

    for (let k = 1; k < chain.length; k++) {
      len += Math.hypot(
        chain[k][0] - chain[k - 1][0],

        chain[k][1] - chain[k - 1][1],
      );
    }

    if (len < minLen) continue;

    chains.push(chain);

    totalRawLen += len;
  }

  // Reamostragem uniforme respeitando orcamento total de segmentos sem cortar o desenho.

  const effectiveStep = Math.max(
    targetStep,

    totalRawLen / Math.max(1, maxTotalSegments),
  );

  const polylines: ContourPolyline[] = [];

  const getReliefY = (x: number, z: number): number => {
    const u = x / sigilSize + 0.5;

    const v = z / sigilSize + 0.5;

    const h = sampleBilinear(analyzed.mask, analyzed.size, u, v);

    const bowlDist = Math.hypot(x, z - brazierLocalZ);

    const bowlMask = smoothstepJS(0.24, 0.42, bowlDist);

    return (0.004 + smoothstepJS(0.05, 0.88, h) * 0.042) * bowlMask;
  };

  for (const chain of chains) {
    const resampled: Array<[number, number, number]> = [];

    let acc = 0;

    let nextAt = 0;

    resampled.push([chain[0][0], chain[0][1], 0]);

    nextAt = effectiveStep;

    for (let i = 1; i < chain.length; i++) {
      const ax = chain[i - 1][0];

      const az = chain[i - 1][1];

      const bx = chain[i][0];

      const bz = chain[i][1];

      const segLen = Math.hypot(bx - ax, bz - az);

      if (segLen < 1e-6) continue;

      while (acc + segLen >= nextAt) {
        const t = (nextAt - acc) / segLen;

        resampled.push([ax + (bx - ax) * t, az + (bz - az) * t, nextAt]);

        nextAt += effectiveStep;
      }

      acc += segLen;
    }

    const last = chain[chain.length - 1];

    const prev = resampled[resampled.length - 1];

    if (
      Math.hypot(last[0] - prev[0], last[1] - prev[1]) >
      effectiveStep * 0.3
    ) {
      resampled.push([last[0], last[1], acc]);
    }

    if (resampled.length < 2) continue;

    // Filtra pontos dentro da tigela solida do braseiro mantendo continuidade externa.

    let currentPts: ContourVertex[] = [];

    const flushCurrent = () => {
      if (currentPts.length < 2) {
        currentPts = [];

        return;
      }

      // Recalcula normais suavizadas em XZ para cada trecho valido.

      for (let i = 0; i < currentPts.length; i++) {
        const pPrev = currentPts[Math.max(0, i - 1)];

        const pNext = currentPts[Math.min(currentPts.length - 1, i + 1)];

        const tx = pNext.x - pPrev.x;

        const tz = pNext.z - pPrev.z;

        const len = Math.hypot(tx, tz) || 1;

        currentPts[i].nx = -tz / len;

        currentPts[i].nz = tx / len;
      }

      polylines.push({
        points: currentPts,

        seed: rng(),

        length: currentPts[currentPts.length - 1].arcLen - currentPts[0].arcLen,
      });

      currentPts = [];
    };

    for (let i = 0; i < resampled.length; i++) {
      const [px, pz, arcLen] = resampled[i];

      if (Math.hypot(px, pz - brazierLocalZ) < 0.36) {
        flushCurrent();

        continue;
      }

      const u = px / sigilSize + 0.5;

      const v = pz / sigilSize + 0.5;

      const heatSample = sampleBilinear(analyzed.heat, analyzed.size, u, v);

      currentPts.push({
        x: px,

        z: pz,

        nx: 0,

        nz: 1,

        arcLen,

        heat: 0.72 + heatSample * 0.92,

        reliefY: getReliefY(px, pz),
      });
    }

    flushCurrent();
  }

  return polylines;
}

/** Constrói geometria 3D fisica com relevo diretamente dos pixels do sigilo. */

function buildReliefGeometry(
  analyzed: AnalyzedSigil,

  sigilSize: number,

  segments: number,

  brazierLocalZ: number,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(sigilSize, sigilSize, segments, segments);

  const pos = geo.attributes.position as THREE.BufferAttribute;

  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);

    // PlaneGeometry sera rotacionado -PI/2 em X -> local +Y vira mundo -Z.

    const worldZ = -pos.getY(i);

    const u = uvAttr.getX(i);

    // flipY = true -> uv.y = 1 e o topo da imagem (canvas y = 0).

    const vCanvas = 1 - uvAttr.getY(i);

    const h = sampleBilinear(analyzed.mask, analyzed.size, u, vCanvas);

    const raised = smoothstepJS(0.05, 0.88, h);

    const ridgeEdge =
      smoothstepJS(0.04, 0.22, h) * (1 - smoothstepJS(0.28, 0.65, h));

    // Irregularidade organica discreta que preserva o desenho original.

    const n1 = valueNoise2D(u * 26 + 3.1, vCanvas * 26 + 1.7) - 0.5;

    const n2 = valueNoise2D(u * 58 + 9.4, vCanvas * 58 + 4.2) - 0.5;

    const organic = (n1 * 0.008 + n2 * 0.0035) * (0.25 + raised * 0.75);

    const bowlDist = Math.hypot(x, worldZ - brazierLocalZ);

    const bowlMask = smoothstepJS(0.24, 0.42, bowlDist);

    const displacement =
      (raised * 0.042 + ridgeEdge * 0.009 + organic) * bowlMask;

    // Apos rotacao -PI/2 em X, local +Z aponta para mundo +Y.

    pos.setZ(i, displacement);
  }

  pos.needsUpdate = true;

  geo.computeVertexNormals();

  return geo;
}

/** Fita horizontal de brilho quente aderida aos contornos (reforca interseccoes). */

function createContourGlowSkirt(polylines: ContourPolyline[]): {
  mesh: THREE.Mesh;

  setTime: (t: number) => void;
} {
  const positions: number[] = [];

  const uvs: number[] = [];

  const metas: number[] = [];

  const indices: number[] = [];

  let vertOffset = 0;

  for (const poly of polylines) {
    const pts = poly.points;

    if (pts.length < 2) continue;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];

      const halfW = 0.042 + p.heat * 0.038;

      positions.push(p.x - p.nx * halfW, p.reliefY + 0.011, p.z - p.nz * halfW);

      uvs.push(p.arcLen, 0);

      metas.push(poly.seed, p.heat, 1);

      positions.push(p.x + p.nx * halfW, p.reliefY + 0.011, p.z + p.nz * halfW);

      uvs.push(p.arcLen, 1);

      metas.push(poly.seed, p.heat, 1);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const a = vertOffset + i * 2;

      const b = a + 1;

      const c = a + 2;

      const d = a + 3;

      indices.push(a, c, b, b, c, d);
    }

    vertOffset += pts.length * 2;
  }

  const geo = new THREE.BufferGeometry();

  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));

  geo.setAttribute("aMeta", new THREE.Float32BufferAttribute(metas, 3));

  geo.setIndex(indices);

  const uTime = uniform(0);

  const uvNode = uv();

  const aMeta: any = attribute("aMeta");

  const t = uTime;

  const across = abs(uvNode.y.sub(0.5)).mul(2.0); // 0 no centro, 1 nas bordas

  const n1 = mx_noise_float(
    vec3(
      uvNode.x.mul(5.2).add(aMeta.x.mul(23.0)),

      uvNode.y.mul(3.5).sub(t.mul(0.8)),

      t.mul(0.65),
    ),
  );

  const n2 = mx_noise_float(
    vec3(uvNode.x.mul(13.0).sub(t.mul(1.2)), uvNode.y.mul(6.0), t.mul(1.1)),
  );

  const pulse = float(0.8)
    .add(
      sin(t.mul(3.1).add(aMeta.x.mul(18.0)).add(uvNode.x.mul(4.5))).mul(0.14),
    )

    .add(n1.sub(0.5).mul(0.28));

  const coreBand = float(1.0).sub(smoothstep(0.0, 0.34, across));

  const outerGlow = pow(max(float(1.0).sub(across), 0.0), 1.8);

  const density = clamp(
    outerGlow.mul(float(0.68).add(n2.mul(0.45))).mul(pulse),

    0.0,

    1.4,
  );

  const cCrimson = vec3(0.48, 0.05, 0.015);

  const cOrange = vec3(1.0, 0.36, 0.04);

  const cGold = vec3(1.3, 0.88, 0.25);

  const cHot = vec3(1.5, 1.25, 0.72);

  let col = mix(cCrimson, cOrange, smoothstep(0.12, 0.65, density));

  col = mix(col, cGold, smoothstep(0.42, 0.92, coreBand.mul(aMeta.y.mul(0.8))));

  col = mix(
    col,

    cHot,

    smoothstep(0.75, 1.0, coreBand)
      .mul(smoothstep(0.95, 1.45, aMeta.y))

      .mul(0.55),
  );

  col = col.mul(aMeta.y.mul(0.62).add(0.25));

  const alpha = clamp(
    outerGlow

      .mul(float(0.26).add(coreBand.mul(0.22)))

      .mul(aMeta.y.mul(0.65).add(0.2))

      .mul(pulse),

    0.0,

    0.85,
  );

  const mat = new THREE.MeshBasicNodeMaterial();

  mat.transparent = true;

  mat.depthWrite = false;

  mat.depthTest = true;

  mat.side = THREE.DoubleSide;

  mat.blending = THREE.AdditiveBlending;

  mat.colorNode = col;

  mat.opacityNode = alpha;

  const mesh = new THREE.Mesh(geo, mat);

  mesh.frustumCulled = false;

  mesh.renderOrder = 2;

  return {
    mesh,

    setTime: (v: number) => {
      uTime.value = v;
    },
  };
}

/** Parede de chamas continuas e organicas alinhadas exatamente as curvas do Marching Squares. */

function createContourFireRibbons(
  polylines: ContourPolyline[],

  isMobile: boolean,
): {
  mesh: THREE.Mesh;

  setTime: (t: number) => void;
} {
  const positions: number[] = [];

  const uvs: number[] = [];

  const normalsXZ: number[] = [];

  const metas: number[] = [];

  const indices: number[] = [];

  let vertOffset = 0;

  for (const poly of polylines) {
    const pts = poly.points;

    if (pts.length < 2) continue;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];

      const wave =
        0.72 +
        valueNoise2D(p.arcLen * 6.5 + poly.seed * 19.0, poly.seed * 7.3) * 0.56;

      const baseH = (isMobile ? 0.14 : 0.19) * p.heat * wave;

      // Base travada no relevo fisico do sigilo (v = 0).

      positions.push(p.x, p.reliefY + 0.008, p.z);

      uvs.push(p.arcLen, 0);

      normalsXZ.push(p.nx, p.nz);

      metas.push(poly.seed, p.heat, baseH);

      // Topo da fita (v = 1) com altura variavel por ponto e densidade.

      positions.push(p.x, p.reliefY + 0.008 + baseH, p.z);

      uvs.push(p.arcLen, 1);

      normalsXZ.push(p.nx, p.nz);

      metas.push(poly.seed, p.heat, baseH);
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const a = vertOffset + i * 2;

      const b = a + 1;

      const c = a + 2;

      const d = a + 3;

      indices.push(a, c, b, b, c, d);
    }

    vertOffset += pts.length * 2;
  }

  const geo = new THREE.BufferGeometry();

  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));

  geo.setAttribute("aNormalXZ", new THREE.Float32BufferAttribute(normalsXZ, 2));

  geo.setAttribute("aMeta", new THREE.Float32BufferAttribute(metas, 3));

  geo.setIndex(indices);

  const uTime = uniform(0);

  const pos = positionLocal;

  const uvNode = uv();

  const aNormalXZ = attribute("aNormalXZ", "vec2");

  const aMeta = attribute("aMeta", "vec3");

  const t = uTime;

  const h = clamp(uvNode.y, 0.0, 1.0);

  const arc = uvNode.x;

  const seed = aMeta.x;

  const heat = aMeta.y;

  // Deslocamento lateral e vertical organico no topo (base firme no contorno).

  const swayMask = pow(max(h, 0.0), 1.35);

  const swayNoise = mx_noise_float(
    vec3(
      pos.x.mul(3.2).add(seed.mul(13.0)),

      t.mul(1.85),

      pos.z.mul(3.2).sub(t.mul(0.75)),
    ),
  );

  const swayAmt = swayNoise

    .sub(0.5)

    .mul(0.085)

    .add(sin(t.mul(3.4).add(arc.mul(7.0)).add(seed.mul(17.0))).mul(0.018));

  const liftNoise = sin(t.mul(4.6).add(arc.mul(9.2)).add(seed.mul(29.0)))
    .mul(0.025)

    .add(swayNoise.sub(0.5).mul(0.04));

  const mat = new THREE.MeshBasicNodeMaterial();

  mat.transparent = true;

  mat.depthWrite = false;

  mat.depthTest = true;

  mat.side = THREE.DoubleSide;

  mat.blending = THREE.AdditiveBlending;

  mat.positionNode = vec3(
    pos.x.add(aNormalXZ.x.mul(swayAmt).mul(swayMask)),

    pos.y.add(liftNoise.mul(swayMask).mul(heat)),

    pos.z.add(aNormalXZ.y.mul(swayAmt).mul(swayMask)),
  );

  // Ruido em fluxo ascendente com domain warp para lingua viva (sem aspecto neon).

  const p = vec2(arc.mul(4.2).add(seed.mul(31.0)), h.mul(2.1));

  const q1 = mx_noise_float(
    vec3(p.x.mul(1.1), p.y.mul(1.4).sub(t.mul(2.3)), seed.mul(11.0)),
  );

  const q2 = mx_noise_float(
    vec3(
      p.x.mul(2.3).add(q1.mul(1.3)),

      p.y.mul(2.8).sub(t.mul(3.7)),

      t.mul(0.42),
    ),
  );

  const q3 = mx_noise_float(
    vec3(
      p.x.mul(4.8).sub(q2.mul(0.8)),

      p.y.mul(4.5).sub(t.mul(5.4)),

      seed.mul(19.0),
    ),
  );

  const taper = pow(max(float(1.0).sub(h), 0.0), 0.72);

  const bodyNoise = q1.mul(0.45).add(q2.mul(0.38)).add(q3.mul(0.24));

  const erosion = smoothstep(0.18, 0.96, h).mul(
    float(0.24).add(q2.mul(0.52)).add(q3.mul(0.36)),
  );

  const flameMask = clamp(
    taper.mul(float(0.75).add(bodyNoise.mul(0.82))).sub(erosion),

    0.0,

    1.0,
  );

  const baseAnchor = smoothstep(0.0, 0.08, h);

  const propagation = float(0.78)
    .add(sin(t.mul(2.6).add(arc.mul(3.8)).add(seed.mul(12.0))).mul(0.14))

    .add(sin(t.mul(6.8).sub(arc.mul(8.5)).add(seed.mul(21.0))).mul(0.08));

  // Camadas termicas: nucleo quente dourado-branco na base -> corpo ambar/laranja -> borda carmim.

  const density = clamp(
    flameMask.mul(propagation).mul(float(0.82).add(heat.mul(0.28))),

    0.0,

    1.35,
  );

  const temp = clamp(
    density

      .mul(float(1.05).sub(h.mul(0.58)))

      .add(
        float(1.0)
          .sub(smoothstep(0.0, 0.34, h))

          .mul(0.46),
      )

      .add(q3.mul(0.16)),

    0.0,

    1.45,
  );

  const cSoot = vec3(0.22, 0.025, 0.01);

  const cCrimson = vec3(0.78, 0.09, 0.018);

  const cOrange = vec3(1.08, 0.38, 0.045);

  const cGold = vec3(1.32, 0.88, 0.22);

  const cCore = vec3(1.65, 1.38, 0.86);

  let col = mix(cSoot, cCrimson, smoothstep(0.05, 0.28, temp));

  col = mix(col, cOrange, smoothstep(0.24, 0.56, temp));

  col = mix(col, cGold, smoothstep(0.52, 0.86, temp));

  col = mix(
    col,

    cCore,

    smoothstep(0.86, 1.28, temp).mul(float(1.0).sub(smoothstep(0.15, 0.55, h))),
  );

  const tipFade = float(1.0).sub(smoothstep(0.76, 1.0, h));

  const alpha = clamp(
    pow(max(flameMask, 0.0001), 0.78)
      .mul(mix(float(0.24), float(0.88), baseAnchor))

      .mul(tipFade)

      .mul(float(0.42).add(heat.mul(0.22))),

    0.0,

    0.92,
  );

  mat.colorNode = col

    .mul(float(0.55).add(temp.mul(0.62)))

    .mul(float(0.62).add(heat.mul(0.26)));

  mat.opacityNode = alpha;

  const mesh = new THREE.Mesh(geo, mat);

  mesh.frustumCulled = false;

  mesh.renderOrder = 4;

  return {
    mesh,

    setTime: (v: number) => {
      uTime.value = v;
    },
  };
}

/** Linguas de chama billboardadas (Y-axis) ao longo dos contornos do sigilo. */

function createContourTongues(
  polylines: ContourPolyline[],

  maxCount: number,

  sigilZ: number,

  rng: () => number,
): { mesh: THREE.Mesh; setTime: (t: number) => void } | null {
  const candidates: Array<{ x: number; y: number; z: number; heat: number }> =
    [];

  for (const poly of polylines) {
    for (const p of poly.points) {
      candidates.push({ x: p.x, y: p.reliefY + 0.01, z: p.z, heat: p.heat });
    }
  }

  if (candidates.length === 0) return null;

  // Selecao distribuida ao longo de todo o desenho com preferencia para interseccoes.

  const selected: typeof candidates = [];

  const target = Math.min(maxCount, candidates.length);

  const stride = candidates.length / target;

  for (let i = 0; i < target; i++) {
    const baseIdx = Math.floor(i * stride);

    const jitter = Math.floor((rng() - 0.5) * Math.max(1, stride));

    const idx = Math.max(0, Math.min(candidates.length - 1, baseIdx + jitter));

    selected.push(candidates[idx]);
  }

  const count = selected.length;

  const quad = new THREE.PlaneGeometry(1, 1);

  quad.translate(0, 0.5, 0);

  const geo = new THREE.InstancedBufferGeometry();

  geo.index = quad.index;

  geo.setAttribute("position", quad.attributes.position);

  geo.setAttribute("uv", quad.attributes.uv);

  geo.instanceCount = count;

  const base = new Float32Array(count * 3);

  const size = new Float32Array(count * 2);

  const seed = new Float32Array(count);

  const heat = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const c = selected[i];

    base[i * 3] = c.x;

    base[i * 3 + 1] = c.y;

    base[i * 3 + 2] = c.z;

    const tallBurst = rng() > 0.8 ? 1.45 + rng() * 0.55 : 0.75 + rng() * 0.5;

    size[i * 2] = (0.1 + rng() * 0.1) * (0.72 + c.heat * 0.36);

    size[i * 2 + 1] = (0.2 + rng() * 0.22) * tallBurst * (0.68 + c.heat * 0.42);

    seed[i] = rng();

    heat[i] = c.heat;
  }

  geo.setAttribute("aBase", new THREE.InstancedBufferAttribute(base, 3));

  geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 2));

  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));

  geo.setAttribute("aHeat", new THREE.InstancedBufferAttribute(heat, 1));

  const uTime = uniform(0);

  const uOrigin = uniform(new THREE.Vector3(0, 0, sigilZ));

  const aBase = attribute("aBase", "vec3");

  const aSize = attribute("aSize", "vec2");

  const aSeed = attribute("aSeed", "float");

  const aHeat = attribute("aHeat", "float");

  const uvNode = uv();

  const pos = positionLocal;

  const t = uTime;

  const flick = float(1.0)
    .add(sin(t.mul(6.8).add(aSeed.mul(27.0))).mul(0.11))

    .add(sin(t.mul(13.4).add(aSeed.mul(41.0))).mul(0.06))

    .add(sin(t.mul(2.9).add(aSeed.mul(9.0))).mul(0.05));

  const sway = sin(t.mul(2.2).add(aSeed.mul(19.0)))
    .mul(0.09)

    .add(sin(t.mul(5.1).add(aSeed.mul(7.0))).mul(0.04));

  const localX = pos.x

    .mul(aSize.x)

    .add(pos.y.mul(aSize.y).mul(sway).mul(pos.y.add(0.1)));

  const localY = pos.y.mul(aSize.y).mul(flick);

  const worldBase = aBase.add(uOrigin);

  const toCam = (cameraPosition as any).sub(worldBase);

  const toCamXZ = vec3(toCam.x, float(0.0), toCam.z);

  const dir = toCamXZ.div(max(length(toCamXZ), float(0.0001)));

  const right = vec3(dir.z, float(0.0), dir.x.negate());

  const mat = new THREE.MeshBasicNodeMaterial();

  mat.transparent = true;

  mat.depthWrite = false;

  mat.depthTest = true;

  mat.side = THREE.DoubleSide;

  mat.blending = THREE.AdditiveBlending;

  mat.positionNode = aBase

    .add(right.mul(localX))

    .add(vec3(float(0.0), localY, float(0.0)));

  const y = clamp(uvNode.y, 0.0, 1.0);

  const x = uvNode.x.sub(0.5);

  const n1 = mx_noise_float(
    vec3(
      x.mul(3.1).add(aSeed.mul(17.0)),

      y.mul(2.4).sub(t.mul(2.4)).add(aSeed.mul(5.0)),

      aSeed.mul(4.0),
    ),
  );

  const n2 = mx_noise_float(
    vec3(
      x.mul(6.8).sub(aSeed.mul(11.0)),

      y.mul(5.4).sub(t.mul(4.2)),

      aSeed.mul(9.0),
    ),
  );

  const warp = n1.sub(0.5).mul(0.36).add(n2.sub(0.5).mul(0.18));

  const taper = pow(max(float(1.0).sub(y), 0.0), 0.78);

  const width = float(0.38)
    .mul(taper)

    .mul(float(0.68).add(smoothstep(0.0, 0.25, y).mul(0.35)));

  const nx = x.add(warp.mul(float(0.4).add(y.mul(0.9)))).div(max(width, 0.001));

  const shape = float(1.0).sub(smoothstep(0.24, 1.0, abs(nx)));

  const erode = smoothstep(0.32, 0.98, y).mul(float(0.22).add(n2.mul(0.62)));

  const body = clamp(shape.sub(erode), 0.0, 1.0).mul(smoothstep(0.0, 0.06, y));

  const temp = clamp(
    body

      .mul(float(1.08).sub(y.mul(0.56)))

      .add(
        float(1.0)
          .sub(smoothstep(0.0, 0.28, y))

          .mul(0.32),
      )

      .add(n2.sub(0.5).mul(0.1)),

    0.0,

    1.35,
  );

  const cSoot = vec3(0.2, 0.02, 0.01);

  const cCrimson = vec3(0.76, 0.09, 0.018);

  const cOrange = vec3(1.08, 0.4, 0.05);

  const cGold = vec3(1.3, 0.86, 0.24);

  const cCore = vec3(1.55, 1.28, 0.82);

  let col = mix(cSoot, cCrimson, smoothstep(0.04, 0.28, temp));

  col = mix(col, cOrange, smoothstep(0.22, 0.56, temp));

  col = mix(col, cGold, smoothstep(0.5, 0.86, temp));

  col = mix(
    col,

    cCore,

    smoothstep(0.84, 1.24, temp).mul(float(1.0).sub(smoothstep(0.14, 0.52, y))),
  );

  const alpha = pow(max(body, 0.0001), 0.86).mul(
    float(0.45).add(aHeat.mul(0.2)),
  );

  mat.colorNode = col.mul(float(0.6).add(aHeat.mul(0.25)));

  mat.opacityNode = clamp(alpha, 0.0, 0.88);

  const mesh = new THREE.Mesh(geo, mat);

  mesh.frustumCulled = false;

  mesh.renderOrder = 5;

  quad.dispose();

  return {
    mesh,

    setTime: (v: number) => {
      uTime.value = v;
    },
  };
}

/** Brasas e fagulhas 100% na GPU nascendo exatamente dos contornos do sigilo. */

function createSigilEmberSystem(
  polylines: ContourPolyline[],

  interiorPoints: Array<{ u: number; v: number; heat: number }>,

  sigilSize: number,

  brazierLocalZ: number,

  count: number,

  rng: () => number,
): {
  points: THREE.Points;

  setTime: (t: number) => void;

  setScale: (s: number) => void;
} | null {
  const contourPts: Array<{ x: number; y: number; z: number; heat: number }> =
    [];

  for (const poly of polylines) {
    for (const p of poly.points) {
      contourPts.push({ x: p.x, y: p.reliefY + 0.02, z: p.z, heat: p.heat });
    }
  }

  const interiorFiltered = interiorPoints

    .map((pt) => ({
      x: (pt.u - 0.5) * sigilSize,

      y: 0.035,

      z: (pt.v - 0.5) * sigilSize,

      heat: 0.72 + pt.heat * 0.85,
    }))

    .filter((pt) => Math.hypot(pt.x, pt.z - brazierLocalZ) >= 0.36);

  if (contourPts.length === 0 && interiorFiltered.length === 0) return null;

  const positions = new Float32Array(count * 3);

  const motion = new Float32Array(count * 3); // lifeRate, riseHeight, driftAmp

  const misc = new Float32Array(count * 3); // phase, size, isSpark

  for (let i = 0; i < count; i++) {
    const useContour =
      contourPts.length > 0 && (rng() < 0.72 || interiorFiltered.length === 0);

    const pool = useContour ? contourPts : interiorFiltered;

    const p = pool[Math.floor(rng() * pool.length)];

    positions[i * 3] = p.x + (rng() - 0.5) * 0.05;

    positions[i * 3 + 1] = p.y + rng() * 0.08;

    positions[i * 3 + 2] = p.z + (rng() - 0.5) * 0.05;

    const isSpark = rng() > 0.76 ? 1 : 0;

    motion[i * 3] = isSpark ? 0.22 + rng() * 0.24 : 0.075 + rng() * 0.12;

    motion[i * 3 + 1] = isSpark ? 1.55 + rng() * 1.85 : 0.62 + rng() * 1.15;

    motion[i * 3 + 2] = isSpark ? 0.14 + rng() * 0.22 : 0.08 + rng() * 0.16;

    misc[i * 3] = rng();

    misc[i * 3 + 1] = isSpark ? 0.022 + rng() * 0.028 : 0.03 + rng() * 0.044;

    misc[i * 3 + 2] = isSpark;
  }

  const geo = new THREE.BufferGeometry();

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  geo.setAttribute("aMotion", new THREE.BufferAttribute(motion, 3));

  geo.setAttribute("aMisc", new THREE.BufferAttribute(misc, 3));

  const uTime = uniform(0);

  const uScale = uniform(500);

  const posAttr: any = attribute("position");

  const aMotion: any = attribute("aMotion");

  const aMisc: any = attribute("aMisc");

  const phase = aMisc.x.mul(6.28318530718);

  const life = fract(aMisc.x.add(uTime.mul(aMotion.x)));

  const rise = aMotion.y.mul(
    float(1.0).sub(pow(max(float(1.0).sub(life), 0.0), 1.65)),
  );

  const driftX = sin(life.mul(5.2).add(uTime.mul(0.85)).add(phase.mul(2.1)))
    .mul(aMotion.z)

    .mul(float(0.3).add(life.mul(0.85)));

  const driftZ = cos(life.mul(4.6).add(uTime.mul(0.75)).add(phase.mul(1.7)))
    .mul(aMotion.z)

    .mul(float(0.28).add(life.mul(0.8)));

  const mat = new THREE.PointsNodeMaterial();

  mat.transparent = true;

  mat.depthWrite = false;

  mat.blending = THREE.AdditiveBlending;

  mat.positionNode = vec3(
    posAttr.x.add(driftX),

    posAttr.y.add(rise),

    posAttr.z.add(driftZ),
  );

  const fadeIn = smoothstep(0.0, 0.1, life);

  const fadeOut = float(1.0).sub(smoothstep(0.38, 1.0, life));

  const flicker = float(0.72).add(
    sin(uTime.mul(float(3.6).add(aMisc.z.mul(5.5))).add(phase.mul(3.1))).mul(
      0.22,
    ),
  );

  const burst = smoothstep(0.0, 0.16, life)
    .mul(float(1.0).sub(smoothstep(0.16, 0.55, life)))

    .mul(aMisc.z)

    .mul(0.55);

  const cWhite = vec3(1.6, 1.32, 0.85);

  const cGold = vec3(1.25, 0.78, 0.2);

  const cOrange = vec3(1.02, 0.34, 0.05);

  const cCrimson = vec3(0.45, 0.05, 0.015);

  let col = mix(cGold, cOrange, smoothstep(0.15, 0.65, life));

  col = mix(col, cCrimson, smoothstep(0.65, 1.0, life));

  col = mix(
    col,

    cWhite,

    clamp(
      burst.add(smoothstep(0.0, 0.2, float(1.0).sub(life)).mul(0.42)),

      0.0,

      1.0,
    ),
  );

  // Mantem uv() para compatibilidade WebGPU + fallback WebGL no r188.

  const d = length(uv().sub(0.5)).mul(2.0);

  const core = exp(d.mul(d).mul(-14.0));

  const halo = pow(max(float(1.0).sub(d), 0.0), 2.5).mul(0.38);

  mat.colorNode = col

    .mul(core.mul(1.5).add(halo.mul(0.65)))

    .mul(float(0.85).add(burst));

  mat.opacityNode = clamp(
    core

      .add(halo)

      .mul(fadeIn)

      .mul(fadeOut)

      .mul(flicker)

      .mul(smoothstep(1.0, 0.82, d)),

    0.0,

    1.0,
  );

  const sizeLife = mix(
    float(0.75),

    float(1.15),

    smoothstep(0.0, 0.18, life),
  ).mul(mix(float(1.0), float(0.22), smoothstep(0.3, 1.0, life)));

  mat.sizeNode = aMisc.y.mul(sizeLife).mul(uScale.mul(0.0022));

  const points = new THREE.Points(geo, mat);

  points.frustumCulled = false;

  points.renderOrder = 6;

  return {
    points,

    setTime: (v: number) => {
      uTime.value = v;
    },

    setScale: (v: number) => {
      uScale.value = v;
    },
  };
}

/** Plumas de fumaca escura em GPU nascendo diretamente ao redor dos contornos do sigilo. */

function createSigilSmokeSystem(
  polylines: ContourPolyline[],

  sigilZ: number,

  brazierLocalZ: number,

  count: number,

  rng: () => number,
): { mesh: THREE.Mesh; setTime: (t: number) => void } | null {
  const candidates: Array<{ x: number; y: number; z: number }> = [];

  for (const poly of polylines) {
    for (const p of poly.points) {
      // Mantem o corredor imediato do tridente mais legivel.

      if (Math.hypot(p.x, p.z - brazierLocalZ) < 0.65) continue;

      candidates.push({ x: p.x, y: p.reliefY + 0.08, z: p.z });
    }
  }

  if (candidates.length === 0) return null;

  const quad = new THREE.PlaneGeometry(1, 1);

  const geo = new THREE.InstancedBufferGeometry();

  geo.index = quad.index;

  geo.setAttribute("position", quad.attributes.position);

  geo.setAttribute("uv", quad.attributes.uv);

  geo.instanceCount = count;

  const base = new Float32Array(count * 3);

  const motion = new Float32Array(count * 3); // lifeRate, riseHeight, driftAmp

  const misc = new Float32Array(count * 3); // phase, baseScale, opacity

  for (let i = 0; i < count; i++) {
    const p = candidates[Math.floor(rng() * candidates.length)];

    base[i * 3] = p.x;

    base[i * 3 + 1] = p.y + rng() * 0.14;

    base[i * 3 + 2] = p.z;

    motion[i * 3] = 0.042 + rng() * 0.048;

    motion[i * 3 + 1] = 1.25 + rng() * 1.45;

    motion[i * 3 + 2] = 0.18 + rng() * 0.34;

    misc[i * 3] = rng();

    misc[i * 3 + 1] = 0.85 + rng() * 1.15;

    misc[i * 3 + 2] = 0.085 + rng() * 0.075;
  }

  geo.setAttribute("aBase", new THREE.InstancedBufferAttribute(base, 3));

  geo.setAttribute("aMotion", new THREE.InstancedBufferAttribute(motion, 3));

  geo.setAttribute("aMisc", new THREE.InstancedBufferAttribute(misc, 3));

  const uTime = uniform(0);

  const uOrigin = uniform(new THREE.Vector3(0, 0, sigilZ));

  const aBase = attribute("aBase", "vec3");

  const aMotion = attribute("aMotion", "vec3");

  const aMisc = attribute("aMisc", "vec4");

  const uvNode = uv();

  const pos = positionLocal;

  const t = uTime;

  const phase = aMisc.x.mul(6.28318530718);

  const life = fract(aMisc.x.add(t.mul(aMotion.x)));

  const easeRise = float(1.0).sub(pow(max(float(1.0).sub(life), 0.0), 1.4));

  const driftX = sin(t.mul(0.28).add(phase.mul(1.9)))
    .mul(aMotion.z)

    .mul(float(0.35).add(life));

  const driftZ = cos(t.mul(0.23).add(phase.mul(1.4)))
    .mul(aMotion.z)

    .mul(float(0.3).add(life));

  const scale = aMisc.y.mul(float(0.65).add(easeRise.mul(1.15)));

  const center = vec3(
    aBase.x.add(driftX),

    aBase.y.add(easeRise.mul(aMotion.y)),

    aBase.z.add(driftZ),
  );

  const toCam = (cameraPosition as any).sub(center.add(uOrigin));

  const toCamXZ = vec3(toCam.x, float(0.0), toCam.z);

  const dir = toCamXZ.div(max(length(toCamXZ), float(0.0001)));

  const right = vec3(dir.z, float(0.0), dir.x.negate());

  const mat = new THREE.MeshBasicNodeMaterial();

  mat.transparent = true;

  mat.depthWrite = false;

  mat.depthTest = true;

  mat.side = THREE.DoubleSide;

  mat.positionNode = center

    .add(right.mul(pos.x.mul(scale)))

    .add(vec3(float(0.0), pos.y.mul(scale.mul(0.76)), float(0.0)));

  const d = length(uvNode.sub(0.5)).mul(2.0);

  const n1 = mx_noise_float(
    vec3(
      uvNode.mul(3.2).add(vec2(aMisc.x.mul(14.0), t.mul(-0.18))),

      life.mul(2.0),
    ),
  );

  const n2 = mx_noise_float(
    vec3(
      uvNode.mul(6.4).add(vec2(n1.mul(0.6), t.mul(-0.34))),

      aMisc.x.mul(9.0),
    ),
  );

  const softCircle = pow(max(float(1.0).sub(d), 0.0), 1.65);

  const wisp = clamp(
    softCircle.mul(float(0.45).add(n1.mul(0.62)).add(n2.mul(0.28))),

    0.0,

    1.0,
  );

  const fadeIn = smoothstep(0.0, 0.22, life);

  const fadeOut = float(1.0).sub(smoothstep(0.52, 1.0, life));

  // Cinza-carvao escuro com discreta luz alaranjada refletida na base proxima as chamas.

  const cCharcoal = vec3(0.06, 0.055, 0.065);

  const cAsh = vec3(0.14, 0.11, 0.1);

  const cFireBounce = vec3(0.42, 0.14, 0.04);

  const underLit = smoothstep(0.68, 0.0, uvNode.y).mul(
    float(1.0).sub(smoothstep(0.08, 0.56, life)),
  );

  let col = mix(cCharcoal, cAsh, n1);

  col = mix(col, cFireBounce, underLit.mul(0.55));

  mat.colorNode = col;

  mat.opacityNode = clamp(
    wisp.mul(fadeIn).mul(fadeOut).mul(aMisc.z),

    0.0,

    0.24,
  );

  const mesh = new THREE.Mesh(geo, mat);

  mesh.frustumCulled = false;

  mesh.renderOrder = 3;

  quad.dispose();

  return {
    mesh,

    setTime: (v: number) => {
      uTime.value = v;
    },
  };
}

/** Perfil torneado de ponta de lanca: pescoco, ombro em folha e ponta afiada. */

function createSpearTipGeometry(
  height: number,

  radius: number,
): THREE.LatheGeometry {
  const profile: [number, number][] = [
    [0.0, -0.004],

    [0.52, 0.0],

    [0.84, 0.08],

    [1.0, 0.2],

    [0.92, 0.36],

    [0.72, 0.55],

    [0.46, 0.74],

    [0.22, 0.9],

    [0.0, 1.0],
  ];

  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r * radius, y * height)),

    24,
  );
}

/**

 * Constroi um tridente de Pombagira com hastes curvas e pontas inclinadas.

 * As pecas sao fundidas por material (2 draw calls).

 */

function buildPombagiraTrident(
  metalMat: THREE.Material,

  darkIronMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();

  const metalParts: THREE.BufferGeometry[] = [];

  const darkParts: THREE.BufferGeometry[] = [];

  const BAR_Y = TRIDENT_BAR_Y;

  const shaftBottom = -TRIDENT_BURIED;

  const shaftTop = BAR_Y - 0.06;

  const shaft = new THREE.CylinderGeometry(
    0.044,

    0.058,

    shaftTop - shaftBottom,

    24,

    1,

    false,
  );

  shaft.translate(0, (shaftTop + shaftBottom) / 2, 0);

  metalParts.push(shaft);

  const groundFerrule = new THREE.CylinderGeometry(0.084, 0.1, 0.1, 24);

  groundFerrule.translate(0, 0.05, 0);

  darkParts.push(groundFerrule);

  const groundRing = new THREE.TorusGeometry(0.09, 0.013, 10, 28);

  groundRing.rotateX(Math.PI / 2);

  groundRing.translate(0, 0.1, 0);

  metalParts.push(groundRing);

  const socket = new THREE.CylinderGeometry(0.078, 0.056, 0.2, 24);

  socket.translate(0, BAR_Y - 0.14, 0);

  darkParts.push(socket);

  const bandTop = new THREE.TorusGeometry(0.082, 0.013, 10, 32);

  bandTop.rotateX(Math.PI / 2);

  bandTop.translate(0, BAR_Y - 0.05, 0);

  metalParts.push(bandTop);

  const bandLow = new THREE.TorusGeometry(0.062, 0.012, 10, 28);

  bandLow.rotateX(Math.PI / 2);

  bandLow.translate(0, BAR_Y - 0.22, 0);

  metalParts.push(bandLow);

  const hub = new THREE.SphereGeometry(0.082, 20, 14);

  hub.scale(1, 0.86, 1);

  hub.translate(0, BAR_Y + 0.045, 0);

  darkParts.push(hub);

  const addProng = (
    curve: THREE.Curve<THREE.Vector3>,
    radius: number,
    tipHeight: number,
    tipRadius: number,
    tipEndpoints: readonly (0 | 1)[],
  ) => {
    metalParts.push(new THREE.TubeGeometry(curve, 32, radius, 10, false));
    for (const endpoint of tipEndpoints) {
      const tipBase = curve.getPoint(endpoint);
      const tangent = curve.getTangent(endpoint).normalize();
      if (endpoint === 0) tangent.negate();

      const tip = createSpearTipGeometry(tipHeight, tipRadius);
      tip.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          tangent,
        ),
      );
      tip.translate(tipBase.x, tipBase.y, tipBase.z);
      metalParts.push(tip);

      const collarT = endpoint === 0 ? 0.08 : 0.92;
      const collarPosition = curve.getPoint(collarT);
      const collarTangent = curve.getTangent(collarT).normalize();
      const collar = new THREE.TorusGeometry(radius + 0.009, 0.01, 8, 20);
      collar.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          collarTangent,
        ),
      );
      collar.translate(collarPosition.x, collarPosition.y, collarPosition.z);
      darkParts.push(collar);
    }
  };

  const outerSemicircleBaseY = BAR_Y + 0.035;
  const outerSemicircleRadius = 0.61;
  const centerProng = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, outerSemicircleBaseY, 0),
    new THREE.Vector3(0, BAR_Y + 0.3, 0),
    new THREE.Vector3(0, BAR_Y + 0.53, 0),
    new THREE.Vector3(0, BAR_Y + 0.76, 0),
  ]);
  addProng(centerProng, 0.041, 0.42, 0.06, [1]);

  const outerSemicircle = new THREE.CatmullRomCurve3(
    Array.from({ length: 33 }, (_, index) => {
      const u = (index / 32) * 2 - 1;
      const angle = (Math.PI / 2) * u;
      return new THREE.Vector3(
        outerSemicircleRadius * Math.sin(angle),
        outerSemicircleBaseY +
          outerSemicircleRadius * (1 - Math.cos(angle)),
        0,
      );
    }),
    false,
    "centripetal",
  );
  addProng(outerSemicircle, 0.037, 0.4, 0.053, [0, 1]);

  const addMerged = (
    parts: THREE.BufferGeometry[],

    material: THREE.Material,
  ) => {
    const merged = mergeGeometries(parts, false);

    for (const g of parts) g.dispose();

    if (!merged) return;

    const mesh = new THREE.Mesh(merged, material);

    mesh.castShadow = true;

    mesh.receiveShadow = true;

    group.add(mesh);
  };

  addMerged(metalParts, metalMat);

  addMerged(darkParts, darkIronMat);

  group.scale.y = 0.8;

  return group;
}

interface WaxDripState {
  mesh: THREE.Mesh;

  topY: number;

  minY: number;

  angle: number;

  radius: number;

  speed: number;

  phase: number;

  amp: number;

  baseScaleX: number;

  baseScaleY: number;

  baseScaleZ: number;
}

interface CandleState {
  halo: THREE.Sprite;

  haloMat: THREE.SpriteNodeMaterial;

  baseY: number;

  phase: number;

  x: number;

  z: number;

  h: number;

  drips: WaxDripState[];
}

interface CandleMaterials {
  blackBody: THREE.MeshPhysicalMaterial;

  redBody: THREE.MeshPhysicalMaterial;

  blackWax: THREE.MeshPhysicalMaterial;

  redWax: THREE.MeshPhysicalMaterial;

  melt: THREE.MeshPhysicalMaterial;

  wick: THREE.MeshStandardMaterial;
}

function buildCandleField(
  mats: CandleMaterials,

  haloTex: THREE.Texture,

  rng: () => number,
  layout: readonly CandleLayoutEntry[],
): { group: THREE.Group; candles: CandleState[] } {
  const group = new THREE.Group();

  const blackBody: THREE.BufferGeometry[] = [];

  const redBody: THREE.BufferGeometry[] = [];

  const blackTrim: THREE.BufferGeometry[] = [];

  const redTrim: THREE.BufferGeometry[] = [];

  const pools: THREE.BufferGeometry[] = [];

  const wicks: THREE.BufferGeometry[] = [];

  const candles: CandleState[] = [];

  const y0 = 0.02;

  layout.forEach((pos, idx) => {
    const h = pos.h;

    const bodyRadius = 0.072;
    const radial = 64;
    const body = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(bodyRadius * 0.9, 0),
        new THREE.Vector2(bodyRadius * 0.98, 0.012),
        new THREE.Vector2(bodyRadius, h * 0.035),
        new THREE.Vector2(bodyRadius, h * 0.78),
        new THREE.Vector2(bodyRadius * 0.98, h - 0.07),
        new THREE.Vector2(bodyRadius * 0.92, h - 0.027),
        new THREE.Vector2(bodyRadius * 0.72, h - 0.008),
        new THREE.Vector2(bodyRadius * 0.52, h - 0.022),
        new THREE.Vector2(bodyRadius * 0.28, h - 0.043),
        new THREE.Vector2(0, h - 0.048),
      ],
      radial,
    );
    body.translate(pos.x, y0, pos.z);
    (pos.wax === "black" ? blackBody : redBody).push(body);

    const pool = new THREE.CircleGeometry(0.03, 40);

    pool.rotateX(-Math.PI / 2);

    pool.translate(pos.x, y0 + h - 0.042, pos.z);

    pools.push(pool);

    const wick = new THREE.CylinderGeometry(0.0042, 0.006, 0.055, 6);

    wick.rotateZ(0.16);

    wick.translate(pos.x + 0.002, y0 + h - 0.02, pos.z);

    wicks.push(wick);

    const waxMaterial = pos.wax === "black" ? mats.blackWax : mats.redWax;

    for (let d = 0; d < 2; d++) {
      const angle = rng() * TAU;
      const radius = 0.01 + rng() * 0.004;
      const length = 0.055 + rng() * 0.045;
      const startY = y0 + h * (0.45 + rng() * 0.35);

      const drip = new THREE.SphereGeometry(1, 8, 6);
      drip.scale(radius, length, radius);
      drip.translate(
        pos.x + Math.cos(angle) * (bodyRadius - 0.004),
        startY - length * 0.5,
        pos.z + Math.sin(angle) * (bodyRadius - 0.004),
      );
      (pos.wax === "black" ? blackTrim : redTrim).push(drip);
    }

    const drips: WaxDripState[] = [];

    for (let d = 0; d < 2; d++) {
      const angle = idx * 0.9 + d * (Math.PI * 0.85) + rng() * 0.3;
      const radius = 0.011 + rng() * 0.004;
      const len = 0.06 + rng() * 0.035;
      const geo = new THREE.SphereGeometry(1, 10, 8);
      geo.scale(radius, len, radius);

      const mat = waxMaterial.clone();

      mat.transparent = true;

      mat.opacity = 0.92;

      const mesh = new THREE.Mesh(geo, mat);

      mesh.castShadow = true;

      mesh.receiveShadow = true;

      const topY = y0 + h - 0.03 - d * 0.04;

      const minY = y0 + h * (0.24 + d * 0.1);
      const surfaceRadius = bodyRadius - radius * 0.45;

      mesh.position.set(
        pos.x + Math.cos(angle) * surfaceRadius,
        topY,
        pos.z + Math.sin(angle) * surfaceRadius,
      );

      group.add(mesh);

      drips.push({
        mesh,

        topY,

        minY,

        angle,

        radius: surfaceRadius,

        speed: 0.018 + rng() * 0.02,

        phase: rng() * TAU,

        amp: 0.003 + rng() * 0.003,

        baseScaleX: 1,

        baseScaleY: 1,

        baseScaleZ: 1,
      });
    }

    const halo = createHaloSprite(haloTex, 0xff8f45, 0.15, 0.5, 0.48);

    halo.position.set(pos.x, y0 + h + 0.16, pos.z);

    halo.renderOrder = 3;

    group.add(halo);

    candles.push({
      halo,

      haloMat: halo.material as THREE.SpriteNodeMaterial,

      baseY: y0 + h + 0.16,

      phase: idx * 1.73,

      x: pos.x,

      z: pos.z,

      h,

      drips,
    });
  });

  const addMerged = (
    list: THREE.BufferGeometry[],

    material: THREE.Material,

    cast: boolean,

    receive: boolean,
  ) => {
    if (list.length === 0) return;

    const merged = mergeGeometries(list, false);

    for (const g of list) g.dispose();

    if (!merged) return;

    const mesh = new THREE.Mesh(merged, material);

    mesh.castShadow = cast;

    mesh.receiveShadow = receive;

    group.add(mesh);
  };

  addMerged(blackBody, mats.blackBody, true, true);

  addMerged(redBody, mats.redBody, true, true);

  addMerged(blackTrim, mats.blackWax, true, true);

  addMerged(redTrim, mats.redWax, true, true);

  addMerged(pools, mats.melt, false, true);

  addMerged(wicks, mats.wick, false, true);

  return { group, candles };
}

/**

 * Monta a cena da Encruzilhada Viva no host e devolve a funcao de limpeza.

 * WebGPU e o modelo base; cai para WebGL2 automaticamente quando indisponivel.

 */

export async function mountRitualScene(
  host: HTMLElement,

  section: HTMLElement,
): Promise<() => void> {
  const isMobile = window.matchMedia("(max-width: 767px)").matches;

  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  const maxDpr = isMobile ? 1.6 : 2;

  const rng = mulberry32(0x5eed1337);

  let disposed = false;

  const renderer = new THREE.WebGPURenderer({
    antialias: true,

    alpha: true,

    powerPreference: "high-performance",
  });

  let initTimeout: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      renderer.init(),

      new Promise<never>((_, reject) => {
        initTimeout = setTimeout(
          () => reject(new Error("WebGPU renderer init timeout")),

          10000,
        );
      }),
    ]);
  } catch (err) {
    clearTimeout(initTimeout);

    renderer.dispose();

    throw err;
  }

  clearTimeout(initTimeout);

  const width0 = host.clientWidth || 1;

  const height0 = Math.max(host.clientHeight, 1);

  const initialDpr = Math.min(window.devicePixelRatio || 1, maxDpr);

  renderer.setPixelRatio(initialDpr);

  renderer.setSize(width0, height0, false);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  renderer.toneMappingExposure = 0.96;

  renderer.shadowMap.enabled = true;

  renderer.shadowMap.type = THREE.PCFShadowMap;

  if (isMobile) {
    (renderer.shadowMap as any).autoUpdate = false;

    (renderer.shadowMap as any).needsUpdate = true;
  }

  const canvas = renderer.domElement;

  canvas.style.display = "block";

  canvas.style.width = "100%";

  canvas.style.height = "100%";

  const scene = new THREE.Scene();

  // Carvao profundo com indigo muito contido ao fundo.

  scene.fog = new THREE.FogExp2(0x0d080d, isMobile ? 0.05 : 0.056);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 46 : 40,

    width0 / height0,

    0.1,

    80,
  );

  const baseCamZ = isMobile ? 10.6 : 8.6;

  const baseCamY = isMobile ? 3.5 : 3.2;

  camera.position.set(0, baseCamY, baseCamZ);

  camera.lookAt(0, 1.55, 0);

  /* ------------------------------------------------------------------------

     Ambiente HDR procedural

     ------------------------------------------------------------------------ */

  const env = createRitualEnvironment(renderer);

  scene.environment = env.texture;

  scene.environmentIntensity = 0.58;

  /* ------------------------------------------------------------------------

     Luzes

     ------------------------------------------------------------------------ */

  const hemi = new THREE.HemisphereLight(0x28325a, 0x160a0d, 0.12);

  scene.add(hemi);

  const moonLight = new THREE.DirectionalLight(0xb8c8ea, 2.05);

  moonLight.position.set(-5.2, 7.8, -4.4);

  moonLight.target.position.set(0, 1.3, 0);

  moonLight.castShadow = true;

  const moonShadowSize = isMobile ? 1024 : 2048;

  moonLight.shadow.mapSize.set(moonShadowSize, moonShadowSize);

  moonLight.shadow.camera.left = -5.4;

  moonLight.shadow.camera.right = 5.4;

  moonLight.shadow.camera.top = 5.6;

  moonLight.shadow.camera.bottom = -4.2;

  moonLight.shadow.camera.near = 1;

  moonLight.shadow.camera.far = 22;

  moonLight.shadow.bias = -0.00035;

  moonLight.shadow.normalBias = 0.03;

  moonLight.shadow.radius = 2.5;

  moonLight.shadow.autoUpdate = false;

  moonLight.shadow.needsUpdate = true;

  scene.add(moonLight, moonLight.target);

  const fillLight = new THREE.DirectionalLight(0x7485ab, 0.11);

  fillLight.position.set(4.6, 3.2, 5.6);

  fillLight.target.position.set(0, 1.3, 0);

  scene.add(fillLight, fillLight.target);

  const rimLight = new THREE.DirectionalLight(0xc2d2f0, 0.24);

  rimLight.position.set(2.8, 4.5, -3.8);

  rimLight.target.position.set(0, 2.0, 0);

  scene.add(rimLight, rimLight.target);

  const brazierLight = new THREE.PointLight(0xff7a35, 7.0, 10.5, 2);

  brazierLight.position.set(0, 1.0, 0.6);

  if (!isMobile) {
    brazierLight.castShadow = true;

    brazierLight.shadow.mapSize.set(512, 512);

    brazierLight.shadow.camera.near = 0.14;

    brazierLight.shadow.camera.far = 14;

    brazierLight.shadow.bias = -0.0015;

    brazierLight.shadow.normalBias = 0.03;

    brazierLight.shadow.radius = 2;
  }

  scene.add(brazierLight);

  const candleLightL = new THREE.PointLight(0xffb06a, 1.05, 5.2, 2);

  candleLightL.position.set(-1.25, 0.82, 1.15);

  const candleLightR = new THREE.PointLight(0xffb06a, 1.0, 5.2, 2);

  candleLightR.position.set(1.15, 0.86, 1.12);

  const wineLight = new THREE.PointLight(0x6e1a32, 2.6, 11.5, 2);

  wineLight.position.set(0.15, 2.35, -2.8);

  const sigilSize = isMobile ? 4.3 : 5.7;

  const sigilZ = isMobile ? -0.05 : -0.16;

  const candleRadius = sigilSize * 0.5 + 0.1;
  const candleLayout = CANDLE_LAYOUT.map((candle) => {
    const sourceRadius = Math.hypot(candle.x, candle.z);
    return {
      ...candle,
      x: (candle.x / sourceRadius) * candleRadius,
      z: (candle.z / sourceRadius) * candleRadius,
    };
  });

  const brazierLocalZ = 0.04 - sigilZ;

  // Luz principal + duas luzes de acento sem sombra para varrer o relevo 3D e o chao.

  const sigilLight = new THREE.PointLight(0xff641c, 2.4, 9.2, 2);

  sigilLight.position.set(0, 0.48, sigilZ);

  const sigilLightA = new THREE.PointLight(0xff9224, 1.35, 6.2, 2);

  sigilLightA.position.set(-sigilSize * 0.28, 0.34, sigilZ + sigilSize * 0.16);

  const sigilLightB = new THREE.PointLight(0xc92c12, 1.2, 6.2, 2);

  sigilLightB.position.set(sigilSize * 0.28, 0.36, sigilZ - sigilSize * 0.18);

  scene.add(
    candleLightL,

    candleLightR,

    wineLight,

    sigilLight,

    sigilLightA,

    sigilLightB,
  );

  /* ------------------------------------------------------------------------

     Texturas procedurais + canvas fixo da mascara emissiva do sigilo

     ------------------------------------------------------------------------ */

  const maxAniso = Math.min(8, renderer.getMaxAnisotropy());

  const haloTex = createHaloTexture();

  const smokeTex = createSmokeTexture();

  const stoneTex = createStoneNoiseTexture();

  const coalTex = createCoalEmissiveTexture();

  const waxGlowTex = createWaxGlowTexture();

  const meltGlowTex = createMeltGlowTexture();

  const floorFadeTex = createRadialFadeTexture(0.22, 0.86);

  const dynamicTextures: THREE.Texture[] = [];

  const maskTexSize = isMobile ? 256 : 512;

  const sigilMaskCanvas = document.createElement("canvas");

  sigilMaskCanvas.width = maskTexSize;

  sigilMaskCanvas.height = maskTexSize;

  {
    const mCtx = sigilMaskCanvas.getContext("2d")!;

    mCtx.fillStyle = "#000000";

    mCtx.fillRect(0, 0, maskTexSize, maskTexSize);
  }

  const sigilMaskTex = new THREE.CanvasTexture(sigilMaskCanvas);

  sigilMaskTex.colorSpace = THREE.NoColorSpace;

  sigilMaskTex.wrapS = THREE.ClampToEdgeWrapping;

  sigilMaskTex.wrapT = THREE.ClampToEdgeWrapping;

  sigilMaskTex.anisotropy = maxAniso;

  dynamicTextures.push(sigilMaskTex);

  const altarGroup = new THREE.Group();

  scene.add(altarGroup);

  /* ------------------------------------------------------------------------

     Chao de pedra/terra escura, leito chamuscado e brilho quente radial

     ------------------------------------------------------------------------ */

  const floorMat = new THREE.MeshPhysicalMaterial({
    color: 0x110c0b,

    roughness: 0.88,

    metalness: 0.06,

    clearcoat: 0.14,

    clearcoatRoughness: 0.72,

    bumpMap: stoneTex,

    bumpScale: 0.055,

    roughnessMap: stoneTex,

    alphaMap: floorFadeTex,

    transparent: true,
  });

  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), floorMat);

  floor.rotation.x = -Math.PI / 2;

  floor.position.y = -0.02;

  floor.receiveShadow = true;

  floor.renderOrder = -1;

  altarGroup.add(floor);

  const groundGlowMat = createGroundGlowMaterial(
    { hot: new THREE.Color(0xff7b24), deep: new THREE.Color(0x6b1408) },

    isMobile ? 0.24 : 0.3,
  );

  const groundGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(sigilSize * 1.28, sigilSize * 1.28),

    groundGlowMat,
  );

  groundGlow.rotation.x = -Math.PI / 2;

  groundGlow.position.set(0, -0.004, sigilZ);

  groundGlow.renderOrder = 0;

  altarGroup.add(groundGlow);

  /* ------------------------------------------------------------------------

     Sigilo de fogo: plano base, volume suave e grupo de contornos

     ------------------------------------------------------------------------ */

  const sigilFireFx = createSigilFireMaterial({
    mask: sigilMaskTex,

    intensity: isMobile ? 0.66 : 0.78,

    speed: 0.94,

    noiseScale: 10.5,

    turbulence: 1.12,

    distortionStrength: 0.011,

    edgeSoftness: 0.09,

    colors: {
      deep: 0x4f0a04,

      mid: 0xe63d06,

      hot: 0xffa818,

      core: 0xffe49a,
    },
  });

  const sigilFire = new THREE.Mesh(
    new THREE.PlaneGeometry(sigilSize, sigilSize),

    sigilFireFx.material,
  );

  sigilFire.rotation.x = -Math.PI / 2;

  sigilFire.position.set(0, 0.018, sigilZ);

  sigilFire.renderOrder = 2;

  altarGroup.add(sigilFire);

  // Volume suave abaixo das fitas de contorno para profundidade sem apagar o desenho original.

  const sigilFireVolume = createSigilFireVolume({
    mask: sigilMaskTex,

    size: { x: sigilSize, z: sigilSize },

    steps: isMobile ? 16 : 24,

    intensity: isMobile ? 0.34 : 0.42,

    speed: 0.96,

    maxHeight: isMobile ? 0.24 : 0.36,

    calmZone: [0.5, 0.2, 0.36, 0.11],

    calmStrength: 0.48,
  });

  sigilFireVolume.mesh.position.set(0, 0.024, sigilZ);

  sigilFireVolume.mesh.renderOrder = 4;

  altarGroup.add(sigilFireVolume.mesh);

  // Grupo dinamico populado apos inspecao real de pixels de logo-emissive.png.

  const sigilGroup = new THREE.Group();

  sigilGroup.position.set(0, 0, sigilZ);

  altarGroup.add(sigilGroup);

  let sigilReliefMat: THREE.MeshStandardMaterial | null = null;

  let contourSkirtFx: {
    mesh: THREE.Mesh;

    setTime: (t: number) => void;
  } | null = null;

  let contourRibbonsFx: {
    mesh: THREE.Mesh;

    setTime: (t: number) => void;
  } | null = null;

  let contourTonguesFx: {
    mesh: THREE.Mesh;

    setTime: (t: number) => void;
  } | null = null;

  let sigilEmbersFx: {
    points: THREE.Points;

    setTime: (t: number) => void;

    setScale: (s: number) => void;
  } | null = null;

  let sigilSmokeFx: { mesh: THREE.Mesh; setTime: (t: number) => void } | null =
    null;

  const drawSize = new THREE.Vector2();

  const getPointScale = () => {
    renderer.getDrawingBufferSize(drawSize);

    return (
      drawSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)))
    );
  };

  const sigilImg = new Image();

  sigilImg.decoding = "async";

  sigilImg.onload = () => {
    if (disposed || sigilImg.naturalWidth === 0 || sigilImg.naturalHeight === 0)
      return;

    const analyzed = analyzeSigilImage(sigilImg, maskTexSize);

    // Atualiza a mascara normalizada no CanvasTexture fixo (preservando identidade original).

    const mCtx = sigilMaskCanvas.getContext("2d")!;

    const mImg = mCtx.createImageData(maskTexSize, maskTexSize);

    for (let i = 0; i < analyzed.mask.length; i++) {
      const byte = Math.round(analyzed.mask[i] * 255);

      const p = i * 4;

      mImg.data[p] = byte;

      mImg.data[p + 1] = byte;

      mImg.data[p + 2] = byte;

      mImg.data[p + 3] = 255;
    }

    mCtx.putImageData(mImg, 0, 0);

    sigilMaskTex.needsUpdate = true;

    const normalTex = new THREE.CanvasTexture(analyzed.normalCanvas);

    normalTex.colorSpace = THREE.NoColorSpace;

    normalTex.wrapS = THREE.ClampToEdgeWrapping;

    normalTex.wrapT = THREE.ClampToEdgeWrapping;

    normalTex.anisotropy = maxAniso;

    const alphaTex = new THREE.CanvasTexture(analyzed.alphaCanvas);

    alphaTex.colorSpace = THREE.NoColorSpace;

    alphaTex.wrapS = THREE.ClampToEdgeWrapping;

    alphaTex.wrapT = THREE.ClampToEdgeWrapping;

    alphaTex.anisotropy = maxAniso;

    const scorchTex = new THREE.CanvasTexture(analyzed.scorchCanvas);

    scorchTex.colorSpace = THREE.SRGBColorSpace;

    scorchTex.wrapS = THREE.ClampToEdgeWrapping;

    scorchTex.wrapT = THREE.ClampToEdgeWrapping;

    scorchTex.anisotropy = maxAniso;

    dynamicTextures.push(normalTex, alphaTex, scorchTex);

    // Leito chamuscado sutil na pedra ao redor das marcacoes.

    const scorchMat = new THREE.MeshBasicMaterial({
      map: scorchTex,

      transparent: true,

      depthWrite: false,
    });

    const scorchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(sigilSize, sigilSize),

      scorchMat,
    );

    scorchMesh.rotation.x = -Math.PI / 2;

    scorchMesh.position.y = -0.011;

    scorchMesh.renderOrder = 0;

    sigilGroup.add(scorchMesh);

    // Relevo fisico 3D (malha subdividida + normals recalculados + normal map Sobel).

    const reliefGeo = buildReliefGeometry(
      analyzed,

      sigilSize,

      isMobile ? 160 : 224,

      brazierLocalZ,
    );

    sigilReliefMat = new THREE.MeshStandardMaterial({
      color: 0x1a1210,

      roughness: 0.88,

      metalness: 0.05,

      normalMap: normalTex,

      normalScale: new THREE.Vector2(1.4, 1.4),

      alphaMap: alphaTex,

      transparent: true,

      emissive: 0xff5218,

      emissiveMap: sigilMaskTex,

      emissiveIntensity: 0.65,

      depthWrite: false,
    });

    const reliefMesh = new THREE.Mesh(reliefGeo, sigilReliefMat);

    reliefMesh.rotation.x = -Math.PI / 2;

    reliefMesh.position.y = 0.004;

    reliefMesh.renderOrder = 1;

    sigilGroup.add(reliefMesh);

    // Extracao de contornos via Marching Squares + polilinhas continuas.

    const polylines = extractSigilContours(
      analyzed,

      sigilSize,

      isMobile ? 128 : 168,

      isMobile ? 0.072 : 0.048,

      brazierLocalZ,

      isMobile ? 1500 : 2800,

      rng,
    );

    if (polylines.length > 0) {
      contourSkirtFx = createContourGlowSkirt(polylines);

      sigilGroup.add(contourSkirtFx.mesh);

      contourRibbonsFx = createContourFireRibbons(polylines, isMobile);

      sigilGroup.add(contourRibbonsFx.mesh);

      contourTonguesFx = createContourTongues(
        polylines,

        isMobile ? 160 : 300,

        sigilZ,

        rng,
      );

      if (contourTonguesFx) sigilGroup.add(contourTonguesFx.mesh);

      sigilSmokeFx = createSigilSmokeSystem(
        polylines,

        sigilZ,

        brazierLocalZ,

        isMobile ? 14 : 26,

        rng,
      );

      if (sigilSmokeFx) sigilGroup.add(sigilSmokeFx.mesh);
    }

    sigilEmbersFx = createSigilEmberSystem(
      polylines,

      analyzed.interiorPoints,

      sigilSize,

      brazierLocalZ,

      isMobile ? 140 : 280,

      rng,
    );

    if (sigilEmbersFx) {
      sigilEmbersFx.setScale(getPointScale());

      sigilGroup.add(sigilEmbersFx.points);
    }

    if (prefersReduced) {
      renderStaticFrame();
    }
  };

  sigilImg.onerror = () => {
    console.warn(
      "[ritual] Failed to load sigil mask texture:",

      resolveSigilUrl(),
    );
  };

  sigilImg.src = resolveSigilUrl();

  /* ------------------------------------------------------------------------

     Tridente de Pombagira + braseiro no pe

     ------------------------------------------------------------------------ */

  const tridentSilverMat = new THREE.MeshPhysicalMaterial({
    color: 0x969baa,

    metalness: 1.0,

    roughness: 0.26,

    roughnessMap: stoneTex,

    bumpMap: stoneTex,

    bumpScale: 0.016,

    clearcoat: 0.45,

    clearcoatRoughness: 0.1,

    envMapIntensity: 1.7,
  });

  const tridentDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x3a3232,

    metalness: 0.92,

    roughness: 0.44,

    roughnessMap: stoneTex,

    bumpMap: stoneTex,

    bumpScale: 0.03,

    clearcoat: 0.22,

    clearcoatRoughness: 0.32,

    envMapIntensity: 1.1,
  });

  const trident = buildPombagiraTrident(tridentSilverMat, tridentDarkMat);

  altarGroup.add(trident);

  const bowlMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c211d,

    metalness: 0.9,

    roughness: 0.42,

    roughnessMap: stoneTex,

    bumpMap: stoneTex,

    bumpScale: 0.035,

    clearcoat: 0.2,

    clearcoatRoughness: 0.35,

    envMapIntensity: 1.15,

    side: THREE.DoubleSide,
  });

  const brazier = new THREE.Group();

  brazier.position.set(0, 0, 0.04);

  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.26, 0.2, 30, 1, true),

    bowlMat,
  );

  bowl.position.y = 0.1;

  const bowlRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.026, 10, 36),

    bowlMat,
  );

  bowlRim.rotation.x = Math.PI / 2;

  bowlRim.position.y = 0.2;

  const bowlBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.325, 0.015, 8, 28),

    tridentDarkMat,
  );

  bowlBand.rotation.x = Math.PI / 2;

  bowlBand.position.y = 0.075;

  const bowlBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.29, 0.04, 28),

    tridentDarkMat,
  );

  bowlBase.position.y = 0.02;

  for (const part of [bowl, bowlRim, bowlBand, bowlBase]) {
    part.castShadow = true;

    part.receiveShadow = true;

    brazier.add(part);
  }

  altarGroup.add(brazier);

  const coalGeo = new THREE.DodecahedronGeometry(0.06, 0);

  const bowlCoalMat = new THREE.MeshStandardMaterial({
    color: 0x120a08,

    roughness: 0.96,

    metalness: 0.03,

    emissive: 0xff3a12,

    emissiveIntensity: 0.55,

    emissiveMap: coalTex,
  });

  const dummy = new THREE.Object3D();

  const cTmp = new THREE.Color();

  const bowlCoalCount = isMobile ? 18 : 30;

  const bowlCoals = new THREE.InstancedMesh(
    coalGeo,

    bowlCoalMat,

    bowlCoalCount,
  );

  for (let i = 0; i < bowlCoalCount; i++) {
    const a = rng() * TAU;

    const r = Math.sqrt(rng()) * 0.3;

    dummy.position.set(Math.cos(a) * r, 0.13 + rng() * 0.07, Math.sin(a) * r);

    dummy.rotation.set(rng() * TAU, rng() * TAU, rng() * TAU);

    const s = 0.62 + rng() * 0.55;

    dummy.scale.set(s, s * 0.7, s);

    dummy.updateMatrix();

    bowlCoals.setMatrixAt(i, dummy.matrix);

    cTmp.setHSL(0.035, 0.35, 0.1 + rng() * 0.1);

    bowlCoals.setColorAt(i, cTmp);
  }

  bowlCoals.instanceMatrix.needsUpdate = true;

  if (bowlCoals.instanceColor) bowlCoals.instanceColor.needsUpdate = true;

  bowlCoals.castShadow = true;

  bowlCoals.receiveShadow = true;

  bowlCoals.position.set(0, 0, 0.04);

  altarGroup.add(bowlCoals);

  /* ------------------------------------------------------------------------

     Sete velas rituais

     ------------------------------------------------------------------------ */

  const waxBlackBase = {
    color: 0x0b0b0d,

    roughness: 0.42,

    metalness: 0.03,

    clearcoat: 0.35,

    clearcoatRoughness: 0.32,

    envMapIntensity: 0.7,
  };

  const waxRedBase = {
    color: 0xc1121f,

    roughness: 0.3,

    metalness: 0.02,

    clearcoat: 0.7,

    clearcoatRoughness: 0.18,

    sheen: 0.4,

    sheenColor: new THREE.Color(0xff5a5a),

    sheenRoughness: 0.45,

    envMapIntensity: 1.0,
  };

  const candleMats: CandleMaterials = {
    blackBody: new THREE.MeshPhysicalMaterial({
      ...waxBlackBase,

      emissive: 0xff6a2a,

      emissiveIntensity: 0.12,

      emissiveMap: waxGlowTex,
    }),

    redBody: new THREE.MeshPhysicalMaterial({
      ...waxRedBase,

      emissive: 0xff5a1f,

      emissiveIntensity: 0.28,

      emissiveMap: waxGlowTex,
    }),

    blackWax: new THREE.MeshPhysicalMaterial({
      ...waxBlackBase,

      roughness: 0.34,

      clearcoat: 0.55,
    }),

    redWax: new THREE.MeshPhysicalMaterial({
      ...waxRedBase,

      roughness: 0.24,

      clearcoat: 0.85,
    }),

    melt: new THREE.MeshPhysicalMaterial({
      color: 0x7a1018,

      roughness: 0.18,

      metalness: 0.0,

      clearcoat: 0.95,

      clearcoatRoughness: 0.08,

      emissive: 0xff6a2a,

      emissiveMap: meltGlowTex,

      emissiveIntensity: 1.15,
    }),

    wick: new THREE.MeshStandardMaterial({
      color: 0x171212,

      roughness: 0.92,

      emissive: 0xff7a35,

      emissiveIntensity: 0.95,
    }),
  };

  const { melt } = candleMats;

  const candleField = buildCandleField(candleMats, haloTex, rng, candleLayout);

  altarGroup.add(candleField.group);

  const candleList = candleField.candles;

  /* ------------------------------------------------------------------------

     Chamas procedurais (braseiro + velas) e halos

     ------------------------------------------------------------------------ */

  const flames: FlameInstance[] = [];

  BRAZIER_FLAMES.forEach((f, i) => {
    flames.push({
      x: f.x,

      y: 0.17 + (i === 0 ? 0.02 : 0),

      z: f.z + 0.04,

      width: f.w,

      height: f.h,

      seed: rng(),

      heat: f.heat,
    });
  });

  for (const c of candleList) {
    flames.push({
      x: c.x,

      y: 0.02 + c.h + 0.035,

      z: c.z,

      width: 0.18,

      height: 0.33,

      seed: rng(),

      heat: 0.92,
    });
  }

  const flameField = createFlameField(flames);

  altarGroup.add(flameField.mesh);

  const brazierHaloOuter = createHaloSprite(
    haloTex,

    0xd24a2a,

    0.14,

    2.55,

    2.15,
  );

  brazierHaloOuter.position.set(0, 0.66, 0.06);

  brazierHaloOuter.renderOrder = 3;

  const brazierHaloInner = createHaloSprite(
    haloTex,

    0xffb36a,

    0.13,

    1.12,

    1.05,
  );

  brazierHaloInner.position.set(0, 0.5, 0.06);

  brazierHaloInner.renderOrder = 3;

  altarGroup.add(brazierHaloOuter, brazierHaloInner);

  /* ------------------------------------------------------------------------

     Fagulhas 100% na GPU (braseiro, anel, poeira e pavios)

     ------------------------------------------------------------------------ */

  const candleTops = candleLayout.map((c) => ({
    x: c.x,

    y: 0.02 + c.h + 0.06,

    z: c.z,
  }));

  const emberField = createEmberField({
    count: isMobile ? 130 : 270,

    candleTops,

    rng,
  });

  altarGroup.add(emberField.points);

  /* ------------------------------------------------------------------------

     Camadas de fumaca ambiental (carvao escuro e indigo-sombra contido)

     ------------------------------------------------------------------------ */

  interface SmokeState {
    sprite: THREE.Sprite;

    baseX: number;

    baseY: number;

    baseZ: number;

    speed: number;

    phase: number;

    baseScale: number;

    baseRot: number;

    driftAmp: number;

    driftFreq: number;

    riseHeight: number;

    stretch: number;

    opacity: number;
  }

  const smokePalette = [
    0x2a2426, 0x201c26, 0x322826, 0x1a1720, 0x3a2c29, 0x252028,
  ];

  const smokeCount = isMobile ? 8 : 16;

  const smokeSprites: SmokeState[] = [];

  for (let i = 0; i < smokeCount; i++) {
    const tone = smokePalette[i % smokePalette.length];

    const mysticMix = 0.18 + rng() * 0.3;

    const c = new THREE.Color(tone).lerp(
      new THREE.Color(0x1f1626),

      mysticMix * 0.3,
    );

    const baseScale = 3.0 + rng() * 2.8;

    const baseOpacity =
      (isMobile ? 0.055 : 0.075) + rng() * (isMobile ? 0.03 : 0.045);

    const sMat = new THREE.SpriteNodeMaterial({
      map: smokeTex,

      color: c,

      transparent: true,

      opacity: 0,

      depthWrite: false,

      depthTest: true,
    });

    const sp = new THREE.Sprite(sMat);

    const side = i % 2 === 0 ? -1 : 1;

    const lane = 0.78 + rng() * 2.15;

    const baseX = side * lane * (0.72 + rng() * 0.38);

    const baseZ = -1.15 + rng() * 2.6;

    const centerPush = Math.max(0, 1.05 - Math.abs(baseX)) * 0.35;

    const baseY = 0.55 + rng() * 1.9 + centerPush;

    sp.position.set(baseX, baseY, baseZ);

    sp.scale.set(
      baseScale * (1.15 + rng() * 0.35),

      baseScale * (0.52 + rng() * 0.18),

      1,
    );

    sp.material.rotation = (rng() - 0.5) * 0.5;

    sp.renderOrder = 2;

    altarGroup.add(sp);

    smokeSprites.push({
      sprite: sp,

      baseX,

      baseY,

      baseZ,

      speed: 0.055 + rng() * 0.075,

      phase: rng() * TAU,

      baseScale,

      baseRot: sp.material.rotation as number,

      driftAmp: 0.06 + rng() * 0.12,

      driftFreq: 0.1 + rng() * 0.14,

      riseHeight: 1.8 + rng() * 1.8 + baseScale * 0.12,

      stretch: 0.86 + rng() * 0.16,

      opacity: baseOpacity,
    });
  }

  /* ------------------------------------------------------------------------

     Pos-processamento HDR

     ------------------------------------------------------------------------ */

  const post = createPostPipeline(renderer, scene, camera, {
    lowPower: isMobile,
  });

  /* ------------------------------------------------------------------------

     Interacao, animacao e ciclo de vida

     ------------------------------------------------------------------------ */

  const pointerTarget = { x: 0, y: 0 };

  const pointerCurrent = { x: 0, y: 0 };

  const canHover = window.matchMedia(
    "(hover: hover) and (pointer: fine)",
  ).matches;

  const interactive = !isMobile && !prefersReduced && canHover;

  let isVisible = true;

  let loopActive = false;

  const onPointerMove = (e: PointerEvent) => {
    if (!interactive || !isVisible) return;

    const rect = section.getBoundingClientRect();

    if (rect.width === 0 || rect.height === 0) return;

    pointerTarget.x = THREE.MathUtils.clamp(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,

      -1,

      1,
    );

    pointerTarget.y = THREE.MathUtils.clamp(
      ((e.clientY - rect.top) / rect.height) * 2 - 1,

      -1,

      1,
    );
  };

  const resetPointer = () => {
    pointerTarget.x = 0;

    pointerTarget.y = 0;
  };

  if (interactive) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    section.addEventListener("pointerleave", resetPointer, { passive: true });

    section.addEventListener("pointercancel", resetPointer, { passive: true });
  }

  const updateEmberScale = () => {
    const scale = getPointScale();

    emberField.setScale(scale);

    if (sigilEmbersFx) sigilEmbersFx.setScale(scale);
  };

  updateEmberScale();

  const timer = new THREE.Timer();

  timer.connect(document);

  let elapsed = 0;

  const updateFrame = (dt: number) => {
    elapsed += dt;

    const t = elapsed;

    flameField.setTime(t);

    emberField.setTime(t);

    sigilFireFx.setTime(t);

    sigilFireVolume.setTime(t);

    if (contourSkirtFx) contourSkirtFx.setTime(t);

    if (contourRibbonsFx) contourRibbonsFx.setTime(t);

    if (contourTonguesFx) contourTonguesFx.setTime(t);

    if (sigilEmbersFx) sigilEmbersFx.setTime(t);

    if (sigilSmokeFx) sigilSmokeFx.setTime(t);

    const flick =
      0.5 * Math.sin(t * 2.3) +
      0.3 * Math.sin(t * 6.1 + 1.4) +
      0.2 * Math.sin(t * 11.7 + 0.6);

    brazierLight.intensity = 6.4 + flick * 1.35;

    brazierLight.position.set(
      Math.sin(t * 5.3) * 0.035,

      1.0 + Math.sin(t * 7.1 + 0.8) * 0.04,

      0.6 + Math.cos(t * 4.7) * 0.03,
    );

    const haloPulse = 0.5 + 0.5 * Math.sin(t * 1.5 + 0.6);

    const haloTwinkle = 0.5 + 0.5 * Math.sin(t * 3.2 + 1.2);

    brazierHaloOuter.material.opacity = 0.11 + haloPulse * 0.045;

    brazierHaloInner.material.opacity = 0.085 + haloTwinkle * 0.035;

    const outerScale = 2.55 + haloPulse * 0.12;

    brazierHaloOuter.scale.set(outerScale, outerScale * 0.84, 1);

    bowlCoalMat.emissiveIntensity = 1.45 + flick * 0.35;

    melt.emissiveIntensity = 1.0 + (0.5 + 0.5 * Math.sin(t * 5.1)) * 0.32;

    candleMats.blackBody.emissiveIntensity = 0.1 + flick * 0.04;

    candleMats.redBody.emissiveIntensity = 0.24 + flick * 0.08;

    candleLightL.intensity =
      1.05 + 0.16 * Math.sin(t * 5.7) + 0.1 * Math.sin(t * 9.3 + 1.1);

    candleLightR.intensity =
      1.0 + 0.16 * Math.sin(t * 5.1 + 2.0) + 0.1 * Math.sin(t * 8.7 + 0.4);

    wineLight.intensity = 2.6 + Math.sin(t * 1.35) * 0.38;

    const sigilFlick =
      0.45 * Math.sin(t * 2.9) +
      0.32 * Math.sin(t * 7.3 + 0.9) +
      0.23 * Math.sin(t * 13.4 + 2.1);

    sigilLight.intensity = 2.35 + sigilFlick * 0.48;

    sigilLightA.intensity =
      1.3 + 0.28 * Math.sin(t * 4.1 + 1.2) + 0.16 * Math.sin(t * 9.6 + 0.4);

    sigilLightA.position.x = -sigilSize * 0.28 + Math.sin(t * 1.15) * 0.18;

    sigilLightA.position.z =
      sigilZ + sigilSize * 0.16 + Math.cos(t * 0.95) * 0.16;

    sigilLightB.intensity =
      1.18 + 0.24 * Math.sin(t * 3.7 + 2.6) + 0.14 * Math.sin(t * 8.8 + 1.7);

    sigilLightB.position.x = sigilSize * 0.28 + Math.cos(t * 1.05) * 0.16;

    sigilLightB.position.z =
      sigilZ - sigilSize * 0.18 + Math.sin(t * 1.22) * 0.18;

    if (sigilReliefMat) {
      sigilReliefMat.emissiveIntensity =
        0.62 + sigilFlick * 0.18 + Math.sin(t * 1.1) * 0.08;
    }

    for (const c of candleList) {
      const s = Math.sin(t * 5.8 + c.phase) * 0.5 + 0.5;

      const s2 = Math.sin(t * 9.7 + c.phase * 1.7) * 0.5 + 0.5;

      c.haloMat.opacity = 0.1 + s * 0.04 + s2 * 0.02;

      c.halo.position.y = c.baseY + Math.sin(t * 6.4 + c.phase) * 0.01;

      for (let di = 0; di < c.drips.length; di++) {
        const d = c.drips[di];

        const local = (t * d.speed + d.phase + di * 0.37) % 1;

        const travel = (d.topY - d.minY) * local;

        d.mesh.position.y = d.topY - travel;

        const sideToSide = Math.sin(t * 1.6 + d.phase) * d.amp;
        d.mesh.position.x =
          c.x +
          Math.cos(d.angle) * d.radius -
          Math.sin(d.angle) * sideToSide;

        d.mesh.position.z =
          c.z +
          Math.sin(d.angle) * d.radius +
          Math.cos(d.angle) * sideToSide;

        const stretch = 1 + local * 0.85;

        const squash = 1 - local * 0.18;

        d.mesh.scale.set(
          d.baseScaleX * squash,

          d.baseScaleY * stretch,

          d.baseScaleZ * squash,
        );

        const mat = d.mesh.material as THREE.MeshPhysicalMaterial;

        mat.opacity = 0.15 + (1 - local) * 0.75;
      }
    }

    for (const s of smokeSprites) {
      const cycle = 14 / Math.max(0.06, s.speed);

      const life = ((t * 0.55 + s.phase) % cycle) / cycle;

      const easeRise = 1 - (1 - life) * (1 - life);

      const rise = easeRise * s.riseHeight;

      const drift =
        Math.sin(t * s.driftFreq + s.phase) *
          (s.driftAmp * (0.3 + life * 0.55)) +
        Math.sin(t * s.driftFreq * 0.45 + s.phase * 1.7) * (s.driftAmp * 0.22);

      const swirl =
        Math.cos(t * (s.driftFreq * 0.6) + s.phase * 0.9) *
        (0.03 + life * 0.07);

      s.sprite.position.x = s.baseX + drift;

      s.sprite.position.y = s.baseY + rise;

      s.sprite.position.z = s.baseZ + swirl;

      const scale = s.baseScale * (0.82 + easeRise * 0.62);

      s.sprite.scale.set(
        scale * (1.08 + easeRise * 0.12),

        scale * (s.stretch + easeRise * 0.08),

        1,
      );

      const fadeIn = THREE.MathUtils.smoothstep(life, 0.0, 0.28);

      const fadeOut = 1 - THREE.MathUtils.smoothstep(life, 0.52, 1.0);

      const breath = 0.92 + 0.08 * Math.sin(t * 0.18 + s.phase);

      (s.sprite.material as THREE.SpriteNodeMaterial).opacity =
        s.opacity * fadeIn * fadeOut * breath;

      s.sprite.material.rotation =
        s.baseRot + t * s.speed * 0.028 + Math.sin(t * 0.08 + s.phase) * 0.03;
    }

    pointerCurrent.x +=
      (pointerTarget.x - pointerCurrent.x) * Math.min(dt * 2.8, 1);

    pointerCurrent.y +=
      (pointerTarget.y - pointerCurrent.y) * Math.min(dt * 2.8, 1);

    const idleX = Math.sin(t * 0.24) * 0.55;

    const idleY = Math.cos(t * 0.19) * 0.16;

    camera.position.x = idleX + pointerCurrent.x * 1.15;

    camera.position.y = baseCamY + idleY - pointerCurrent.y * 0.42;

    camera.position.z = baseCamZ - Math.abs(pointerCurrent.x) * 0.2;

    camera.lookAt(0, 1.6, 0);

    post.setTime(t);

    post.render();
  };

  const animate = () => {
    timer.update();

    const dt = Math.min(timer.getDelta(), 0.05);

    updateFrame(dt);
  };

  const startLoop = () => {
    if (prefersReduced || loopActive || !isVisible) return;

    loopActive = true;

    renderer.setAnimationLoop(animate);
  };

  const stopLoop = () => {
    if (!loopActive) return;

    loopActive = false;

    renderer.setAnimationLoop(null);
  };

  const renderStaticFrame = () => updateFrame(0);

  let lastWidth = width0;

  let lastHeight = height0;

  let lastDpr = initialDpr;

  const onResize = () => {
    const width = host.clientWidth;

    const height = Math.max(host.clientHeight, 1);

    if (width <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    const sizeChanged = width !== lastWidth || height !== lastHeight;

    const dprChanged = dpr !== lastDpr;

    if (!sizeChanged && !dprChanged) return;

    lastWidth = width;

    lastHeight = height;

    lastDpr = dpr;

    if (dprChanged) {
      renderer.setPixelRatio(dpr);
    }

    if (sizeChanged) {
      camera.aspect = width / height;

      camera.updateProjectionMatrix();
    }

    renderer.setSize(width, height, false);

    updateEmberScale();

    if (prefersReduced) {
      renderStaticFrame();
    }
  };

  const resizeObserver = new ResizeObserver(onResize);

  resizeObserver.observe(host);

  // Também detecta mudanças de DPR e orientação.

  window.addEventListener("resize", onResize, { passive: true });

  host.appendChild(canvas);

  if (prefersReduced) elapsed = 1.6;

  renderStaticFrame();

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);

      if (!isVisible) resetPointer();

      if (isVisible) startLoop();
      else stopLoop();
    },

    { threshold: 0.04 },
  );

  observer.observe(section);

  return () => {
    disposed = true;

    stopLoop();

    observer.disconnect();

    resizeObserver.disconnect();

    timer.dispose();

    window.removeEventListener("resize", onResize);

    if (interactive) {
      window.removeEventListener("pointermove", onPointerMove);

      section.removeEventListener("pointerleave", resetPointer);

      section.removeEventListener("pointercancel", resetPointer);
    }

    post.dispose();

    // Os handles especializados liberam seus próprios recursos.

    sigilFireFx.dispose();

    sigilFireVolume.dispose();

    // Evita descartar novamente os recursos dos shaders do sigilo.

    const disposedGeometries = new Set<THREE.BufferGeometry>([
      sigilFireVolume.mesh.geometry,
    ]);

    const disposedMaterials = new Set<THREE.Material>([
      sigilFireFx.material,

      sigilFireVolume.mesh.material,
    ]);

    scene.traverse((obj) => {
      if (
        !(obj instanceof THREE.Mesh) &&
        !(obj instanceof THREE.Points) &&
        !(obj instanceof THREE.Sprite)
      ) {
        return;
      }

      if (!disposedGeometries.has(obj.geometry)) {
        disposedGeometries.add(obj.geometry);

        obj.geometry.dispose();
      }

      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];

      for (const material of materials) {
        if (disposedMaterials.has(material)) continue;

        disposedMaterials.add(material);

        material.dispose();
      }
    });

    scene.environment = null;

    env.dispose();

    haloTex.dispose();

    smokeTex.dispose();

    stoneTex.dispose();

    coalTex.dispose();

    waxGlowTex.dispose();

    meltGlowTex.dispose();

    floorFadeTex.dispose();

    for (const tex of dynamicTextures) {
      tex.dispose();
    }

    dynamicTextures.length = 0;

    renderer.dispose();

    if (canvas.parentNode === host) {
      host.removeChild(canvas);
    }
  };
}
