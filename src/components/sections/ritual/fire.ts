import * as THREE from 'three';

/* ==========================================================================
   Fogo procedural: chamas em shader, brasas em GPU, sigilo e halos
   ========================================================================== */

/* --------------------------------------------------------------------------
   Chamas (InstancedBufferGeometry + shader billboard)
   -------------------------------------------------------------------------- */

export interface FlameInstance {
  x: number;
  y: number;
  z: number;
  /** Largura do quad (a chama visível ocupa ~47% dele). */
  width: number;
  /** Altura do quad (a chama visível ocupa ~90% dele). */
  height: number;
  seed: number;
  heat: number;
}

export interface FlameField {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  setTime: (time: number) => void;
}

const FLAME_VERTEX = /* glsl */ `
  uniform float uTime;
  attribute vec3 aBase;
  attribute vec2 aSize;
  attribute float aSeed;
  attribute float aHeat;

  varying vec2 vUv;
  varying float vSeed;
  varying float vHeat;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vHeat = aHeat;

    float t = uTime;
    // Flicker organico: frequencias desencontradas por instancia
    float flick = 1.0
      + 0.085 * sin(t * 8.3 + aSeed * 21.0)
      + 0.055 * sin(t * 14.9 + aSeed * 37.0)
      + 0.03  * sin(t * 3.1 + aSeed * 5.0);
    float wide = 1.0 - 0.05 * sin(t * 10.7 + aSeed * 17.0);
    // Vento leve inclina a chama inteira (mais no topo)
    float lean = sin(t * 1.15 + aSeed * 6.2831) * 0.045 + sin(t * 3.4 + aSeed * 12.0) * 0.018;
    float puff = 1.0 + 0.03 * sin(t * 5.2 + aSeed * 9.0);

    vec4 mv = modelViewMatrix * vec4(aBase, 1.0);
    mv.x += position.x * aSize.x * wide * puff + position.y * aSize.y * lean;
    mv.y += position.y * aSize.y * flick;
    gl_Position = projectionMatrix * mv;
  }
`;

const FLAME_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;

  varying vec2 vUv;
  varying float vSeed;
  varying float vHeat;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.06 + vec2(17.3, 9.1);
      a *= 0.52;
    }
    return v;
  }

  void main() {
    float t = uTime;
    float seed = vSeed * 19.37;
    float y = clamp(vUv.y, 0.0, 1.0);
    float x = vUv.x - 0.5;

    // Turbulencia ascendente que dobra a lingua de fogo
    float n1 = fbm(vec2(x * 2.8 + seed, y * 2.2 - t * 1.75 + seed * 0.3));
    float n2 = fbm(vec2(x * 5.4 - seed * 0.7, y * 5.4 - t * 2.7 + seed));
    float n3 = vnoise(vec2(x * 8.0 + seed, y * 9.0 - t * 4.2));
    float warp = (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.2;

    // Perfil de gota: base arredondada, ventre e ponta afilada
    float taper = pow(max(1.0 - y, 0.0), 0.78);
    float belly = 0.68 + 0.32 * smoothstep(0.0, 0.24, y);
    float width = 0.33 * taper * belly;
    float nx = (x + warp * y * 1.35) / max(width, 0.001);

    // Corpo + erosao irregular na ponta (linguas soltas)
    float body = 1.0 - smoothstep(0.34, 1.0, abs(nx));
    float erosion = smoothstep(0.48, 0.98, y) * (0.3 + 0.7 * n2);
    float holes = smoothstep(0.62, 0.95, y) * smoothstep(0.72, 0.35, n3) * 0.25;
    body = clamp(body - erosion * 0.9 - holes, 0.0, 1.0);
    body *= smoothstep(0.0, 0.05, y);

    if (body <= 0.002) discard;

    // Cor: nucleo quente, corpo ambar, borda rubra e base azulada
    float core = smoothstep(0.45, 0.98, body) * (1.0 - smoothstep(0.32, 0.82, y));
    float hotMid = smoothstep(0.15, 0.75, body) * (1.0 - smoothstep(0.55, 0.95, y));
    float baseBlue = (1.0 - smoothstep(0.02, 0.22, y)) * smoothstep(0.12, 0.72, body);

    vec3 cSoot = vec3(0.35, 0.04, 0.01);
    vec3 cOuter = vec3(0.92, 0.14, 0.02);
    vec3 cMid = vec3(1.00, 0.45, 0.06);
    vec3 cCore = vec3(1.00, 0.86, 0.52);
    vec3 cBlue = vec3(0.10, 0.28, 1.0);

    vec3 col = mix(cSoot, cOuter, smoothstep(0.0, 0.35, body));
    col = mix(col, cMid, hotMid);
    col = mix(col, cCore, core * 0.85);
    col = mix(col, cBlue, baseBlue * 0.55);

    float lick = 0.8 + 0.38 * vnoise(vec2(seed * 3.1, y * 5.0 - t * 2.8));
    float flicker = 0.92 + 0.08 * sin(t * 18.0 + seed * 10.0);

    float intensity = (0.18 + body * 0.58) * lick * flicker * uIntensity * vHeat;
    float alpha = pow(body, 1.05) * (0.9 - baseBlue * 0.2);

    gl_FragColor = vec4(col * intensity, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createFlameField(instances: FlameInstance[]): FlameField {
  const count = instances.length;
  const quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);

  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  geo.instanceCount = count;

  const base = new Float32Array(count * 3);
  const size = new Float32Array(count * 2);
  const seed = new Float32Array(count);
  const heat = new Float32Array(count);

  instances.forEach((flame, i) => {
    base[i * 3] = flame.x;
    base[i * 3 + 1] = flame.y;
    base[i * 3 + 2] = flame.z;
    size[i * 2] = flame.width;
    size[i * 2 + 1] = flame.height;
    seed[i] = flame.seed;
    heat[i] = flame.heat;
  });

  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  geo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heat, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
    },
    vertexShader: FLAME_VERTEX,
    fragmentShader: FLAME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  return {
    mesh,
    setTime: (time) => {
      mat.uniforms.uTime.value = time;
    },
  };
}

/* --------------------------------------------------------------------------
   Brasas / fagulhas (Points em GPU, ciclo de vida calculado no vertex shader)
   -------------------------------------------------------------------------- */

export interface EmberFieldOptions {
  count: number;
  candleTops: { x: number; y: number; z: number }[];
  rng: () => number;
}

export interface EmberField {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  setTime: (time: number) => void;
  setScale: (scale: number) => void;
}

const EMBER_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScale;

  attribute vec4 aMotion; // velocidade do ciclo, subida maxima, orbita, giro da orbita
  attribute vec4 aMisc;   // fase, tamanho, tom (0 quente -> 1 rubro), cintilacao

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float life = fract(aMisc.x + uTime * aMotion.x);
    // Subida com desaceleracao (arrasto) + leve flutuacao
    float rise = aMotion.y * (1.0 - pow(1.0 - life, 2.2));
    float swirl = aMisc.x * 6.2831 + life * 4.5 + uTime * aMotion.w;
    float spread = 0.18 + life * 1.05;
    float turbulence = sin(uTime * 1.6 + aMisc.x * 33.0) * 0.04 * life;

    vec3 p = position;
    p.x += cos(swirl) * aMotion.z * spread + sin(position.y * 2.3 + aMisc.x * 21.0 + uTime * 0.9) * 0.22 * life;
    p.z += sin(swirl) * aMotion.z * spread + cos(position.y * 1.9 + aMisc.x * 17.0 + uTime * 0.75) * 0.18 * life;
    p.y += rise + turbulence;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float fadeIn = smoothstep(0.0, 0.08, life);
    float fadeOut = 1.0 - smoothstep(0.45, 1.0, life);
    float twinkle = 0.55 + 0.45 * sin(uTime * aMisc.w + aMisc.x * 57.0);

    float shrink = mix(1.0, 0.28, life);
    gl_PointSize = clamp(aMisc.y * shrink * uScale / max(-mv.z, 0.1), 1.0, 96.0);

    vec3 hot = vec3(1.0, 0.86, 0.52);
    vec3 warm = vec3(1.0, 0.42, 0.1);
    vec3 deep = vec3(0.72, 0.1, 0.03);
    vec3 col = mix(hot, warm, smoothstep(0.0, 0.55, aMisc.z));
    col = mix(col, deep, smoothstep(0.5, 1.0, aMisc.z));
    col *= mix(1.7, 0.55, life); // esfria enquanto sobe

    vColor = col;
    vAlpha = fadeIn * fadeOut * twinkle;
  }
`;

const EMBER_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * d * 10.0);
    float halo = pow(max(0.0, 1.0 - d), 2.4) * 0.55;

    vec3 rgb = vColor * (core * 1.6 + halo * 0.7);
    float alpha = clamp((core * 1.25 + halo) * vAlpha, 0.0, 1.0);
    gl_FragColor = vec4(rgb, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEmberField({ count, candleTops, rng }: EmberFieldOptions): EmberField {
  const positions = new Float32Array(count * 3);
  const motion = new Float32Array(count * 4);
  const misc = new Float32Array(count * 4);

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

  // 1) Fagulhas que nascem do braseiro central (a maioria)
  const brazierCount = Math.round(count * 0.54);
  for (let i = 0; i < brazierCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.03 + rng() * 0.3;
    write(
      Math.cos(a) * r,
      0.15 + rng() * 0.35,
      Math.sin(a) * r + 0.04,
      0.16 + rng() * 0.22,
      2.1 + rng() * 3.2,
      0.04 + rng() * 0.26,
      (rng() - 0.5) * 1.5,
      rng(),
      0.05 + rng() * 0.075,
      rng() * 0.85,
      4 + rng() * 9
    );
  }

  // 2) Fagulhas soltas das brasas ao redor do ponto riscado
  const ringCount = Math.round(count * 0.24);
  for (let i = 0; i < ringCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 1.05 + rng() * 1.25;
    write(
      Math.cos(a) * r,
      0.06 + rng() * 0.12,
      Math.sin(a) * r,
      0.11 + rng() * 0.16,
      0.8 + rng() * 2.0,
      0.05 + rng() * 0.14,
      (rng() - 0.5) * 0.9,
      rng(),
      0.035 + rng() * 0.042,
      0.25 + rng() * 0.75,
      3 + rng() * 7
    );
  }

  // 3) Poeira incandescente pairando devagar sobre o altar
  const moteCount = Math.round(count * 0.14);
  for (let i = 0; i < moteCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.35 + rng() * 2.2;
    write(
      Math.cos(a) * r,
      0.25 + rng() * 1.3,
      Math.sin(a) * r,
      0.06 + rng() * 0.09,
      0.45 + rng() * 1.2,
      0.12 + rng() * 0.3,
      (rng() - 0.5) * 1.1,
      rng(),
      0.024 + rng() * 0.024,
      0.45 + rng() * 0.55,
      2 + rng() * 5
    );
  }

  // 4) Faíscas que pipocam das pontas dos pavios
  const sparkCandles = candleTops.slice(0, Math.max(0, count - index));
  for (const top of sparkCandles) {
    write(
      top.x,
      top.y,
      top.z,
      0.15 + rng() * 0.1,
      0.45 + rng() * 0.8,
      0.02 + rng() * 0.04,
      (rng() - 0.5) * 1.2,
      rng(),
      0.018 + rng() * 0.014,
      rng() * 0.3,
      5 + rng() * 8
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aMotion', new THREE.BufferAttribute(motion, 4));
  geo.setAttribute('aMisc', new THREE.BufferAttribute(misc, 4));
  geo.setDrawRange(0, index);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 500 },
    },
    vertexShader: EMBER_VERTEX,
    fragmentShader: EMBER_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;

  return {
    points,
    setTime: (time) => {
      mat.uniforms.uTime.value = time;
    },
    setScale: (scale) => {
      mat.uniforms.uScale.value = scale;
    },
  };
}

/* --------------------------------------------------------------------------
   Sigilo de fogo no chão: preserva a arte original (ouro/rubro) e a mantém viva
   com um fluxo de brasa em shader; os núcleos brilham em HDR para o bloom.
   -------------------------------------------------------------------------- */

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(17.3, 9.1);
      a *= 0.5;
    }
    return v;
  }
`;

const SIGIL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SIGIL_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uIntensity;
  uniform vec4 uCalm;        // centro.xy e raios.xy da zona de descanso do texto
  uniform float uCalmStrength;
  varying vec2 vUv;
  ${NOISE_GLSL}

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float mask = tex.a;
    if (mask <= 0.003) discard;

    vec3 base = tex.rgb;
    float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));

    // Brasa viva percorrendo o sigilo devagar, com cintilação fina por cima
    float flow = fbm(vUv * 4.2 + vec2(0.0, -uTime * 0.13));
    float detail = fbm(vUv * 12.0 + vec2(sin(uTime * 0.21) * 0.4, -uTime * 0.32));
    float ember = smoothstep(0.2, 0.82, flow * 0.62 + detail * 0.55);
    float breathe = 0.9 + 0.1 * sin(uTime * 1.4 + (vUv.x - vUv.y) * 2.4);

    // Mantém o desenho original e empurra os núcleos dourados para além de 1.0
    vec3 col = base * mix(0.82, 1.3, ember) * breathe * uIntensity;
    col += base * smoothstep(0.55, 0.95, lum) * (0.22 + 0.4 * ember) * uIntensity;

    // Acalma suavemente a faixa atrás da legenda para o texto respirar
    vec2 calmUv = (vUv - uCalm.xy) / uCalm.zw;
    float calm = 1.0 - smoothstep(0.3, 1.0, length(calmUv)) * uCalmStrength;
    col *= calm;

    float alpha = mask * mix(0.74, 1.0, ember);
    gl_FragColor = vec4(col, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSigilMaterial(
  map: THREE.Texture,
  intensity: number,
  calm: [number, number, number, number] = [0.5, 0.2, 0.36, 0.11],
  calmStrength = 0.42
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uCalm: { value: new THREE.Vector4(...calm) },
      uCalmStrength: { value: calmStrength },
    },
    vertexShader: SIGIL_VERTEX,
    fragmentShader: SIGIL_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export interface FireColors {
  hot: THREE.Color;
  deep: THREE.Color;
}

const GROUND_GLOW_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uHot;
  uniform vec3 uDeep;
  uniform float uIntensity;
  varying vec2 vUv;
  ${NOISE_GLSL}

  void main() {
    vec2 p = vUv - 0.5;
    float d = length(p) * 2.0;
    float falloff = pow(max(1.0 - d, 0.0), 2.2);
    if (falloff <= 0.001) discard;

    float n = fbm(vUv * 5.0 + vec2(0.0, uTime * 0.12));
    float n2 = fbm(vUv * 11.0 - vec2(uTime * 0.08, uTime * 0.03));
    float tongues = fbm(vUv * 7.5 + vec2(sin(uTime * 0.4) * 0.2, -uTime * 0.18));
    float mottled = 0.6 + 0.4 * n * (0.65 + 0.35 * n2);
    float flick = 0.84 + 0.16 * sin(uTime * 3.1 + n * 6.0) + 0.06 * sin(uTime * 7.3 + tongues * 4.0);

    vec3 col = mix(uDeep, uHot, clamp(falloff * (0.5 + 0.5 * n) + tongues * 0.12, 0.0, 1.0));
    float alpha = falloff * mottled * flick * uIntensity;
    gl_FragColor = vec4(col * (0.6 + falloff * 0.95), alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createGroundGlowMaterial(
  colors: FireColors,
  intensity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHot: { value: colors.hot },
      uDeep: { value: colors.deep },
      uIntensity: { value: intensity },
    },
    vertexShader: SIGIL_VERTEX,
    fragmentShader: GROUND_GLOW_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/* --------------------------------------------------------------------------
   Halos aditivos (sprites)
   -------------------------------------------------------------------------- */

export function createHaloSprite(
  texture: THREE.Texture,
  color: number,
  opacity: number,
  scaleX: number,
  scaleY: number
): THREE.Sprite {
  const material = new THREE.SpriteMaterial({
    map: texture,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleX, scaleY, 1);
  return sprite;
}
