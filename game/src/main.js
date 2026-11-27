// Skylark Run — the game loop and the state machine: menu, flying, paused,
// crashed and mission complete, plus the deterministic ?shot= scenes the
// screenshots are taken from. One job: wire every module together and run.

import * as THREE from 'three';
import { MISSIONS, SHOT_PRESETS, WORLD } from './config.js';
import { buildTerrain } from './terrain.js';
import { buildAircraft } from './aircraft.js';
import { createFlightState, stepFlight, placeOnRunway } from './physics.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { createMissions } from './missions.js';
import { createRenderer } from './render.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');
const shot = shotName ? SHOT_PRESETS[shotName] : null;

const canvas = document.getElementById('game-canvas');
const { renderer, scene, camera, updateCamera, driftClouds } = createRenderer(canvas);
const { group: terrainGroup, heightAt } = buildTerrain(seed);
scene.add(terrainGroup);
const aircraft = buildAircraft();
scene.add(aircraft.group);
const missions = createMissions(scene);
const input = createInput();
const hud = createHud();
const audio = createAudio();
const flight = createFlightState();

let mode = 'menu'; // menu | flying | paused | crashed | done
let missionId = 'rings';
let score = 0;
let landingAwarded = false;
let secondsLeft = null;
let elapsed = 0;
let framesRendered = 0;
const previousPosition = flight.position.clone();

function currentMission() {
  return missions.mission || MISSIONS[missionId];
}

function startMission(id) {
  missionId = id;
  const mission = missions.start(id);
  placeOnRunway(flight, mission);
  score = 0;
  landingAwarded = false;
  secondsLeft = mission.timeLimit || null;
  hud.setScore(0);
  hud.showScreen(null);
  hud.flashMessage(`${mission.name} — ${mission.goal}`, 3.5);
  mode = 'flying';
  audio.unlock();
}

function endRunAsCrash() {
  mode = 'crashed';
  audio.crashThud();
  hud.crashReason.textContent = flight.crashReason;
  hud.crashScore.textContent = `Score ${score}`;
  hud.showScreen('crash');
}

function endRunAsDone(title, detail) {
  mode = 'done';
  hud.doneTitle.textContent = title;
  hud.doneScore.textContent = `Score ${score}`;
  hud.doneDetail.textContent = detail;
  hud.showScreen('done');
}

function backToMenu() {
  mode = 'menu';
  placeOnRunway(flight, MISSIONS[missionId]);
  hud.showScreen('menu');
  hud.setScore(0);
  score = 0;
}

// Menu wiring: mission cards pick a sortie, Start flies it.
document.querySelectorAll('[data-mission]').forEach((button) => {
  button.addEventListener('click', () => {
    missionId = button.getAttribute('data-mission');
    document.querySelectorAll('[data-mission]').forEach((b) => b.classList.toggle('selected', b === button));
    audio.unlock();
  });
});
const startButton = document.getElementById('btn-start');
if (startButton) startButton.addEventListener('click', () => startMission(missionId));
const resumeButton = document.getElementById('btn-resume');
if (resumeButton) resumeButton.addEventListener('click', () => { mode = 'flying'; hud.showScreen(null); });
for (const id of ['btn-restart-pause', 'btn-restart-crash', 'btn-restart-done']) {
  const button = document.getElementById(id);
  if (button) button.addEventListener('click', () => startMission(missionId));
}
for (const id of ['btn-menu-crash', 'btn-menu-done', 'btn-menu-pause']) {
  const button = document.getElementById(id);
  if (button) button.addEventListener('click', backToMenu);
}
const muteButton = document.getElementById('btn-mute');
if (muteButton) {
  muteButton.addEventListener('click', () => {
    const muted = audio.setMuted(!audio.muted);
    muteButton.textContent = muted ? 'Sound: off' : 'Sound: on';
  });
}

// Shot mode: a canned scene, no menu, for the screenshots.
if (shot) {
  missionId = shot.mission;
  const mission = missions.start(shot.mission);
  flight.position.set(shot.pos[0], shot.pos[1], shot.pos[2]);
  flight.heading = shot.heading;
  flight.pitch = 0;
  flight.roll = 0;
  flight.speed = shot.speed;
  flight.throttle = shot.throttle;
  flight.fuel = 100;
  flight.damage = 0;
  flight.crashed = false;
  flight.landed = false;
  flight.onGround = false;
  secondsLeft = mission.timeLimit || null;
  hud.showScreen(null);
  mode = 'flying';
} else {
  placeOnRunway(flight, MISSIONS[missionId]);
  hud.showScreen('menu');
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  const time = clock.elapsedTime;

  if (input.mutePressed) {
    const muted = audio.setMuted(!audio.muted);
    if (muteButton) muteButton.textContent = muted ? 'Sound: off' : 'Sound: on';
  }
  if (input.restartPressed && (mode === 'flying' || mode === 'paused' || mode === 'crashed' || mode === 'done')) {
    startMission(missionId);
  }
  if (input.pausePressed) {
    if (mode === 'flying') { mode = 'paused'; hud.showScreen('pause'); }
    else if (mode === 'paused') { mode = 'flying'; hud.showScreen(null); }
  }
  if (mode === 'menu' && input.missionPressed >= 1 && input.missionPressed <= 3) {
    const ids = ['rings', 'landing', 'timed'];
    missionId = ids[input.missionPressed - 1];
    document.querySelectorAll('[data-mission]').forEach((b) => {
      b.classList.toggle('selected', b.getAttribute('data-mission') === missionId);
    });
  }
  if (mode === 'menu' && input.anyKey && input.missionPressed === 0) {
    // Any key on the menu after picking a mission starts flying.
  }
  input.consumeEdges();

  if (mode === 'flying') {
    previousPosition.copy(flight.position);
    stepFlight(flight, input, dt, heightAt);

    // Rings: flying through the next one scores and chimes.
    if (missions.checkRing(flight.position, previousPosition)) {
      score += missions.ringScore();
      hud.setScore(score);
      audio.ringChime();
      const left = missions.ringsLeft;
      hud.flashMessage(left > 0 ? `Ring cleared! ${left} to go.` : 'All rings cleared!');
    }

    // A gentle runway touchdown in the landing mission ends the run.
    if (flight.landed && !landingAwarded) {
      landingAwarded = true;
      score += flight.landingScore;
      hud.setScore(score);
      audio.landingJingle();
      if (currentMission().id === 'landing') {
        if (flight.speed < 14) {
          endRunAsDone('Touchdown!', `Landing score ${flight.landingScore} — soft, on the centreline, and the tank is refilling.`);
        } else {
          hud.flashMessage(`Landed! +${flight.landingScore} — taxiing, fuel refilling.`);
        }
      } else {
        hud.flashMessage(`Landed! +${flight.landingScore} — fuel refilling. Throttle up to take off again.`);
      }
    }
    if (flight.landed && currentMission().id === 'landing' && flight.speed < 14 && mode === 'flying') {
      endRunAsDone('Touchdown!', `Landing score ${flight.landingScore} — soft, on the centreline, and the tank is refilling.`);
    }

    // The timed course's clock.
    if (currentMission().timeLimit > 0) {
      secondsLeft = missions.tickClock(dt);
      if (secondsLeft <= 0 && mode === 'flying') {
        if (missions.isComplete()) {
          score += missions.timeBonus();
          hud.setScore(score);
          endRunAsDone('Course complete!', `All rings cleared with time to spare — time bonus +${missions.timeBonus()}.`);
        } else {
          endRunAsDone('Out of time!', `The clock ran out with ${missions.ringsLeft} ring(s) left. Final score ${score}.`);
        }
      }
    }

    // All rings cleared on a ring mission ends the run.
    if (missions.isComplete() && mode === 'flying') {
      if (currentMission().id === 'timed') {
        score += missions.timeBonus();
        hud.setScore(score);
        endRunAsDone('Course complete!', `All rings cleared — time bonus +${missions.timeBonus()}.`);
      } else {
        endRunAsDone('Ring Run complete!', `All ${currentMission().ringCount} rings cleared. Final score ${score}.`);
      }
    }

    if (flight.crashed && mode === 'flying') endRunAsCrash();

    // Out of fuel over the valley is a glide, not a crash — until the ground.
    if (flight.fuel <= 0 && !flight.onGround && flight.speed < 10 && flight.position.y < heightAt(flight.position.x, flight.position.z) + 40) {
      hud.flashMessage('Out of fuel! Find the runway — throttle is dead.');
    }
  }

  // The aircraft follows the flight state; the propeller spins with throttle.
  aircraft.group.position.copy(flight.position);
  aircraft.group.rotation.set(0, 0, 0);
  aircraft.group.rotateY(flight.heading);
  aircraft.group.rotateX(-flight.pitch);
  aircraft.group.rotateZ(-flight.roll);
  aircraft.prop.rotation.z += dt * (4 + flight.throttle * 46) * (flight.crashed ? 0 : 1);
  const blink = Math.sin(time * 6) > 0;
  aircraft.leftLight.material.emissiveIntensity = blink ? 2.4 : 0.4;
  aircraft.rightLight.material.emissiveIntensity = blink ? 0.4 : 2.4;

  // Camera, clouds, rings, HUD, engine sound.
  updateCamera(flight.position, flight.heading, flight.pitch, flight.speed, dt);
  driftClouds(dt);
  missions.animate(time);
  if (mode === 'flying' || mode === 'menu') {
    audio.setEngine(flight.throttle, flight.speed, flight.onGround);
  }
  hud.update(flight, currentMission(), missions.ringsLeft, secondsLeft, dt);

  renderer.render(scene, camera);
  framesRendered++;
  if (framesRendered === 5) window.__shotReady = true;
}

animate();
