import { useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, GripVertical } from "lucide-react";
import type { Block } from "./catalog";

export const DRAG_THRESHOLD = 52;
export function horizontalIntent(dx: number, dy: number) {
  return Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2;
}
export function evidenceLabel(kind: Block["kind"]) {
  return kind === "primary"
    ? "Achebe · quotation"
    : kind === "critic"
      ? "Critical reading · paraphrase"
      : "Scene evidence · paraphrase";
}

export function ReaderEvidence({
  block,
  index,
  chapter,
  opening,
  onOpen,
}: {
  block: Block;
  index: number;
  chapter: number;
  opening: boolean;
  onOpen: () => void;
}) {
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    dx: number;
    dragging: boolean;
    vertical: boolean;
  } | null>(null);
  const suppressClickUntil = useRef(0);
  const [dragging, setDragging] = useState(false);
  return (
    <button
      type="button"
      id={`reader-evidence-${chapter}-${index}`}
      data-evidence-index={index}
      className={`reader-evidence${dragging ? " is-dragging" : ""}${opening ? " is-opening" : ""}`}
      style={{ "--drag-x": "0px" } as CSSProperties}
      aria-label={`Open annotation ${index + 1}: ${block.group}`}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0 || opening) return;
        gesture.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          dx: 0,
          dragging: false,
          vertical: false,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId || g.vertical) return;
        const dx = e.clientX - g.x,
          dy = e.clientY - g.y;
        if (!g.dragging && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          g.vertical = true;
          return;
        }
        if (!g.dragging && horizontalIntent(dx, dy)) {
          g.dragging = true;
          setDragging(true);
        }
        if (g.dragging) {
          g.dx = dx;
          e.currentTarget.style.setProperty(
            "--drag-x",
            `${Math.max(-130, Math.min(130, dx))}px`
          );
        }
      }}
      onPointerUp={e => {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId) return;
        gesture.current = null;
        setDragging(false);
        e.currentTarget.style.setProperty("--drag-x", "0px");
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
        if (g.dragging || g.vertical) {
          suppressClickUntil.current = Date.now() + 500;
          if (g.dragging && Math.abs(g.dx) >= DRAG_THRESHOLD) onOpen();
        }
      }}
      onPointerCancel={e => {
        gesture.current = null;
        setDragging(false);
        suppressClickUntil.current = Date.now() + 500;
        e.currentTarget.style.setProperty("--drag-x", "0px");
      }}
      onLostPointerCapture={e => {
        if (gesture.current) {
          gesture.current = null;
          setDragging(false);
          suppressClickUntil.current = Date.now() + 500;
          e.currentTarget.style.setProperty("--drag-x", "0px");
        }
      }}
      onClick={e => {
        if (e.detail === 0 || Date.now() >= suppressClickUntil.current)
          onOpen();
      }}
    >
      <span className="reader-evidence__number">
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="reader-evidence__body">
        <span className="reader-evidence__kind">
          {evidenceLabel(block.kind)}
        </span>
        <strong>{block.group}</strong>
        <span className="reader-evidence__excerpt">
          {block.kind === "primary" ? `“${block.passage}”` : block.passage}
        </span>
        <span className="reader-evidence__locator">{block.locator}</span>
      </span>
      <span className="reader-evidence__handle" aria-hidden="true">
        <GripVertical size={17} />
        <ArrowUpRight size={20} />
      </span>
    </button>
  );
}
