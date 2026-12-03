// Keyboard, mouse and touch input. Held keys map to a driving control each frame;
// edge-triggered presses (Enter, P, R, Esc...) are queued for the screen logic.
// Touch buttons are the HUD circles from hud.js, hit-tested in logical 1280x720 space.

import { FIELD } from './config.js';
import { TOUCH_BUTTONS } from './hud.js';

export function createInput(canvas, onFirstGesture) {
  const held = new Set();
  const pressedQueue = new Set();
  const touch = {};
  let click = null;
  let gestured = false;

  const gesture = () => {
    if (!gestured) { gestured = true; onFirstGesture?.(); }
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    gesture();
    if (!event.repeat) pressedQueue.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function hitButton(p) {
    for (const btn of TOUCH_BUTTONS) {
      const dx = p.x - btn.x;
      const dy = p.y - btn.y;
      if (dx * dx + dy * dy <= (btn.r + 8) * (btn.r + 8)) return btn.id;
    }
    return null;
  }

  const activePointers = new Map();
  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const p = toLogical(event);
    click = p;
    const id = hitButton(p);
    if (id) {
      touch[id] = true;
      activePointers.set(event.pointerId, id);
    }
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!activePointers.has(event.pointerId)) return;
    const id = hitButton(toLogical(event));
    const prev = activePointers.get(event.pointerId);
    if (id !== prev) {
      if (prev) touch[prev] = false;
      if (id) touch[id] = true;
      activePointers.set(event.pointerId, id);
    }
  });
  const release = (event) => {
    const id = activePointers.get(event.pointerId);
    if (id) touch[id] = false;
    activePointers.delete(event.pointerId);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  const down = (...codes) => codes.some((c) => held.has(c));

  return {
    touch,
    /** Current driving control from keys + touch buttons. */
    control() {
      const steerKeys = (down('ArrowRight', 'KeyD') ? 1 : 0) - (down('ArrowLeft', 'KeyA') ? 1 : 0);
      const steerTouch = (touch.right ? 1 : 0) - (touch.left ? 1 : 0);
      return {
        throttle: down('ArrowUp', 'KeyW') || touch.gas ? 1 : 0,
        brake: down('ArrowDown', 'KeyS') || touch.brake ? 1 : 0,
        steer: Math.max(-1, Math.min(1, steerKeys + steerTouch)),
        drift: down('Space') || !!touch.drift,
        boost: down('ShiftLeft', 'ShiftRight', 'KeyB'),
      };
    },
    /** True once per physical press; consumed by the caller each frame. */
    pressed(code) {
      return pressedQueue.has(code);
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    endFrame() {
      pressedQueue.clear();
    },
  };
}
