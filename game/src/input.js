// Controls: WASD/arrows to drive, Shift to drift, Space for the item,
// plus mouse and touch buttons so the game is playable either way.

export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.onAction = onAction;
    this.touch = { steer: 0, throttle: 0, drift: false };
    this.itemQueued = false;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === ' ' || k === 'enter') this.itemQueued = true;
      if (k === 'enter') onAction('start');
      if (k === 't') onAction('reset');
      if (k === 'r') onAction('restart');
      if (k === 'p' || k === 'escape') onAction('pause');
      if (k === 'm') onAction('mute');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    // Mouse / touch: left third steers left, right third steers right,
    // middle holds the throttle; a quick tap fires the item.
    let downAt = 0, downX = 0;
    const press = (x, y) => {
      downAt = performance.now(); downX = x;
      const w = canvas.clientWidth;
      this.touch.steer = x < w * 0.36 ? -1 : x > w * 0.64 ? 1 : 0;
      this.touch.throttle = 1;
      this.touch.drift = y > canvas.clientHeight * 0.72 && this.touch.steer !== 0;
      onAction('pointer', x, y);
    };
    const release = (x) => {
      if (performance.now() - downAt < 220 && Math.abs(x - downX) < 14) this.itemQueued = true;
      this.touch = { steer: 0, throttle: 0, drift: false };
    };
    canvas.addEventListener('pointerdown', (e) => press(e.clientX, e.clientY));
    canvas.addEventListener('pointerup', (e) => release(e.clientX));
    canvas.addEventListener('pointercancel', () => release(0));
  }

  read() {
    const k = this.keys;
    const steer = (k.has('a') || k.has('arrowleft') ? -1 : 0) + (k.has('d') || k.has('arrowright') ? 1 : 0) + this.touch.steer;
    const throttle = (k.has('w') || k.has('arrowup') ? 1 : 0) + (k.has('s') || k.has('arrowdown') ? -1 : 0) + this.touch.throttle;
    const drift = k.has('shift') || this.touch.drift;
    const useItem = this.itemQueued;
    this.itemQueued = false;
    return {
      steer: Math.max(-1, Math.min(1, steer)),
      throttle: Math.max(-1, Math.min(1, throttle)),
      drift, useItem,
    };
  }
}
