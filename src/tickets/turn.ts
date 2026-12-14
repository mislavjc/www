import { shows } from './shows';

export const wrap = (n: number) => ((((n - 1) % shows.length) + shows.length) % shows.length) + 1;
export const offset = (from: number, to: number) => {
  const forward = wrap(to - from + 1) - 1;
  return forward > shows.length / 2 ? forward - shows.length : forward;
};

export function fanFrame(aspect: number) {
  const vertical = aspect < 1.32;
  const width = vertical ? Math.max(0.103, 0.152 * aspect) : Math.max(0.247, 0.11 * aspect);
  return { vertical, width, step: (vertical ? 0.094 : 0.18) / (2 * width) };
}

export function fanPlace(rank: number, number: number, vertical: boolean) {
  const r = Math.abs(rank),
    side = Math.sign(rank);
  const u = Math.max(0, Math.min(1, r - 0.5));
  const spread = u * u * (3 - 2 * u);
  const shoulder = Math.min(1, Math.max(0, (r - 0.37) / 0.32));
  const reach = Math.min(0.37, r) + 0.32 * shoulder * (1 - shoulder * 0.5);
  const edge = vertical ? 0.094 * reach + 0.019 * spread : 0.18 * reach + 0.04 * spread;
  const yaw = ((number % 5) - 2) * 0.008 * (1 - spread);
  const height = 0.0008 + 0.00125 * (2.5 - r) + 0.00055 * Math.sin(r * Math.PI) ** 2;
  return vertical
    ? {
        x: side * (0.006 * reach + 0.003 * spread),
        z: side * edge,
        angle: side * (0.05 * reach + 0.035 * spread) + yaw,
        height,
      }
    : {
        x: side * edge,
        z: 0.005 * reach + 0.011 * spread,
        angle: -side * (0.15 * reach + 0.115 * spread) + yaw,
        height,
      };
}

export function swipeSteps(distance: number, velocity: number) {
  if (Math.abs(distance) < 0.055) return 0;
  if (distance * velocity < -0.14 && Math.abs(distance) < 0.75) return 0;
  if (Math.abs(distance) < 0.3 && Math.abs(velocity) < 1.15) return 0;
  return Math.sign(distance) * Math.max(1, Math.round(Math.abs(distance)));
}

export function ticketTurn(
  focus: (n: number) => void,
  anchor: (n: number) => void,
  spread: (progress: number, direction: number) => void,
) {
  let target = 0;
  let active = false;
  let position = 0;
  let origin = 0;
  let velocity = 0;
  let grab: number | undefined;
  let motion: { start: number; duration: number; from: number; tangent: number } | undefined;

  function draw() {
    const delta = position - origin;
    spread(Math.abs(delta), Math.sign(delta) || 1);
  }
  function settle(now: number) {
    grab = undefined;
    const distance = target - position;
    const duration = Math.min(455, 130 + 190 * Math.sqrt(Math.abs(distance)));
    const tangent = Math.max(-0.3, Math.min(0.3, (velocity * duration) / 1000));
    motion = {
      start: now,
      duration,
      from: position,
      tangent:
        distance * tangent > 0 ? Math.min(2 * Math.abs(distance), Math.abs(tangent)) * Math.sign(distance) : tangent,
    };
  }
  function show(n: number, now: number, instant = false) {
    if (!active || !n || instant) {
      active = !!n;
      motion = grab = undefined;
      position = target = origin = n;
      velocity = 0;
      focus(n);
      draw();
      return;
    }
    if (!motion && grab === undefined) {
      origin = target;
      anchor(wrap(origin));
    }
    target += offset(target, n);
    focus(n);
    settle(now);
  }
  function drag(amount: number, now: number, speed = 0) {
    if (!active) return;
    if (!amount) {
      if (grab !== undefined) {
        velocity = 0;
        settle(now);
      }
      return;
    }
    if (grab === undefined) {
      grab = position;
      origin = target;
      anchor(wrap(origin));
      motion = undefined;
    }
    position = grab + amount;
    velocity = speed;
    focus(wrap(origin + Math.sign(amount) * Math.ceil(Math.abs(amount))));
    if (grab === origin) spread(Math.abs(amount), Math.sign(amount));
    else draw();
  }
  function update(now: number) {
    if (!motion) return false;
    const { start, duration, from, tangent } = motion;
    const t = Math.max(0, (now - start) / duration);
    if (t >= 1) {
      motion = undefined;
      position = origin = target;
      velocity = 0;
      focus(wrap(target));
      draw();
      return false;
    }
    const delta = target - from;
    const ease = t * t * (3 - 2 * t) + 2 * t * t * (1 - t) ** 2;
    position = from + delta * ease + tangent * t * (1 - t) ** 2;
    velocity = ((delta * t * (1 - t) * (10 - 8 * t) + tangent * (1 - t) * (1 - 3 * t)) * 1000) / duration;
    draw();
    return true;
  }
  return { show, drag, update };
}
