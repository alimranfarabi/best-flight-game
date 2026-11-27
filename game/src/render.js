// Skylark Run — rendering: the WebGL scene, the sun, the sky, drifting
// clouds, and the chase camera that follows the plane without fighting it.
// One job: own everything the pilot sees except the plane and the terrain.

import * as THREE from 'three';
import { COLORS, WORLD } from './config.js';
import { makeRng } from './terrain.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.sky);
  scene.fog = new THREE.Fog(COLORS.fog, 500, 2100);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 5000);
  camera.position.set(0, 110, -460);

  // Sun: warm directional light with shadows over the whole valley.
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.4);
  sun.position.set(500, 700, -300);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -700;
  sun.shadow.camera.right = 700;
  sun.shadow.camera.top = 700;
  sun.shadow.camera.bottom = -700;
  sun.shadow.camera.far = 2600;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbdd8f2, 0x5d7a4a, 1.1));

  // Clouds: flattened white blobs drifting slowly across the sky.
  const clouds = new THREE.Group();
  const cloudRng = makeRng(99);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(cloudRng() * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 14 + cloudRng() * 16;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((p - puffs / 2) * 18 + cloudRng() * 8, cloudRng() * 5, cloudRng() * 10 - 5);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set(
      (cloudRng() * 2 - 1) * 1000,
      230 + cloudRng() * 130,
      (cloudRng() * 2 - 1) * 1000,
    );
    clouds.add(cloud);
  }
  scene.add(clouds);

  // The chase camera: it trails the plane, lerps so it never snaps, and
  // widens its field of view a touch as the plane goes faster.
  const camState = { position: new THREE.Vector3(0, 110, -460), lookAt: new THREE.Vector3(0, 90, -400) };
  function updateCamera(planePos, heading, pitch, speed, dt) {
    const back = 26 + speed * 0.12;
    const up = 8 + speed * 0.03;
    const desired = new THREE.Vector3(
      planePos.x - Math.sin(heading) * back,
      planePos.y + up - Math.sin(pitch) * back * 0.4,
      planePos.z - Math.cos(heading) * back,
    );
    const k = 1 - Math.exp(-dt * 4.2);
    camState.position.lerp(desired, k);
    const lookTarget = new THREE.Vector3(
      planePos.x + Math.sin(heading) * 40,
      planePos.y + Math.sin(pitch) * 24,
      planePos.z + Math.cos(heading) * 40,
    );
    camState.lookAt.lerp(lookTarget, 1 - Math.exp(-dt * 6));
    camera.position.copy(camState.position);
    camera.lookAt(camState.lookAt);
    camera.fov = 62 + Math.max(0, speed - 30) * 0.35;
    camera.updateProjectionMatrix();
  }

  function driftClouds(dt) {
    for (const cloud of clouds.children) {
      cloud.position.x += dt * 3.5;
      if (cloud.position.x > 1150) cloud.position.x = -1150;
    }
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, sun, updateCamera, driftClouds, resize };
}
