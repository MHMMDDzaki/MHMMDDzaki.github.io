import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const CYAN = 0x00e5ff;
const ELECTRIC = 0xb0efff;

/* ---------- Hero: procedural Hunting Horn ---------- */
export function initHeroScene(canvas, reduced) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
  camera.position.set(0, 0.4, 7);

  // lights: cool directional, cyan point near bell, dim blue ambient
  scene.add(new THREE.AmbientLight(0x224466, 0.7));
  scene.add(new THREE.HemisphereLight(0x9fd4e8, 0x0a1628, 0.9));
  const dir = new THREE.DirectionalLight(0xdfeeff, 1.7);
  dir.position.set(3, 5, 4);
  scene.add(dir);
  const fill = new THREE.DirectionalLight(0x88c9dd, 0.7);
  fill.position.set(-4, -2, 3);
  scene.add(fill);
  const bellLight = new THREE.PointLight(CYAN, 2.4, 12);
  bellLight.position.set(0.6, 1.6, 1.2);
  scene.add(bellLight);

  // Lagiacrus hunting horn GLB (meshopt-compressed) — see docs/hunting-horn-spec.md
  const horn = new THREE.Group();
  horn.rotation.z = -0.15;
  scene.add(horn);

  let hornLoaded;
  const hornReady = new Promise((res) => (hornLoaded = res));

  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.load(
    `${import.meta.env.BASE_URL}asset/lagiacrus_hunting_horn.opt.glb`,
    (gltf) => {
      const model = gltf.scene;

      // center at origin, stand the longest axis upright, fit to ~4.2 units
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.sub(center);

      const wrap = new THREE.Group();
      wrap.add(model);
      if (size.x >= size.y && size.x >= size.z) wrap.rotation.z = Math.PI / 2;
      else if (size.z >= size.y) wrap.rotation.x = -Math.PI / 2;
      wrap.scale.setScalar(4.2 / Math.max(size.x, size.y, size.z));

      // fade the model in once loaded
      const mats = new Set();
      model.traverse((o) => o.isMesh && mats.add(o.material));
      mats.forEach((m) => { m.transparent = true; m.opacity = 0; });
      horn.add(wrap);
      let f = 0;
      const fade = () => {
        f += 0.04;
        mats.forEach((m) => (m.opacity = Math.min(f, 1)));
        if (f < 1) requestAnimationFrame(fade);
        else mats.forEach((m) => (m.transparent = false));
      };
      fade();
      hornLoaded();
    },
    undefined,
    (err) => {
      console.error('horn glb failed to load', err);
      hornLoaded(); // never block the intro gate on a failed model
    }
  );

  // spark particles orbiting the horn
  const COUNT = 80;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(COUNT * 3);
  const orbit = [];
  for (let i = 0; i < COUNT; i++) {
    orbit.push({
      r: 1.2 + Math.random() * 1.6,
      a: Math.random() * Math.PI * 2,
      y: -2.4 + Math.random() * 4.4,
      s: 0.004 + Math.random() * 0.012,
    });
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: CYAN,
    size: 0.05,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.Points(pGeo, pMat));

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  // hover: intensify glow + faster sparks
  let hoverBoost = 0;
  let hoverTarget = 0;
  canvas.addEventListener('mouseenter', () => (hoverTarget = 1));
  canvas.addEventListener('mouseleave', () => (hoverTarget = 0));

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }
  window.addEventListener('resize', resize);
  resize();

  let t = 0;
  renderer.setAnimationLoop(() => {
    t += 0.016;
    hoverBoost += (hoverTarget - hoverBoost) * 0.08;

    if (!reduced) {
      horn.rotation.y += 0.004;
      horn.position.y = Math.sin(t * 0.9) * 0.14;
    }
    bellLight.intensity = 2.4 + hoverBoost * 2.2 + Math.sin(t * 3) * 0.15;

    const speed = reduced ? 0 : 1 + hoverBoost * 2.5;
    for (let i = 0; i < COUNT; i++) {
      const o = orbit[i];
      o.a += o.s * speed;
      pPos[i * 3] = Math.cos(o.a) * o.r;
      pPos[i * 3 + 1] = o.y + Math.sin(o.a * 2) * 0.15;
      pPos[i * 3 + 2] = Math.sin(o.a) * o.r;
    }
    pGeo.attributes.position.needsUpdate = true;
    pMat.opacity = 0.6 + hoverBoost * 0.4;

    controls.update();
    renderer.render(scene, camera);
  });

  return hornReady;
}

/* ---------- Full-page bioluminescent particle field ---------- */
export function initBackgroundScene(canvas, reduced) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);
  camera.position.z = 40;

  const COUNT = 240;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const speed = new Float32Array(COUNT);
  const cyan = new THREE.Color(CYAN);
  const electric = new THREE.Color(ELECTRIC);

  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 90;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 60;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    speed[i] = 0.008 + Math.random() * 0.03;
    const c = Math.random() > 0.6 ? electric : cyan;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // mouse parallax
  let mx = 0, my = 0;
  window.addEventListener('mousemove', (e) => {
    mx = (e.clientX / window.innerWidth - 0.5) * 2;
    my = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  renderer.setAnimationLoop(() => {
    if (!reduced) {
      for (let i = 0; i < COUNT; i++) {
        pos[i * 3 + 1] += speed[i];
        if (pos[i * 3 + 1] > 32) pos[i * 3 + 1] = -32;
      }
      geo.attributes.position.needsUpdate = true;
      points.position.x += (mx * -1.6 - points.position.x) * 0.03;
      points.position.y += (my * 1.2 - points.position.y) * 0.03;
    }
    renderer.render(scene, camera);
  });
}
