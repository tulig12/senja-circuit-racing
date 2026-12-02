// Keyboard + mouse input for Senja Circuit. Arrow keys / WASD drive, Space
// or a mouse click fires the nitro boost, Enter starts, R restarts, P pauses,
// M mutes. Also exposes a tiny "pressed once" edge for menu keys.

export function createInput(canvas) {
  const keys = new Set();
  const once = new Set();
  let mouseBoost = false;
  let clicked = false;

  const CODE = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'boost',
  };

  function onDown(e) {
    if (e.repeat) return;
    const action = CODE[e.code];
    if (action) {
      keys.add(action);
      if (action === 'boost') once.add('boost');
      e.preventDefault();
    }
    if (e.code === 'Enter') once.add('enter');
    if (e.code === 'KeyR') once.add('restart');
    if (e.code === 'KeyP') once.add('pause');
    if (e.code === 'KeyM') once.add('mute');
  }
  function onUp(e) {
    const action = CODE[e.code];
    if (action) keys.delete(action);
  }
  function onMouseDown(e) {
    mouseBoost = true;
    clicked = true;
    once.add('boost');
    e.preventDefault();
  }
  function onMouseUp() { mouseBoost = false; }

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    get up() { return keys.has('up'); },
    get down() { return keys.has('down'); },
    get left() { return keys.has('left'); },
    get right() { return keys.has('right'); },
    get boostHeld() { return keys.has('boost') || mouseBoost; },
    get clicked() { return clicked; },
    consume(name) {
      if (once.has(name)) { once.delete(name); return true; }
      return false;
    },
    consumeClick() {
      const c = clicked;
      clicked = false;
      return c;
    },
    clearClick() { clicked = false; },
  };
}
