export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export const unit = (n: number) => Math.min(1, Math.max(0, n));
export const ease = (n: number) => {
  const t = unit(n);
  return t * t * (3 - 2 * t);
};
export function bookTarget(w: number, h: number): Box {
  const narrow = w < 680;
  const width = w * (narrow ? 0.94 : 0.82);
  const height = h * (narrow ? 0.77 : 0.8);
  return { x: (w - width) / 2, y: (h - height) / 2, w: width, h: height };
}
export function over(point: Point, box: Box, slop = 0) {
  return (
    point.x >= box.x - slop &&
    point.x <= box.x + box.w + slop &&
    point.y >= box.y - slop &&
    point.y <= box.y + box.h + slop
  );
}
export function atFrame(start: Box, end: Box, t: number) {
  const e = ease(t / 0.89);
  const w = start.w * (1 - e) + end.w * e;
  const h = start.h * (1 - e) + end.h * e;
  const x = start.x + (end.x - start.x) * e;
  const y = start.y + (end.y - start.y) * e;
  return {
    x,
    y,
    w,
    h,
    angle: -8 * (1 - e),
    cover: -180 * ease((t - 0.03) / 0.38),
    content: ease((t - 0.66) / 0.32),
    leaves: Array.from(
      { length: 7 },
      (_, i) => -180 * ease((t - (0.115 + i * 0.077)) / 0.39)
    ),
  };
}
