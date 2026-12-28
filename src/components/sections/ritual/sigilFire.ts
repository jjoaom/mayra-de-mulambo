import * as THREE from "three";

/* ==========================================================================

   SIGIL FIRE — Procedural surface fire + volumetric fire



   A máscara PNG controla a distribuição espacial do fogo:

   - Preto/transparente: sem fogo.

   - Cinza: emissão intermediária.

   - Branco: emissão máxima.



   A aparência é gerada proceduralmente na GPU.

   ========================================================================== */

export interface SigilFireOptions {
  mask: THREE.Texture;

  intensity?: number;

  speed?: number;

  noiseScale?: number;

  turbulence?: number;

  distortionStrength?: number;

  edgeSoftness?: number;

  colors?: {
    deep?: THREE.ColorRepresentation;

    mid?: THREE.ColorRepresentation;

    hot?: THREE.ColorRepresentation;

    core?: THREE.ColorRepresentation;
  };

  calmZone?: [number, number, number, number];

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



    return mix(

      mix(a, b, u.x),

      mix(c, d, u.x),

      u.y

    );

  }



  const mat2 OCTAVE_ROT = mat2(

    0.80, -0.60,

    0.60,  0.80

  );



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

    if (

      uv.x < 0.0 || uv.x > 1.0 ||

      uv.y < 0.0 || uv.y > 1.0

    ) {

      return 0.0;

    }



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



    vec2 driftSlow = vec2(

      sin(t * 0.31 + p.y * 0.25) * 0.45,

      -t * 0.65

    );



    vec2 driftFast = vec2(

      cos(t * 0.52) * 0.35,

      -t * 1.75

    );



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



    float containment = smoothstep(

      0.02,

      0.02 + outerSoft,

      rawMask

    );



    float edgeMask = smoothstep(

      0.025,

      0.03 + outerSoft * 1.5,

      max(rawMask * 0.84, warpedMask)

    );



    float spatialMask = edgeMask * mix(

      containment,

      1.0,

      0.38 * step(0.015, rawMask)

    );



    if (spatialMask <= 0.004) discard;



    float baseBody = fbm(

      p * 1.15 + r * 1.7 * uTurbulence + rise * 0.7

    );



    float tongues = ridged(

      p * 1.85 + q * 1.4 -

      vec2(sin(t * 0.6) * 0.5, t * 2.1)

    );



    float hotStreaks = ridged(

      p * 3.4 + r * 2.6 + vec2(0.0, -t * 2.9)

    );



    float micro = vnoise(

      p * 10.0 + vec2(t * 0.7, -t * 3.6)

    );



    float flicker = 0.84

      + 0.12 * sin(t * 5.2 + r.x * 8.0)

      + 0.08 * sin(t * 9.7 + q.y * 13.0 + vUv.x * 6.0)

      + 0.05 * sin(t * 17.0 + micro * 12.0);



    float maskWeight = mix(rawMask, warpedMask, 0.55);



    float flameShape =

      baseBody * 0.45 +

      tongues * 0.42 +

      hotStreaks * 0.18 +

      micro * 0.06;



    float fuel = smoothstep(0.08, 0.85, maskWeight);



    float heat = clamp(

      (0.22 + 1.25 * flameShape) * fuel * flicker,

      0.0,

      1.7

    );



    vec3 ember = vec3(0.18, 0.02, 0.01);

    vec3 col = ember * (0.35 + 0.65 * maskWeight);



    col = mix(col, uColorDeep, smoothstep(0.05, 0.28, heat));

    col = mix(col, uColorMid, smoothstep(0.22, 0.58, heat));

    col = mix(col, uColorHot, smoothstep(0.52, 0.92, heat));

    col = mix(col, uColorCore, smoothstep(0.88, 1.45, heat));



    float blueCore =

      smoothstep(0.72, 1.0, hotStreaks) *

      smoothstep(0.35, 0.9, heat) *

      fuel;



    col = mix(

      col,

      vec3(0.75, 0.86, 1.0),

      blueCore * 0.10

    );



    // Evita smoothstep com limites invertidos.

    float edgeDarken =

      (1.0 - smoothstep(0.0, 0.45, spatialMask)) * 0.35;



    col *= 1.0 - edgeDarken;



    float sparks =

      smoothstep(0.80, 0.98, hotStreaks * 0.75 + micro * 0.35) *

      fuel;



    col += uColorCore * sparks * 0.55;



    float emission = uIntensity * (0.72 + 0.72 * heat);

    col *= emission * spatialMask;



    vec2 calmUv = (vUv - uCalm.xy) / uCalm.zw;



    float calm = 1.0 -

      smoothstep(0.28, 1.0, length(calmUv)) *

      uCalmStrength;



    col *= calm;



    float alpha = clamp(

      spatialMask * smoothstep(0.03, 0.38, heat) * calm,

      0.0,

      1.0

    );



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

      uColorDeep: {
        value: new THREE.Color(colors?.deep ?? 0x7a0905),
      },

      uColorMid: {
        value: new THREE.Color(colors?.mid ?? 0xff4a06),
      },

      uColorHot: {
        value: new THREE.Color(colors?.hot ?? 0xffbe24),
      },

      uColorCore: {
        value: new THREE.Color(colors?.core ?? 0xfff2c6),
      },

      uCalm: {
        value: new THREE.Vector4(...calmZone),
      },

      uCalmStrength: {
        value: calmStrength,
      },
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

    setIntensity: (value) => {
      material.uniforms.uIntensity.value = value;
    },

    setSpeed: (value) => {
      material.uniforms.uSpeed.value = value;
    },

    setNoiseScale: (value) => {
      material.uniforms.uNoiseScale.value = value;
    },

    setTurbulence: (value) => {
      material.uniforms.uTurbulence.value = value;
    },

    setDistortionStrength: (value) => {
      material.uniforms.uDistortion.value = value;
    },

    setEdgeSoftness: (value) => {
      material.uniforms.uEdgeSoftness.value = value;
    },

    dispose: () => {
      material.dispose();
    },
  };
}

/* ==========================================================================

   VOLUMETRIC FIRE — Raymarching dentro de um volume 3D



   O volume utiliza a mesma máscara do fogo superficial. A geometria é uma

   caixa que delimita a região onde o raymarching pode ocorrer.



   A transformação inversa é atualizada antes de cada renderização, permitindo

   que o objeto seja movido, rotacionado ou escalado na cena.

   ========================================================================== */

export interface SigilFireVolumeOptions {
  mask: THREE.Texture;

  size: {
    x: number;

    z: number;
  };

  steps?: number;

  intensity?: number;

  speed?: number;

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



  void main() {

    vLocalPos = position;



    gl_Position =

      projectionMatrix *

      modelViewMatrix *

      vec4(position, 1.0);

  }

`;

const VOLUME_FRAGMENT = /* glsl */ `

  uniform sampler2D uMask;



  uniform float uTime;

  uniform float uSpeed;

  uniform float uIntensity;

  uniform int uSteps;



  uniform vec4 uCalm;

  uniform float uCalmStrength;



  // World space -> local space da caixa.

  uniform mat4 uInvModelMatrix;



  varying vec3 vLocalPos;



  float hash(vec3 p) {

    p = fract(p * vec3(0.1031, 0.1030, 0.0973));

    p += dot(p, p.yxz + 33.33);



    return fract((p.x + p.y) * p.z);

  }



  float noise3(vec3 p) {

    vec3 i = floor(p);

    vec3 f = fract(p);



    f = f * f * (3.0 - 2.0 * f);



    float n000 = hash(i + vec3(0.0, 0.0, 0.0));

    float n100 = hash(i + vec3(1.0, 0.0, 0.0));

    float n010 = hash(i + vec3(0.0, 1.0, 0.0));

    float n110 = hash(i + vec3(1.0, 1.0, 0.0));



    float n001 = hash(i + vec3(0.0, 0.0, 1.0));

    float n101 = hash(i + vec3(1.0, 0.0, 1.0));

    float n011 = hash(i + vec3(0.0, 1.0, 1.0));

    float n111 = hash(i + vec3(1.0, 1.0, 1.0));



    float nx00 = mix(n000, n100, f.x);

    float nx10 = mix(n010, n110, f.x);

    float nx01 = mix(n001, n101, f.x);

    float nx11 = mix(n011, n111, f.x);



    float nxy0 = mix(nx00, nx10, f.y);

    float nxy1 = mix(nx01, nx11, f.y);



    return mix(nxy0, nxy1, f.z);

  }



  float fbm3(vec3 p) {

    float value = 0.0;

    float amplitude = 0.55;



    for (int i = 0; i < 4; i++) {

      value += amplitude * noise3(p);



      p = p * 2.05 + vec3(2.3, 5.1, 1.7);

      amplitude *= 0.55;

    }



    return value;

  }



  float sampleMask(vec2 uv) {

    if (

      uv.x < 0.0 || uv.x > 1.0 ||

      uv.y < 0.0 || uv.y > 1.0

    ) {

      return 0.0;

    }



    vec4 sampleValue = texture2D(uMask, uv);



    float luminance = dot(

      sampleValue.rgb,

      vec3(0.299, 0.587, 0.114)

    );



    return luminance * sampleValue.a;

  }



  // Interseção de um raio com uma caixa AABB.

  vec2 rayBox(

    vec3 rayOrigin,

    vec3 rayDirection,

    vec3 boxMin,

    vec3 boxMax

  ) {

    // Evita divisões por zero mesmo quando algum componente é exatamente 0.0.

    vec3 sgn = vec3(

      rayDirection.x >= 0.0 ? 1.0 : -1.0,

      rayDirection.y >= 0.0 ? 1.0 : -1.0,

      rayDirection.z >= 0.0 ? 1.0 : -1.0

    );

    vec3 safeDirection = sgn * max(abs(rayDirection), vec3(0.00001));



    vec3 invDirection = 1.0 / safeDirection;



    vec3 t0 = (boxMin - rayOrigin) * invDirection;

    vec3 t1 = (boxMax - rayOrigin) * invDirection;



    vec3 tSmall = min(t0, t1);

    vec3 tLarge = max(t0, t1);



    float tMin = max(

      max(tSmall.x, tSmall.y),

      tSmall.z

    );



    float tMax = min(

      min(tLarge.x, tLarge.y),

      tLarge.z

    );



    return vec2(tMin, tMax);

  }



  void main() {

    // cameraPosition está em world space.

    // Convertemos para o espaço local da caixa.

    vec3 roLocal = (

      uInvModelMatrix * vec4(cameraPosition, 1.0)

    ).xyz;



    // A posição interpolada também está em espaço local.

    vec3 rayDir = normalize(vLocalPos - roLocal);



    vec3 boxMin = vec3(-0.5, 0.0, -0.5);

    vec3 boxMax = vec3( 0.5, 1.0,  0.5);



    vec2 hit = rayBox(

      roLocal,

      rayDir,

      boxMin,

      boxMax

    );



    float tMin = max(hit.x, 0.0);

    float tMax = hit.y;



    if (tMax <= tMin) discard;



    float time = uTime * uSpeed;



    int steps = clamp(uSteps, 8, 48);

    float stepSize = (tMax - tMin) / float(steps);



    // Pequena variação inicial para reduzir banding.

    float jitter = fract(

      sin(

        dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) +

        time * 10.0

      ) * 43758.5453

    );



    vec3 pos = roLocal +

      rayDir * (tMin + stepSize * jitter);



    vec3 accumulatedColor = vec3(0.0);

    float accumulatedAlpha = 0.0;



    for (int i = 0; i < 48; i++) {

      if (i >= steps) break;

      if (accumulatedAlpha > 0.95) break;



      vec3 p = pos;



      // Projeção do volume no plano XZ da máscara.

      vec2 uv = vec2(

        p.x + 0.5,

        0.5 - p.z

      );



      float maskValue = sampleMask(uv);



      if (maskValue > 0.02) {

        float height = clamp(p.y, 0.0, 1.0);



        // Região de menor intensidade para preservar a leitura do texto.

        vec2 calmUv = (uv - uCalm.xy) / uCalm.zw;



        float calm = 1.0 -

          smoothstep(0.28, 1.0, length(calmUv)) *

          uCalmStrength;



        maskValue *= calm;



        // Ruído tridimensional animado.

        vec3 q = vec3(

          uv.x * 6.0,

          uv.y * 6.0,

          height * 2.2

        );



        q.y -= time * 1.8;

        q.x += sin(time * 0.7 + height * 2.0) * 0.12;

        q.z += cos(time * 0.5 + height * 1.5) * 0.08;



        float n = fbm3(q);



        float n2 = fbm3(

          q * 1.8 + vec3(0.0, -time * 1.2, n * 0.8)

        );



        float tongues = fbm3(

          q * 2.4 + vec3(n * 1.2, -time * 2.0, 0.0)

        );



        float shape =

          n * 0.45 +

          n2 * 0.35 +

          tongues * 0.20;



        // A base permanece densa; as chamas se desfazem no topo.

        float baseFill = smoothstep(

          0.03,

          0.2,

          maskValue

        );



        float taper = 1.0 - smoothstep(

          0.08,

          0.95,

          height

        );



        float breakup =

          smoothstep(0.2, 0.95, height) *

          (0.25 + 0.85 * tongues);



        float density =

          baseFill *

          (0.35 + 0.95 * shape) *

          mix(1.0, taper, 0.9);



        density -= breakup * 0.42;



        density = clamp(

          density * (0.7 + 0.5 * maskValue),

          0.0,

          1.0

        );



        if (density > 0.01) {

          float heat = clamp(

            density * (1.2 - height * 0.55) +

            (1.0 - height) * 0.28 * maskValue,

            0.0,

            1.5

          );



          vec3 soot = vec3(0.10, 0.02, 0.01);

          vec3 red = vec3(0.65, 0.07, 0.02);

          vec3 orange = vec3(1.0, 0.34, 0.04);

          vec3 yellow = vec3(1.0, 0.75, 0.18);

          vec3 white = vec3(1.0, 0.96, 0.86);



          vec3 color = mix(

            soot,

            red,

            smoothstep(0.02, 0.22, heat)

          );



          color = mix(

            color,

            orange,

            smoothstep(0.18, 0.5, heat)

          );



          color = mix(

            color,

            yellow,

            smoothstep(0.45, 0.82, heat)

          );



          color = mix(

            color,

            white,

            smoothstep(0.82, 1.35, heat) *

            (1.0 - height * 0.45)

          );



          float sampleAlpha =

            density *

            0.22 *

            (0.75 + 0.25 * (1.0 - height));



          color *= uIntensity * (0.45 + 1.2 * heat);



          // Front-to-back alpha compositing.

          accumulatedColor +=

            (1.0 - accumulatedAlpha) *

            sampleAlpha *

            color;



          accumulatedAlpha +=

            (1.0 - accumulatedAlpha) *

            sampleAlpha;

        }

      }



      pos += rayDir * stepSize;

    }



    if (accumulatedAlpha <= 0.01) discard;



    gl_FragColor = vec4(

      accumulatedColor,

      clamp(accumulatedAlpha, 0.0, 0.9)

    );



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
  // A geometria ocupa X/Z entre -0.5 e 0.5 e Y entre 0 e 1.

  const geometry = new THREE.BoxGeometry(1, 1, 1);

  geometry.translate(0, 0.5, 0);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMask: { value: mask },

      uTime: { value: 0 },

      uSpeed: { value: speed },

      uIntensity: { value: intensity },

      uSteps: { value: Math.min(48, Math.max(8, steps)) },

      uCalm: {
        value: new THREE.Vector4(...calmZone),
      },

      uCalmStrength: {
        value: calmStrength,
      },

      uInvModelMatrix: {
        value: new THREE.Matrix4(),
      },
    },

    vertexShader: VOLUME_VERTEX,

    fragmentShader: VOLUME_FRAGMENT,

    transparent: true,

    depthWrite: false,

    depthTest: true,

    blending: THREE.AdditiveBlending,

    // BackSide permite que o raymarching funcione tanto com a câmera fora

    // quanto dentro da caixa, sem duplicar a execução por pixel.

    side: THREE.BackSide,
  });

  const mesh = new THREE.Mesh(geometry, material);

  mesh.scale.set(
    size.x,

    maxHeight,

    size.z,
  );

  mesh.frustumCulled = false;

  mesh.renderOrder = 4;

  // Atualiza a matriz inversa antes de cada renderização.

  // Assim, o volume acompanha transformações e movimentos do objeto.

  mesh.onBeforeRender = () => {
    mesh.updateWorldMatrix(true, false);

    material.uniforms.uInvModelMatrix.value

      .copy(mesh.matrixWorld)

      .invert();
  };

  return {
    mesh,

    setTime: (time) => {
      material.uniforms.uTime.value = time;
    },

    dispose: () => {
      geometry.dispose();

      material.dispose();
    },
  };
}
