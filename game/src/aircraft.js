// Skylark Run — the aircraft: a bush plane built from primitives, with a
// spinning propeller, nav lights and landing gear. One job: look built, and
// expose the parts the game animates (propeller, gear, lights).

import * as THREE from 'three';
import { COLORS } from './config.js';

export function buildAircraft() {
  const plane = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: COLORS.planeCream, roughness: 0.5, metalness: 0.15 });
  const teal = new THREE.MeshStandardMaterial({ color: COLORS.planeTeal, roughness: 0.55, metalness: 0.1 });
  const orange = new THREE.MeshStandardMaterial({ color: COLORS.planeOrange, roughness: 0.5, metalness: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1d3a52, roughness: 0.15, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.7, metalness: 0.3 });

  // Fuselage: a tapered tube, nose toward -Z (the plane flies toward -Z in
  // its own space; the world heading rotates the whole group).
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 5.4, 12), cream);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  plane.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.4, 12), orange);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.4;
  nose.castShadow = true;
  plane.add(nose);

  // Canopy: a glass bubble on top of the fuselage.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), glass);
  canopy.scale.set(0.95, 0.62, 1.7);
  canopy.position.set(0, 0.62, -0.4);
  plane.add(canopy);

  // Main wing: one wide slab with teal tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.22, 1.9), teal);
  wing.position.set(0, 0.05, -0.2);
  wing.castShadow = true;
  plane.add(wing);
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, 0.34), orange);
  wingStripe.position.set(0, 0.05, -1.0);
  plane.add(wingStripe);

  // Tail: horizontal stabiliser and vertical fin.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 1.1), teal);
  tailplane.position.set(0, 0.18, 2.6);
  plane.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.3), orange);
  fin.position.set(0, 0.75, 2.6);
  plane.add(fin);

  // Propeller: hub + two blades, spun by the game loop.
  const prop = new THREE.Group();
  prop.position.set(0, 0, -4.15);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), dark);
  prop.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.22, 2.6, 0.08);
  const bladeA = new THREE.Mesh(bladeGeo, dark);
  const bladeB = new THREE.Mesh(bladeGeo, dark);
  bladeB.rotation.z = Math.PI / 2;
  prop.add(bladeA, bladeB);
  plane.add(prop);

  // Landing gear: two struts with wheels, plus a tail wheel.
  const gearMat = dark;
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), gearMat);
    strut.position.set(side * 0.85, -0.95, -0.6);
    strut.rotation.z = side * 0.25;
    plane.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), gearMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.05, -1.45, -0.6);
    plane.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), gearMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.72, 2.5);
  plane.add(tailWheel);

  // Nav lights: red on the left wingtip, green on the right, white on the tail.
  const lightGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const leftLight = new THREE.Mesh(lightGeo, new THREE.MeshStandardMaterial({
    color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2,
  }));
  leftLight.position.set(-5.7, 0.05, -0.2);
  const rightLight = new THREE.Mesh(lightGeo, new THREE.MeshStandardMaterial({
    color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.2,
  }));
  rightLight.position.set(5.7, 0.05, -0.2);
  const tailLight = new THREE.Mesh(lightGeo, new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.6,
  }));
  tailLight.position.set(0, 0.2, 3.0);
  plane.add(leftLight, rightLight, tailLight);

  // A cheat sheet for the game loop: which parts move.
  return { group: plane, prop, leftLight, rightLight };
}
