import { shows } from './shows';

const wrap = (n: number) => ((n - 1 + shows.length) % shows.length) + 1;
const directionTo = (from: number, to: number) =>
  (to - from + shows.length) % shows.length <= shows.length / 2 ? 1 : -1;

export function ticketTurn(
  top: (n: number) => void,
  lift: (n: number) => void,
  bend: (progress: number, direction: number) => void,
) {
  let front = 0;
  let target = 0;
  let turn: { from: number; to: number; direction: number; progress: number; speed: number; dragging: boolean } | null =
    null;
  let last = 0;

  function begin(to: number, now: number) {
    const direction = directionTo(front, to);
    lift(front);
    top(to);
    bend(0.001, direction);
    turn = { from: front, to, direction, progress: 0, speed: 0, dragging: false };
    last = now;
  }

  function show(n: number, now: number, instant = false) {
    target = n;
    if (!front || !n || instant) {
      turn = null;
      front = n;
      top(n);
      bend(0, 1);
    } else if (turn) {
      if (turn.dragging) last = now;
      turn.dragging = false;
    } else if (front !== n) begin(n, now);
  }

  function drag(amount: number, now: number) {
    if (!front) return;
    if (turn && !turn.dragging) {
      if (!amount) return;
      front = target;
      turn = null;
    }
    if (!amount) {
      if (turn) {
        last = now;
        turn.dragging = false;
      }
      return;
    }
    const direction = Math.sign(amount);
    if (!turn || turn.direction !== direction) begin(wrap(front + direction), now);
    const sheet = turn!;
    sheet.dragging = true;
    const next = Math.min(0.94, Math.abs(amount));
    sheet.speed = Math.max(-4, Math.min(4, (next - sheet.progress) / Math.max(0.016, (now - last) / 1000)));
    sheet.progress = next;
    last = now;
    bend(next, direction);
  }

  function update(now: number) {
    if (!turn || turn.dragging) return false;
    const goal = target !== turn.from && directionTo(turn.from, target) === turn.direction ? 1 : 0;
    const queued = target !== turn.to && target !== turn.from;
    const dt = Math.max(0, (now - last) / 1000);
    last = now;
    const rate = queued ? 36 : 13;
    const delta = turn.progress - goal;
    const v = turn.speed + rate * delta;
    const decay = Math.exp(-rate * dt);
    turn.progress = Math.min(1, Math.max(0, goal + (delta + v * dt) * decay));
    turn.speed = (turn.speed - rate * v * dt) * decay;
    bend(Math.max(0.001, turn.progress), turn.direction);
    if (Math.abs(turn.progress - goal) > (queued ? 0.04 : 0.005)) return true;
    front = goal ? turn.to : turn.from;
    turn = null;
    top(front);
    bend(0, 1);
    if (target !== front) begin(target, now);
    return !!turn;
  }

  return { show, drag, update };
}
