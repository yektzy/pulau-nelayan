// Pulau Nelayan — keyboard and mouse input. No pointer lock anywhere:
// the game is played with WASD or arrow keys, E to interact, SPACE to fish,
// and mouse click-to-move as a second way to steer.
export function createInput(canvas) {
  const keys = new Set();
  const input = { click: null, interact: false, fish: false, anyKey: false };

  const keyName = (code) => {
    if (code === 'KeyW' || code === 'ArrowUp') return 'up';
    if (code === 'KeyS' || code === 'ArrowDown') return 'down';
    if (code === 'KeyA' || code === 'ArrowLeft') return 'left';
    if (code === 'KeyD' || code === 'ArrowRight') return 'right';
    return null;
  };

  window.addEventListener('keydown', (event) => {
    const name = keyName(event.code);
    if (name) {
      keys.add(name);
      event.preventDefault();
    }
    if (event.code === 'KeyE' && !event.repeat) input.interact = true;
    if (event.code === 'Space' && !event.repeat) {
      input.fish = true;
      event.preventDefault();
    }
    if (event.code === 'Enter' && !event.repeat) input.anyKey = true;
    if (event.code === 'KeyM' && !event.repeat) input.mute = !input.mute;
    if (event.code === 'KeyV' && !event.repeat) input.weather = true;
    if (event.code === 'KeyR' && !event.repeat) input.restart = true;
  });
  window.addEventListener('keyup', (event) => {
    const name = keyName(event.code);
    if (name) keys.delete(name);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    input.anyKey = true;
  });
  window.addEventListener('blur', () => keys.clear());

  // Read the held directions and clear the one-shot flags.
  input.read = () => {
    const held = {
      up: keys.has('up'),
      down: keys.has('down'),
      left: keys.has('left'),
      right: keys.has('right'),
    };
    const out = { held, interact: input.interact, fish: input.fish, anyKey: input.anyKey, restart: input.restart, mute: input.mute, weather: input.weather, click: input.click };
    input.interact = false;
    input.fish = false;
    input.anyKey = false;
    input.restart = false;
    input.weather = false;
    input.click = null;
    return out;
  };
  return input;
}
