// Skylark Run — flight physics: an arcade model with throttle, pitch, roll,
// rudder, stall, fuel, damage, runway landings and terrain crashes.
// One job: turn control inputs and the terrain into the plane's next state.

import * as THREE from 'three';
import { PLANE, WORLD } from './config.js';

export function createFlightState() {
  return {
    position: new THREE.Vector3(0, 90, -420),
    heading: 0, // radians; 0 flies toward +Z (down the runway)
    pitch: 0, // radians; positive = nose up
    roll: 0, // radians; positive = bank right
    speed: 30, // m/s along the forward axis
    throttle: 0.6,
    fuel: 100,
    damage: 0,
    verticalSpeed: 0,
    onGround: false,
    parked: false,
    crashed: false,
    crashReason: '',
    landed: false,
    landingScore: 0,
    airTime: 0,
  };
}

// Forward direction from heading + pitch (roll does not change the direction).
function forwardVector(state) {
  const cp = Math.cos(state.pitch);
  return new THREE.Vector3(
    Math.sin(state.heading) * cp,
    Math.sin(state.pitch),
    Math.cos(state.heading) * cp,
  );
}

export function stepFlight(state, input, dt, heightAt) {
  if (state.crashed) return state;
  const P = PLANE;

  // Throttle: Shift up, Control down, smooth so the engine feels weighty.
  const throttleTarget = THREE.MathUtils.clamp(
    state.throttle + (input.throttleUp ? dt * 0.55 : 0) - (input.throttleDown ? dt * 0.55 : 0),
    0, 1,
  );
  state.throttle += (throttleTarget - state.throttle) * Math.min(1, dt * 6);

  // Speed chases the throttle's target; drag grows with the square of speed.
  const targetSpeed = P.minSpeed + state.throttle * (P.maxSpeed - P.minSpeed);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * (P.accel / 28));

  // Attitude: stick rates scale with airflow, so the plane answers at every
  // speed but feels mushy when slow.
  const authority = THREE.MathUtils.clamp((state.speed - 6) / 26, 0.25, 1);
  const pitchIn = (input.pitchDown ? 1 : 0) - (input.pitchUp ? 1 : 0);
  const rollIn = (input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0);
  const yawIn = (input.yawRight ? 1 : 0) - (input.yawLeft ? 1 : 0);
  state.pitch = THREE.MathUtils.clamp(
    state.pitch + pitchIn * P.pitchRate * authority * dt, -0.6, 0.6,
  );
  state.roll += rollIn * P.rollRate * authority * dt;
  state.roll = THREE.MathUtils.clamp(state.roll, -1.15, 1.15);
  // Gentle auto-level when the stick is centred: the plane wants to fly straight.
  if (rollIn === 0) state.roll *= Math.max(0, 1 - dt * 0.55);
  if (pitchIn === 0) state.pitch *= Math.max(0, 1 - dt * 0.35);

  // A banked plane turns: heading follows the roll; rudder adds a little.
  state.heading += (-state.roll * P.turnFromBank + yawIn * P.yawRate * authority * 0.4) * dt;

  // Vertical speed: climb from throttle and pitch, sink from gravity, stall.
  const stalling = state.speed < P.stallSpeed;
  let climb = state.pitch * state.speed;
  climb += (state.throttle - 0.45) * P.climbRate;
  if (stalling) climb -= (P.stallSpeed - state.speed) * 0.55;
  if (state.position.y > WORLD.maxAltitude) climb -= 6;
  state.verticalSpeed = climb;

  // Move.
  const fwd = forwardVector(state);
  state.position.addScaledVector(fwd, state.speed * dt);
  state.position.y += state.verticalSpeed * dt * 0.55;

  // Keep the plane inside the valley.
  const half = WORLD.size / 2 - 40;
  state.position.x = THREE.MathUtils.clamp(state.position.x, -half, half);
  state.position.z = THREE.MathUtils.clamp(state.position.z, -half, half);

  // Fuel: the engine drinks in proportion to throttle; the tank refills only
  // while parked on the runway with the engine near idle.
  state.fuel = Math.max(0, state.fuel - state.throttle * P.fuelDrain * dt);
  if (state.fuel <= 0 && state.throttle > 0.1) state.throttle = 0.1;

  // Ground: terrain height, the runway strip, and what happens on contact.
  const ground = heightAt(state.position.x, state.position.z);
  const onRunway =
    Math.abs(state.position.x - WORLD.runway.x) < WORLD.runway.width / 2 &&
    Math.abs(state.position.z - WORLD.runway.z) < WORLD.runway.length / 2;
  const stripTop = 2.3;
  const groundY = onRunway ? Math.max(ground, stripTop) : ground;
  const clearance = state.position.y - groundY;

  if (clearance <= P.gearHeight) {
    const descending = -state.verticalSpeed;
    const gentle = descending < P.hardVerticalSpeed && Math.abs(state.roll) < 0.35 && state.speed < 46;
    if (onRunway && gentle && !state.landed) {
      // A landing: score it, roll out, and let the tank refill.
      state.landed = true;
      state.onGround = true;
      const softness = THREE.MathUtils.clamp(1 - descending / P.hardVerticalSpeed, 0, 1);
      const centre = 1 - Math.min(1, Math.abs(state.position.x - WORLD.runway.x) / (WORLD.runway.width / 2));
      state.landingScore = Math.round(100 + 400 * softness + 150 * centre);
      state.position.y = groundY + P.gearHeight;
      state.speed = Math.max(0, state.speed - 22 * dt);
      state.pitch = 0;
      state.roll = 0;
      if (state.speed < 4) {
        state.parked = true;
        state.fuel = Math.min(100, state.fuel + P.fuelRefill * dt);
      }
    } else if (onRunway && descending < P.crashVerticalSpeed && Math.abs(state.roll) < 0.6) {
      // A rough runway arrival: damage, bounce back up, keep flying.
      state.damage = Math.min(P.maxDamage, state.damage + 22);
      state.position.y = groundY + P.gearHeight + 3;
      state.verticalSpeed = 4;
      state.pitch = 0.12;
    } else {
      // Terrain, a building, or a hard runway hit: the run ends.
      state.crashed = true;
      state.crashReason = onRunway
        ? 'You came down too hard on the runway.'
        : 'You flew into the ground.';
      state.position.y = groundY + 0.5;
    }
  } else {
    state.onGround = false;
    state.parked = false;
    if (state.landed && clearance > 12) state.landed = false; // took off again
  }

  if (state.damage >= P.maxDamage && !state.crashed) {
    state.crashed = true;
    state.crashReason = 'The airframe gave out — too much damage.';
  }
  if (!state.onGround) state.airTime += dt;
  return state;
}

// Where the plane starts a mission: parked at the south end of the runway.
export function placeOnRunway(state, mission) {
  state.position.set(0, 2.3 + PLANE.gearHeight, -WORLD.runway.length / 2 + 60);
  state.heading = 0;
  state.pitch = 0;
  state.roll = 0;
  state.speed = 0;
  state.throttle = 0;
  state.fuel = mission.fuelStart;
  state.damage = 0;
  state.crashed = false;
  state.landed = false;
  state.onGround = true;
  state.parked = true;
  state.airTime = 0;
  return state;
}
