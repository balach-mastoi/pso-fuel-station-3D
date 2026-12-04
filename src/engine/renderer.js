/* Renderer, scene, cameras and post-processing. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { fallback } from '../core/guard.js';

export function createRenderer(canvas, tier, settings) {
  let renderer;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false });
  if (!renderer.capabilities.isWebGL2) fallback('WebGL1 context — reduced features');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xbfd1e5, 0.0016);
  const camera = new THREE.PerspectiveCamera(settings.fov || 72, innerWidth / innerHeight, 0.08, 2400);
  camera.position.set(74, 1.7, -66);
  scene.add(camera); // so camera-attached objects (phone, hands, rain volume) render

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let smaa = null;
  try { smaa = new SMAAPass(innerWidth, innerHeight); composer.addPass(smaa); } catch (e) { fallback('SMAA unavailable'); }

  const R = {
    renderer, scene, camera, composer, bloom, renderPass, smaa,
    activeCamera: camera,
    pixelRatio: 1,
    setTier(t, scale = 1) {
      R.pixelRatio = Math.min(devicePixelRatio || 1, t.px) * scale;
      renderer.setPixelRatio(R.pixelRatio);
      composer.setPixelRatio(R.pixelRatio);
      bloom.enabled = !!t.bloom;
      R.resize();
    },
    resize() {
      const w = innerWidth, h = innerHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      for (const c of [camera, R.activeCamera]) { if (c.isPerspectiveCamera) { c.aspect = w / h; c.updateProjectionMatrix(); } }
    },
    setCamera(cam) { R.activeCamera = cam; renderPass.camera = cam; if (cam.isPerspectiveCamera) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } },
    render() { renderer.info.reset(); composer.render(); },
  };
  R.setTier(tier, settings.renderScale || 1);
  addEventListener('resize', () => R.resize());
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R.lost = true; fallback('WebGL context lost — waiting for restore'); });
  canvas.addEventListener('webglcontextrestored', () => { R.lost = false; fallback('WebGL context restored'); });
  return R;
}
