import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/* ==========================================================================
   Pós-processamento HDR (renderer.setEffects, r188)

   A cena é renderizada em um alvo HalfFloat com MSAA; o bloom trabalha em
   espaço linear (o fogo passa de 1.0 e floresce de verdade) e a gradação
   final aplica separação de tons, saturação, vinheta óptica e grão fino.
   O tone mapping (ACES) e a conversão sRGB acontecem no OutputPass interno
   do renderer, depois de todos os efeitos.
   ========================================================================== */

const CinematicGradeShader = {
  name: 'CinematicGradeShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.14 },
    uGrain: { value: 0.022 },
    uSaturation: { value: 1.03 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uSaturation;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = max(tex.rgb, 0.0);

      // Separação de tons: sombras puxam para o luar frio,
      // luzes puxam para a brasa quente.
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.93, 0.97, 1.07);
      vec3 lightTint = vec3(1.035, 1.0, 0.955);
      c *= mix(shadowTint, lightTint, smoothstep(0.02, 0.55, lum));

      // Saturação levemente maior para o fogo não lavar
      float lum2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(lum2), c, uSaturation), 0.0);

      // Vinheta óptica suave (escurece só o RGB; alfa intacto)
      vec2 q = vUv - 0.5;
      float r2 = dot(q, q) * 2.0;
      c *= 1.0 - uVignette * smoothstep(0.35, 1.0, r2);

      // Grão de filme bem fino: também funciona como dither contra banding
      float g = hash12(gl_FragCoord.xy + fract(uTime * 0.61) * 157.0) - 0.5;
      c *= 1.0 + g * uGrain * (0.35 + smoothstep(0.0, 0.25, lum2));
      c += g * 0.0009;

      gl_FragColor = vec4(max(c, 0.0), tex.a);
    }
  `,
};

export interface PostPipeline {
  setTime: (time: number) => void;
  dispose: () => void;
}

export interface PostPipelineOptions {
  lowPower: boolean;
}

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  { lowPower }: PostPipelineOptions
): PostPipeline {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());

  // Bloom: florescimento suave com mips progressivamente mais quentes
  // (halation) — o fogo ganha auréola sem estourar o restante da cena.
  const bloomPass = new UnrealBloomPass(size, lowPower ? 0.28 : 0.34, 0.58, 0.82);
  bloomPass.bloomTintColors = [
    new THREE.Vector3(1.0, 0.95, 0.88),
    new THREE.Vector3(1.0, 0.91, 0.8),
    new THREE.Vector3(1.0, 0.85, 0.7),
    new THREE.Vector3(1.0, 0.79, 0.6),
    new THREE.Vector3(1.0, 0.74, 0.52),
  ];

  const gradePass = new ShaderPass(CinematicGradeShader);
  gradePass.uniforms.uGrain.value = lowPower ? 0.016 : 0.022;

  renderer.setEffects([bloomPass, gradePass]);

  return {
    setTime: (time) => {
      gradePass.uniforms.uTime.value = time;
    },
    dispose: () => {
      renderer.setEffects(null);
      bloomPass.dispose();
      gradePass.dispose();
    },
  };
}
