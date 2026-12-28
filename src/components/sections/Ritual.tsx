import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import * as THREE from 'three';
import { site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { SectionHeading } from '../Ornaments';
import { Reveal } from '../Reveal';

const INK_HEX = 0x0c0706;
const WINE_HEX = 0x3a0c0e;
const WINE_GLOW_HEX = 0x6b161b;
const EMBER_HEX = 0xc25057;
const SILVER_HEX = 0xb9aba8;
const PARCHMENT_HEX = 0xd9cab8;

/** Cria textura radial suave para brasas, fagulhas e halo de chama. */
function createGlowSpriteTexture(inner: string, mid: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(0.7, 'rgba(107, 22, 27, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Cria textura de nuvem de fumaça macia. */
function createSmokeTexture(): THREE.CanvasTexture {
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
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Anel interno: encruzilhada em X, setas cardeais e traços do ponto riscado. */
function createInnerRingTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);

  // Anéis concêntricos
  const drawCircle = (r: number, lw: number, color: string, blur = 0) => {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  drawCircle(440, 4, 'rgba(194, 80, 87, 0.92)', 18);
  drawCircle(424, 1.8, 'rgba(217, 202, 184, 0.58)', 8);
  drawCircle(340, 2.8, 'rgba(194, 80, 87, 0.72)', 14);
  drawCircle(240, 1.6, 'rgba(185, 171, 168, 0.45)', 6);

  // Encruzilhada em X com pontas simples
  ctx.strokeStyle = 'rgba(232, 148, 148, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.shadowColor = 'rgba(194, 80, 87, 0.95)';
  ctx.shadowBlur = 16;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(95, 0);
    ctx.lineTo(432, 0);
    ctx.stroke();

    // Ponta angular discreta
    ctx.beginPath();
    ctx.moveTo(410, -14);
    ctx.lineTo(434, 0);
    ctx.lineTo(410, 14);
    ctx.stroke();
    ctx.restore();
  }

  // Pontos e traços cardeais (ritmo de pemba)
  ctx.shadowBlur = 8;
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    ctx.save();
    ctx.rotate(a);
    const isMajor = i % 9 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(237, 228, 218, 0.85)' : 'rgba(185, 171, 168, 0.42)';
    ctx.lineWidth = isMajor ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(isMajor ? 356 : 368, 0);
    ctx.lineTo(isMajor ? 412 : 396, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Anel externo: fases da lua, estrelas de 4 pontas e filetes prateados. */
function createOuterRingTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);

  ctx.strokeStyle = 'rgba(185, 171, 168, 0.45)';
  ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(194, 80, 87, 0.5)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 476, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(194, 80, 87, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 452, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Estrelas de 4 pontas nos 8 pontos principais
  const drawStar = (x: number, y: number, r: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    drawStar(Math.cos(a) * 464, Math.sin(a) * 464, i % 2 === 0 ? 15 : 9, 'rgba(237, 228, 218, 0.85)');
  }

  // Cruzes das almas discretas entre os eixos
  ctx.strokeStyle = 'rgba(194, 80, 87, 0.58)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 8;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(464, 0);
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Constrói o Garfo de Exu 3D tradicional (reto, angular, forjado, sem arabescos). */
function buildExuTrident(metalMat: THREE.Material, darkIronMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();

  // Haste principal esguia (altura reduzida para equilíbrio no chão)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 2.45, 16), metalMat);
  shaft.position.y = 1.225;
  group.add(shaft);

  // Anel de junção forjado simples (colar)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.14, 16), darkIronMat);
  collar.position.y = 2.34;
  group.add(collar);

  const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.014, 8, 24), metalMat);
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.y = 2.41;
  group.add(collarRim);

  // Barra transversal reta e firme (garfo macho)
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.095, 0.095), metalMat);
  crossbar.position.y = 2.45;
  group.add(crossbar);

  // Cantos retos fechando a barra
  const capGeo = new THREE.BoxGeometry(0.04, 0.115, 0.115);
  const capL = new THREE.Mesh(capGeo, darkIronMat);
  capL.position.set(-0.74, 2.45, 0);
  const capR = capL.clone();
  capR.position.x = 0.74;
  group.add(capL, capR);

  // Forma de seta triangular forjada (achatada como lâmina)
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.36);
  arrowShape.lineTo(0.145, -0.06);
  arrowShape.lineTo(0.055, -0.02);
  arrowShape.lineTo(0.055, -0.09);
  arrowShape.lineTo(-0.055, -0.09);
  arrowShape.lineTo(-0.055, -0.02);
  arrowShape.lineTo(-0.145, -0.06);
  arrowShape.closePath();

  const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  arrowGeo.translate(0, 0, -0.024);

  const prongs = [
    { x: -0.69, height: 0.86 },
    { x: 0, height: 1.06 },
    { x: 0.69, height: 0.86 },
  ];

  for (const p of prongs) {
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, p.height, 12), metalMat);
    prong.position.set(p.x, 2.45 + p.height / 2, 0);
    group.add(prong);

    const tip = new THREE.Mesh(arrowGeo, metalMat);
    tip.position.set(p.x, 2.45 + p.height, 0);
    group.add(tip);
  }

  return group;
}

/** Cria uma vela ritual com chama suave (sprite aditivo). */
function buildCandle(
  waxMat: THREE.Material,
  flameTex: THREE.CanvasTexture,
  height: number
): { group: THREE.Group; flame: THREE.Sprite; baseY: number } {
  const group = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, height, 14), waxMat);
  body.position.y = height / 2;
  group.add(body);

  // Topo levemente côncavo / cera escura
  const topRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.014, 6, 16),
    waxMat
  );
  topRim.rotation.x = Math.PI / 2;
  topRim.position.y = height;
  group.add(topRim);

  const flameMat = new THREE.SpriteMaterial({
    map: flameTex,
    color: 0xffbe88,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new THREE.Sprite(flameMat);
  const baseY = height + 0.15;
  flame.position.set(0, baseY, 0);
  flame.scale.set(0.32, 0.52, 1);
  group.add(flame);

  return { group, flame, baseY };
}

export function Ritual() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();
  const [webglFailed, setWebglFailed] = useState(false);
  const { openBooking } = useBooking();

  useEffect(() => {
    const host = canvasHostRef.current;
    const section = sectionRef.current;
    if (!host || !section) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxDpr = isMobile ? 1.6 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(INK_HEX, 0.088);

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 46 : 40,
      host.clientWidth / Math.max(host.clientHeight, 1),
      0.1,
      60
    );
    const baseCamZ = isMobile ? 10.6 : 8.6;
    const baseCamY = isMobile ? 3.5 : 3.2;
    camera.position.set(0, baseCamY, baseCamZ);
    camera.lookAt(0, 1.55, 0);

    // Iluminação cinematográfica: prata fria do alto + brasa quente de baixo
    const hemi = new THREE.HemisphereLight(0x523f42, 0x0c0706, 0.9);
    scene.add(hemi);

    const keyRim = new THREE.DirectionalLight(0xebe2dc, 2.3);
    keyRim.position.set(4.5, 8.5, 4.2);
    scene.add(keyRim);

    const coolBack = new THREE.DirectionalLight(SILVER_HEX, 1.35);
    coolBack.position.set(-5.2, 5.2, -5.5);
    scene.add(coolBack);

    const emberLight = new THREE.PointLight(EMBER_HEX, 4.6, 13, 1.6);
    emberLight.position.set(0, 0.9, 1.4);
    scene.add(emberLight);

    const wineCoreLight = new THREE.PointLight(WINE_GLOW_HEX, 6.2, 11, 1.5);
    wineCoreLight.position.set(0, 1.8, -0.8);
    scene.add(wineCoreLight);

    // Recursos procedurais (guardados para dispose)
    const glowTex = createGlowSpriteTexture(
      'rgba(255, 224, 200, 1)',
      'rgba(218, 92, 82, 0.72)'
    );
    const flameTex = createGlowSpriteTexture(
      'rgba(255, 238, 208, 1)',
      'rgba(220, 88, 66, 0.65)'
    );
    const smokeTex = createSmokeTexture();
    const innerRingTex = createInnerRingTexture();
    const outerRingTex = createOuterRingTexture();

    // Grupo principal do altar
    const altarGroup = new THREE.Group();
    scene.add(altarGroup);

    // Chão escuro contínuo que dissolve na névoa
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f0908,
      roughness: 0.96,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(22, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    altarGroup.add(floor);

    // Halo de brasa quente sob a pedra
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: EMBER_HEX,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const baseHalo = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), haloMat);
    baseHalo.rotation.x = -Math.PI / 2;
    baseHalo.position.y = 0.015;
    altarGroup.add(baseHalo);

    // Sigilo de fogo no ch?o (mmfire): sutil, como mapa onde a brasa marca
    const sigilFireTex = new THREE.TextureLoader().load('/images/mmfire.webp');
    sigilFireTex.colorSpace = THREE.SRGBColorSpace;
    const sigilFireMat = new THREE.MeshBasicMaterial({
      map: sigilFireTex,
      color: 0xff7a4a,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sigilFire = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), sigilFireMat);
    sigilFire.rotation.x = -Math.PI / 2;
    sigilFire.rotation.z = 0.08;
    sigilFire.position.y = 0.018;
    altarGroup.add(sigilFire);

    const sigilFireDeepMat = new THREE.MeshBasicMaterial({
      map: sigilFireTex,
      color: 0x8f1f22,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sigilFireDeep = new THREE.Mesh(new THREE.PlaneGeometry(6.55, 6.55), sigilFireDeepMat);
    sigilFireDeep.rotation.x = -Math.PI / 2;
    sigilFireDeep.rotation.z = 0.08;
    sigilFireDeep.position.y = 0.017;
    altarGroup.add(sigilFireDeep);

    // Anéis do ponto riscado luminoso girando
    const innerRingMat = new THREE.MeshBasicMaterial({
      map: innerRingTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerRing = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.03;
    altarGroup.add(innerRing);

    const outerRingMat = new THREE.MeshBasicMaterial({
      map: outerRingTex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.025;
    altarGroup.add(outerRing);

    // Garfo de Exu 3D em prata envelhecida / ferro forjado
    const tridentSilverMat = new THREE.MeshStandardMaterial({
      color: 0xa89d9a,
      metalness: 0.88,
      roughness: 0.3,
      emissive: WINE_HEX,
      emissiveIntensity: 0.16,
    });
    const tridentDarkMat = new THREE.MeshStandardMaterial({
      color: 0x3b3332,
      metalness: 0.82,
      roughness: 0.42,
    });
    const trident = buildExuTrident(tridentSilverMat, tridentDarkMat);
    trident.position.y = -0.02;
    altarGroup.add(trident);

    // 7 velas pretas rituais com chama acesa em volta da encruzilhada
    const waxMat = new THREE.MeshStandardMaterial({
      color: 0x0e0b0c,
      roughness: 0.7,
      metalness: 0.08,
    });
    const candles: { group: THREE.Group; flame: THREE.Sprite; baseY: number; phase: number }[] = [];
    const candleOffsets = [
      { x: -1.68, z: 0.72, h: 0.48 },
      { x: -0.92, z: 1.46, h: 0.42 },
      { x: 0.92, z: 1.46, h: 0.44 },
      { x: 1.68, z: 0.72, h: 0.52 },
      { x: -1.42, z: -0.96, h: 0.62 },
      { x: 1.42, z: -0.96, h: 0.6 },
      { x: 0.48, z: -1.52, h: 0.68 },
    ];
    candleOffsets.forEach((pos, idx) => {
      const c = buildCandle(waxMat, flameTex, pos.h);
      c.group.position.set(pos.x, 0.02, pos.z);
      altarGroup.add(c.group);
      candles.push({ ...c, phase: idx * 1.9 });
    });

    // Fragmentos de brasa acesa em volta da base
    const coalGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const coalMat = new THREE.MeshStandardMaterial({
      color: 0x1a0c0b,
      emissive: EMBER_HEX,
      emissiveIntensity: 1.35,
      roughness: 0.9,
      metalness: 0.1,
    });
    const coalCount = isMobile ? 16 : 28;
    const coals = new THREE.InstancedMesh(coalGeo, coalMat, coalCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < coalCount; i++) {
      const a = (i / coalCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 1.12 + Math.random() * 1.1;
      dummy.position.set(Math.cos(a) * dist, 0.04 + Math.random() * 0.05, Math.sin(a) * dist);
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const s = 0.55 + Math.random() * 0.95;
      dummy.scale.set(s, s * 0.62, s);
      dummy.updateMatrix();
      coals.setMatrixAt(i, dummy.matrix);
    }
    coals.instanceMatrix.needsUpdate = true;
    altarGroup.add(coals);

    // Fagulhas / brasas subindo (THREE.Points)
    const emberCount = isMobile ? 70 : 170;
    const emberPositions = new Float32Array(emberCount * 3);
    const emberColors = new Float32Array(emberCount * 3);
    const emberSeeds = new Float32Array(emberCount * 4); // speed, radius, phase, baseAngle
    const colHot = new THREE.Color(0xff9a76);
    const colWine = new THREE.Color(EMBER_HEX);
    const colDeep = new THREE.Color(WINE_GLOW_HEX);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < emberCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.35 + Math.random() * 2.8;
      const y = Math.random() * 5.8;
      emberPositions[i * 3] = Math.cos(angle) * radius;
      emberPositions[i * 3 + 1] = y;
      emberPositions[i * 3 + 2] = Math.sin(angle) * radius;

      emberSeeds[i * 4] = 0.38 + Math.random() * 0.68;
      emberSeeds[i * 4 + 1] = radius;
      emberSeeds[i * 4 + 2] = Math.random() * Math.PI * 2;
      emberSeeds[i * 4 + 3] = angle;

      const t = Math.random();
      tmpColor.copy(t < 0.3 ? colHot : t < 0.72 ? colWine : colDeep);
      emberColors[i * 3] = tmpColor.r;
      emberColors[i * 3 + 1] = tmpColor.g;
      emberColors[i * 3 + 2] = tmpColor.b;
    }

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    emberGeo.setAttribute('color', new THREE.BufferAttribute(emberColors, 3));
    const emberMat = new THREE.PointsMaterial({
      map: glowTex,
      size: isMobile ? 0.16 : 0.19,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const embers = new THREE.Points(emberGeo, emberMat);
    embers.frustumCulled = false;
    altarGroup.add(embers);

    // Camadas suaves de fumaça
    const smokeCount = isMobile ? 6 : 12;
    const smokeSprites: { sprite: THREE.Sprite; baseX: number; baseY: number; baseZ: number; speed: number; phase: number; baseScale: number }[] = [];
    for (let i = 0; i < smokeCount; i++) {
      const sMat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: i % 2 === 0 ? 0x6f3133 : PARCHMENT_HEX,
        transparent: true,
        opacity: isMobile ? 0.11 : 0.1,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sMat);
      const a = (i / smokeCount) * Math.PI * 2;
      const r = 1.2 + Math.random() * 2.1;
      const baseX = Math.cos(a) * r;
      const baseZ = Math.sin(a) * r - 0.8;
      const baseY = 0.8 + Math.random() * 2.6;
      const baseScale = 3.2 + Math.random() * 2.2;
      sp.position.set(baseX, baseY, baseZ);
      sp.scale.set(baseScale, baseScale * 0.72, 1);
      altarGroup.add(sp);
      smokeSprites.push({
        sprite: sp,
        baseX,
        baseY,
        baseZ,
        speed: 0.18 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        baseScale,
      });
    }

    // Paralaxe suave do mouse
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (isMobile || prefersReduced) return;
      const rect = section.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerTarget.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerTarget.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    };
    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth;
      const h = Math.max(host.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize, { passive: true });

    // Timer oficial r188
    const timer = new THREE.Timer();
    timer.connect(document);

    let elapsed = 0;
    let isVisible = true;
    let loopActive = false;

    const updateFrame = (dt: number) => {
      elapsed += dt;

      // Rotação lenta e hipnótica dos anéis do ponto riscado
      innerRing.rotation.z = elapsed * 0.11;
      outerRing.rotation.z = -elapsed * 0.065;

      // Pulso orgânico de luz quente e halo
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.1);
      const flicker = Math.sin(elapsed * 13.7) * 0.06 + Math.sin(elapsed * 21.3) * 0.04;
      emberLight.intensity = 4.4 + pulse * 1.15 + flicker * 3.2;
      wineCoreLight.intensity = 5.6 + Math.sin(elapsed * 1.4) * 1.2;
      haloMat.opacity = 0.34 + pulse * 0.14;
      coalMat.emissiveIntensity = 1.1 + pulse * 0.55;

      // Sigilo no ch?o: fogo "marca" o desenho de forma sutil
      const fireMap = 0.5 + 0.5 * Math.sin(elapsed * 1.35 + 0.4);
      const fireFlicker = 0.5 + 0.5 * Math.sin(elapsed * 8.5) * 0.6 + 0.5 * Math.sin(elapsed * 14.2 + 1.2) * 0.4;
      sigilFireMat.opacity = 0.08 + fireMap * 0.1 + fireFlicker * 0.05;
      sigilFireDeepMat.opacity = 0.05 + (1 - fireMap) * 0.06;
      sigilFire.rotation.z = 0.08 + Math.sin(elapsed * 0.08) * 0.01;

      // Leve oscilação nas velas
      for (const c of candles) {
        const f = Math.sin(elapsed * 9.5 + c.phase) * 0.05 + Math.cos(elapsed * 15.2 + c.phase) * 0.03;
        c.flame.scale.set(0.26 + f * 0.45, 0.42 + f * 0.9, 1);
        c.flame.position.y = c.baseY + f * 0.08;
      }

      // Movimento contínuo das fagulhas subindo
      const posAttr = emberGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < emberCount; i++) {
        const speed = emberSeeds[i * 4];
        const baseR = emberSeeds[i * 4 + 1];
        const phase = emberSeeds[i * 4 + 2];
        const baseA = emberSeeds[i * 4 + 3];

        let y = arr[i * 3 + 1] + dt * speed;
        if (y > 6.2) {
          y = 0.08 + Math.random() * 0.25;
        }
        const swirl = baseA + elapsed * 0.16 * (0.4 + speed * 0.5) + Math.sin(y * 0.9 + phase) * 0.22;
        const r = baseR * (1 - y * 0.065) + Math.sin(elapsed * 0.9 + phase) * 0.08;

        arr[i * 3] = Math.cos(swirl) * r;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = Math.sin(swirl) * r;
      }
      posAttr.needsUpdate = true;

      // Fumaça flutuando devagar
      for (const s of smokeSprites) {
        const drift = Math.sin(elapsed * s.speed + s.phase);
        s.sprite.position.x = s.baseX + drift * 0.45;
        s.sprite.position.y = s.baseY + Math.cos(elapsed * s.speed * 0.7 + s.phase) * 0.22;
        const scale = s.baseScale + drift * 0.28;
        s.sprite.scale.set(scale, scale * 0.72, 1);
      }

      // Paralaxe cinematográfica suave + respiração idle
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * Math.min(dt * 2.8, 1);
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * Math.min(dt * 2.8, 1);

      const idleX = Math.sin(elapsed * 0.24) * 0.55;
      const idleY = Math.cos(elapsed * 0.19) * 0.16;

      camera.position.x = idleX + pointerCurrent.x * 1.15;
      camera.position.y = baseCamY + idleY - pointerCurrent.y * 0.42;
      camera.position.z = baseCamZ - Math.abs(pointerCurrent.x) * 0.2;
      camera.lookAt(0, 1.6, 0);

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

    // Renderiza ao menos 1 quadro estático (garante visual rico em reduced-motion)
    updateFrame(0);

    // Pausa animação quando fora da tela
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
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
      window.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);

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

      glowTex.dispose();
      flameTex.dispose();
      smokeTex.dispose();
      innerRingTex.dispose();
      outerRingTex.dispose();
      sigilFireTex.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  const { ritual } = site;

  return (
    <section
      ref={sectionRef}
      id="sobre"
      aria-labelledby="encruzilhada-titulo"
      className="relative isolate flex min-h-[82svh] flex-col justify-between overflow-hidden bg-ink py-20 sm:min-h-[90svh] sm:py-24"
    >
      {/* Palco WebGL 3D (fundo vivo da Encruzilhada) */}
      <div
        ref={canvasHostRef}
        role="img"
        aria-label={ritual.canvasAlt}
        className="pointer-events-none absolute inset-0 -z-10"
      >
        {webglFailed && (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(65%_55%_at_50%_62%,rgba(107,22,27,0.45),#0c0706_75%)]">
            <img
              src="/images/sigilo.webp"
              alt=""
              width={420}
              height={420}
              loading="lazy"
              decoding="async"
              className="h-56 w-56 object-contain opacity-35 drop-shadow-[0_24px_40px_rgba(0,0,0,0.85)] sm:h-72 sm:w-72"
            />
          </div>
        )}
      </div>

      {/* Vinhetas suaves para fundir a cena com o restante da página */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-ink via-ink/70 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink via-ink/75 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(75%_65%_at_50%_52%,transparent_38%,rgba(12,7,6,0.72)_100%)]" />
      </div>

      {/* Cabeçalho editorial acima da cena */}
      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 text-center sm:px-8">
        <Reveal>
          <SectionHeading
            id="encruzilhada-titulo"
            title={ritual.title}
            subtitle={ritual.subtitle}
          />
        </Reveal>
      </div>

      {/* Rodapé atmosférico com invocação discreta e CTA */}
      <div className="relative z-10 mx-auto mt-auto w-full max-w-2xl px-5 pt-72 text-center sm:px-8 sm:pt-80">
        <Reveal delay={reduceMotion ? 0 : 0.12}>
          <p className="text-balance font-serif text-[1.22rem] italic leading-relaxed text-parchment/90 drop-shadow-[0_2px_16px_rgba(0,0,0,0.95)] sm:text-[1.4rem]">
            {ritual.caption}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <motion.button
              type="button"
              whileHover={reduceMotion ? undefined : { y: -2 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              onClick={() => openBooking()}
              className="group inline-flex items-center gap-2 rounded-[2px] border border-silver-light/55 bg-wine-deep/75 px-6 py-3 font-serif text-[1.08rem] tracking-wide text-bone backdrop-blur-[2px] transition-colors hover:border-bone/80 hover:bg-wine"
            >
              <span>{ritual.ctaLabel}</span>
              <ArrowUpRight className="h-4 w-4 text-parchment transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </motion.button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}