// Keyboard + mouse: WASD/arrows strafe, the mouse aims the nose, hold
// mouse or Space for the main engine, Shift boosts, E scans.

export function makeInput(canvas, view) {
  const keys = new Set();
  const input = {
    mouseX: view.width / 2,
    mouseY: view.height / 2 - 160,
    mouseDown: false,
    pressed: new Set(),
  };

  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!keys.has(key)) input.pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => {
    keys.clear();
    input.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = toView(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toView(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.pressed.add('mouse');
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  input.read = function read(camera, ship) {
    const strafeX = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const strafeY = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    const worldMouseX = camera.x + input.mouseX;
    const worldMouseY = camera.y + input.mouseY;
    return {
      strafeX,
      strafeY,
      mainThrust: input.mouseDown || keys.has(' '),
      boost: keys.has('shift'),
      scanning: keys.has('e'),
      aimAngle: Math.atan2(worldMouseY - ship.y, worldMouseX - ship.x),
    };
  };

  input.wasPressed = function wasPressed(key) {
    return input.pressed.has(key);
  };
  input.endFrame = function endFrame() {
    input.pressed.clear();
  };
  return input;
}
