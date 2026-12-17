// The studio: soft boxes for the aluminium to catch, a lit plinth ring, a shadow on an invisible floor. Draws straight
// to a multisampled canvas (no post-processing), which keeps it smooth on phones and integrated graphics.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const FOV = 24;
const T = Math.tan((FOV * Math.PI) / 360);

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false; // the blur halves the frame rate on integrated graphics: main.js asks for it
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0, 0); // the gradient behind the crutch is CSS
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 20, 20000);

  const env = new THREE.Scene();
  env.background = new THREE.Color('#3f6c78');
  const box = (w, h, pos, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 1, 1).multiplyScalar(k), side: THREE.DoubleSide}));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  box(12, 12, new V3(0, 14, 2), 2.4);
  box(3, 16, new V3(-11, 3, 8), 4.6);
  box(1.6, 16, new V3(12, 4, 3), 4.2);
  box(1, 16, new V3(9, 2, -9), 3.4);
  box(14, 3, new V3(0, 3, -14), 1.6);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.95;
  pm.dispose();

  const sun = new THREE.DirectionalLight('#ffffff', 1.9);
  sun.position.set(-900, 2300, 1500);
  sun.target.position.set(0, 500, 0);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -900, right: 900, top: 1100, bottom: -900, near: 300, far: 5000});
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  sun.shadow.blurSamples = 10;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#4d7480', 0.9));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.ShadowMaterial({color: '#06222b', opacity: 0.42, depthWrite: false}));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // the plinth: a pool of light and a thin ring; it sinks while the parts float apart
  const pool = document.createElement('canvas');
  pool.width = pool.height = 256;
  const g2 = pool.getContext('2d');
  const gr = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(190,240,248,.5)');
  gr.addColorStop(0.35, 'rgba(130,212,226,.2)');
  gr.addColorStop(1, 'rgba(90,180,198,0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, 256, 256);
  const plinth = new THREE.Group();
  const flat = (geo, o) => {
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, ...o}));
    m.renderOrder = -1;
    plinth.add(m);
  };
  flat(new THREE.PlaneGeometry(1100, 1100), {map: new THREE.CanvasTexture(pool)});
  flat(new THREE.RingGeometry(236, 239, 160), {color: '#d8f6fb', opacity: 0.75});
  flat(new THREE.RingGeometry(262, 263.2, 160), {color: '#d8f6fb', opacity: 0.3});
  scene.add(plinth);
  let drawn = 0; // where the floor was when the shadow map was last drawn
  const setFloor = (y) => {
    floor.position.y = y;
    // a VSM map holds the floor too: sinking below the drawn one, it would shade itself, so the bias makes up the gap
    // (and 7 mm more: the map stores depth in steps of about 2 mm)
    if (renderer.shadowMap.needsUpdate) drawn = y;
    sun.shadow.bias = -0.0015 + (1.1 * Math.min(0, y - drawn)) / (sun.shadow.camera.far - sun.shadow.camera.near);
    plinth.position.y = y - 1;
  };

  const size = {w: 1, h: 1};
  const resize = (w, h, dpr) => {
    if (w === size.w && h === size.h && renderer.getPixelRatio() === dpr) return;
    Object.assign(size, {w, h});
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  /** Distance at which a box of w x h millimetres fills the free part of the canvas (pad: px kept clear). */
  const fit = (w, h, pad) => {
    const fh = Math.max(80, size.h - pad.top - pad.bottom) / size.h;
    const fw = Math.max(80, size.w - pad.left - pad.right) / size.w;
    return Math.max(h / (2 * T * fh), w / (2 * T * camera.aspect * fw));
  };
  const look = (c, pad) => {
    const ce = Math.cos(c.el);
    camera.position.set(c.x + c.d * ce * Math.sin(c.az), c.y + c.d * Math.sin(c.el), c.d * ce * Math.cos(c.az));
    camera.lookAt(c.x, c.y, 0);
    camera.setViewOffset(size.w, size.h, (pad.right - pad.left) / 2, (pad.bottom - pad.top) / 2, size.w, size.h);
    camera.updateMatrixWorld();
  };
  /** Wait until the GPU has really drawn everything sent so far. */
  const finish = () => {
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  };
  const v = new V3();
  const project = (p) => {
    v.copy(p).project(camera);
    return [(v.x * 0.5 + 0.5) * size.w, (-v.y * 0.5 + 0.5) * size.h];
  };
  setFloor(0);
  return {renderer, scene, camera, size, setFloor, resize, fit, look, project, draw: () => renderer.render(scene, camera), finish, sun};
}
