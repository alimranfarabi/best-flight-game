// Skylark Run — missions and rings: three sorties with different goals, and
// the glowing rings the plane flies through. One job: define where the rings
// are, which one is next, and when a ring, a landing or a clock ends a run.

import * as THREE from 'three';
import { MISSIONS, SCORING, COLORS } from './config.js';

const RING_RADIUS = 13;

// Ring courses: a lazy S down the valley for the Ring Run, a tighter climb
// and dive for the Timed Course. Each entry is [x, altitude, z].
const RING_COURSES = {
  rings: [
    [60, 110, -260], [-70, 95, -60], [90, 130, 140], [-40, 105, 330],
    [110, 150, 520], [-90, 120, 700], [30, 90, 880], [0, 70, 1020],
  ],
  timed: [
    [60, 110, -260], [-70, 95, -60], [90, 130, 140], [-40, 105, 330],
    [110, 150, 520], [-90, 120, 700], [30, 90, 880], [0, 70, 1020],
    [-120, 160, 760], [140, 100, 420],
  ],
};

export function createMissions(scene) {
  const ringGroup = new THREE.Group();
  scene.add(ringGroup);
  const ringGeo = new THREE.TorusGeometry(RING_RADIUS, 1.1, 12, 40);
  const ringMeshes = [];
  let mission = null;
  let ringsLeft = 0;
  let nextIndex = 0;
  let timeLeft = 0;

  function clearRings() {
    for (const mesh of ringMeshes) ringGroup.remove(mesh);
    ringMeshes.length = 0;
  }

  function start(missionId) {
    mission = MISSIONS[missionId];
    clearRings();
    const course = RING_COURSES[missionId] || [];
    for (const [x, y, z] of course) {
      const mat = new THREE.MeshStandardMaterial({
        color: COLORS.ringLater, emissive: COLORS.ringLater, emissiveIntensity: 0.9,
        roughness: 0.4, metalness: 0.2,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.position.set(x, y, z);
      // Rings stand upright, facing along the course (roughly toward +Z/-Z).
      mesh.rotation.y = Math.PI / 2;
      ringGroup.add(mesh);
      ringMeshes.push(mesh);
    }
    ringsLeft = course.length;
    nextIndex = 0;
    timeLeft = mission.timeLimit || 0;
    paintRings();
    return mission;
  }

  function paintRings() {
    ringMeshes.forEach((mesh, i) => {
      const mat = mesh.material;
      if (i < nextIndex) {
        mat.color.setHex(COLORS.ringDone);
        mat.emissive.setHex(COLORS.ringDone);
        mat.emissiveIntensity = 0.25;
      } else if (i === nextIndex) {
        mat.color.setHex(COLORS.ringNext);
        mat.emissive.setHex(COLORS.ringNext);
        mat.emissiveIntensity = 1.6;
      } else {
        mat.color.setHex(COLORS.ringLater);
        mat.emissive.setHex(COLORS.ringLater);
        mat.emissiveIntensity = 0.9;
      }
    });
  }

  // The next ring pulses so the pilot can find it from far away.
  function animate(time) {
    const next = ringMeshes[nextIndex];
    if (next) {
      next.material.emissiveIntensity = 1.3 + Math.sin(time * 5) * 0.5;
      next.scale.setScalar(1 + Math.sin(time * 5) * 0.03);
    }
  }

  // Has the plane passed through the next ring? The ring faces ±Z, so check
  // the plane crossed its plane near its centre, inside the hoop.
  function checkRing(position, previousPosition) {
    if (nextIndex >= ringMeshes.length) return false;
    const ring = ringMeshes[nextIndex];
    const crossed = (previousPosition.z - ring.position.z) * (position.z - ring.position.z) <= 0;
    if (!crossed) return false;
    const dx = position.x - ring.position.x;
    const dy = position.y - ring.position.y;
    if (Math.hypot(dx, dy) < RING_RADIUS - 1.5) {
      nextIndex++;
      ringsLeft--;
      paintRings();
      return true;
    }
    return false;
  }

  function tickClock(dt) {
    if (mission && mission.timeLimit > 0) timeLeft -= dt;
    return timeLeft;
  }

  function isComplete() {
    if (!mission) return false;
    if (mission.ringCount > 0) return ringsLeft === 0;
    return false; // the landing mission ends on touchdown, handled by physics
  }

  function ringScore() {
    return SCORING.ring;
  }

  function timeBonus() {
    if (!mission || mission.timeLimit <= 0) return 0;
    return Math.round(Math.max(0, timeLeft) * SCORING.ringTimeBonus);
  }

  return {
    start, animate, checkRing, tickClock, isComplete, ringScore, timeBonus,
    get mission() { return mission; },
    get ringsLeft() { return ringsLeft; },
    get nextRing() { return ringMeshes[nextIndex] || null; },
    get timeLeft() { return timeLeft; },
  };
}
