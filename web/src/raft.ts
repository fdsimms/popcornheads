import { BARK, KHAKI } from "./outlast.ts";
import { CREAM, DARK, inkOf, mix } from "./draw.ts";

// A raft in the race (sea.tsx), from any side: logs of any length that somebody tied together, a little askew. It's drawn as it is on a canvas, because it's only ever there. As with the canoe (canoe.ts), `turn`
// is in degrees, and at 90 it's seen from behind.

/** Each log: how far to the side it is, how far it goes to the back and to the front, how thick it is, how far askew, and its color. */
const PALER = mix(BARK, CREAM, 0.2), LOGS = [[-70, 84, 96, 13, 0.05, BARK], [-43, 100, 82, 14, -0.02, PALER], [-15, 82, 100, 13, 0.01, BARK], [13, 94, 88, 14, 0.03, PALER], [41, 80, 104, 13, -0.03, BARK], [70, 106, 70, 13, 0.13, PALER]] as const;
/** How much further down something is for being closer, and how high up the logs lie. */
const DOWN = 0.36, UP = 4;

/** All of it. The ropes are in the color of whoever is on it, so it's clear whose it is from far away. */
export function drawRaft(c: CanvasRenderingContext2D, turn: number, color: string) {
  const a = (turn * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), at = (along: number, side: number, up = 0) => ({ x: along * cos - side * sin, y: (along * sin + side * cos) * DOWN - UP - up });
  const logs = LOGS.map(([side, back, front, thick, askew, color]) => ({ thick, color, side, askew, near: at(back, side + back * askew), far: at(-front, side - front * askew) }));
  const line = (p: { x: number; y: number }, q: { x: number; y: number }, color: string, wide: number) => { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); };
  c.lineCap = "round";
  for (const l of logs) line(l.near, l.far, CREAM, l.thick * 2 + 13);
  // Each is over the one behind it.
  for (const l of [...logs].sort((p, q) => p.near.y + p.far.y - q.near.y - q.far.y)) {
    const ink = inkOf(l.color);
    line(l.near, l.far, ink, l.thick * 2 + 5);
    line(l.near, l.far, l.color, l.thick * 2);
    const k = l.thick * 0.34, wide = (t: number) => ({ x: l.near.x + (l.far.x - l.near.x) * t, y: l.near.y + (l.far.y - l.near.y) * t - k });
    line(wide(0.2), wide(0.48), mix(l.color, DARK, 0.28), 2.2);
    line(wide(0.62), wide(0.8), mix(l.color, DARK, 0.28), 2.2);
    // Where it was sawn off.
    c.beginPath(); c.ellipse(l.near.x, l.near.y, l.thick * 0.8, l.thick * 0.72, 0, 0, Math.PI * 2);
    c.fillStyle = "#D9B07A"; c.fill(); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.ellipse(l.near.x, l.near.y, l.thick * 0.38, l.thick * 0.34, 0, 0, Math.PI * 2); c.lineWidth = 1.6; c.stroke();
  }
  for (const along of [52, -58]) {
    const rope = LOGS.flatMap(([side, , , thick, askew]) => { const x = side + along * askew; return [at(along, x - thick, 2), at(along, x, thick * 0.75), at(along, x + thick, 2)]; });
    for (const [ink, wide] of [[inkOf(color), 11], [color, 6.5]] as const) {
      c.strokeStyle = ink; c.lineWidth = wide; c.lineJoin = "round";
      c.beginPath(); rope.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
    }
  }
  // An end that nobody tucked in.
  const end = at(52, 70 + 52 * 0.13 + 13, 2);
  c.strokeStyle = KHAKI; c.lineWidth = 4; c.beginPath(); c.moveTo(end.x, end.y); c.quadraticCurveTo(end.x + 16, end.y + 2, end.x + 13, end.y + 18); c.stroke();
}
