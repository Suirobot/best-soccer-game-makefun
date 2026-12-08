// Keyboard and mouse input, gathered once per frame into a plain intent
// object the match engine understands: { moveX, moveY, sprint, pass, shoot,
// shootHeld, tackle, start }. The mouse aims shots: hold to charge, release
// (or click) to fire toward the pointer.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.startPressed = false;
    this.pausePressed = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      if (event.code === 'Enter') this.startPressed = true;
      if (event.code === 'KeyP') this.pausePressed = true;
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    const toGame = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * canvas.height,
      };
    };
    canvas.addEventListener('mousemove', (event) => {
      const point = toGame(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
    });
    canvas.addEventListener('mousedown', (event) => {
      const point = toGame(event);
      this.mouse.x = point.x;
      this.mouse.y = point.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.startPressed = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  /** Read (and partly consume) the intent for this frame. */
  poll() {
    const keys = this.keys;
    let moveX = 0;
    let moveY = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
    const intent = {
      moveX,
      moveY,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      pass: keys.has('KeyJ') || keys.has('KeyZ'),
      shootHeld: keys.has('KeyK') || keys.has('KeyX') || this.mouse.down,
      tackle: keys.has('KeyL') || keys.has('KeyC'),
      aimX: this.mouse.x,
      aimY: this.mouse.y,
      mouseAiming: this.mouse.down || this.mouse.clicked,
      start: this.startPressed,
    };
    this.startPressed = false;
    this.mouse.clicked = false;
    return intent;
  }

  consumePause() {
    const was = this.pausePressed;
    this.pausePressed = false;
    return was;
  }
}

export const IDLE_INTENT = {
  moveX: 0,
  moveY: 0,
  sprint: false,
  pass: false,
  shootHeld: false,
  tackle: false,
  aimX: 0,
  aimY: 0,
  mouseAiming: false,
  start: false,
};
