import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Configures subtle cinematic bloom post-processing for the Sun and highlights.
 * Falls back gracefully to direct rendering if composer setup fails.
 */
export function createPostProcessing(renderer, scene, camera, width, height) {
  try {
    const composer = new EffectComposer(renderer);
    composer.setSize(width, height);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.52, // subtle bloom strength
      0.62, // spread radius
      0.76  // threshold so only bright solar plasma & stars glow
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    return {
      render() {
        composer.render();
      },
      resize(w, h) {
        composer.setSize(w, h);
        bloomPass.setSize(w, h);
      },
      dispose() {
        composer.dispose?.();
      },
    };
  } catch (err) {
    console.warn('Post-processing unavailable, falling back to direct WebGL rendering:', err);
    return {
      render() {
        renderer.render(scene, camera);
      },
      resize() {},
      dispose() {},
    };
  }
}
