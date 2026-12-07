// Keyboard and mouse for one frame at a time: held keys, one-shot presses,
// the pointer's position and its buttons. Nothing here knows about the game.

const MOVE_KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pointer = { x: 0, y: 0, left: false, right: false, clicked: false, rightClicked: false, inside: false };

  function keyDown(e) {
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  }
  function keyUp(e) {
    held.delete(e.code);
  }
  function pointerDown(e) {
    if (e.button === 0) {
      pointer.left = true;
      pointer.clicked = true;
    } else if (e.button === 2) {
      pointer.right = true;
      pointer.rightClicked = true;
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function pointerUp(e) {
    if (e.button === 0) pointer.left = false;
    else if (e.button === 2) pointer.right = false;
  }
  function pointerMove(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => {
    held.clear();
    pointer.left = false;
    pointer.right = false;
  });
  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const down = (code) => held.has(code);
  const anyOf = (codes) => codes.some(down);

  return {
    pointer,
    down,
    pressed: (code) => pressed.has(code),
    anyPressed: (codes) => codes.some((c) => pressed.has(c)),
    /** -1..1 on each axis, in screen terms: x right, z away from the camera. */
    moveAxis() {
      const x = (anyOf(MOVE_KEYS.right) ? 1 : 0) - (anyOf(MOVE_KEYS.left) ? 1 : 0);
      const z = (anyOf(MOVE_KEYS.up) ? -1 : 0) - (anyOf(MOVE_KEYS.down) ? -1 : 0);
      return { x, z };
    },
    sprint: () => anyOf(['ShiftLeft', 'ShiftRight']),
    /** Call once at the end of every frame: clears one-shot presses. */
    endFrame() {
      pressed.clear();
      pointer.clicked = false;
      pointer.rightClicked = false;
    },
  };
}
