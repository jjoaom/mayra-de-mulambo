import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
} from './textures';
import {
  createEmberField,
  createFlameField,
  createGroundGlowMaterial,
  createHaloSprite,
  type FlameInstance,
} from './fire';
import { createSigilFireMaterial, createSigilFireVolume } from './sigilFire';
import { createPostPipeline } from './post';

const INK_HEX = 0x0a0605;
const PARCHMENT_HEX = 0xd9cab8;
const TAU = Math.PI * 2;

const CANDLE_LAYOUT = [
  { x: -1.68, z: 0.72, h: 0.48, wax: 'black' },
  { x: -0.92, z: 1.46, h: 0.42, wax: 'wine' },
  { x: 0.92, z: 1.46, h: 0.44, wax: 'black' },
  { x: 1.68, z: 0.72, h: 0.52, wax: 'wine' },
  { x: -1.42, z: -0.96, h: 0.62, wax: 'black' },
  { x: 1.42, z: -0.96, h: 0.6, wax: 'wine' },
  { x: 0.48, z: -1.52, h: 0.68, wax: 'black' },
] as const;

const BRAZIER_FLAMES = [
  { x: 0.02, z: 0.02, w: 0.58, h: 1.22, heat: 1.0 },
  { x: -0.17, z: 0.09, w: 0.44, h: 0.86, heat: 0.88 },
  { x: 0.18, z: 0.11, w: 0.42, h: 0.78, heat: 0.86 },
  { x: -0.07, z: -0.14, w: 0.38, h: 0.64, heat: 0.8 },
  { x: 0.11, z: -0.12, w: 0.36, h: 0.58, heat: 0.78 },
  { x: -0.27, z: -0.02, w: 0.3, h: 0.42, heat: 0.72 },
  { x: 0.28, z: 0.0, w: 0.28, h: 0.38, heat: 0.72 },
] as const;

/** Perfil torneado de ponta de lança: pescoço, ombro em folha e ponta afiada. */
function createSpearTipGeometry(height: number, radius: number): THREE.LatheGeometry {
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
    24
  );
}

const TRIDENT_BAR_Y = 2.66;
const TRIDENT_BURIED = 0.75;

/**
 * Constrói o Garfo de Exu 3D tradicional (reto, simétrico, forjado):
 * haste longa fincada no chão, barra com arremates esféricos, soquete e
 * buchas de ferro, três hastes cônicas com pontas em folha torneadas.
 * As peças são fundidas por material — a lança inteira custa 2 draw calls.
 */
function buildExuTrident(metalMat: THREE.Material, darkIronMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const metalParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const BAR_Y = TRIDENT_BAR_Y;

  // Haste principal: cônica, atravessando o piso (trecho enterrado incluso)
  const shaftBottom = -TRIDENT_BURIED;
  const shaftTop = BAR_Y - 0.06;
  const shaft = new THREE.CylinderGeometry(0.044, 0.058, shaftTop - shaftBottom, 24, 1, false);
  shaft.translate(0, (shaftTop + shaftBottom) / 2, 0);
  metalParts.push(shaft);

  // Ferradura/base no ponto em que o ferro entra na pedra (reforça o "cravado")
  const groundFerrule = new THREE.CylinderGeometry(0.084, 0.1, 0.1, 24);
  groundFerrule.translate(0, 0.05, 0);
  darkParts.push(groundFerrule);
  const groundRing = new THREE.TorusGeometry(0.09, 0.013, 10, 28);
  groundRing.rotateX(Math.PI / 2);
  groundRing.translate(0, 0.1, 0);
  metalParts.push(groundRing);

  // Soquete forjado sob a barra, com dois anéis de reforço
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

  // Barra transversal cilíndrica com arremates esféricos nas pontas
  const barHalf = 0.75;
  const bar = new THREE.CylinderGeometry(0.046, 0.046, barHalf * 2, 20);
  bar.rotateZ(Math.PI / 2);
  bar.translate(0, BAR_Y, 0);
  metalParts.push(bar);

  for (const side of [-1, 1]) {
    const finial = new THREE.SphereGeometry(0.058, 18, 12);
    finial.translate(side * barHalf, BAR_Y, 0);
    darkParts.push(finial);
  }

  // Nó central achatado unindo haste, barra e haste do meio
  const hub = new THREE.SphereGeometry(0.082, 20, 14);
  hub.scale(1, 0.86, 1);
  hub.translate(0, BAR_Y, 0);
  darkParts.push(hub);

  // Três hastes: central mais alta, laterais simétricas
  const prongs = [
    { x: -0.655, rod: 0.7, tip: 0.42, rBase: 0.036, rTip: 0.054 },
    { x: 0, rod: 0.86, tip: 0.46, rBase: 0.038, rTip: 0.06 },
    { x: 0.655, rod: 0.7, tip: 0.42, rBase: 0.036, rTip: 0.054 },
  ] as const;
  const prongBase = BAR_Y + 0.02;

  for (const p of prongs) {
    const rod = new THREE.CylinderGeometry(p.rBase * 0.8, p.rBase, p.rod, 20, 1, false);
    rod.translate(p.x, prongBase + p.rod / 2, 0);
    metalParts.push(rod);

    // Bucha forjada no pé da haste
    const collar = new THREE.TorusGeometry(p.rBase + 0.008, 0.013, 10, 24);
    collar.rotateX(Math.PI / 2);
    collar.translate(p.x, prongBase + 0.045, 0);
    darkParts.push(collar);

    // Ponta em folha torneada + aro de encaixe
    const tip = createSpearTipGeometry(p.tip, p.rTip);
    tip.translate(p.x, prongBase + p.rod - 0.005, 0);
    metalParts.push(tip);

    const tipCollar = new THREE.TorusGeometry(p.rBase * 0.86, 0.009, 8, 22);
    tipCollar.rotateX(Math.PI / 2);
    tipCollar.translate(p.x, prongBase + p.rod + 0.01, 0);
    darkParts.push(tipCollar);
  }

  const addMerged = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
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

  return group;
}

interface CandleState {
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  baseY: number;
  phase: number;
  x: number;
  z: number;
  h: number;
}

interface CandleMaterials {
  blackBody: THREE.MeshPhysicalMaterial;
  wineBody: THREE.MeshPhysicalMaterial;
  blackWax: THREE.MeshPhysicalMaterial;
  wineWax: THREE.MeshPhysicalMaterial;
  melt: THREE.MeshPhysicalMaterial;
  wick: THREE.MeshStandardMaterial;
}

/**
 * Sete velas rituais (cera preta e vinho, escorridos, poça derretida acesa,
 * pavio incandescente e halo). As geometrias são assadas por material e
 * fundidas em um mesh cada — 42 objetos viram 6 draw calls.
 */
function buildCandleField(
  mats: CandleMaterials,
  haloTex: THREE.Texture,
  rng: () => number
): { group: THREE.Group; candles: CandleState[] } {
  const group = new THREE.Group();
  const blackBody: THREE.BufferGeometry[] = [];
  const wineBody: THREE.BufferGeometry[] = [];
  const blackTrim: THREE.BufferGeometry[] = [];
  const wineTrim: THREE.BufferGeometry[] = [];
  const pools: THREE.BufferGeometry[] = [];
  const wicks: THREE.BufferGeometry[] = [];
  const candles: CandleState[] = [];
  const y0 = 0.02;

  CANDLE_LAYOUT.forEach((pos, idx) => {
    const wine = pos.wax === 'wine';
    const h = pos.h;

    const body = new THREE.CylinderGeometry(0.072, 0.086, 1, 20, 1, false);
    body.scale(1, h, 1);
    body.translate(pos.x, y0 + h / 2, pos.z);
    (wine ? wineBody : blackBody).push(body);

    const rim = new THREE.TorusGeometry(0.063, 0.012, 8, 24);
    rim.rotateX(Math.PI / 2);
    rim.translate(pos.x, y0 + h - 0.006, pos.z);
    (wine ? wineTrim : blackTrim).push(rim);

    const pool = new THREE.CircleGeometry(0.06, 20);
    pool.rotateX(-Math.PI / 2);
    pool.translate(pos.x, y0 + h - 0.011, pos.z);
    pools.push(pool);

    const wick = new THREE.CylinderGeometry(0.0042, 0.006, 0.062, 6);
    wick.rotateZ(0.16);
    wick.translate(pos.x + 0.002, y0 + h + 0.022, pos.z);
    wicks.push(wick);

    // Dois escorridos assimétricos por vela
    for (let d = 0; d < 2; d++) {
      const angle = rng() * TAU;
      const radius = 0.013 + rng() * 0.006;
      const length = 0.03 + rng() * 0.055;
      const drip = new THREE.SphereGeometry(1, 8, 6);
      drip.scale(radius, length, radius);
      drip.translate(
        pos.x + Math.cos(angle) * 0.073,
        y0 + h - 0.008 - length * 0.55,
        pos.z + Math.sin(angle) * 0.073
      );
      (wine ? wineTrim : blackTrim).push(drip);
    }

    const halo = createHaloSprite(haloTex, 0xff9a4a, 0.16, 0.5, 0.5);
    halo.position.set(pos.x, y0 + h + 0.16, pos.z);
    halo.renderOrder = 3;
    group.add(halo);
    candles.push({
      halo,
      haloMat: halo.material as THREE.SpriteMaterial,
      baseY: y0 + h + 0.16,
      phase: idx * 1.73,
      x: pos.x,
      z: pos.z,
      h,
    });
  });

  const addMerged = (
    list: THREE.BufferGeometry[],
    material: THREE.Material,
    cast: boolean,
    receive: boolean
  ) => {
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    group.add(mesh);
  };

  addMerged(blackBody, mats.blackBody, true, true);
  addMerged(wineBody, mats.wineBody, true, true);
  addMerged(blackTrim, mats.blackWax, true, true);
  addMerged(wineTrim, mats.wineWax, true, true);
  addMerged(pools, mats.melt, false, true);
  addMerged(wicks, mats.wick, false, true);

  return { group, candles };
}

/**
 * Monta a cena da Encruzilhada Viva no host e devolve a função de limpeza.
 * Lança se o contexto WebGL não puder ser criado (o chamador mostra o fallback).
 */
export function mountRitualScene(host: HTMLElement, section: HTMLElement): () => void {
  const isMobile = window.matchMedia('(max-width: 767px)').matches;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maxDpr = isMobile ? 1.6 : 2;
  const rng = mulberry32(0x5eed1337);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    outputBufferType: THREE.HalfFloatType,
  });

  const width0 = host.clientWidth || 1;
  const height0 = Math.max(host.clientHeight, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(width0, height0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  if (isMobile) {
    // No celular a sombra é estática (economiza um render extra por quadro).
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(INK_HEX, 0.05);

  const camera = new THREE.PerspectiveCamera(isMobile ? 46 : 40, width0 / height0, 0.1, 80);
  const baseCamZ = isMobile ? 10.6 : 8.6;
  const baseCamY = isMobile ? 3.5 : 3.2;
  camera.position.set(0, baseCamY, baseCamZ);
  camera.lookAt(0, 1.55, 0);

  /* ------------------------------------------------------------------------
     Ambiente HDR procedural: reflexos no metal e preenchimento global
     ------------------------------------------------------------------------ */
  const env = createRitualEnvironment(renderer);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.72;

  /* ------------------------------------------------------------------------
     Luzes
     ------------------------------------------------------------------------ */
  const hemi = new THREE.HemisphereLight(0x44557a, 0x1b110d, 0.2);
  scene.add(hemi);

  // Luar frio vindo de trás/esquerda: sombra longa e definida
  const moonLight = new THREE.DirectionalLight(0xb6caef, 2.2);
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

  // Preenchimento frontal suave (revela forma sem matar o contraste)
  const fillLight = new THREE.DirectionalLight(0x9ab0d8, 0.22);
  fillLight.position.set(4.6, 3.2, 5.6);
  fillLight.target.position.set(0, 1.3, 0);
  scene.add(fillLight, fillLight.target);

  // Rim frio discreto para destacar o metal do tridente
  const rimLight = new THREE.DirectionalLight(0xc9d9f5, 0.35);
  rimLight.position.set(2.8, 4.5, -3.8);
  rimLight.target.position.set(0, 2.0, 0);
  scene.add(rimLight, rimLight.target);

  // Braseiro: point light em candela com decaimento quadrático
  const brazierLight = new THREE.PointLight(0xff7d3c, 6.5, 9, 2);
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

  // Cachos de velas (frente esquerda / frente direita) e acento vinho no fundo
  const candleLightL = new THREE.PointLight(0xffb36b, 0.95, 4.4, 2);
  candleLightL.position.set(-1.25, 0.82, 1.15);
  const candleLightR = new THREE.PointLight(0xffb36b, 0.95, 4.4, 2);
  candleLightR.position.set(1.15, 0.86, 1.12);
  const wineLight = new THREE.PointLight(0x9c2230, 2.2, 10, 2);
  wineLight.position.set(0.2, 2.2, -2.6);
  scene.add(candleLightL, candleLightR, wineLight);

  /* ------------------------------------------------------------------------
     Texturas procedurais
     ------------------------------------------------------------------------ */
  const haloTex = createHaloTexture();
  const smokeTex = createSmokeTexture();
  const stoneTex = createStoneNoiseTexture();
  const coalTex = createCoalEmissiveTexture();
  const waxGlowTex = createWaxGlowTexture();
  const meltGlowTex = createMeltGlowTexture();
  const floorFadeTex = createRadialFadeTexture(0.22, 0.86);
  // Máscara emissiva (logo-emissive.png): define ONDE o fogo existe; a aparência é procedural no shader.
  let sigilReady = false;
  const sigilTex = new THREE.TextureLoader().load('/images/logo-emissive.png', () => {
    // Em movimento reduzido o quadro é estático: redesenha quando a máscara chega
    if (prefersReduced && sigilReady) renderStaticFrame();
  });
  sigilTex.colorSpace = THREE.NoColorSpace;
  sigilTex.wrapS = THREE.ClampToEdgeWrapping;
  sigilTex.wrapT = THREE.ClampToEdgeWrapping;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  sigilTex.anisotropy = maxAniso;

  const altarGroup = new THREE.Group();
  scene.add(altarGroup);

  /* ------------------------------------------------------------------------
     Chão de pedra/terra e clarão do fogo
     ------------------------------------------------------------------------ */
  const floorMat = new THREE.MeshPhysicalMaterial({
    color: 0x130e0d,
    roughness: 0.84,
    metalness: 0.08,
    clearcoat: 0.18,
    clearcoatRoughness: 0.66,
    bumpMap: stoneTex,
    bumpScale: 0.05,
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
    { hot: new THREE.Color(0xff7e3a), deep: new THREE.Color(0x7a1418) },
    0.28
  );
  const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4), groundGlowMat);
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.012;
  groundGlow.renderOrder = 1;
  altarGroup.add(groundGlow);

  /* ------------------------------------------------------------------------
     Sigilo de fogo no chão (máscara emissiva + fogo procedural GLSL)
     Base incandescente no plano + volume 3D de línguas para fogo realista.
     ------------------------------------------------------------------------ */
  const sigilSize = isMobile ? 4.3 : 5.7;
  const sigilZ = isMobile ? -0.05 : -0.16;
  const sigilFireFx = createSigilFireMaterial({
    mask: sigilTex,
    intensity: 0.62,
    speed: 0.9,
    noiseScale: 9.0,
    turbulence: 1.0,
    distortionStrength: 0.01,
    edgeSoftness: 0.12,
  });
  const sigilFire = new THREE.Mesh(new THREE.PlaneGeometry(sigilSize, sigilSize), sigilFireFx.material);
  sigilFire.rotation.x = -Math.PI / 2;
  sigilFire.position.set(0, 0.018, sigilZ);
  sigilFire.renderOrder = 2;
  altarGroup.add(sigilFire);

  // Volume de fogo 3D (raymarch) — cobre TODO o campo emissivo da máscara
  const sigilFireVolume = createSigilFireVolume({
    mask: sigilTex,
    size: { x: sigilSize, z: sigilSize },
    steps: isMobile ? 18 : 28,
    intensity: 0.55,
    speed: 1.0,
    maxHeight: isMobile ? 0.1 : 0.16,
    calmZone: [0.5, 0.2, 0.36, 0.11],
    calmStrength: 0.42,
  });
  sigilFireVolume.mesh.position.set(0, 0.022, sigilZ);
  sigilFireVolume.mesh.renderOrder = 4;
  altarGroup.add(sigilFireVolume.mesh);
  sigilReady = true;

  /* ------------------------------------------------------------------------
     Garfo de Exu + braseiro no pé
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
  const trident = buildExuTrident(tridentSilverMat, tridentDarkMat);
  altarGroup.add(trident);

  // Tigela de ferro forjado do braseiro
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
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.26, 0.2, 30, 1, true), bowlMat);
  bowl.position.y = 0.1;
  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.026, 10, 36), bowlMat);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.2;
  const bowlBand = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.015, 8, 28), tridentDarkMat);
  bowlBand.rotation.x = Math.PI / 2;
  bowlBand.position.y = 0.075;
  const bowlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.04, 28), tridentDarkMat);
  bowlBase.position.y = 0.02;
  for (const part of [bowl, bowlRim, bowlBand, bowlBase]) {
    part.castShadow = true;
    part.receiveShadow = true;
    brazier.add(part);
  }
  altarGroup.add(brazier);

  // Leito de brasas dentro da tigela + brasas espalhadas pelo sigilo
  const coalGeo = new THREE.DodecahedronGeometry(0.06, 0);
  const bowlCoalMat = new THREE.MeshStandardMaterial({
    color: 0x1c0e0a,
    roughness: 0.9,
    metalness: 0.05,
    emissive: 0xffffff,
    emissiveIntensity: 1.6,
    emissiveMap: coalTex,
  });
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  const bowlCoalCount = isMobile ? 18 : 30;
  const bowlCoals = new THREE.InstancedMesh(coalGeo, bowlCoalMat, bowlCoalCount);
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

  const ringCoalMat = bowlCoalMat.clone();
  ringCoalMat.emissiveIntensity = 1.15;
  const ringCoalCount = isMobile ? 12 : 22;
  const ringCoals = new THREE.InstancedMesh(coalGeo, ringCoalMat, ringCoalCount);
  for (let i = 0; i < ringCoalCount; i++) {
    const a = (i / ringCoalCount) * TAU + (rng() - 0.5) * 0.5;
    const r = 1.12 + rng() * 1.15;
    dummy.position.set(Math.cos(a) * r, 0.03 + rng() * 0.035, Math.sin(a) * r);
    dummy.rotation.set(rng() * TAU, rng() * TAU, rng() * TAU);
    const s = 0.4 + rng() * 0.62;
    dummy.scale.set(s, s * 0.58, s);
    dummy.updateMatrix();
    ringCoals.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.03, 0.3, 0.08 + rng() * 0.08);
    ringCoals.setColorAt(i, cTmp);
  }
  ringCoals.instanceMatrix.needsUpdate = true;
  if (ringCoals.instanceColor) ringCoals.instanceColor.needsUpdate = true;
  ringCoals.castShadow = !isMobile;
  ringCoals.receiveShadow = true;
  altarGroup.add(ringCoals);

  /* ------------------------------------------------------------------------
     Sete velas rituais (cera preta e vinho, poça derretida acesa)
     ------------------------------------------------------------------------ */
  const waxBlackBase = {
    color: 0x120d0f,
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.9,
  };
  const waxWineBase = {
    color: 0x5a0d1a,
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xa32235),
    sheenRoughness: 0.5,
    envMapIntensity: 0.95,
  };
  const candleMats: CandleMaterials = {
    // A cera ganha um brilho quente perto da chama (translucidez falsa barata)
    blackBody: new THREE.MeshPhysicalMaterial({
      ...waxBlackBase,
      emissive: 0xff7a2e,
      emissiveIntensity: 0.2,
      emissiveMap: waxGlowTex,
    }),
    wineBody: new THREE.MeshPhysicalMaterial({
      ...waxWineBase,
      emissive: 0xff6a24,
      emissiveIntensity: 0.26,
      emissiveMap: waxGlowTex,
    }),
    blackWax: new THREE.MeshPhysicalMaterial(waxBlackBase),
    wineWax: new THREE.MeshPhysicalMaterial(waxWineBase),
    melt: new THREE.MeshPhysicalMaterial({
      color: 0x3a1a10,
      roughness: 0.2,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      emissive: 0xffffff,
      emissiveMap: meltGlowTex,
      emissiveIntensity: 1.1,
    }),
    wick: new THREE.MeshStandardMaterial({
      color: 0x15100f,
      roughness: 0.9,
      emissive: 0xff6a24,
      emissiveIntensity: 0.9,
    }),
  };
  const { melt } = candleMats;
  const candleField = buildCandleField(candleMats, haloTex, rng);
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

  const brazierHaloOuter = createHaloSprite(haloTex, 0xff7a36, 0.16, 2.4, 2.05);
  brazierHaloOuter.position.set(0, 0.66, 0.06);
  brazierHaloOuter.renderOrder = 3;
  const brazierHaloInner = createHaloSprite(haloTex, 0xffc27c, 0.14, 1.15, 1.1);
  brazierHaloInner.position.set(0, 0.5, 0.06);
  brazierHaloInner.renderOrder = 3;
  altarGroup.add(brazierHaloOuter, brazierHaloInner);

  /* ------------------------------------------------------------------------
     Fagulhas 100% na GPU (braseiro, anel, poeira e pavios)
     ------------------------------------------------------------------------ */
  const candleTops = CANDLE_LAYOUT.map((c) => ({ x: c.x, y: 0.02 + c.h + 0.06, z: c.z }));
  const emberField = createEmberField({ count: isMobile ? 130 : 270, candleTops, rng });
  altarGroup.add(emberField.points);

  /* ------------------------------------------------------------------------
     Camadas de fumaça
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
  }
  const smokeCount = isMobile ? 6 : 12;
  const smokeSprites: SmokeState[] = [];
  for (let i = 0; i < smokeCount; i++) {
    const sMat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: i % 2 === 0 ? 0x6f3133 : PARCHMENT_HEX,
      transparent: true,
      opacity: isMobile ? 0.1 : 0.09,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sMat);
    const a = (i / smokeCount) * TAU;
    const r = 1.2 + rng() * 2.1;
    const baseX = Math.cos(a) * r;
    const baseZ = Math.sin(a) * r - 0.8;
    const baseY = 0.9 + rng() * 2.6;
    const baseScale = 3.2 + rng() * 2.2;
    sp.position.set(baseX, baseY, baseZ);
    sp.scale.set(baseScale, baseScale * 0.72, 1);
    altarGroup.add(sp);
    smokeSprites.push({
      sprite: sp,
      baseX,
      baseY,
      baseZ,
      speed: 0.16 + rng() * 0.22,
      phase: rng() * TAU,
      baseScale,
      baseRot: (rng() - 0.5) * 0.5,
    });
  }

  /* ------------------------------------------------------------------------
     Pós-processamento HDR (bloom + gradação cinematográfica)
     ------------------------------------------------------------------------ */
  const post = createPostPipeline(renderer, { lowPower: isMobile });

  /* ------------------------------------------------------------------------
     Interação, animação e ciclo de vida
     ------------------------------------------------------------------------ */
  const pointerTarget = { x: 0, y: 0 };
  const pointerCurrent = { x: 0, y: 0 };
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const interactive = !isMobile && !prefersReduced && canHover;
  let isVisible = true;
  let loopActive = false;

  const onPointerMove = (e: PointerEvent) => {
    if (!interactive || !isVisible) return;
    const rect = section.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointerTarget.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointerTarget.y = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  };
  const resetPointer = () => {
    pointerTarget.x = 0;
    pointerTarget.y = 0;
  };
  if (interactive) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', resetPointer, { passive: true });
    section.addEventListener('pointercancel', resetPointer, { passive: true });
  }

  const drawSize = new THREE.Vector2();
  const updateEmberScale = () => {
    renderer.getDrawingBufferSize(drawSize);
    emberField.setScale(drawSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))));
  };
  updateEmberScale();

  const timer = new THREE.Timer();
  timer.connect(document);

  let elapsed = 0;

  const updateFrame = (dt: number) => {
    elapsed += dt;
    const t = elapsed;

    // Fogo em shader + fagulhas em GPU + sigilo vivo no chão
    flameField.setTime(t);
    emberField.setTime(t);
    groundGlowMat.uniforms.uTime.value = t;
    sigilFireFx.setTime(t);
    sigilFireVolume.setTime(t);

    // Luz do braseiro: chama orgânica (três frequências) + tremor de posição
    const flick =
      0.5 * Math.sin(t * 2.3) + 0.3 * Math.sin(t * 6.1 + 1.4) + 0.2 * Math.sin(t * 11.7 + 0.6);
    brazierLight.intensity = 6.5 + flick * 1.4;
    brazierLight.position.set(
      Math.sin(t * 5.3) * 0.035,
      1.0 + Math.sin(t * 7.1 + 0.8) * 0.04,
      0.6 + Math.cos(t * 4.7) * 0.03
    );

    // Halos do braseiro (respiração + variação)
    const haloPulse = 0.5 + 0.5 * Math.sin(t * 2.3 + 0.6);
    const haloTwinkle = 0.5 + 0.5 * Math.sin(t * 6.4 + 1.2);
    brazierHaloOuter.material.opacity = 0.13 + haloPulse * 0.05;
    brazierHaloInner.material.opacity = 0.1 + haloTwinkle * 0.05;
    const outerScale = 2.4 + haloPulse * 0.14;
    brazierHaloOuter.scale.set(outerScale, outerScale * 0.85, 1);

    // Brasas, poça derretida e cera translúcida pulsando
    bowlCoalMat.emissiveIntensity = 1.45 + flick * 0.35;
    ringCoalMat.emissiveIntensity = 1.05 + haloPulse * 0.25;
    melt.emissiveIntensity = 1.0 + (0.5 + 0.5 * Math.sin(t * 5.1)) * 0.32;
    candleMats.blackBody.emissiveIntensity = 0.17 + flick * 0.05;
    candleMats.wineBody.emissiveIntensity = 0.23 + flick * 0.06;

    // Luzes dos cachos de velas (tremulação suave e defasada)
    candleLightL.intensity = 0.95 + 0.16 * Math.sin(t * 5.7) + 0.1 * Math.sin(t * 9.3 + 1.1);
    candleLightR.intensity = 0.9 + 0.16 * Math.sin(t * 5.1 + 2.0) + 0.1 * Math.sin(t * 8.7 + 0.4);
    wineLight.intensity = 2.2 + Math.sin(t * 1.35) * 0.45;

    // Halos das velas
    for (const c of candleList) {
      const s = Math.sin(t * 7.6 + c.phase) * 0.5 + 0.5;
      const s2 = Math.sin(t * 12.9 + c.phase * 1.7) * 0.5 + 0.5;
      c.haloMat.opacity = 0.11 + s * 0.045 + s2 * 0.025;
      c.halo.position.y = c.baseY + Math.sin(t * 8.2 + c.phase) * 0.012;
    }

    // Fumaça com subida buoyante, deriva lateral e expansão (física simples)
    for (const s of smokeSprites) {
      const cycle = 7.5 / Math.max(0.2, s.speed);
      const life = ((t + s.phase) % cycle) / cycle; // 0..1
      const rise = life * (0.95 + s.baseScale * 0.08);
      const drift = Math.sin(t * (s.speed * 0.8) + s.phase) * (0.18 + life * 0.42);
      const swirl = Math.cos(t * (s.speed * 0.45) + s.phase * 1.3) * (0.06 + life * 0.12);
      s.sprite.position.x = s.baseX + drift + swirl;
      s.sprite.position.y = s.baseY + rise + Math.sin(t * 0.35 + s.phase) * 0.03;
      s.sprite.position.z = s.baseZ + Math.cos(t * (s.speed * 0.4) + s.phase) * 0.08;
      const scale = s.baseScale * (0.78 + life * 0.62);
      s.sprite.scale.set(scale, scale * (0.72 + life * 0.1), 1);
      const fadeIn = Math.min(1, life / 0.12);
      const fadeOut = 1 - Math.max(0, (life - 0.72) / 0.28);
      (s.sprite.material as THREE.SpriteMaterial).opacity =
        (isMobile ? 0.1 : 0.09) * fadeIn * fadeOut * (0.7 + 0.3 * Math.sin(t * 0.6 + s.phase));
      s.sprite.material.rotation = s.baseRot + t * s.speed * 0.16 + Math.sin(t * s.speed * 0.35 + s.phase) * 0.06;
    }

    // Paralaxe cinematográfica suave + respiração idle
    pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * Math.min(dt * 2.8, 1);
    pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * Math.min(dt * 2.8, 1);
    const idleX = Math.sin(t * 0.24) * 0.55;
    const idleY = Math.cos(t * 0.19) * 0.16;
    camera.position.x = idleX + pointerCurrent.x * 1.15;
    camera.position.y = baseCamY + idleY - pointerCurrent.y * 0.42;
    camera.position.z = baseCamZ - Math.abs(pointerCurrent.x) * 0.2;
    camera.lookAt(0, 1.6, 0);

    post.setTime(t);
    renderer.render(scene, camera);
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

  const onResize = () => {
    const w = host.clientWidth;
    const h = Math.max(host.clientHeight, 1);
    if (w === 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h);
    updateEmberScale();
    if (prefersReduced) renderStaticFrame();
  };
  window.addEventListener('resize', onResize, { passive: true });

  host.appendChild(canvas);

  // Reduced motion: um quadro estático já com uma pose madura das chamas.
  if (prefersReduced) elapsed = 1.6;
  renderStaticFrame();

  // Pausa a animação quando a seção sai da tela
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (!isVisible) resetPointer();
      if (isVisible) startLoop();
      else stopLoop();
    },
    { threshold: 0.04 }
  );
  observer.observe(section);

  return () => {
    stopLoop();
    observer.disconnect();
    timer.dispose();
    window.removeEventListener('resize', onResize);
    if (interactive) {
      window.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', resetPointer);
      section.removeEventListener('pointercancel', resetPointer);
    }

    post.dispose();
    sigilFireVolume.dispose();

    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
        if ('geometry' in obj && obj.geometry) {
          obj.geometry.dispose();
        }
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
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
    sigilTex.dispose();

    renderer.dispose();
    if (canvas.parentNode === host) {
      host.removeChild(canvas);
    }
  };
}
