import * as THREE from 'three';

/* ==========================================================================
   Texturas, ruído e mapa de ambiente da Encruzilhada Viva
   ========================================================================== */

const TAU = Math.PI * 2;

export type Rng = () => number;

/** Gerador pseudoaleatório determinístico (a cena fica igual a cada carga). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Retorna -0.5..0.5 para espalhar pontos sem amontoar no centro. */
export function spread(value: number): number {
  return value - 0.5;
}

function makeTileNoise(gridSize: number, rng: Rng): Float32Array {
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  return grid;
}

/** Ruído de valor bilinear que dá a volta (tileable) em u e v. */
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
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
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

/** Halo radial quente usado em sprites aditivos (chamas, braseiro). */
export function createHaloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 246, 228, 1)');
  grad.addColorStop(0.16, 'rgba(255, 214, 158, 0.82)');
  grad.addColorStop(0.38, 'rgba(255, 136, 66, 0.34)');
  grad.addColorStop(0.68, 'rgba(168, 54, 26, 0.08)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Nuvem de fumaça macia, com bolhas sobrepostas. */
export function createSmokeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const blobs = [
    { x: 128, y: 128, r: 96, a: 0.24 },
    { x: 96, y: 112, r: 66, a: 0.18 },
    { x: 162, y: 118, r: 62, a: 0.17 },
    { x: 134, y: 154, r: 64, a: 0.14 },
    { x: 118, y: 92, r: 52, a: 0.15 },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r);
    g.addColorStop(0, `rgba(195, 162, 158, ${b.a})`);
    g.addColorStop(0.55, `rgba(110, 46, 48, ${b.a * 0.45})`);
    g.addColorStop(1, 'rgba(12, 7, 6, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pedra/terra irregular: bump + rugosidade do chão (mapa de dados, linear). */
export function createStoneNoiseTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const fbm = makeFbmSampler(0x51a7e, [4, 8, 16, 32, 64]);
  const grain = mulberry32(0x9e3779b9);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const base = fbm(u, v);
      const speck = (grain() - 0.5) * 0.16;
      const value = Math.min(1, Math.max(0.3, 0.4 + base * 0.5 + speck));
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
  tex.repeat.set(6, 6);
  return tex;
}

/** Brasas: crosta escura com veios e núcleos incandescentes (mapa emissivo colorido). */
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
      // Núcleos quentes com rachaduras incandescentes sobre a crosta
      const heat = Math.min(1, Math.max(0, (n - 0.38) / 0.26));
      const crack = Math.pow(1 - Math.abs(detail - 0.5) * 2, 3);
      const t = Math.pow(heat, 1.2) * (0.5 + 0.5 * crack);
      // Rampa de cor: rubro profundo -> laranja -> ouro claro (sem vermelho puro)
      const r = Math.min(1, Math.max(0, t * 2.2));
      const g = Math.min(1, Math.max(0, (t - 0.18) * 1.15));
      const b = Math.min(1, Math.max(0, (t - 0.62) * 0.7));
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

/** Gradiente vertical: cera translúcida acesa perto da chama, escura na base. */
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

/** Poça de cera derretida: centro quase branco junto ao pavio, âmbar nas bordas. */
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

/** Máscara radial para o chão dissolver no fundo da página sem linha de horizonte. */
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
 * Mapa de ambiente HDR procedural via PMREM: uma "câmara ritual" abstrata com
 * janela de luar fria, clarão quente de fogueira e reflexos pontuais de velas.
 * É o que dá aos metais (tridente) reflexos plausíveis sem baixar HDRs externos.
 */
export function createRitualEnvironment(renderer: THREE.WebGLRenderer): RitualEnvironment {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Cúpula de fundo: céu noturno frio acima, brilho de brasa no horizonte baixo.
  const domeGeo = new THREE.SphereGeometry(30, 32, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 top = vec3(0.018, 0.026, 0.05);
        vec3 horizon = vec3(0.006, 0.007, 0.013);
        vec3 ground = vec3(0.035, 0.012, 0.005);
        vec3 col = mix(horizon, top, smoothstep(0.0, 0.85, d.y));
        col = mix(col, ground, 1.0 - smoothstep(-0.55, 0.0, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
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

  // Janela de luar (luz fria principal vinda de trás/esquerda)
  addPanel(new THREE.PlaneGeometry(4.4, 7.2), 0xa9c0ef, 3.0, [-7.0, 5.4, -5.0], [0, 1.2, 0]);
  addPanel(new THREE.PlaneGeometry(1.7, 4.4), 0xdce8ff, 12, [-6.45, 5.5, -4.55], [0, 1.2, 0]);
  // Preenchimento frio frontal, mais suave
  addPanel(new THREE.PlaneGeometry(3.4, 4.6), 0x93a9cf, 0.9, [7.0, 3.6, 6.0], [0, 1.2, 0]);
  // Janela de céu frontal-esquerda: dá o brilho frio de aço ao tridente
  addPanel(new THREE.PlaneGeometry(4.2, 5.2), 0x9fb6e0, 1.6, [-6.5, 4.6, 6.0], [0, 1.4, 0]);
  // Lâmina de luar frontal-direita: risca um reflexo frio e nítido no metal
  addPanel(new THREE.PlaneGeometry(1.1, 5.6), 0xcfe0ff, 4.2, [5.8, 3.9, 5.6], [0, 1.4, 0]);
  // Céu noturno frontal no horizonte: é o que as faces planas do tridente refletem
  addPanel(new THREE.PlaneGeometry(7.0, 5.0), 0xa8c0ee, 2.1, [0.4, 2.2, 9.0], [0, 1.4, 0]);
  // Friso de luar mais frio e intenso para um reflexo nítido no aço
  addPanel(new THREE.PlaneGeometry(2.2, 1.4), 0xe6efff, 7.0, [-1.2, 2.6, 8.6], [0, 1.4, 0]);
  // Acento vinho atrás
  addPanel(new THREE.PlaneGeometry(5.0, 3.0), 0x8c1f2c, 0.9, [1.2, 2.5, -7.0], [0, 1.2, 0]);
  // Clarão quente da fogueira no chão (reflete por baixo nos metais)
  const emberFloor = new THREE.CircleGeometry(12, 24);
  emberFloor.rotateX(-Math.PI / 2);
  addPanel(emberFloor, 0xff7a30, 0.3, [0, -2.6, 0.2]);
  // Esfera de fogo próxima ao braseiro
  addPanel(new THREE.SphereGeometry(0.5, 16, 12), 0xffa04a, 3.6, [0, 0.0, 3.4]);
  // Reflexos pontuais das velas (pequenos brilhos quentes no metal)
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
    addPanel(new THREE.SphereGeometry(0.11, 8, 6), 0xffc27a, 7, [p[0] * 0.82, p[1], p[2] * 0.82]);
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
