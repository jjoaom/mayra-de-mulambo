import * as THREE from 'three/webgpu';
import {
  pass,
  uniform,
  vec2,
  vec3,
  vec4,
  float,
  dot,
  clamp,
  max,
  smoothstep,
  fract,
  sin,
  mix,
  screenUV,
  time,
  mx_noise_float,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export interface PostPipeline {
  render: () => void;
  setTime: (t: number) => void;
  setHeatCenter: (u: number, v: number) => void;
  setHeatIntensity: (strength: number) => void;
  dispose: () => void;
}

export interface PostPipelineOptions {
  lowPower: boolean;
}

export function createPostPipeline(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  { lowPower }: PostPipelineOptions
): PostPipeline {
  try {
    const renderPipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const sceneColorNode = scenePass.getTextureNode('output');

    const uHeatCenter = uniform(new THREE.Vector2(0.5, 0.36));
    const uHeatIntensity = uniform(lowPower ? 0.45 : 1.0);
    const uGrain = uniform(lowPower ? 0.008 : 0.012);
    const uVignette = uniform(lowPower ? 0.2 : 0.28);

    const uvNode: any = screenUV;

    // Distorção de calor orgânica (ondas de convecção ascendentes em vez de ruído estático)
    const heatDelta = uvNode.sub(uHeatCenter);
    const heatElliptic = vec2(heatDelta.x.mul(1.65), heatDelta.y.sub(0.07).mul(2.15));
    const heatDist2 = dot(heatElliptic, heatElliptic);
    const heatMask = smoothstep(0.42, 0.02, heatDist2)
      .mul(smoothstep(0.0, 0.1, uvNode.y))
      .mul(float(1.0).sub(smoothstep(0.82, 1.0, uvNode.y)));

    const riseCoord1 = vec3(uvNode.x.mul(11.0), uvNode.y.mul(8.5).sub(time.mul(1.45)), time.mul(0.32));
    const riseCoord2 = vec3(uvNode.x.mul(22.0).add(3.7), uvNode.y.mul(16.0).sub(time.mul(2.6)), time.mul(0.5));
    const hWave1 = mx_noise_float(riseCoord1);
    const hWave2 = mx_noise_float(riseCoord2);
    const heatOffset = vec2(
      hWave1.mul(0.0032).add(hWave2.mul(0.0014)),
      hWave2.mul(0.0018)
    )
      .mul(heatMask)
      .mul(uHeatIntensity);

    const distortedUv = clamp(uvNode.add(heatOffset), vec2(0.001, 0.001), vec2(0.999, 0.999));
    const sceneColor: any = sceneColorNode.sample(distortedUv);

    // Bloom quente controlado: realça brasas e núcleo do sigilo sem apagar detalhes do relevo
    const bloomNode: any = bloom(
      sceneColor,
      lowPower ? 0.28 : 0.38,
      lowPower ? 0.62 : 0.78,
      lowPower ? 0.8 : 0.76
    );
    const bloomWarm = bloomNode.rgb.mul(vec3(1.16, 0.64, 0.26));
    const bloomSoft = bloomWarm.div(bloomWarm.mul(0.58).add(vec3(1.0, 1.0, 1.0)));

    const baseRgb = sceneColor.rgb.add(bloomSoft);

    // Vinheta suave mantendo foco no sigilo aceso
    const q = uvNode.sub(0.5);
    const r2 = dot(q, q).mul(2.0);
    const vig = float(1.0).sub(uVignette.mul(smoothstep(0.18, 1.24, r2)));

    // Color grading: sombras profundas com leve índigo/carvão e realces âmbar dourados
    const luma = dot(baseRgb, vec3(0.2126, 0.7152, 0.0722));
    const shadowWeight = float(1.0).sub(smoothstep(float(0.0), float(0.4), luma));
    const highlightWeight = smoothstep(float(0.28), float(0.94), luma);

    const deepIndigoShadow = vec3(0.76, 0.72, 1.08);
    const amberHighlight = vec3(1.14, 0.96, 0.72);
    const shadowGraded = baseRgb.mul(mix(vec3(1.0, 1.0, 1.0), deepIndigoShadow, shadowWeight.mul(0.52)));
    const splitGraded = shadowGraded.mul(mix(vec3(1.0, 1.0, 1.0), amberHighlight, highlightWeight.mul(0.48)));

    const shadowDepth = mix(float(0.88), float(1.0), smoothstep(float(0.0), float(0.52), luma));
    let gradedRgb = splitGraded.mul(shadowDepth).mul(vig);

    // Grão fino de filme (evita valores negativos antes do tone mapping ACESFilmic)
    const grain = fract(
      sin(dot(uvNode.mul(vec2(1920.0, 1080.0)).add(time.mul(57.0)), vec2(12.9898, 78.233))).mul(43758.5453)
    ).sub(0.5);
    gradedRgb = max(gradedRgb.add(vec3(grain.mul(uGrain))), vec3(0.0, 0.0, 0.0));

    // Preserva transparência do fundo onde o chão dissolve, deixando o halo do bloom sangrar suavemente
    const bloomLuma = dot(bloomSoft, vec3(0.2126, 0.7152, 0.0722));
    const outAlpha = clamp(sceneColor.a.add(bloomLuma.mul(0.85)), 0.0, 1.0);

    // Tone mapping ACESFilmic + saída sRGB são aplicados automaticamente pelo RenderPipeline
    renderPipeline.outputNode = vec4(gradedRgb, outAlpha);

    let broken = false;
    return {
      render: () => {
        if (broken) {
          renderer.render(scene, camera);
          return;
        }
        try {
          renderPipeline.render();
        } catch (error) {
          broken = true;
          console.error('[ritual] post pipeline render failed, falling back to direct render:', error);
          renderer.render(scene, camera);
        }
      },
      setTime: () => {
        /* animado diretamente pelo nó time da TSL */
      },
      setHeatCenter: (u: number, v: number) => {
        (uHeatCenter as any).value.set(
          THREE.MathUtils.clamp(u, 0.05, 0.95),
          THREE.MathUtils.clamp(v, 0.05, 0.95)
        );
      },
      setHeatIntensity: (strength: number) => {
        (uHeatIntensity as any).value = strength * (lowPower ? 0.45 : 1.0);
      },
      dispose: () => {
        try {
          renderPipeline.dispose();
        } catch {
          /* no-op */
        }
      },
    };
  } catch (error) {
    console.error('[ritual] post pipeline failed, falling back to direct render:', error);
    return {
      render: () => {
        renderer.render(scene, camera);
      },
      setTime: () => {},
      setHeatCenter: () => {},
      setHeatIntensity: () => {},
      dispose: () => {},
    };
  }
}
