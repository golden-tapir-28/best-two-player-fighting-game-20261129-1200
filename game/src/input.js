// Keyboard input: two players share one keyboard. The world reads a plain
// object of held/pressed actions each frame; "pressed" is edge-triggered and
// cleared after the world consumes it, so a tap never fires twice.
export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'],
  block: ['KeyS'], punch: ['KeyF'], kick: ['KeyG'], special: ['KeyH'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'],
  block: ['ArrowDown'], punch: ['KeyK'], kick: ['KeyL'], special: ['KeyM'],
};
const SYSTEM_KEYS = ['Enter', 'KeyP'];

/** A blank action set: held directions plus edge-triggered buttons. */
export function blankActions() {
  return { left: false, right: false, up: false, block: false, punch: false, kick: false, special: false };
}

export class Keyboard {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.onKeyDown = (e) => {
      if (SYSTEM_KEYS.includes(e.code) || e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    };
    this.onKeyUp = (e) => { this.down.delete(e.code); };
    this.onBlur = () => { this.down.clear(); this.pressed.clear(); };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  /** Actions for one player from the current key state (edges included). */
  actionsFor(map) {
    const a = blankActions();
    for (const [action, codes] of Object.entries(map)) {
      for (const code of codes) {
        if (this.down.has(code)) a[action] = true;
      }
    }
    for (const [action, codes] of Object.entries(map)) {
      for (const code of codes) {
        if (this.pressed.has(code)) a[action] = true;
      }
    }
    return a;
  }

  /** Edge-triggered buttons only: did this code go down since the last frame? */
  wasPressed(code) { return this.pressed.has(code); }

  /** Clear the edge set; the world calls this once per frame after reading. */
  endFrame() { this.pressed.clear(); }
}
