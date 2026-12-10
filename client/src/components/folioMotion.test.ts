import { describe, expect, it } from "vitest";
import { atFrame, bookTarget, over } from "./folioMotion";
const thumb = { x: 600, y: 150, w: 380, h: 265 };
const end = bookTarget(1440, 900);
describe("hover flipbook motion", () => {
  it("is a centred roughly 80% desktop spread", () => {
    expect(end.w / 1440).toBeCloseTo(0.82);
    expect(end.h / 900).toBeCloseTo(0.8);
    expect(end.x + end.w / 2).toBeCloseTo(720);
  });
  it("starts on the jacket and places all leaves on the right of the spine", () => {
    const f = atFrame(thumb, end, 0);
    expect(f.x).toBe(thumb.x);
    expect(f.w).toBe(thumb.w);
    expect(Math.abs(f.cover)).toBe(0);
    expect(f.leaves.every(a => a === 0)).toBe(true);
  });
  it("opens the cover ahead of seven successive turning leaves", () => {
    const f = atFrame(thumb, end, 0.4);
    expect(f.cover).toBeLessThan(f.leaves[0]);
    expect(f.leaves[0]).toBeLessThan(f.leaves[2]);
    expect(f.leaves[2]).toBeLessThan(f.leaves[4]);
    expect(Math.abs(f.leaves[6])).toBe(0);
  });
  it("finishes with every leaf turned and the chapter index visible", () => {
    const f = atFrame(thumb, end, 1);
    expect(f.cover).toBe(-180);
    expect(f.leaves).toEqual(Array(7).fill(-180));
    expect(f.content).toBe(1);
    expect(f.w).toBe(end.w);
  });
  it("has no separate jump pose when the pointer reverses the animation", () => {
    const times = [0, 0.1, 0.26, 0.45, 0.88, 1];
    const forward = times.map(t => atFrame(thumb, end, t));
    expect(times.reverse().map(t => atFrame(thumb, end, t))).toEqual(
      forward.reverse()
    );
  });
  it("keeps touch controls inside the viewport without a hidden corner trigger", () => {
    const e = bookTarget(390, 844);
    expect(over({ x: 195, y: 422 }, e)).toBe(true);
    expect(over({ x: 0, y: 0 }, e)).toBe(false);
    expect(e.w).toBeLessThan(390);
    expect(e.h).toBeLessThan(844);
  });
});
