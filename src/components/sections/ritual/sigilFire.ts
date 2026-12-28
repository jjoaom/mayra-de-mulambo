import * as THREE from 'three';

/* ==========================================================================
   Fogo procedural em chão via máscara emissiva (GLSL ShaderMaterial)

   A textura PNG (logo-emissive.png) é tratada exclusivamente como máscara
   espacial e mapa de intensidade (preto/transparente = sem fogo, cinza =
   intermediário, branco = máximo). Toda a aparência das chamas, turbulência,
   domain warping e gradiente de brasa/lava é gerada em tempo real na GPU.
   ========================================================================== */

export interface SigilFireOptions {
  /** Textura em escala de cinza (com ou sem alfa) usada como máscara espacial. */
  mask: THREE.Texture;
  /** Multiplicador geral de emissão HDR (valores > 1 acionam o bloom). */
  intensity?: number;
  /** Velocidade da animação das chamas. */
  speed?: number;
  /** Escala base do ruído procedural. */
  noiseScale?: number;
  /** Intensidade da turbulência / variação orgânica (0..1.5). */
  turbulence?: number;
  /** Força da distorção de UV (domain warping) dentro da máscara. */
  distortionStrength?: number;
  /** Suavização das bordas da máscara (0.01..0.35). */
  edgeSoftness?: number;
  /** Paleta de fogo / lava em cores lineares. */
  colors?: {
    deep?: THREE.ColorRepresentation;
    mid?: THREE.ColorRepresentation;
    hot?: THREE.ColorRepresentation;
    core?: THREE.ColorRepresentation;
  };
  /** Área elíptica de atenuação suave atrás do texto (cx, cy, rx, ry). */
  calmZone?: [number, number, number, number];
  /** Força da atenuação na área de texto (0..1). */
  calmStrength?: number;
}

export interface SigilFireMaterialHandle {
  material: THREE.ShaderMaterial;
  setTime: (time: number) => void;
  setIntensity: (intensity: number) => void;
  setSpeed: (speed: number) => void;
  setNoiseScale: (scale: number) => void;
  setTurbulence: (turbulence: number) => void;
  setDistortionStrength: (strength: number) => void;
  setEdgeSoftness: (softness: number) => void;
  dispose: () => void;
}

const SIGIL_FIRE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SIGIL_FIRE_FRAGMENT = /* glsl */ `
  uniform sampler2D uMask;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSpeed;
  uniform float uNoiseScale;
  uniform float uTurbulence;
  uniform float uDistortion;
  uniform float uEdgeSoftness;

  uniform vec3 uColorDeep;
  uniform vec3 uColorMid;
  uniform vec3 uColorHot;
  uniform vec3 uColorCore;

  uniform vec4 uCalm;
  uniform float uCalmStrength;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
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

  const mat2 OCTAVE_ROT = mat2(0.80, -0.60, 0.60, 0.80);

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.55;
    float freq = 1.0;
    for (int i = 0; i < 5; i++) {
      value += amp * vnoise(p * freq);
      p = OCTAVE_ROT * p + vec2(13.7, 7.3);
      freq *= 2.05;
      amp *= 0.52;
    }
    return value;
  }

  float ridged(vec2 p) {
    float value = 0.0;
    float amp = 0.6;
    float prev = 1.0;
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
      n = n * n;
      n *= prev;
      prev = n;
      value += amp * n;
      p = OCTAVE_ROT * p * 2.15 + vec2(9.2, 4.7);
      amp *= 0.58;
    }
    return value;
  }

  float sampleMask(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
    vec4 s = texture2D(uMask, uv);
    float luma = dot(s.rgb, vec3(0.299, 0.587, 0.114));
    return luma * s.a;
  }

  void main() {
    float rawMask = sampleMask(vUv);
    float outerSoft = max(0.01, uEdgeSoftness);
    float t = uTime * uSpeed;

    vec2 p = (vUv - 0.5) * uNoiseScale;
    vec2 rise = vec2(0.0, -t * 1.35);
    vec2 driftSlow = vec2(sin(t * 0.31 + p.y * 0.25) * 0.45, -t * 0.65);
    vec2 driftFast = vec2(cos(t * 0.52) * 0.35, -t * 1.75);

    vec2 q = vec2(
      fbm(p + driftSlow + vec2(0.0, 2.3)),
      fbm(p + driftSlow + vec2(5.2, 1.3))
    );
    vec2 r = vec2(
      fbm(p * 1.35 + uTurbulence * 2.4 * q + driftFast + vec2(1.7, 9.2)),
      fbm(p * 1.35 + uTurbulence * 2.4 * q + driftFast + vec2(8.3, 2.8))
    );

    vec2 warpOffset = (r - 0.5) * uDistortion;
    warpOffset.y -= 0.45 * uDistortion * (0.35 + 0.65 * q.y);
    float warpedMask = sampleMask(vUv + warpOffset);

    float containment = smoothstep(0.02, 0.02 + outerSoft, rawMask);
    float edgeMask = smoothstep(0.025, 0.03 + outerSoft * 1.5, max(rawMask * 0.84, warpedMask));
    float spatialMask = edgeMask * mix(containment, 1.0, 0.38 * step(0.015, rawMask));
    if (spatialMask <= 0.004) discard;

    float baseBody = fbm(p * 1.15 + r * 1.7 * uTurbulence + rise * 0.7);
    float tongues = ridged(p * 1.85 + q * 1.4 - vec2(sin(t * 0.6) * 0.5, t * 2.1));
    float hotStreaks = ridged(p * 3.4 + r * 2.6 + vec2(0.0, -t * 2.9));
    float micro = vnoise(p * 10.0 + vec2(t * 0.7, -t * 3.6));

    float flicker = 0.84
      + 0.12 * sin(t * 5.2 + r.x * 8.0)
      + 0.08 * sin(t * 9.7 + q.y * 13.0 + vUv.x * 6.0)
      + 0.05 * sin(t * 17.0 + micro * 12.0);

    float maskWeight = mix(rawMask, warpedMask, 0.55);
    float flameShape = baseBody * 0.45 + tongues * 0.42 + hotStreaks * 0.18 + micro * 0.06;
    float fuel = smoothstep(0.08, 0.85, maskWeight);
    float heat = clamp((0.22 + 1.25 * flameShape) * fuel * flicker, 0.0, 1.7);

    vec3 ember = vec3(0.18, 0.02, 0.01);
    vec3 col = ember * (0.35 + 0.65 * maskWeight);
    col = mix(col, uColorDeep, smoothstep(0.05, 0.28, heat));
    col = mix(col, uColorMid,  smoothstep(0.22, 0.58, heat));
    col = mix(col, uColorHot,  smoothstep(0.52, 0.92, heat));
    col = mix(col, uColorCore, smoothstep(0.88, 1.45, heat));

    float blueCore = smoothstep(0.72, 1.0, hotStreaks) * smoothstep(0.35, 0.9, heat) * fuel;
    col = mix(col, vec3(0.75, 0.86, 1.0), blueCore * 0.10);

    float edgeDarken = smoothstep(0.45, 0.0, spatialMask) * 0.35;
    col *= (1.0 - edgeDarken);

    float sparks = smoothstep(0.80, 0.98, hotStreaks * 0.75 + micro * 0.35) * fuel;
    col += uColorCore * sparks * 0.55;

    float emission = uIntensity * (0.72 + 0.72 * heat);
    col *= emission * spatialMask;

    vec2 calmUv = (vUv - uCalm.xy) / uCalm.zw;
    float calm = 1.0 - smoothstep(0.28, 1.0, length(calmUv)) * uCalmStrength;
    col *= calm;

    float alpha = clamp(spatialMask * smoothstep(0.03, 0.38, heat) * calm, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSigilFireMaterial({
  mask,
  intensity = 1.15,
  speed = 0.85,
  noiseScale = 8.5,
  turbulence = 0.95,
  distortionStrength = 0.0085,
  edgeSoftness = 0.14,
  colors,
  calmZone = [0.5, 0.2, 0.36, 0.11],
  calmStrength = 0.42,
}: SigilFireOptions): SigilFireMaterialHandle {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMask: { value: mask },
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uSpeed: { value: speed },
      uNoiseScale: { value: noiseScale },
      uTurbulence: { value: turbulence },
      uDistortion: { value: distortionStrength },
      uEdgeSoftness: { value: edgeSoftness },
      uColorDeep: { value: new THREE.Color(colors?.deep ?? 0x7a0905) },
      uColorMid: { value: new THREE.Color(colors?.mid ?? 0xff4a06) },
      uColorHot: { value: new THREE.Color(colors?.hot ?? 0xffbe24) },
      uColorCore: { value: new THREE.Color(colors?.core ?? 0xfff2c6) },
      uCalm: { value: new THREE.Vector4(...calmZone) },
      uCalmStrength: { value: calmStrength },
    },
    vertexShader: SIGIL_FIRE_VERTEX,
    fragmentShader: SIGIL_FIRE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });

  return {
    material,
    setTime: (time) => {
      material.uniforms.uTime.value = time;
    },
    setIntensity: (val) => {
      material.uniforms.uIntensity.value = val;
    },
    setSpeed: (val) => {
      material.uniforms.uSpeed.value = val;
    },
    setNoiseScale: (val) => {
      material.uniforms.uNoiseScale.value = val;
    },
    setTurbulence: (val) => {
      material.uniforms.uTurbulence.value = val;
    },
    setDistortionStrength: (val) => {
      material.uniforms.uDistortion.value = val;
    },
    setEdgeSoftness: (val) => {
      material.uniforms.uEdgeSoftness.value = val;
    },
    dispose: () => {
      material.dispose();
    },
  };
}

/* --------------------------------------------------------------------------
   Volume 3D de fogo (raymarching leve em box) — inspirado em volume fire.
   Cobre TODO o campo emissivo da máscara, mas com volume real e turbulência.
   -------------------------------------------------------------------------- */

export interface SigilFireVolumeOptions {
  mask: THREE.Texture;
  /** Tamanho do plano do sigilo no mundo (largura, profundidade). */
  size: { x: number; z: number };
  /** Quantidade de passos de raymarch (mais = melhor, mais caro). */
  steps?: number;
  intensity?: number;
  speed?: number;
  /** Altura máxima da parede de fogo. */
  maxHeight?: number;
  calmZone?: [number, number, number, number];
  calmStrength?: number;
}

export interface SigilFireVolumeHandle {
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  setTime: (time: number) => void;
  dispose: () => void;
}

const VOLUME_VERTEX = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec2 vUvXZ;

  void main() {
    vLocalPos = position;
    // UV no plano XZ para amostrar a máscara (0..1)
    vUvXZ = vec2(position.x + 0.5, 0.5 - position.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUME_FRAGMENT = /* glsl */ `
  uniform sampler2D uMask;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  uniform float uMaxHeight;
  uniform int uSteps;
  uniform vec4 uCalm;
  uniform float uCalmStrength;
  uniform mat4 uInvModelMatrix;

  varying vec3 vLocalPos;
  varying vec2 vUvXZ;

  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash(i + vec3(0.0,0.0,0.0));
    float n100 = hash(i + vec3(1.0,0.0,0.0));
    float n010 = hash(i + vec3(0.0,1.0,0.0));
    float n110 = hash(i + vec3(1.0,1.0,0.0));
    float n001 = hash(i + vec3(0.0,0.0,1.0));
    float n101 = hash(i + vec3(1.0,0.0,1.0));
    float n011 = hash(i + vec3(0.0,1.0,1.0));
    float n111 = hash(i + vec3(1.0,1.0,1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }
  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.05 + vec3(2.3, 5.1, 1.7);
      a *= 0.55;
    }
    return v;
  }

  float sampleMask(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
    vec4 s = texture2D(uMask, uv);
    return dot(s.rgb, vec3(0.299, 0.587, 0.114)) * s.a;
  }

  vec2 rayBox(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax) {
    vec3 inv = 1.0 / rd;
    vec3 t0 = (bmin - ro) * inv;
    vec3 t1 = (bmax - ro) * inv;
    vec3 tsmaller = min(t0, t1);
    vec3 tbigger = max(t0, t1);
    float tmin = max(max(tsmaller.x, tsmaller.y), tsmaller.z);
    float tmax = min(min(tbigger.x, tbigger.y), tbigger.z);
    return vec2(tmin, tmax);
  }

  void main() {
    // Raymarch em espaço local do box (box vai de -0.5..0.5 em x/z e 0..1 em y)
    vec3 ro = cameraPosition;
    // cameraPosition está em world; precisamos do local. Usamos inverse(modelMatrix).
    // Como ShaderMaterial não injeta inverse modelMatrix, aproximamos usando vLocalPos:
    vec3 rayDir = normalize(vLocalPos - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz);

    vec3 bmin = vec3(-0.5, 0.0, -0.5);
    vec3 bmax = vec3(0.5, 1.0, 0.5);
    vec2 hit = rayBox((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz, rayDir, bmin, bmax);
    float tmin = max(hit.x, 0.0);
    float tmax = hit.y;
    if (tmax < tmin) discard;

    float t = uTime * uSpeed;
    int steps = clamp(uSteps, 8, 48);
    float stepSize = (tmax - tmin) / float(steps);
    // jitter para reduzir banding
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + t * 10.0) * 43758.5453);
    vec3 pos = roLocal + rayDir * (tmin + stepSize * jitter);

    vec3 accum = vec3(0.0);
    float alpha = 0.0;

    for (int i = 0; i < 48; i++) {
      if (i >= steps) break;
      if (alpha > 0.95) break;

      vec3 p = pos;
      // Normaliza para UV da máscara (X/Z)
      vec2 uv = vec2(p.x + 0.5, 0.5 - p.z);
      float mask = sampleMask(uv);

      float h = clamp(p.y, 0.0, 1.0); // 0 base, 1 topo
      if (mask > 0.02) {
        // calm zone
        vec2 calmUv = (uv - uCalm.xy) / uCalm.zw;
        float calm = 1.0 - smoothstep(0.28, 1.0, length(calmUv)) * uCalmStrength;
        mask *= calm;

        // Campo 3D animado (fogo sobe)
        vec3 q = vec3(uv * 6.0, h * 2.2);
        q.y -= t * 1.8;
        q.x += sin(t * 0.7 + h * 2.0) * 0.12;
        q.z += cos(t * 0.5 + h * 1.5) * 0.08;

        float n = fbm3(q);
        float n2 = fbm3(q * 1.8 + vec3(0.0, -t * 1.2, n * 0.8));
        float tongues = fbm3(q * 2.4 + vec3(n * 1.2, -t * 2.0, 0.0));
        float shape = n * 0.45 + n2 * 0.35 + tongues * 0.2;

        // Base cheia sobre todo campo emissivo, topo rasgado
        float baseFill = smoothstep(0.03, 0.2, mask);
        float taper = 1.0 - smoothstep(0.08, 0.95, h);
        float breakup = smoothstep(0.2, 0.95, h) * (0.25 + 0.85 * tongues);
        float density = baseFill * (0.35 + 0.95 * shape) * mix(1.0, taper, 0.9);
        density -= breakup * 0.42;
        density = clamp(density * (0.7 + 0.5 * mask), 0.0, 1.0);

        if (density > 0.01) {
          float heat = clamp(density * (1.2 - h * 0.55) + (1.0 - h) * 0.28 * mask, 0.0, 1.5);
          vec3 soot = vec3(0.10, 0.02, 0.01);
          vec3 red = vec3(0.65, 0.07, 0.02);
          vec3 orange = vec3(1.0, 0.34, 0.04);
          vec3 yellow = vec3(1.0, 0.75, 0.18);
          vec3 white = vec3(1.0, 0.96, 0.86);
          vec3 col = mix(soot, red, smoothstep(0.02, 0.22, heat));
          col = mix(col, orange, smoothstep(0.18, 0.5, heat));
          col = mix(col, yellow, smoothstep(0.45, 0.82, heat));
          col = mix(col, white, smoothstep(0.82, 1.35, heat) * (1.0 - h * 0.45));

          float a = density * 0.22 * (0.75 + 0.25 * (1.0 - h));
          col *= uIntensity * (0.45 + 1.2 * heat);
          // front-to-back compositing
          accum += (1.0 - alpha) * a * col;
          alpha += (1.0 - alpha) * a;
        }
      }

      pos += rayDir * stepSize;
    }

    if (alpha <= 0.01) discard;
    gl_FragColor = vec4(accum, clamp(alpha, 0.0, 0.9));

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSigilFireVolume({
  mask,
  size,
  steps = 28,
  intensity = 1.2,
  speed = 1.0,
  maxHeight = 0.55,
  calmZone = [0.5, 0.2, 0.36, 0.11],
  calmStrength = 0.42,
}: SigilFireVolumeOptions): SigilFireVolumeHandle {
  // Box local: x/z em -0.5..0.5, y em 0..1 (escalamos para o tamanho real)
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0); // base em y=0, topo em y=1

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMask: { value: mask },
      uTime: { value: 0 },
      uSpeed: { value: speed },
      uIntensity: { value: intensity },
      uMaxHeight: { value: maxHeight },
      uSteps: { value: steps },
      uCalm: { value: new THREE.Vector4(...calmZone) },
      uCalmStrength: { value: calmStrength },
      uInvModelMatrix: { value: new THREE.Matrix4() },
    },
    vertexShader: VOLUME_VERTEX,
    fragmentShader: VOLUME_FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.scale.set(size.x, maxHeight, size.z);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.updateMatrixWorld(true);
  material.uniforms.uInvModelMatrix.value.copy(mesh.matrixWorld).invert();

  return {
    mesh,
    setTime: (time) => {
      material.uniforms.uTime.value = time;
      material.uniforms.uInvModelMatrix.value.copy(mesh.matrixWorld).invert();
    },
    dispose: () => {
      geo.dispose();
      material.dispose();
    },
  };
}
