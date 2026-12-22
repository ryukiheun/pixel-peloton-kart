// input.js — keyboard and mouse driving: arrows/WASD, drift, item, pause, mute,
// plus mouse steering (move to steer, hold to accelerate, click to fire the item).

export class Input {
  constructor(canvas, logicalWidth, logicalHeight) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.keys = new Set();
    this.pressed = new Set(); // one-shot actions, consumed by the game loop
    this.mouseX = logicalWidth / 2;
    this.mouseY = logicalHeight / 2;
    this.mouseMovedAt = -10;
    this.mouseHeld = false;
    this.now = 0;
    this.onFirstGesture = null;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      if (!event.repeat) {
        this.keys.add(event.code);
        this.pressed.add(event.code);
        this.gesture();
      }
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * this.logicalWidth;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * this.logicalHeight;
      this.mouseMovedAt = this.now;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * this.logicalWidth;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * this.logicalHeight;
      this.mouseHeld = true;
      this.pressed.add('MouseClick');
      this.gesture();
    });
    window.addEventListener('mouseup', () => { this.mouseHeld = false; });
  }

  gesture() {
    if (this.onFirstGesture) this.onFirstGesture();
  }

  tick(now) {
    this.now = now;
  }

  down(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  // Returns true once per physical press.
  consume(...codes) {
    for (const code of codes) {
      if (this.pressed.has(code)) {
        this.pressed.delete(code);
        return true;
      }
    }
    return false;
  }

  endFrame() {
    this.pressed.clear();
  }

  // The driving controls for this frame, normalised for the physics code.
  driving() {
    const keyboardSteer =
      (this.down('ArrowRight', 'KeyD') ? 1 : 0) - (this.down('ArrowLeft', 'KeyA') ? 1 : 0);
    const mouseFresh = this.now - this.mouseMovedAt < 2.5;
    const mouseSteer = mouseFresh
      ? Math.max(-1, Math.min(1, ((this.mouseX - this.logicalWidth / 2) / (this.logicalWidth / 2)) * 1.7))
      : 0;
    return {
      steer: keyboardSteer !== 0 ? keyboardSteer : mouseSteer,
      accelerate: this.down('ArrowUp', 'KeyW') || this.mouseHeld,
      brake: this.down('ArrowDown', 'KeyS'),
      drift: this.down('ShiftLeft', 'ShiftRight', 'Space'),
      useItem: this.consume('KeyE', 'KeyF', 'ControlLeft', 'ControlRight', 'MouseClick'),
    };
  }
}
