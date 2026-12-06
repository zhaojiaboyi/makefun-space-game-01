// Keyboard and mouse state, sampled by the game loop each step. Keys are
// tracked by code so the layout of the player's keyboard does not matter.

export function makeInput(target) {
  const down = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;

  target.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    down.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) event.preventDefault();
  });
  target.addEventListener('keyup', (event) => down.delete(event.code));
  target.addEventListener('blur', () => down.clear());
  target.addEventListener('pointermove', (event) => { mouseX = event.clientX; mouseY = event.clientY; });
  target.addEventListener('pointerdown', (event) => { mouseDown = true; mouseX = event.clientX; mouseY = event.clientY; });
  target.addEventListener('pointerup', () => { mouseDown = false; });

  return {
    held: (code) => down.has(code),
    tapped: (code) => pressed.has(code),
    anyTapped: (...codes) => codes.some((code) => pressed.has(code)),
    endFrame: () => pressed.clear(),
    mouse: () => ({ x: mouseX, y: mouseY, down: mouseDown }),
  };
}

/** The steering the player is asking for this step, from keys or mouse aim. */
export function readControls(input, ship, screenShip) {
  const turnLeft = input.held('KeyA') || input.held('ArrowLeft');
  const turnRight = input.held('KeyD') || input.held('ArrowRight');
  let turn = (turnRight ? 1 : 0) - (turnLeft ? 1 : 0);
  let thrust = input.held('KeyW') || input.held('ArrowUp');
  const reverse = input.held('KeyS') || input.held('ArrowDown');
  const mouse = input.mouse();
  if (mouse.down && screenShip) {
    // Hold the mouse: the nose follows the cursor and the drive lights.
    const wanted = Math.atan2(mouse.y - screenShip.y, mouse.x - screenShip.x);
    let diff = wanted - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    turn = Math.max(-1, Math.min(1, diff * 2.2));
    thrust = true;
  }
  return { thrust, reverse, turn };
}
