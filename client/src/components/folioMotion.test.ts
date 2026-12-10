import { describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { FlipbookArtwork } from "./FlipbookArtwork";
import { atFrame, bookTarget, over, sheetPose } from "./folioMotion";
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
  it("changes stack order only at the edge-on pose and never shows both faces", () => {
    expect(sheetPose(-89.999, 6)).toEqual({
      order: 84,
      front: "visible",
      back: "hidden",
    });
    expect(sheetPose(-90, 6)).toEqual({
      order: 84,
      front: "hidden",
      back: "hidden",
    });
    expect(sheetPose(-90.001, 6)).toEqual({
      order: 16,
      front: "hidden",
      back: "visible",
    });
    for (let step = 0; step <= 1000; step++) {
      const f = atFrame(thumb, end, step / 1000);
      const fronts = f.leafPoses.filter(p => p.front === "visible");
      const backs = f.leafPoses.filter(p => p.back === "visible");
      expect(fronts.every(p => p.order > 80)).toBe(true);
      expect(backs.every(p => p.order >= 10 && p.order <= 16)).toBe(true);
      expect(
        f.leafPoses.every(p => p.front !== "visible" || p.back !== "visible")
      ).toBe(true);
      if (f.cover < -90) expect(f.coverPose.front).toBe("hidden");
    }
    expect(atFrame(thumb, end, 1).leafPoses.map(p => p.order)).toEqual([
      10, 11, 12, 13, 14, 15, 16,
    ]);
  });
  it("has no late reveal pose: the final sheet remains opaque and carries the left index", () => {
    const css = readFileSync(
      new URL("../flipbook-artwork.css", import.meta.url),
      "utf8"
    );
    const turningRule = css.match(
      /\.folio-art__cover,\s*\.folio-art__leaf\s*\{([^}]+)\}/
    )?.[1];
    expect(turningRule).toContain("transform-style: preserve-3d");
    expect(turningRule).not.toMatch(/(?:opacity|filter)\s*:/);
    expect(css).not.toContain("var(--f-content");
    expect(css).toMatch(/\.folio-art__index\s*\{\s*display: contents;/);
    const markup = renderToStaticMarkup(
      createElement(FlipbookArtwork, {
        open: true,
        onChooseChapter: () => {},
        onClose: () => {},
      })
    );
    const finalLeaf = markup.slice(markup.indexOf("folio-art__leaf--6"));
    expect(finalLeaf.indexOf("folio-art__page--left")).toBeGreaterThan(
      finalLeaf.indexOf("folio-art__face--back")
    );
    expect(markup).not.toContain("folio-art__board--left");
    expect(markup).not.toContain("folio-art__block--left");
    expect(markup.match(/aria-label="Chapter \d+:/g)).toHaveLength(13);
  });
  it("retains all thirteen chapter callbacks and gates input without changing printing", () => {
    const choose = vi.fn(),
      close = vi.fn();
    const controls: ReactElement<{
      onClick?: () => void;
      disabled?: boolean;
      tabIndex?: number;
      children?: unknown;
    }>[] = [];
    function visit(node: unknown) {
      if (Array.isArray(node)) {
        node.forEach(visit);
        return;
      }
      if (!node || typeof node !== "object" || !("props" in node)) return;
      const el = node as (typeof controls)[number];
      if (el.type === "button") controls.push(el);
      visit(el.props.children);
    }
    visit(
      FlipbookArtwork({ open: true, onChooseChapter: choose, onClose: close })
    );
    expect(controls).toHaveLength(14);
    controls.forEach(el => {
      expect(el.props.disabled).toBe(false);
      el.props.onClick?.();
    });
    expect(
      choose.mock.calls.map(([chapter]) => chapter).sort((a, b) => a - b)
    ).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    expect(close).toHaveBeenCalledOnce();
    controls.length = 0;
    visit(
      FlipbookArtwork({ open: false, onChooseChapter: choose, onClose: close })
    );
    expect(
      controls.every(el => el.props.disabled && el.props.tabIndex === -1)
    ).toBe(true);
  });
});
