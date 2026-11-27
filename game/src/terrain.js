// Skylark Run — procedural terrain: heightmap valley, runway, river, fields, trees.
// One job: build the ground the plane flies over and answer "how high is the
// ground here?" for physics, plus the runway, river, trees and airfield props.

import * as THREE from 'three';
import { WORLD, COLORS } from './config.js';

// Small deterministic PRNG (mulberry32) so the valley is the same every run.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise from a seeded grid — the hills' raw material.
function makeNoise(rng) {
  const perm = new Uint8Array(512);
  const base = new Uint8Array(256);
  for (let i = 0; i < 256; i++) base[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = base[i];
    base[i] = base[j];
    base[j] = t;
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const fade = (t) => t * t * (3 - 2 * t);
  function at(ix, iz) {
    return perm[(perm[ix & 255] + iz) & 255] / 255;
  }
  return function noise2(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = fade(x - ix);
    const fz = fade(z - iz);
    const a = at(ix, iz);
    const b = at(ix + 1, iz);
    const c = at(ix, iz + 1);
    const d = at(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
}

// The river winds down the valley west of the runway: x as a function of z.
export function riverCentreX(z) {
  return -260 + 90 * Math.sin(z * 0.0016) + 40 * Math.sin(z * 0.004 + 1.7);
}

// Raw ground height before flattening, in metres.
function rawHeight(noise, x, z) {
  const valley = Math.abs(x) / (WORLD.size / 2); // 0 at the centre, 1 at the edge
  const hills =
    (noise(x * 0.004 + 11, z * 0.004 + 7) - 0.5) * 55 +
    (noise(x * 0.012 + 3, z * 0.012 + 9) - 0.5) * 22;
  const rim = Math.pow(Math.max(0, valley - 0.35) / 0.65, 2) * 95;
  return 4 + hills * (0.25 + valley) + rim;
}

export function buildTerrain(seed) {
  const rng = makeRng(seed);
  const noise = makeNoise(rng);
  const { size, segments } = WORLD;
  const half = size / 2;

  // Ground height at any (x, z): runway strip flattened, riverbed carved.
  function heightAt(x, z) {
    let h = rawHeight(noise, x, z);
    // Flatten a corridor around the runway so the strip sits level.
    const dxRun = Math.abs(x - WORLD.runway.x);
    const dzRun = Math.abs(z - WORLD.runway.z);
    if (dxRun < 90 && dzRun < WORLD.runway.length / 2 + 90) {
      const edge = Math.max(dxRun / 90, dzRun / (WORLD.runway.length / 2 + 90));
      const flat = THREE.MathUtils.smoothstep(edge, 0.25, 1);
      h = THREE.MathUtils.lerp(2.0, h, flat);
    }
    // Carve the riverbed.
    const dxRiver = Math.abs(x - riverCentreX(z));
    if (dxRiver < 34) {
      const depth = 1 - dxRiver / 34;
      h = THREE.MathUtils.lerp(h, -4.5, depth * depth);
    }
    return h;
  }

  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colours = new Float32Array(pos.count * 3);
  const cGrassLight = new THREE.Color(COLORS.grassLight);
  const cGrassDark = new THREE.Color(COLORS.grassDark);
  const cField = new THREE.Color(COLORS.fieldGold);
  const cSand = new THREE.Color(COLORS.sand);
  const cRock = new THREE.Color(COLORS.rock);
  const cSnow = new THREE.Color(COLORS.snow);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    // Colour by height, slope and patchy fields.
    const patch = noise(x * 0.02 + 40, z * 0.02 + 13);
    tmp.copy(cGrassDark).lerp(cGrassLight, THREE.MathUtils.clamp(patch * 1.4, 0, 1));
    if (patch > 0.62 && h < 26) tmp.lerp(cField, 0.55); // golden crop fields
    const dxRun = Math.abs(x - WORLD.runway.x);
    const dzRun = Math.abs(z - WORLD.runway.z);
    if (dxRun < WORLD.runway.width / 2 + 14 && dzRun < WORLD.runway.length / 2 + 14) {
      tmp.lerp(cSand, 0.85); // sandy apron around the strip
    }
    if (h > 46) tmp.lerp(cRock, THREE.MathUtils.clamp((h - 46) / 30, 0, 0.8));
    if (h > 78) tmp.lerp(cSnow, THREE.MathUtils.clamp((h - 78) / 25, 0, 0.9));
    colours[i * 3] = tmp.r;
    colours[i * 3 + 1] = tmp.g;
    colours[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geo.computeVertexNormals();

  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }),
  );
  ground.receiveShadow = true;

  const group = new THREE.Group();
  group.add(ground);

  // The runway itself: dark strip with a dashed white centreline.
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD.runway.width, 0.4, WORLD.runway.length),
    new THREE.MeshStandardMaterial({ color: COLORS.runway, roughness: 0.9 }),
  );
  strip.position.set(WORLD.runway.x, 2.1, WORLD.runway.z);
  strip.receiveShadow = true;
  group.add(strip);
  const dashGeo = new THREE.BoxGeometry(2.2, 0.15, 18);
  const dashMat = new THREE.MeshStandardMaterial({ color: COLORS.runwayLine, roughness: 0.8 });
  for (let z = -WORLD.runway.length / 2 + 30; z < WORLD.runway.length / 2 - 10; z += 46) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(WORLD.runway.x, 2.35, z);
    group.add(dash);
  }
  // Threshold bars at both ends.
  const barGeo = new THREE.BoxGeometry(WORLD.runway.width - 8, 0.15, 5);
  for (const z of [-WORLD.runway.length / 2 + 12, WORLD.runway.length / 2 - 12]) {
    const bar = new THREE.Mesh(barGeo, dashMat);
    bar.position.set(WORLD.runway.x, 2.35, z);
    group.add(bar);
  }

  // The river: a flat blue ribbon following the carved bed.
  const riverPts = [];
  for (let z = -half; z <= half; z += 40) riverPts.push(new THREE.Vector2(riverCentreX(z), z));
  const riverShape = new THREE.Shape();
  riverShape.moveTo(riverPts[0].x - 26, riverPts[0].y);
  for (const p of riverPts) riverShape.lineTo(p.x - 26, p.y);
  for (let i = riverPts.length - 1; i >= 0; i--) riverShape.lineTo(riverPts[i].x + 26, riverPts[i].y);
  riverShape.closePath();
  const riverGeo = new THREE.ShapeGeometry(riverShape);
  riverGeo.rotateX(-Math.PI / 2);
  const river = new THREE.Mesh(
    riverGeo,
    new THREE.MeshStandardMaterial({
      color: COLORS.river, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92,
    }),
  );
  river.position.y = WORLD.riverY;
  group.add(river);

  // Trees: instanced cones on grass, clear of runway and river.
  const treeCount = 420;
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 3.2, 5);
  const crownGeo = new THREE.ConeGeometry(3.4, 9, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3f7a34, roughness: 1 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < treeCount && guard++ < 8000) {
    const x = (rng() * 2 - 1) * (half - 60);
    const z = (rng() * 2 - 1) * (half - 60);
    const h = heightAt(x, z);
    if (h < 3 || h > 42) continue;
    if (Math.abs(x - WORLD.runway.x) < 80 && Math.abs(z) < WORLD.runway.length / 2 + 80) continue;
    if (Math.abs(x - riverCentreX(z)) < 40) continue;
    const s = 0.7 + rng() * 0.9;
    dummy.position.set(x, h + 1.4 * s, z);
    dummy.scale.setScalar(s);
    dummy.rotation.y = rng() * Math.PI * 2;
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = h + (3.2 + 4.2) * s;
    dummy.updateMatrix();
    crowns.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  trunks.castShadow = true;
  crowns.castShadow = true;
  group.add(trunks, crowns);

  // Airfield props: a hangar and a windsock beside the runway.
  const hangar = new THREE.Mesh(
    new THREE.BoxGeometry(46, 16, 30),
    new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.7, metalness: 0.25 }),
  );
  hangar.position.set(58, 2 + 8, -180);
  hangar.castShadow = true;
  group.add(hangar);
  const hangarRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(15, 15, 46, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x7d8894, roughness: 0.6, metalness: 0.3 }),
  );
  hangarRoof.rotation.z = Math.PI / 2;
  hangarRoof.rotation.y = Math.PI / 2;
  hangarRoof.position.set(58, 2 + 16, -180);
  group.add(hangarRoof);

  const sockPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.5, 12, 6),
    new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.6 }),
  );
  sockPole.position.set(-38, 2 + 6, 120);
  group.add(sockPole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 6, 8),
    new THREE.MeshStandardMaterial({ color: COLORS.planeOrange, roughness: 0.8 }),
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(-34.5, 2 + 11.4, 120);
  group.add(sock);

  return { group, heightAt };
}
