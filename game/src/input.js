// Cliffside Grand Prix — keyboard and mouse input.
// Arrow keys / WASD drive, Space is the handbrake, R restarts, M mutes.
// Clicking a car focuses the camera on it; clicking anywhere starts audio.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // Camera focus set by clicking a car (index into the cars array, or -1).
    focusCar: -1,
    clickX: 0,
    clickY: 0,
    clicked: false,
    restartPressed: false,
    mutePressed: false,
    anyKeyPressed: false,
  };

  function keyName(e) {
    // Lowercase everything so 'ArrowUp' matches the 'arrowup' binding.
    return e.key.toLowerCase();
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) {
      input.anyKeyPressed = true;
      if (k === 'r') input.restartPressed = true;
      if (k === 'm') input.mutePressed = true;
    }
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.clicked = true;
    input.anyKeyPressed = true;
  });

  return input;
}

/** Read the current driving input from the held keys. */
export function readDriveInput(input) {
  const k = input.keys;
  const up = k.has('arrowup') || k.has('w');
  const down = k.has('arrowdown') || k.has('s');
  const left = k.has('arrowleft') || k.has('a');
  const right = k.has('arrowright') || k.has('d');
  const drift = k.has(' ');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift,
  };
}

/** True while the player holds the accelerator. */
export function isAccelerating(input) {
  const k = input.keys;
  return k.has('arrowup') || k.has('w');
}
