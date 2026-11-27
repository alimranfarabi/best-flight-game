// Skylark Run — keyboard input: arrows/WASD for pitch and roll, Q/E rudder,
// Shift/Ctrl throttle, P or Escape pause, R restart, M mute, 1/2/3 missions.
// One job: turn key events into a control state the physics reads.

export function createInput() {
  const keys = new Set();
  const input = {
    pitchUp: false,
    pitchDown: false,
    rollLeft: false,
    rollRight: false,
    yawLeft: false,
    yawRight: false,
    throttleUp: false,
    throttleDown: false,
    // Edge-triggered actions, consumed by the game loop once each.
    pausePressed: false,
    restartPressed: false,
    mutePressed: false,
    missionPressed: 0, // 1, 2 or 3 when a mission key is hit on the menu
    anyKey: false,
  };

  function update() {
    input.pitchUp = keys.has('ArrowUp') || keys.has('KeyW');
    input.pitchDown = keys.has('ArrowDown') || keys.has('KeyS');
    input.rollLeft = keys.has('ArrowLeft') || keys.has('KeyA');
    input.rollRight = keys.has('ArrowRight') || keys.has('KeyD');
    input.yawLeft = keys.has('KeyQ');
    input.yawRight = keys.has('KeyE');
    input.throttleUp = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.throttleDown = keys.has('ControlLeft') || keys.has('ControlRight');
  }

  function onKeyDown(event) {
    // The browser's own shortcuts must not fire while flying.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    input.anyKey = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'Digit1') input.missionPressed = 1;
    if (event.code === 'Digit2') input.missionPressed = 2;
    if (event.code === 'Digit3') input.missionPressed = 3;
    update();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    update();
  }

  function onBlur() {
    keys.clear();
    update();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // The loop calls this after reading the edge flags.
  input.consumeEdges = function consumeEdges() {
    input.pausePressed = false;
    input.restartPressed = false;
    input.mutePressed = false;
    input.missionPressed = 0;
    input.anyKey = false;
  };

  return input;
}
