// Keyboard and mouse input with press buffering: a snap pressed a few frames
// early still counts, so controls answer in the same frame the player expects.

const BUFFER_SECONDS = 0.11;

export function createInput(canvas, view) {
  const input = {
    keys: new Set(),
    mouse: { x: view.w / 2, y: view.h / 2, down: false, rightDown: false, inside: false },
    buffer: { snap: 0, burrow: 0, start: 0, pause: 0, restart: 0, mute: 0 },
    anyGesture: false,
    detach: null,
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.w,
      y: ((event.clientY - rect.top) / rect.height) * view.h,
    };
  }

  function onKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    input.anyGesture = true;
    if (!event.repeat) {
      if (event.code === 'Space') input.buffer.snap = BUFFER_SECONDS;
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.buffer.burrow = BUFFER_SECONDS;
      if (event.code === 'Enter') input.buffer.start = BUFFER_SECONDS;
      if (event.code === 'KeyP' || event.code === 'Escape') input.buffer.pause = BUFFER_SECONDS;
      if (event.code === 'KeyR') input.buffer.restart = BUFFER_SECONDS;
      if (event.code === 'KeyM') input.buffer.mute = BUFFER_SECONDS;
    }
    input.keys.add(event.code);
  }
  function onKeyUp(event) {
    input.keys.delete(event.code);
  }
  function onMouseMove(event) {
    const p = toLogical(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  }
  function onMouseDown(event) {
    input.anyGesture = true;
    const p = toLogical(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (event.button === 0) {
      input.mouse.down = true;
      input.buffer.snap = BUFFER_SECONDS;
      input.buffer.start = BUFFER_SECONDS;
    }
    if (event.button === 2) {
      input.mouse.rightDown = true;
      input.buffer.burrow = BUFFER_SECONDS;
    }
  }
  function onMouseUp(event) {
    if (event.button === 0) input.mouse.down = false;
    if (event.button === 2) input.mouse.rightDown = false;
  }
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onBlur() {
    input.keys.clear();
    input.mouse.down = false;
    input.mouse.rightDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('contextmenu', onContextMenu);

  input.detach = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('contextmenu', onContextMenu);
  };

  input.tickBuffers = (dt) => {
    for (const key of Object.keys(input.buffer)) {
      input.buffer[key] = Math.max(0, input.buffer[key] - dt);
    }
  };
  input.consume = (name) => {
    if (input.buffer[name] > 0) {
      input.buffer[name] = 0;
      return true;
    }
    return false;
  };
  input.moveVector = () => {
    let x = 0;
    let y = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
    return { x, y };
  };
  return input;
}
