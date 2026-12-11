// The hero's 3D shape: a glossy black torus, always turning slowly (it does not follow the mouse).
import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, Group, TorusGeometry, MeshPhysicalMaterial, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const canvas = document.getElementById('hero3d');
let renderer;
try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); }
catch { canvas.remove(); }
if (renderer) {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new PerspectiveCamera(30, 2, 0.1, 100);
  camera.position.set(0, 0, 9);
  const mat = new MeshPhysicalMaterial({ color: 0x0b0b0b, metalness: 0.85, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.25 });
  // pose taken from the artboard: a wide ring seen from above, its right side raised, mostly behind the panel
  const geo = new TorusGeometry(3.35, 1.0, 128, 256); geo.scale(1, 0.92, 1); // slightly oval, so its turning shows
  const torus = new Mesh(geo, mat);
  const tilt = new Group(); tilt.rotation.order = 'ZYX'; tilt.add(torus); tilt.position.set(0.5, -1.45, -0.2); tilt.scale.setScalar(0.94);
  scene.add(tilt);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = true, t0 = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestAnimationFrame(frame); }).observe(canvas);
  let last = 0;
  function frame(now) {
    if (!visible) return;
    if (now - last >= 1000 / 60 - 1) { // never faster than 60 fps
      last = now;
      const t = calm ? 0 : (now - t0) / 1000;
      tilt.rotation.x = -1.02 + Math.sin(t * 0.23) * 0.1;
      tilt.rotation.y = 0.16 + Math.sin(t * 0.17) * 0.12;
      tilt.rotation.z = 0.4 + Math.sin(t * 0.11) * 0.06;
      torus.rotation.z = t * 0.18;           // the ring turns on itself all the time
      tilt.position.y = -1.45 + Math.sin(t * 0.4) * 0.06;
      renderer.render(scene, camera);
    }
    if (!calm) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
