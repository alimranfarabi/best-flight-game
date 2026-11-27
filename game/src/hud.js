// Skylark Run — the HUD and the screens: altitude, speed, heading, throttle,
// fuel, damage, score, rings, timer, and the start/pause/crash/end overlays.
// One job: make every number the pilot needs readable at a glance, with the
// instruments lit like a real panel.

export function createHud() {
  const el = (id) => document.getElementById(id);

  const hud = {
    alt: el('hud-alt'),
    speed: el('hud-speed'),
    heading: el('hud-heading'),
    compass: el('hud-compass'),
    throttleBar: el('hud-throttle-fill'),
    throttleText: el('hud-throttle-text'),
    fuelBar: el('hud-fuel-fill'),
    fuelText: el('hud-fuel-text'),
    damageBar: el('hud-damage-fill'),
    score: el('hud-score'),
    rings: el('hud-rings'),
    mission: el('hud-mission'),
    timer: el('hud-timer'),
    message: el('hud-message'),
    stall: el('hud-stall'),
    lowFuel: el('hud-lowfuel'),
    screens: {
      menu: el('screen-menu'),
      pause: el('screen-pause'),
      crash: el('screen-crash'),
      done: el('screen-done'),
    },
    crashReason: el('crash-reason'),
    crashScore: el('crash-score'),
    doneTitle: el('done-title'),
    doneScore: el('done-score'),
    doneDetail: el('done-detail'),
  };

  let messageTimer = 0;

  function showScreen(name) {
    for (const [key, node] of Object.entries(hud.screens)) {
      if (node) node.classList.toggle('hidden', key !== name);
    }
    if (!name) {
      for (const node of Object.values(hud.screens)) if (node) node.classList.add('hidden');
    }
  }

  function flashMessage(text, seconds = 2.4) {
    if (!hud.message) return;
    hud.message.textContent = text;
    hud.message.classList.remove('hidden');
    messageTimer = seconds;
  }

  // Heading as a three-digit compass bearing, plus a scrolling tick strip.
  function compassStrip(headingDeg) {
    const ticks = [];
    const base = Math.round(headingDeg / 10) * 10;
    for (let d = -30; d <= 30; d += 10) {
      const deg = ((base + d) % 360 + 360) % 360;
      const label = deg % 90 === 0 ? ['N', 'E', 'S', 'W'][Math.round(deg / 90) % 4] : String(deg).padStart(3, '0');
      ticks.push(d === 0 ? `[${label}]` : label);
    }
    return ticks.join('  ');
  }

  function update(state, mission, ringsLeft, secondsLeft, dt) {
    const alt = Math.max(0, Math.round(state.position.y * 3.28)); // feet
    const spd = Math.round(state.speed * 3.6); // km/h
    const hdg = ((Math.round((state.heading * 180) / Math.PI) % 360) + 360) % 360;
    if (hud.alt) hud.alt.textContent = `${alt} ft`;
    if (hud.speed) hud.speed.textContent = `${spd} km/h`;
    if (hud.heading) hud.heading.textContent = `${String(hdg).padStart(3, '0')}°`;
    if (hud.compass) hud.compass.textContent = compassStrip(hdg);
    if (hud.throttleBar) hud.throttleBar.style.width = `${Math.round(state.throttle * 100)}%`;
    if (hud.throttleText) hud.throttleText.textContent = `THR ${Math.round(state.throttle * 100)}%`;
    const fuelPct = Math.round(state.fuel);
    if (hud.fuelBar) {
      hud.fuelBar.style.width = `${fuelPct}%`;
      hud.fuelBar.classList.toggle('low', fuelPct < 25);
    }
    if (hud.fuelText) hud.fuelText.textContent = `FUEL ${fuelPct}%`;
    if (hud.damageBar) {
      hud.damageBar.style.width = `${Math.round(state.damage)}%`;
      hud.damageBar.classList.toggle('high', state.damage > 60);
    }
    if (hud.timer) {
      if (secondsLeft != null) {
        const s = Math.max(0, Math.ceil(secondsLeft));
        hud.timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        hud.timer.classList.toggle('urgent', s <= 30);
        hud.timer.classList.remove('hidden');
      } else {
        hud.timer.classList.add('hidden');
      }
    }
    if (hud.mission) hud.mission.textContent = mission ? mission.name : '';
    if (hud.rings) {
      hud.rings.textContent = mission && mission.ringCount > 0
        ? `RINGS ${mission.ringCount - ringsLeft}/${mission.ringCount}`
        : '';
    }
    if (hud.stall) hud.stall.classList.toggle('hidden', state.speed >= 17 || state.onGround);
    if (hud.lowFuel) hud.lowFuel.classList.toggle('hidden', state.fuel > 20);
    if (messageTimer > 0) {
      messageTimer -= dt;
      if (messageTimer <= 0 && hud.message) hud.message.classList.add('hidden');
    }
  }

  function setScore(score) {
    if (hud.score) hud.score.textContent = String(score).padStart(5, '0');
  }

  return { ...hud, showScreen, flashMessage, update, setScore };
}
