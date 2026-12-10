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
/** Front stack peels top-first; the back stack builds bottom-first.
 * Switch ordering only at the edge-on pose (zero projected page area).
 * Explicit face visibility also avoids thin-edge backface raster glitches. */
export function sheetPose(angle: number, index: number) {
  const back = angle < -90;
  return {
    order: back ? 10 + index : 90 - index,
    front: angle > -90 ? "visible" : "hidden",
    back: back ? "visible" : "hidden",
  } as const;
}
export function atFrame(start: Box, end: Box, t: number) {
  const e = ease(t / 0.89);
  const w = start.w * (1 - e) + end.w * e;
  const h = start.h * (1 - e) + end.h * e;
  const x = start.x + (end.x - start.x) * e;
  const y = start.y + (end.y - start.y) * e;
  const cover = -180 * ease((t - 0.03) / 0.38);
  const leaves = Array.from(
    { length: 7 },
    (_, i) => -180 * ease((t - (0.115 + i * 0.077)) / 0.39)
  );
  return {
    x,
    y,
    w,
    h,
    angle: -8 * (1 - e),
    cover,
    coverPose: { ...sheetPose(cover, -1), order: cover < -90 ? 3 : 100 },
    content: ease((t - 0.66) / 0.32),
    leaves,
    leafPoses: leaves.map(sheetPose),
  };
}
