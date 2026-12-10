// Post-processing: gentle selective bloom (luminance threshold, so only the neon parts glow),
// vignette, and tone mapping. Bloom runs at half resolution; auto quality can lower it further.
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode,
} from 'postprocessing';

export const BLOOM_DEFAULTS = {
  intensity: 0.85,
  threshold: 0.62,
  smoothing: 0.35,
  radius: 0.78,
};

export function createEffects(renderer, scene, camera) {
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: Math.min(4, renderer.capabilities.maxSamples || 0),
  });
  const renderPass = new RenderPass(scene, camera);
  const bloom = new BloomEffect({
    mipmapBlur: true,
    intensity: BLOOM_DEFAULTS.intensity,
    luminanceThreshold: BLOOM_DEFAULTS.threshold,
    luminanceSmoothing: BLOOM_DEFAULTS.smoothing,
    radius: BLOOM_DEFAULTS.radius,
    levels: 7,
    resolutionScale: 0.5,
  });
  const vignette = new VignetteEffect({ offset: 0.32, darkness: 0.55 });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
  const effectPass = new EffectPass(camera, bloom, vignette, tone);
  composer.addPass(renderPass);
  composer.addPass(effectPass);

  const state = { calm: false, intensity: BLOOM_DEFAULTS.intensity, quality: 2 };

  function applyIntensity() {
    bloom.intensity = state.intensity * (state.calm ? 0.5 : 1);
  }

  return {
    composer,
    bloom,
    vignette,
    tone,
    state,
    setSize(w, h) {
      composer.setSize(w, h);
    },
    setView(s, c) {
      composer.setMainScene(s);
      composer.setMainCamera(c);
    },
    setCalm(calm) {
      state.calm = calm;
      applyIntensity();
    },
    setIntensity(v) {
      state.intensity = v;
      applyIntensity();
    },
    /** 2 = full (half-res bloom + MSAA), 1 = reduced, 0 = lowest. Bloom is never dropped. */
    setQuality(q) {
      state.quality = q;
      bloom.resolution.scale = q === 2 ? 0.5 : q === 1 ? 0.35 : 0.25;
      composer.multisampling = q === 2 ? Math.min(4, renderer.capabilities.maxSamples || 0) : 0;
    },
    render(dt) {
      composer.render(dt);
    },
  };
}
