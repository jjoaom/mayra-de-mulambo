import * as THREE from 'three/webgpu';
import {
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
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
  normalize,
  cameraPosition,
} from 'three/tsl';

/* ==========================================================================
   Fogo procedural, contornos incandescentes, brasas e fumaça (TSL / WebGPU)
   ========================================================================== */

const TAU = Math.PI * 2;

function noise01(n: any): any {
  return clamp(n.mul(0.55).add(0.5), 0.0, 1.0);
}

function safePow(base: any, exponent: any): any {
  return pow(max(base, float(0.0001)), exponent);
}

function crossVec3(a: any, b: any): any {
  return vec3(
    a.y.mul(b.z).sub(a.z.mul(b.y)),
    a.z.mul(b.x).sub(a.x.mul(b.z)),
    a.x.mul(b.y).sub(a.y.mul(b.x))
  );
}

function createClonedQuad(shiftY = 0): THREE.InstancedBufferGeometry {
  const quad = new THREE.PlaneGeometry(1, 1);
  if (shiftY !== 0) quad.translate(0, shiftY, 0);
  const geo = new THREE.InstancedBufferGeometry();
  if (quad.index) geo.index = quad.index.clone();
  geo.setAttribute('position', quad.attributes.position.clone());
  geo.setAttribute('uv', quad.attributes.uv.clone());
  quad.dispose();
  return geo;
}

export interface OriginOffset {
  x?: number;
  y?: number;
  z?: number;
}

/* --------------------------------------------------------------------------
   1. Chamas billboard cilíndricas (braseiro + velas)
   -------------------------------------------------------------------------- */
export interface FlameInstance {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  seed: number;
  heat: number;
}

export interface FlameField {
  mesh: THREE.Mesh;
  setTime: (time: number) => void;
  setIntensity: (intensity: number) => void;
  dispose: () => void;
}

export function createFlameField(instances: FlameInstance[], origin?: OriginOffset): FlameField {
  const count = instances.length;
  const geo = createClonedQuad(0.5);
  geo.instanceCount = count;

  const base = new Float32Array(count * 3);
  const size = new Float32Array(count * 2);
  const seed = new Float32Array(count);
  const heat = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const flame = instances[i];
    base[i * 3] = flame.x;
    base[i * 3 + 1] = flame.y;
    base[i * 3 + 2] = flame.z;
    size[i * 2] = flame.width;
    size[i * 2 + 1] = flame.height;
    seed[i] = flame.seed;
    heat[i] = flame.heat;
  }

  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  geo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 1));

  const uTime = uniform(0);
  const uIntensity = uniform(1);
  const uOrigin = uniform(new THREE.Vector3(origin?.x ?? 0, origin?.y ?? 0, origin?.z ?? 0));

  const aBase: any = attribute('aBase');
  const aSize: any = attribute('aSize');
  const aSeed: any = attribute('aSeed');
  const aHeat: any = attribute('aHeat');
  const uvNode: any = uv();
  const t: any = uTime;

  const flick = float(1.0)
    .add(sin(t.mul(7.3).add(aSeed.mul(21.7))).mul(0.08))
    .add(sin(t.mul(13.4).add(aSeed.mul(37.3))).mul(0.052))
    .add(sin(t.mul(21.9).add(aSeed.mul(11.1))).mul(0.024))
    .add(sin(t.mul(2.9).add(aSeed.mul(5.3))).mul(0.036));
  const wide = float(1.0)
    .sub(sin(t.mul(8.9).add(aSeed.mul(17.2))).mul(0.045))
    .add(sin(t.mul(2.5).add(aSeed.mul(8.4))).mul(0.018));
  const gust = sin(t.mul(0.87).add(aSeed.mul(TAU)))
    .mul(0.04)
    .add(sin(t.mul(2.3).add(aSeed.mul(12.7))).mul(0.024));
  const lean = gust.add(sin(t.mul(4.7).add(aSeed.mul(3.9))).mul(0.014));
  const puff = float(1.0).add(sin(t.mul(4.4).add(aSeed.mul(9.2))).mul(0.035));

  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;
  mat.side = THREE.DoubleSide;

  const pos: any = positionLocal;
  const sway = lean.mul(pos.y.add(float(0.14))).mul(float(1.4));
  const localX = pos.x.mul(aSize.x).mul(wide).mul(puff).add(pos.y.mul(aSize.y).mul(sway));
  const localY = pos.y.mul(aSize.y).mul(flick);

  const worldBase = aBase.add(uOrigin);
  const toCam = (cameraPosition as any).sub(worldBase);
  const toCamXZ = vec3(toCam.x, float(0.0), toCam.z);
  const dir = toCamXZ.div(max(length(toCamXZ), float(0.0001)));
  const right = vec3(dir.z, float(0.0), dir.x.negate());

  mat.positionNode = aBase.add(right.mul(localX)).add(vec3(float(0.0), localY, float(0.0)));

  const y = clamp(uvNode.y, 0.0, 1.0);
  const x = uvNode.x.sub(0.5);
  const flow = t.mul(2.05);

  const n1 = noise01(mx_noise_float(vec3(x.mul(2.7).add(aSeed.mul(19.37)), y.mul(2.1).sub(flow).add(aSeed.mul(5.0)), aSeed.mul(3.1))));
  const n2 = noise01(mx_noise_float(vec3(x.mul(5.4).sub(aSeed.mul(13.0)), y.mul(4.8).sub(t.mul(3.05)).add(aSeed.mul(19.37)), aSeed.mul(7.3))));
  const n3 = noise01(mx_noise_float(vec3(x.mul(8.8).add(aSeed.mul(9.0)), y.mul(7.6).sub(t.mul(4.5)), aSeed.mul(11.7))));
  const nFine = noise01(mx_noise_float(vec3(x.mul(14.5).add(aSeed.mul(2.0)), y.mul(12.2).sub(t.mul(6.4)), aSeed.mul(15.2))));

  const warp = n1.sub(0.5).mul(0.4).add(n2.sub(0.5).mul(0.2)).add(n3.sub(0.5).mul(0.09));
  const taper = safePow(float(1.0).sub(y), 0.72);
  const belly = float(0.62)
    .add(smoothstep(0.0, 0.22, y).mul(0.42))
    .sub(smoothstep(0.55, 1.0, y).mul(0.12));
  const width = float(0.35).mul(taper).mul(belly);

  const tongueOffset = sin(t.mul(3.4).add(aSeed.mul(4.2)))
    .mul(0.065)
    .add(n2.sub(0.5).mul(0.09))
    .mul(smoothstep(0.22, 0.95, y));
  const nxMain = x.add(warp.mul(float(0.52).add(y.mul(0.95)))).sub(tongueOffset).div(max(width, float(0.001)));
  const nxSide = x.add(warp.mul(0.36)).add(tongueOffset.mul(1.2)).div(max(width.mul(0.72), float(0.001)));

  const bodyMain = float(1.0).sub(smoothstep(0.28, 1.0, abs(nxMain)));
  const bodySide = float(1.0).sub(smoothstep(0.45, 1.0, abs(nxSide))).mul(smoothstep(0.34, 0.76, y)).mul(0.45);
  const bodyBase = clamp(bodyMain.add(bodySide), 0.0, 1.0);

  const erosion = smoothstep(0.4, 0.98, y).mul(float(0.22).add(n2.mul(0.48)).add(nFine.mul(0.3)));
  const holes = smoothstep(0.54, 0.95, y).mul(smoothstep(0.78, 0.3, n3)).mul(0.22);
  const tipTear = smoothstep(0.72, 1.0, y).mul(smoothstep(0.5, 0.9, nFine)).mul(0.18);
  const body = clamp(bodyBase.sub(erosion.mul(0.82)).sub(holes).sub(tipTear), 0.0, 1.0).mul(smoothstep(0.0, 0.045, y));

  const axis = float(1.0).sub(smoothstep(0.0, 0.85, abs(nxMain)));
  const thickness = clamp(body.mul(float(0.56).add(axis.mul(0.58))), 0.0, 1.0);
  const density = safePow(body, 0.65);

  const core = smoothstep(0.35, 0.96, thickness).mul(float(1.0).sub(smoothstep(0.12, 0.58, y)));
  const rim = smoothstep(0.02, 0.35, body).mul(float(1.0).sub(smoothstep(0.35, 0.9, body)));
  const tipSoot = smoothstep(0.56, 1.0, y).mul(float(1.0).sub(smoothstep(0.24, 0.84, thickness))).mul(0.34);

  const cSoot = vec3(0.2, 0.025, 0.01);
  const cCrimson = vec3(0.78, 0.09, 0.02);
  const cOrange = vec3(1.08, 0.4, 0.05);
  const cGold = vec3(1.28, 0.86, 0.24);
  const cWhite = vec3(1.55, 1.32, 0.92);

  const temp = clamp(
    thickness.mul(float(1.08).sub(y.mul(0.56))).add(core.mul(0.26)).add(n2.sub(0.5).mul(0.09)),
    0.0,
    1.35
  );
  let col = mix(cSoot, cCrimson, smoothstep(0.02, 0.26, temp));
  col = mix(col, cOrange, smoothstep(0.2, 0.54, temp));
  col = mix(col, cGold, smoothstep(0.48, 0.84, temp));
  col = mix(col, cWhite, smoothstep(0.8, 1.22, temp).mul(float(0.82).add(core.mul(0.22))));
  col = col.mul(mix(float(0.55), float(1.0), smoothstep(0.08, 0.75, density)));
  col = col.add(cOrange.mul(rim).mul(0.12));
  col = col.mul(float(1.0).sub(tipSoot));

  const lick = float(0.78).add(n2.mul(0.26)).add(n3.mul(0.12));
  const flicker2 = float(0.88)
    .add(sin(t.mul(15.6).add(aSeed.mul(10.0))).mul(0.08))
    .add(sin(t.mul(26.4).add(aSeed.mul(23.0))).mul(0.036));
  const hotMass = float(0.2).add(density.mul(0.55)).add(core.mul(0.36));
  const intensity = hotMass.mul(lick).mul(flicker2).mul(uIntensity).mul(aHeat);

  const edgeSoft = smoothstep(0.0, 0.22, body);
  const alpha = safePow(body, 0.85).mul(mix(float(0.55), float(0.98), density)).mul(edgeSoft);

  mat.colorNode = col.mul(intensity);
  mat.opacityNode = clamp(alpha, 0.0, 1.0);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  return {
    mesh,
    setTime: (v: number) => {
      (uTime as any).value = v;
    },
    setIntensity: (v: number) => {
      (uIntensity as any).value = v;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/* --------------------------------------------------------------------------
   2. Fogo seguindo contornos reais do sigilo (Marching Squares)
      3 camadas integradas (3 draw calls no total):
      - seamMesh: núcleo incandescente e aura rente ao relevo do desenho
      - curtainMesh: cortina vertical contínua de chamas com ruído 3D
      - tongueMesh: línguas billboard cilíndricas em pontos de contorno/cruzamento
   -------------------------------------------------------------------------- */
export interface SigilContourPoint {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  s: number;
  intensity: number;
}

export interface SigilContourPolyline {
  points: SigilContourPoint[];
  isClosed: boolean;
  totalLength: number;
}

export interface SigilSamplePoint {
  x: number;
  y: number;
  z: number;
  weight: number;
}

export interface SigilContourFlamesOptions {
  contours: SigilContourPolyline[];
  tonguePoints: SigilSamplePoint[];
  rng: () => number;
  origin?: OriginOffset;
  lowPower?: boolean;
  intensity?: number;
}

export interface SigilContourFlames {
  group: THREE.Group;
  setTime: (time: number) => void;
  setIntensity: (intensity: number) => void;
  dispose: () => void;
}

export function createSigilContourFlames({
  contours,
  tonguePoints,
  rng,
  origin,
  lowPower = false,
  intensity = 1.0,
}: SigilContourFlamesOptions): SigilContourFlames {
  const group = new THREE.Group();
  const ox = origin?.x ?? 0;
  const oy = origin?.y ?? 0;
  const oz = origin?.z ?? 0;

  const uTime = uniform(0);
  const uIntensity = uniform(intensity);
  const uOrigin = uniform(new THREE.Vector3(ox, oy, oz));

  const disposables: Array<{ dispose: () => void }> = [];

  /* --- Camada A: Fita horizontal rente ao relevo (núcleo quente + brilho carmesim) --- */
  const seamPos: number[] = [];
  const seamUv: number[] = [];
  const seamMeta: number[] = []; // (intensity, seed, endFade, halfWidth)
  const seamIdx: number[] = [];

  const curtainPos: number[] = [];
  const curtainUv: number[] = [];
  const curtainNormalXZ: number[] = [];
  const curtainMeta: number[] = []; // (intensity, seed, endFade, localHeight)
  const curtainIdx: number[] = [];

  let seamVertBase = 0;
  let curtainVertBase = 0;

  for (let c = 0; c < contours.length; c++) {
    const poly = contours[c];
    const pts = poly.points;
    if (pts.length < 2) continue;

    const polySeed = rng();
    const count = pts.length;
    const emitCount = poly.isClosed ? count + 1 : count;

    for (let i = 0; i < emitCount; i++) {
      const p = pts[i % count];
      const s = i === count ? poly.totalLength : p.s;
      const uNorm = poly.isClosed ? 1.0 : Math.min(1.0, Math.min(s, poly.totalLength - s) / 0.14);
      const endFade = poly.isClosed ? 1.0 : uNorm * uNorm * (3 - 2 * uNorm);

      // Fita horizontal (largura orgânica modulada pela intensidade da marca)
      const halfW = (lowPower ? 0.068 : 0.078) * (0.72 + p.intensity * 0.52);
      const seamY = p.y + 0.008;

      seamPos.push(
        p.x - p.nx * halfW,
        seamY,
        p.z - p.nz * halfW,
        p.x + p.nx * halfW,
        seamY,
        p.z + p.nz * halfW
      );
      seamUv.push(0, s, 1, s);
      seamMeta.push(
        p.intensity,
        polySeed,
        endFade,
        halfW,
        p.intensity,
        polySeed,
        endFade,
        halfW
      );

      // Cortina vertical de fogo ancorada dentro do relevo (zero fresta)
      const waveH =
        0.55 +
        0.28 * Math.sin(s * 7.2 + polySeed * TAU) +
        0.17 * Math.sin(s * 16.4 + polySeed * 19.0);
      const localH = (lowPower ? 0.24 : 0.34) * (0.55 + p.intensity * 0.72) * waveH;
      const baseY = p.y - 0.004;

      curtainPos.push(
        p.x,
        baseY,
        p.z,
        p.x,
        baseY + localH,
        p.z
      );
      curtainUv.push(s, 0, s, 1);
      curtainNormalXZ.push(p.nx, p.nz, p.nx, p.nz);
      curtainMeta.push(
        p.intensity,
        polySeed,
        endFade,
        localH,
        p.intensity,
        polySeed,
        endFade,
        localH
      );
    }

    for (let i = 0; i < emitCount - 1; i++) {
      const a = seamVertBase + i * 2;
      seamIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);

      const b = curtainVertBase + i * 2;
      curtainIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }

    seamVertBase += emitCount * 2;
    curtainVertBase += emitCount * 2;
  }

  if (seamIdx.length > 0) {
    const seamGeo = new THREE.BufferGeometry();
    seamGeo.setAttribute('position', new THREE.Float32BufferAttribute(seamPos, 3));
    seamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(seamUv, 2));
    seamGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(seamMeta, 4));
    seamGeo.setIndex(seamIdx);

    const seamMat = new THREE.MeshBasicNodeMaterial();
    seamMat.transparent = true;
    seamMat.depthWrite = false;
    seamMat.blending = THREE.AdditiveBlending;
    seamMat.side = THREE.DoubleSide;

    const sUv: any = uv();
    const sMeta: any = attribute('aMeta');
    const sInt = sMeta.x;
    const sSeed = sMeta.y;
    const sEnd = sMeta.z;
    const t: any = uTime;

    const across = abs(sUv.x.sub(0.5)).mul(2.0); // 0 centro -> 1 borda
    const arc = sUv.y;

    // Ruído correndo ao longo do traço para simular ignição orgânica
    const nFlow = noise01(mx_noise_float(vec3(arc.mul(6.5).sub(t.mul(1.2)), sSeed.mul(17.3), t.mul(0.55))));
    const nDetail = noise01(mx_noise_float(vec3(arc.mul(16.0).add(t.mul(2.1)), sUv.x.mul(3.5), sSeed.mul(9.1).add(t.mul(0.9)))));
    const wave = float(0.8)
      .add(sin(arc.mul(4.2).sub(t.mul(2.8)).add(sSeed.mul(TAU))).mul(0.16))
      .add(sin(arc.mul(10.5).add(t.mul(4.9)).add(sSeed.mul(11.3))).mul(0.1));

    const jitterAcross = clamp(across.add(nDetail.sub(0.5).mul(0.28)).add(nFlow.sub(0.5).mul(0.18)), 0.0, 1.0);
    const coreLine = float(1.0).sub(smoothstep(0.0, 0.24, jitterAcross));
    const bodyLine = float(1.0).sub(smoothstep(0.12, 0.68, jitterAcross));
    const outerGlow = safePow(float(1.0).sub(jitterAcross), 1.9);

    const pulse = clamp(wave.mul(float(0.68).add(nFlow.mul(0.58))), 0.0, 1.5);
    const cCrimson = vec3(0.58, 0.045, 0.012);
    const cOrange = vec3(1.05, 0.34, 0.035);
    const cGold = vec3(1.32, 0.85, 0.18);
    const cWhite = vec3(1.65, 1.42, 1.02);

    let seamCol = cCrimson.mul(outerGlow.mul(0.95));
    seamCol = seamCol.add(cOrange.mul(bodyLine.mul(float(0.75).add(nDetail.mul(0.5)))));
    seamCol = seamCol.add(cGold.mul(safePow(bodyLine, 2.2).mul(0.7)));
    seamCol = seamCol.add(cWhite.mul(safePow(coreLine, 1.8).mul(float(0.55).add(nFlow.mul(0.55)))));

    const seamStrength = pulse.mul(float(0.52).add(sInt.mul(0.62))).mul(sEnd).mul(uIntensity);
    const seamAlpha = clamp(
      outerGlow.mul(0.32).add(bodyLine.mul(0.52)).add(coreLine.mul(0.45)).mul(sEnd).mul(float(0.5).add(sInt.mul(0.5))),
      0.0,
      1.0
    );

    seamMat.colorNode = seamCol.mul(seamStrength);
    seamMat.opacityNode = seamAlpha;

    const seamMesh = new THREE.Mesh(seamGeo, seamMat);
    seamMesh.frustumCulled = false;
    seamMesh.renderOrder = 2;
    seamMesh.position.set(ox, oy, oz);
    group.add(seamMesh);
    disposables.push(seamGeo, seamMat);
  }

  /* --- Camada B: Cortina vertical contínua seguindo os contornos --- */
  if (curtainIdx.length > 0) {
    const curtainGeo = new THREE.BufferGeometry();
    curtainGeo.setAttribute('position', new THREE.Float32BufferAttribute(curtainPos, 3));
    curtainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curtainUv, 2));
    curtainGeo.setAttribute('aNormalXZ', new THREE.Float32BufferAttribute(curtainNormalXZ, 2));
    curtainGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(curtainMeta, 4));
    curtainGeo.setIndex(curtainIdx);

    const curtainMat = new THREE.MeshBasicNodeMaterial();
    curtainMat.transparent = true;
    curtainMat.depthWrite = false;
    curtainMat.blending = THREE.AdditiveBlending;
    curtainMat.side = THREE.DoubleSide;

    const cUv: any = uv();
    const cNormXZ: any = attribute('aNormalXZ');
    const cMeta: any = attribute('aMeta');
    const cPos: any = positionLocal;
    const t: any = uTime;

    const arc = cUv.x;
    const h = clamp(cUv.y, 0.0, 1.0);
    const cInt = cMeta.x;
    const cSeed = cMeta.y;
    const cEnd = cMeta.z;
    const cLocalH = cMeta.w;

    // Movimento de vértice: base presa (h = 0), topo dança lateral e verticalmente
    const swayNoise = sin(arc.mul(5.8).sub(t.mul(3.1)).add(cSeed.mul(TAU)))
      .mul(0.032)
      .add(sin(arc.mul(13.2).add(t.mul(5.7)).add(cSeed.mul(17.0))).mul(0.018));
    const liftNoise = sin(arc.mul(4.5).sub(t.mul(2.4)).add(cSeed.mul(9.4)))
      .mul(0.14)
      .add(sin(arc.mul(11.0).add(t.mul(4.8)).add(cSeed.mul(23.1))).mul(0.08));

    const bend = swayNoise.mul(h.mul(h)).mul(float(0.6).add(cLocalH.mul(1.8)));
    const vertShift = liftNoise.mul(h).mul(cLocalH);
    curtainMat.positionNode = vec3(
      cPos.x.add(cNormXZ.x.mul(bend)),
      cPos.y.add(vertShift),
      cPos.z.add(cNormXZ.y.mul(bend))
    );

    // Ruído multi-escala em fluxo ascendente com domain warp
    const wA = noise01(mx_noise_float(vec3(arc.mul(3.2).add(cSeed.mul(11.0)), h.mul(2.2).sub(t.mul(1.7)), t.mul(0.45))));
    const wB = noise01(mx_noise_float(vec3(arc.mul(7.4).sub(cSeed.mul(7.3)), h.mul(3.8).sub(t.mul(2.85)), cSeed.mul(5.0).add(t.mul(0.65)))));
    const warpArc = arc.add(wA.sub(0.5).mul(0.28).mul(float(0.35).add(h)));

    const fTongues = noise01(mx_noise_float(vec3(warpArc.mul(8.6), h.mul(1.9).sub(t.mul(3.2)), cSeed.mul(13.7))));
    const fLicks = noise01(mx_noise_float(vec3(warpArc.mul(17.5).add(wB.sub(0.5).mul(0.4)), h.mul(3.6).sub(t.mul(4.9)), cSeed.mul(29.0))));
    const fFine = noise01(mx_noise_float(vec3(warpArc.mul(31.0), h.mul(6.2).sub(t.mul(6.4)), t.mul(1.1))));

    // Onda lenta de propagação ritual ao longo do sigilo
    const travel = float(0.76)
      .add(sin(arc.mul(2.6).sub(t.mul(1.9)).add(cSeed.mul(TAU))).mul(0.18))
      .add(sin(arc.mul(6.1).add(t.mul(3.7)).add(cSeed.mul(14.3))).mul(0.1));

    const heightMask = float(1.0).sub(smoothstep(0.06, 0.98, h));
    const tongueShape = fTongues.mul(0.58).add(fLicks.mul(0.32)).add(fFine.mul(0.18));
    const cut = smoothstep(float(0.16).add(h.mul(0.62)), float(0.58).add(h.mul(0.42)), tongueShape);
    const baseAttach = smoothstep(0.0, 0.08, h);
    const baseCore = float(1.0).sub(smoothstep(0.0, 0.22, h)).mul(float(0.65).add(fLicks.mul(0.35)));

    const density = clamp(cut.mul(heightMask.mul(0.85).add(0.15)).add(baseCore.mul(0.55)), 0.0, 1.25).mul(baseAttach);

    // Temperatura decresce com a altura, sobe com a densidade das línguas
    const temp = clamp(
      density.mul(float(1.18).sub(h.mul(0.68))).add(baseCore.mul(0.55)).add(fLicks.mul(0.2)),
      0.0,
      1.5
    );

    const cDeep = vec3(0.48, 0.03, 0.008);
    const cRed = vec3(0.92, 0.16, 0.02);
    const cAmber = vec3(1.18, 0.52, 0.06);
    const cGold = vec3(1.38, 0.96, 0.28);
    const cWhite = vec3(1.7, 1.48, 1.05);

    let col = mix(cDeep, cRed, smoothstep(0.04, 0.28, temp));
    col = mix(col, cAmber, smoothstep(0.22, 0.58, temp));
    col = mix(col, cGold, smoothstep(0.54, 0.92, temp));
    col = mix(col, cWhite, smoothstep(0.95, 1.42, temp).mul(float(0.65).add(baseCore.mul(0.35))));

    const heatMod = travel.mul(float(0.56).add(cInt.mul(0.62))).mul(cEnd).mul(uIntensity);
    const alpha = clamp(density.mul(0.72).mul(float(1.0).sub(smoothstep(0.78, 1.0, h))).mul(cEnd), 0.0, 1.0);

    curtainMat.colorNode = col.mul(heatMod).mul(float(0.55).add(density.mul(0.85)));
    curtainMat.opacityNode = alpha;

    const curtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
    curtainMesh.frustumCulled = false;
    curtainMesh.renderOrder = 4;
    curtainMesh.position.set(ox, oy, oz);
    group.add(curtainMesh);
    disposables.push(curtainGeo, curtainMat);
  }

  /* --- Camada C: Línguas de fogo billboard (garante volume em ângulos rasantes) --- */
  const tongueInstances: FlameInstance[] = [];
  for (let i = 0; i < tonguePoints.length; i++) {
    const p = tonguePoints[i];
    const w = 0.09 + rng() * 0.14 + p.weight * 0.05;
    const h = (lowPower ? 0.24 : 0.34) + rng() * (lowPower ? 0.28 : 0.42) + p.weight * 0.14;
    tongueInstances.push({
      x: p.x,
      y: p.y - 0.008,
      z: p.z,
      width: w,
      height: h,
      seed: rng(),
      heat: 0.46 + rng() * 0.38 + p.weight * 0.22,
    });
  }

  const tongueField = tongueInstances.length > 0 ? createFlameField(tongueInstances, origin) : null;
  if (tongueField) {
    tongueField.setIntensity(intensity * (lowPower ? 0.72 : 0.85));
    tongueField.mesh.renderOrder = 4;
    group.add(tongueField.mesh);
  }

  return {
    group,
    setTime: (v: number) => {
      (uTime as any).value = v;
      tongueField?.setTime(v);
    },
    setIntensity: (v: number) => {
      (uIntensity as any).value = v;
      tongueField?.setIntensity(v * (lowPower ? 0.72 : 0.85));
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
      tongueField?.dispose();
    },
  };
}

/* --------------------------------------------------------------------------
   3. Fagulhas/brasas billboard na GPU (braseiro + anel + velas)
      Substitui PointsNodeMaterial para funcionar de forma idêntica em WebGPU
      (sem limitação de 1 px em WGSL e sem warning de atributo uv ausente).
   -------------------------------------------------------------------------- */
export interface EmberFieldOptions {
  count: number;
  candleTops: { x: number; y: number; z: number }[];
  rng: () => number;
}

export interface EmberField {
  points: THREE.Mesh;
  setTime: (time: number) => void;
  setScale: (scale: number) => void;
  dispose: () => void;
}

export function createEmberField({ count, candleTops, rng }: EmberFieldOptions): EmberField {
  const geo = createClonedQuad(0);
  const positions = new Float32Array(count * 3);
  const motion = new Float32Array(count * 4);
  const misc = new Float32Array(count * 4); // (phase, size, heat, isSpark)
  let index = 0;

  const write = (
    x: number,
    y: number,
    z: number,
    m0: number,
    m1: number,
    m2: number,
    m3: number,
    u0: number,
    u1: number,
    u2: number,
    u3: number
  ) => {
    if (index >= count) return;
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
    motion[index * 4] = m0;
    motion[index * 4 + 1] = m1;
    motion[index * 4 + 2] = m2;
    motion[index * 4 + 3] = m3;
    misc[index * 4] = u0;
    misc[index * 4 + 1] = u1;
    misc[index * 4 + 2] = u2;
    misc[index * 4 + 3] = u3;
    index++;
  };

  const brazierCount = Math.round(count * 0.56);
  for (let i = 0; i < brazierCount; i++) {
    const a = rng() * TAU;
    const r = 0.02 + rng() * 0.34;
    const spark = rng() > 0.76 ? 1.0 : 0.0;
    write(
      Math.cos(a) * r,
      0.14 + rng() * 0.34,
      Math.sin(a) * r + 0.04,
      spark ? 0.18 + rng() * 0.22 : 0.065 + rng() * 0.11,
      spark ? 2.1 + rng() * 2.5 : 0.85 + rng() * 1.45,
      spark ? 0.06 + rng() * 0.18 : 0.09 + rng() * 0.34,
      (rng() - 0.5) * (spark ? 1.15 : 0.55),
      rng(),
      spark ? 0.022 + rng() * 0.024 : 0.032 + rng() * 0.044,
      spark ? 0.08 + rng() * 0.34 : 0.28 + rng() * 0.68,
      spark
    );
  }

  const ringCount = Math.round(count * 0.24);
  for (let i = 0; i < ringCount; i++) {
    const a = rng() * TAU;
    const r = 1.05 + rng() * 1.4;
    write(
      Math.cos(a) * r,
      0.06 + rng() * 0.18,
      Math.sin(a) * r,
      0.07 + rng() * 0.12,
      0.55 + rng() * 1.25,
      0.09 + rng() * 0.24,
      (rng() - 0.5) * 0.45,
      rng(),
      0.022 + rng() * 0.028,
      0.32 + rng() * 0.6,
      rng() > 0.86 ? 1.0 : 0.0
    );
  }

  const moteCount = Math.round(count * 0.12);
  for (let i = 0; i < moteCount; i++) {
    const a = rng() * TAU;
    const r = 0.4 + rng() * 2.3;
    write(
      Math.cos(a) * r,
      0.24 + rng() * 1.15,
      Math.sin(a) * r,
      0.04 + rng() * 0.075,
      0.3 + rng() * 0.8,
      0.16 + rng() * 0.32,
      (rng() - 0.5) * 0.36,
      rng(),
      0.018 + rng() * 0.024,
      0.42 + rng() * 0.52,
      0.0
    );
  }

  const sparkCandles = candleTops.slice(0, Math.max(0, count - index));
  for (const top of sparkCandles) {
    write(
      top.x,
      top.y,
      top.z,
      0.12 + rng() * 0.11,
      0.32 + rng() * 0.72,
      0.03 + rng() * 0.055,
      (rng() - 0.5) * 0.75,
      rng(),
      0.015 + rng() * 0.015,
      rng() * 0.35,
      0.7
    );
  }

  geo.instanceCount = index;
  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(positions, 3));
  geo.setAttribute('aMotion', new THREE.InstancedBufferAttribute(motion, 4));
  geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(misc, 4));

  const uTime = uniform(0);
  const uScale = uniform(1.0);
  const aBase: any = attribute('aBase');
  const aMotion: any = attribute('aMotion');
  const aMisc: any = attribute('aMisc');
  const posLocal: any = positionLocal;
  const t: any = uTime;

  const phase = aMisc.x.mul(TAU);
  const life = fract(aMisc.x.add(t.mul(aMotion.x)));
  const isSpark = aMisc.w;
  const rise = aMotion.y.mul(float(1.0).sub(safePow(float(1.0).sub(life), mix(float(1.85), float(1.15), isSpark))));
  const swirl = phase.add(life.mul(4.1)).add(t.mul(aMotion.w.mul(0.32)));
  const spread = float(0.1).add(life.mul(0.95));

  const wanderT = t.mul(float(0.24).add(aMotion.x.mul(0.75)));
  const wanderX = sin(wanderT.add(phase.mul(1.7))).mul(float(0.04).add(aMotion.z.mul(0.28)));
  const wanderZ = cos(wanderT.mul(1.22).add(phase.mul(1.3))).mul(float(0.036).add(aMotion.z.mul(0.24)));
  const waveX = sin(life.mul(5.2).add(t.mul(0.68)).add(phase.mul(2.1))).mul(aMotion.z).mul(float(0.26).add(life.mul(0.55)));
  const waveZ = cos(life.mul(4.5).add(t.mul(0.56)).add(phase.mul(2.6))).mul(aMotion.z).mul(float(0.24).add(life.mul(0.48)));

  const center = vec3(
    aBase.x.add(cos(swirl).mul(aMotion.z).mul(spread)).add(waveX).add(wanderX),
    aBase.y.add(rise),
    aBase.z.add(sin(swirl).mul(aMotion.z).mul(spread)).add(waveZ).add(wanderZ)
  );

  // Billboard esférico alinhado à câmera + esticamento vertical para fagulhas rápidas
  const toCamRaw = (cameraPosition as any).sub(center);
  const toCam = toCamRaw.div(max(length(toCamRaw), float(0.0001)));
  const rightRaw = crossVec3(vec3(0.0, 1.0, 0.0), toCam);
  const right = rightRaw.div(max(length(rightRaw), float(0.0001)));
  const up = normalize(crossVec3(toCam, right));

  const sizePulse = mix(float(0.68), float(1.12), smoothstep(0.0, 0.18, life));
  const lifeShrink = mix(float(1.0), float(0.22), smoothstep(0.26, 1.0, life));
  const baseRadius = aMisc.y.mul(sizePulse).mul(lifeShrink).mul(uScale);
  const sx = baseRadius.mul(mix(float(1.0), float(0.42), isSpark));
  const sy = baseRadius.mul(mix(float(1.0), float(2.85), isSpark));

  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;
  mat.side = THREE.DoubleSide;
  mat.positionNode = center.add(right.mul(posLocal.x.mul(sx))).add(up.mul(posLocal.y.mul(sy)));

  const d = length(uv().sub(0.5)).mul(2.0);
  const core = exp(d.mul(d).mul(-12.5));
  const halo = safePow(float(1.0).sub(d), 2.5).mul(0.36);

  const fadeIn = smoothstep(0.0, 0.1, life);
  const fadeOut = float(1.0).sub(smoothstep(0.46, 1.0, life));
  const tw1 = sin(t.mul(float(2.4).add(isSpark.mul(6.0))).add(phase.mul(2.3)));
  const tw2 = sin(t.mul(float(4.1).add(isSpark.mul(9.0))).add(phase.mul(4.1)));
  const twinkle = float(0.76).add(tw1.mul(0.16)).add(tw2.mul(0.1));
  const lifeHeat = mix(float(1.85), float(0.28), smoothstep(0.0, 0.96, life));

  const cWhite = vec3(1.5, 1.24, 0.78);
  const cGold = vec3(1.18, 0.72, 0.22);
  const cWarm = vec3(1.02, 0.34, 0.06);
  const cDeep = vec3(0.48, 0.05, 0.015);

  let col = mix(cGold, cWarm, smoothstep(0.0, 0.52, aMisc.z));
  col = mix(col, cDeep, smoothstep(0.56, 1.0, aMisc.z));
  col = col.mul(lifeHeat);
  col = mix(col, cWhite.mul(lifeHeat), core.mul(mix(float(0.58), float(0.9), isSpark)));

  const alpha = clamp(core.mul(1.05).add(halo).mul(fadeIn).mul(fadeOut).mul(twinkle).mul(smoothstep(1.0, 0.82, d)), 0.0, 1.0);
  mat.colorNode = col.mul(core.mul(1.5).add(halo.mul(0.72)));
  mat.opacityNode = alpha;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  return {
    points: mesh,
    setTime: (v: number) => {
      (uTime as any).value = v;
    },
    setScale: (_v: number) => {
      // Quads operam em espaço de mundo; escala fixa natural sob projeção perspectiva.
      (uScale as any).value = 1.0;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/* --------------------------------------------------------------------------
   4. Brasas e fagulhas exclusivas do sigilo (100% GPU a partir das marcas)
   -------------------------------------------------------------------------- */
export interface SigilEmberFieldOptions {
  count: number;
  sources: SigilSamplePoint[];
  rng: () => number;
  origin?: OriginOffset;
  lowPower?: boolean;
}

export interface SigilEmberField {
  mesh: THREE.Mesh;
  setTime: (time: number) => void;
  setIntensity: (intensity: number) => void;
  dispose: () => void;
}

export function createSigilEmberField({
  count,
  sources,
  rng,
  origin,
  lowPower = false,
}: SigilEmberFieldOptions): SigilEmberField {
  const safeCount = sources.length > 0 ? count : 0;
  const geo = createClonedQuad(0);
  geo.instanceCount = safeCount;

  const ox = origin?.x ?? 0;
  const oy = origin?.y ?? 0;
  const oz = origin?.z ?? 0;

  const base = new Float32Array(safeCount * 3);
  const motion = new Float32Array(safeCount * 4); // (lifeRate, riseHeight, horizTurbulence, turbFreq)
  const misc = new Float32Array(safeCount * 4);   // (phase, size, tempSeed, isSpark)

  for (let i = 0; i < safeCount; i++) {
    const src = sources[Math.floor(rng() * sources.length)];
    const spark = rng() > 0.79 ? 1.0 : 0.0;
    const jitter = spark ? 0.03 : 0.055;

    base[i * 3] = src.x + (rng() - 0.5) * jitter;
    base[i * 3 + 1] = src.y + 0.015 + rng() * 0.05;
    base[i * 3 + 2] = src.z + (rng() - 0.5) * jitter;

    motion[i * 4] = spark ? 0.22 + rng() * 0.28 : 0.075 + rng() * 0.14;
    motion[i * 4 + 1] = spark ? 1.65 + rng() * 2.15 : 0.65 + rng() * 1.35 + src.weight * 0.3;
    motion[i * 4 + 2] = spark ? 0.09 + rng() * 0.24 : 0.14 + rng() * 0.34;
    motion[i * 4 + 3] = 0.7 + rng() * 1.6;

    misc[i * 4] = rng();
    misc[i * 4 + 1] = spark
      ? (lowPower ? 0.024 : 0.02) + rng() * 0.022
      : (lowPower ? 0.028 : 0.024) + rng() * 0.036;
    misc[i * 4 + 2] = rng();
    misc[i * 4 + 3] = spark;
  }

  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  geo.setAttribute('aMotion', new THREE.InstancedBufferAttribute(motion, 4));
  geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(misc, 4));

  const uTime = uniform(0);
  const uIntensity = uniform(1.0);
  const uOrigin = uniform(new THREE.Vector3(ox, oy, oz));

  const aBase: any = attribute('aBase');
  const aMotion: any = attribute('aMotion');
  const aMisc: any = attribute('aMisc');
  const posLocal: any = positionLocal;
  const t: any = uTime;

  const phase = aMisc.x.mul(TAU);
  const life = fract(aMisc.x.add(t.mul(aMotion.x)));
  const isSpark = aMisc.w;
  const rise = aMotion.y.mul(safePow(life, mix(float(0.84), float(0.68), isSpark)));

  const driftT = t.mul(aMotion.w).add(phase.mul(2.1));
  const turbX = sin(driftT).mul(0.55).add(sin(driftT.mul(2.13).add(phase)).mul(0.32)).mul(aMotion.z).mul(life);
  const turbZ = cos(driftT.mul(0.91).add(1.1)).mul(0.55).add(cos(driftT.mul(1.87).add(phase.mul(1.4))).mul(0.32)).mul(aMotion.z).mul(life);

  const center = vec3(
    aBase.x.add(uOrigin.x).add(turbX),
    aBase.y.add(uOrigin.y).add(rise),
    aBase.z.add(uOrigin.z).add(turbZ)
  );

  const toCamRaw = (cameraPosition as any).sub(center);
  const toCam = toCamRaw.div(max(length(toCamRaw), float(0.0001)));
  const rightRaw = crossVec3(vec3(0.0, 1.0, 0.0), toCam);
  const right = rightRaw.div(max(length(rightRaw), float(0.0001)));
  const up = normalize(crossVec3(toCam, right));

  // Brasa cresce ao se desprender e reduz gradualmente antes de apagar
  const envSize = smoothstep(0.0, 0.14, life).mul(mix(float(1.0), float(0.24), smoothstep(0.38, 1.0, life)));
  const size = aMisc.y.mul(float(0.35).add(envSize.mul(0.8)));
  const sx = size.mul(mix(float(1.0), float(0.36), isSpark));
  const sy = size.mul(mix(float(1.0), float(3.2), isSpark));

  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;
  mat.side = THREE.DoubleSide;
  mat.positionNode = center.add(right.mul(posLocal.x.mul(sx))).add(up.mul(posLocal.y.mul(sy)));

  const d = length(uv().sub(0.5)).mul(2.0);
  const core = exp(d.mul(d).mul(-13.5));
  const halo = safePow(float(1.0).sub(d), 2.3).mul(0.38);

  const fadeIn = smoothstep(0.0, 0.08, life);
  const fadeOut = float(1.0).sub(smoothstep(0.5, 1.0, life));

  // Clarão súbito ocasional antes de apagar (sem padrão sincronizado)
  const flare = smoothstep(0.55, 0.72, life)
    .mul(float(1.0).sub(smoothstep(0.72, 0.88, life)))
    .mul(smoothstep(0.62, 0.95, aMisc.z));
  const flicker = float(0.75)
    .add(sin(t.mul(float(5.5).add(aMisc.z.mul(8.5))).add(phase.mul(3.1))).mul(0.22))
    .add(flare.mul(0.95));

  const cWhite = vec3(1.65, 1.38, 0.9);
  const cGold = vec3(1.26, 0.8, 0.22);
  const cOrange = vec3(1.05, 0.36, 0.05);
  const cCrimson = vec3(0.55, 0.06, 0.015);

  const coolMix = smoothstep(0.15, 0.95, life);
  let col = mix(cGold, cOrange, smoothstep(0.0, 0.55, coolMix));
  col = mix(col, cCrimson, smoothstep(0.52, 1.0, coolMix));
  col = mix(col, cWhite, core.mul(mix(float(0.52), float(0.88), isSpark)).add(flare.mul(0.45)));

  const alpha = clamp(core.add(halo).mul(fadeIn).mul(fadeOut).mul(smoothstep(1.0, 0.8, d)), 0.0, 1.0);
  mat.colorNode = col.mul(flicker).mul(uIntensity).mul(core.mul(1.55).add(halo.mul(0.75)));
  mat.opacityNode = alpha;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  return {
    mesh,
    setTime: (v: number) => {
      (uTime as any).value = v;
    },
    setIntensity: (v: number) => {
      (uIntensity as any).value = v;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/* --------------------------------------------------------------------------
   5. Fumaça escura ascendente do sigilo (GPU billboard volumétrico sutil)
   -------------------------------------------------------------------------- */
export interface SigilSmokeFieldOptions {
  count: number;
  sources: SigilSamplePoint[];
  rng: () => number;
  origin?: OriginOffset;
  lowPower?: boolean;
}

export interface SigilSmokeField {
  mesh: THREE.Mesh;
  setTime: (time: number) => void;
  setOpacity: (opacity: number) => void;
  dispose: () => void;
}

export function createSigilSmokeField({
  count,
  sources,
  rng,
  origin,
  lowPower = false,
}: SigilSmokeFieldOptions): SigilSmokeField {
  const safeCount = sources.length > 0 ? count : 0;
  const geo = createClonedQuad(0);
  geo.instanceCount = safeCount;

  const ox = origin?.x ?? 0;
  const oy = origin?.y ?? 0;
  const oz = origin?.z ?? 0;

  const base = new Float32Array(safeCount * 3);
  const motion = new Float32Array(safeCount * 4); // (lifeRate, riseHeight, driftAmp, rotSpeed)
  const misc = new Float32Array(safeCount * 4);   // (phase, baseSize, initRot, density)

  for (let i = 0; i < safeCount; i++) {
    const src = sources[Math.floor(rng() * sources.length)];
    base[i * 3] = src.x + (rng() - 0.5) * 0.25;
    base[i * 3 + 1] = src.y + 0.16 + rng() * 0.28;
    base[i * 3 + 2] = src.z + (rng() - 0.5) * 0.25;

    motion[i * 4] = 0.042 + rng() * 0.048;
    motion[i * 4 + 1] = 1.65 + rng() * 1.9;
    motion[i * 4 + 2] = 0.18 + rng() * 0.36;
    motion[i * 4 + 3] = (rng() - 0.5) * 0.26;

    misc[i * 4] = rng();
    misc[i * 4 + 1] = (lowPower ? 1.1 : 1.25) + rng() * 1.35;
    misc[i * 4 + 2] = rng() * TAU;
    misc[i * 4 + 3] = (lowPower ? 0.075 : 0.11) + rng() * 0.08;
  }

  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  geo.setAttribute('aMotion', new THREE.InstancedBufferAttribute(motion, 4));
  geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(misc, 4));

  const uTime = uniform(0);
  const uOpacity = uniform(1.0);
  const uOrigin = uniform(new THREE.Vector3(ox, oy, oz));

  const aBase: any = attribute('aBase');
  const aMotion: any = attribute('aMotion');
  const aMisc: any = attribute('aMisc');
  const posLocal: any = positionLocal;
  const t: any = uTime;

  const phase = aMisc.x.mul(TAU);
  const life = fract(aMisc.x.add(t.mul(aMotion.x)));
  const easeRise = float(1.0).sub(safePow(float(1.0).sub(life), 1.6));
  const driftX = sin(t.mul(0.32).add(phase)).mul(aMotion.z).mul(float(0.35).add(life));
  const driftZ = cos(t.mul(0.27).add(phase.mul(1.3))).mul(aMotion.z).mul(float(0.35).add(life));

  const center = vec3(
    aBase.x.add(uOrigin.x).add(driftX),
    aBase.y.add(uOrigin.y).add(easeRise.mul(aMotion.y)),
    aBase.z.add(uOrigin.z).add(driftZ)
  );

  const toCamRaw = (cameraPosition as any).sub(center);
  const toCam = toCamRaw.div(max(length(toCamRaw), float(0.0001)));
  const rightRaw = crossVec3(vec3(0.0, 1.0, 0.0), toCam);
  const right = rightRaw.div(max(length(rightRaw), float(0.0001)));
  const up = normalize(crossVec3(toCam, right));

  const expand = float(0.68).add(easeRise.mul(1.18));
  const s = aMisc.y.mul(expand);

  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.NormalBlending;
  mat.side = THREE.DoubleSide;
  mat.positionNode = center.add(right.mul(posLocal.x.mul(s))).add(up.mul(posLocal.y.mul(s.mul(0.9))));

  const uvCentered = uv().sub(0.5);
  const dist = length(uvCentered).mul(2.0);
  const angle = aMisc.z.add(t.mul(aMotion.w));
  const ca = cos(angle);
  const sa = sin(angle);
  const rotUv = vec2(
    uvCentered.x.mul(ca).sub(uvCentered.y.mul(sa)),
    uvCentered.x.mul(sa).add(uvCentered.y.mul(ca))
  ).add(0.5);

  const n1 = noise01(mx_noise_float(vec3(rotUv.mul(3.4).add(vec2(aMisc.x.mul(9.0), t.mul(-0.18))), aMisc.x.mul(5.0))));
  const n2 = noise01(mx_noise_float(vec3(rotUv.mul(6.8).sub(vec2(t.mul(0.12), t.mul(0.28))), aMisc.x.mul(11.0))));
  const billow = smoothstep(0.26, 0.88, n1.mul(0.65).add(n2.mul(0.35)));
  const radial = safePow(float(1.0).sub(dist), 2.05);

  const fadeIn = smoothstep(0.0, 0.24, life);
  const fadeOut = float(1.0).sub(smoothstep(0.45, 1.0, life));

  // Cinza carvão com leve subtom índigo no topo e reflexo quente muito sutil na base
  const cCharcoal = vec3(0.055, 0.052, 0.068);
  const cAsh = vec3(0.12, 0.11, 0.125);
  const cFireBounce = vec3(0.34, 0.11, 0.04);

  const underLight = float(1.0).sub(smoothstep(0.0, 0.55, uv().y)).mul(float(1.0).sub(smoothstep(0.0, 0.52, life)));
  let col = mix(cCharcoal, cAsh, n2);
  col = mix(col, cFireBounce, underLight.mul(0.48).mul(n1));

  mat.colorNode = col;
  mat.opacityNode = clamp(billow.mul(radial).mul(fadeIn).mul(fadeOut).mul(aMisc.w).mul(uOpacity), 0.0, 0.35);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;

  return {
    mesh,
    setTime: (v: number) => {
      (uTime as any).value = v;
    },
    setOpacity: (v: number) => {
      (uOpacity as any).value = v;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

/* --------------------------------------------------------------------------
   6. Exports legados mantidos para compatibilidade
   -------------------------------------------------------------------------- */
export interface FireColors {
  hot: THREE.Color;
  deep: THREE.Color;
}

export function createGroundGlowMaterial(colors: FireColors, intensity: number): THREE.NodeMaterial & { userData: any } {
  const uTime = uniform(0);
  const uHot = uniform(colors.hot);
  const uDeep = uniform(colors.deep);
  const uIntensity = uniform(intensity);
  const uvNode: any = uv();
  const d = length(uvNode.sub(0.5)).mul(2.0);
  const falloff = safePow(float(1.0).sub(d), 2.25);

  const n = noise01(mx_noise_float(vec3(uvNode.mul(4.8), uTime.mul(0.12))));
  const n2 = noise01(mx_noise_float(vec3(uvNode.mul(10.5), uTime.mul(-0.08))));
  const tongues = noise01(mx_noise_float(vec3(uvNode.mul(7.0).add(vec2(sin(uTime.mul(0.28)).mul(0.18), uTime.mul(-0.14))), uTime.mul(0.05))));

  const mottled = float(0.62).add(n.mul(0.36).mul(float(0.68).add(n2.mul(0.32))));
  const breath = float(0.88).add(sin(uTime.mul(0.85).add(n.mul(2.4))).mul(0.1));
  const flick = breath.add(sin(uTime.mul(2.4).add(n.mul(5.0))).mul(0.08)).add(sin(uTime.mul(5.8).add(tongues.mul(3.0))).mul(0.03));

  const emberGold = vec3(1.0, 0.62, 0.22);
  const hotCore = vec3(1.25, 0.95, 0.55);
  const colBase = mix(uDeep, uHot, clamp(falloff.mul(float(0.52).add(n.mul(0.45))).add(tongues.mul(0.1)), 0.0, 1.0));
  let col = mix(colBase, emberGold, clamp(falloff.mul(0.28).mul(float(0.7).add(tongues.mul(0.3))), 0.0, 1.0));
  col = mix(col, hotCore, clamp(safePow(falloff, 1.6).mul(0.55), 0.0, 1.0));

  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;
  mat.colorNode = col.mul(float(0.55).add(falloff.mul(1.05)));
  mat.opacityNode = clamp(falloff.mul(mottled).mul(flick).mul(uIntensity), 0.0, 1.0);

  const compatUniforms = {
    uTime: {
      get value() {
        return (uTime as any).value;
      },
      set value(v: number) {
        (uTime as any).value = v;
      },
    },
  };
  (mat as any).uniforms = compatUniforms;
  (mat as any).userData.uTimeNode = uTime;

  return new Proxy(mat as any, {
    get(target, prop) {
      if (prop === 'uniforms') return compatUniforms;
      return (target as any)[prop];
    },
    set(target, prop, value) {
      if (prop === 'uniforms') {
        const v = (value as any)?.uTime?.value;
        if (typeof v === 'number') (uTime as any).value = v;
        (target as any).uniforms = compatUniforms;
        return true;
      }
      (target as any)[prop] = value;
      return true;
    },
  });
}

export function createHaloSprite(
  texture: THREE.Texture,
  color: number,
  opacity: number,
  scaleX: number,
  scaleY: number
): THREE.Sprite {
  const material = new THREE.SpriteNodeMaterial({
    map: texture,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  material.blending = THREE.AdditiveBlending;
  const sprite = new THREE.Sprite(material as any);
  sprite.scale.set(scaleX, scaleY, 1);
  return sprite;
}

export function createSigilMaterial(_map: THREE.Texture, intensity: number): THREE.NodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.AdditiveBlending;
  mat.colorNode = vec3(1.0, 0.5, 0.2).mul(float(intensity));
  mat.opacityNode = float(0.0);
  return mat;
}
