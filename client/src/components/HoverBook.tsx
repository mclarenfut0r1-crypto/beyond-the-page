import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { FlipbookArtwork } from "./FlipbookArtwork";
import {
  atFrame,
  bookTarget,
  ease,
  over,
  unit,
  type Box,
  type Point,
} from "./folioMotion";
import "./hover-book.css";

type InputMode = "hover" | "keyboard" | "touch";
const duration = 1380;
function geometry(anchor: HTMLElement) {
  const r = anchor.getBoundingClientRect();
  return {
    origin: { x: r.left, y: r.top, w: r.width, h: r.height },
    start: { x: r.left - r.width, y: r.top, w: r.width * 2, h: r.height },
    target: bookTarget(window.innerWidth, window.innerHeight),
  };
}
export function HoverBook({
  onChooseChapter,
}: {
  onChooseChapter: (n: number) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const portal = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [readable, setReadable] = useState(false);
  const state = useRef({
    active: false,
    suppressed: false,
    mode: "hover" as InputMode,
    dir: 1 as 1 | -1,
    t: 0,
    ready: false,
    reduced: false,
    origin: null as Box | null,
    start: null as Box | null,
    target: null as Box | null,
    frame: null as Box | null,
    raf: 0,
    last: 0,
    leave: 0,
    needsFocus: false,
  });
  const tickRef = useRef<(time: number) => void>(() => {});
  const wake = useCallback(() => {
    const m = state.current;
    if (m.active && !m.raf) {
      m.last = 0;
      m.raf = requestAnimationFrame(time => tickRef.current(time));
    }
  }, []);
  const clearLeave = useCallback(() => {
    window.clearTimeout(state.current.leave);
    state.current.leave = 0;
  }, []);
  const reverse = useCallback(
    (suppress = false) => {
      const m = state.current;
      if (!m.active) return;
      clearLeave();
      if (suppress) m.suppressed = true;
      m.dir = -1;
      if (m.ready) {
        m.ready = false;
        setReadable(false);
      }
      if (portal.current) portal.current.dataset.closing = "true";
      wake();
    },
    [clearLeave, wake]
  );
  const enter = useCallback(
    (mode: InputMode) => {
      const m = state.current;
      if (!trigger.current || (mode === "hover" && m.suppressed)) return;
      clearLeave();
      m.mode = mode;
      m.dir = 1;
      m.needsFocus = mode === "keyboard";
      m.suppressed = false;
      if (!m.active) {
        Object.assign(m, geometry(trigger.current));
        m.t = 0;
        m.ready = false;
        m.active = true;
        m.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        setMounted(true);
      } else {
        if (portal.current) portal.current.dataset.closing = "false";
        wake();
      }
    },
    [clearLeave, wake]
  );
  useLayoutEffect(() => {
    tickRef.current = (now: number) => {
      const m = state.current;
      m.raf = 0;
      if (
        !m.active ||
        !stage.current ||
        !portal.current ||
        !m.start ||
        !m.target
      )
        return;
      const dt = m.last ? Math.max(0, Math.min(now - m.last, 54)) : 0;
      m.last = now;
      m.t = m.reduced
        ? m.dir === 1
          ? 1
          : 0
        : unit(m.t + (m.dir * dt) / (m.dir === 1 ? duration : 990));
      const f = atFrame(m.start, m.target, m.t);
      m.frame = f;
      const el = stage.current;
      const style = el.style;
      // Layout only the final-size spread. Its outer compositor transform interpolates
      // from the original jacket; all page turns are nested 3D transforms in that space.
      style.width = `${m.target.w}px`;
      style.height = `${m.target.h}px`;
      style.transform = `translate3d(${f.x}px,${f.y}px,0) scale(${f.w / m.target.w},${f.h / m.target.h})`;
      style.setProperty("--f-angle", `${f.angle}deg`);
      style.setProperty("--f-open", String(m.t));
      style.setProperty("--f-cover", `${f.cover}deg`);
      style.setProperty("--f-content", String(f.content));
      style.setProperty("--f-cover-order", String(f.coverPose.order));
      style.setProperty("--f-cover-front", f.coverPose.front);
      style.setProperty("--f-cover-back", f.coverPose.back);
      f.leaves.forEach((a, i) => {
        style.setProperty(`--f-leaf-${i}`, `${a}deg`);
        style.setProperty(`--f-leaf-order-${i}`, String(f.leafPoses[i].order));
        style.setProperty(`--f-leaf-front-${i}`, f.leafPoses[i].front);
        style.setProperty(`--f-leaf-back-${i}`, f.leafPoses[i].back);
      });
      el.dataset.phase = m.dir < 0 ? "closing" : m.t === 1 ? "open" : "opening";
      portal.current.style.setProperty("--hb-dim", String(ease(m.t / 0.8)));
      if (m.t === 0 && m.dir === -1) {
        m.active = false;
        m.last = 0;
        m.ready = false;
        m.frame = null;
        m.needsFocus = false;
        setReadable(false);
        setMounted(false);
        return;
      }
      if (m.t === 1 && m.dir === 1) {
        if (!m.ready) {
          m.ready = true;
          setReadable(true);
        }
        return;
      }
      m.raf = requestAnimationFrame(time => tickRef.current(time));
    };
  });
  useLayoutEffect(() => {
    if (!mounted) return;
    const m = state.current;
    m.last = 0;
    tickRef.current(performance.now());
    return () => {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      clearLeave();
    };
  }, [mounted, clearLeave]);
  useEffect(() => {
    if (readable && state.current.needsFocus) {
      state.current.needsFocus = false;
      stage.current
        ?.querySelector<HTMLElement>("button:not([disabled])")
        ?.focus({ preventScroll: true });
    }
  }, [readable]);
  useEffect(() => {
    if (!mounted) return;
    const m = state.current;
    function inBook(p: Point) {
      if (!m.frame || !m.origin) return false;
      // During lift-off keep the launch point alive, so a stationary mouse cannot
      // fall through the gap while the jacket travels to the centre of the viewport.
      if (over(p, m.origin, 6) && m.t < 0.995) return true;
      const f = m.frame;
      const extension = ease((m.t - 0.09) / 0.49);
      const left = f.x + f.w * 0.5 * (1 - extension);
      return over(p, { x: left, y: f.y, w: f.x + f.w - left, h: f.h }, 3);
    }
    function pointer(event: PointerEvent) {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      if (m.mode !== "hover" || !m.active) return;
      const p = { x: event.clientX, y: event.clientY };
      if (m.origin && !over(p, m.origin, 8)) m.suppressed = false;
      if (inBook(p)) {
        clearLeave();
        if (m.dir === -1 && !m.suppressed) {
          m.dir = 1;
          if (portal.current) portal.current.dataset.closing = "false";
          wake();
        }
      } else if (!m.leave && m.dir === 1) {
        m.leave = window.setTimeout(() => {
          m.leave = 0;
          reverse();
        }, 80);
      }
    }
    function outside(event: PointerEvent) {
      if (!event.relatedTarget && m.mode === "hover") reverse();
    }
    function down(event: PointerEvent) {
      if (m.mode === "hover") return;
      const node = event.target as Node;
      if (!stage.current?.contains(node) && !trigger.current?.contains(node))
        reverse(true);
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        reverse(true);
        if (m.mode === "keyboard")
          trigger.current?.focus({ preventScroll: true });
      }
      if (event.key === "Tab" && m.dir === 1) {
        m.mode = "keyboard";
        if (!m.ready) {
          event.preventDefault();
          m.needsFocus = true;
          return;
        }
        const controls = Array.from(
          stage.current?.querySelectorAll<HTMLElement>(
            "button:not([disabled]),a[href]"
          ) ?? []
        );
        const first = controls[0],
          last = controls.at(-1);
        const focused = document.activeElement;
        if (
          !stage.current?.contains(focused) ||
          (!event.shiftKey && focused === last) ||
          (event.shiftKey && focused === first)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus({ preventScroll: true });
        }
      }
    }
    function bounds() {
      if (!trigger.current) return;
      const bounds = geometry(trigger.current);
      Object.assign(m, bounds);
      // Scrolling can move the resting jacket past a stationary pointer. Do not
      // leave its hover overlay on top of the reader after the jacket is offscreen.
      if (
        m.mode === "hover" &&
        (bounds.origin.y + bounds.origin.h <= 0 ||
          bounds.origin.y >= window.innerHeight)
      ) {
        reverse(true);
        return;
      }
      wake();
    }
    function conceal() {
      if (document.hidden) reverse(true);
    }
    window.addEventListener("pointermove", pointer, true);
    window.addEventListener("pointerout", outside);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", onBlur);
    window.addEventListener("resize", bounds);
    window.addEventListener("scroll", bounds, { passive: true });
    document.addEventListener("visibilitychange", conceal);
    function onBlur() {
      reverse(true);
    }
    return () => {
      window.removeEventListener("pointermove", pointer, true);
      window.removeEventListener("pointerout", outside);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", bounds);
      window.removeEventListener("scroll", bounds);
      document.removeEventListener("visibilitychange", conceal);
    };
  }, [mounted, reverse, clearLeave, wake]);
  const close = () => {
    if (state.current.mode === "keyboard")
      trigger.current?.focus({ preventScroll: true });
    reverse(true);
  };
  const choose = (n: number) => {
    if (!state.current.ready) return;
    reverse(true);
    onChooseChapter(n);
  };
  return (
    <div className="study-hero__display">
      <div className="study-hero__mist" aria-hidden="true" />
      <div className="study-hero__engraving" aria-hidden="true">
        {[0, 1, 2, 3, 4].map(n => (
          <span key={n} />
        ))}
      </div>
      <div className="study-hero__glass" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="study-hero__ground-shadow" aria-hidden="true" />
      <div className="hb-source">
        <div className="hb-mini" aria-hidden="true" inert data-hidden={mounted}>
          <FlipbookArtwork
            open={false}
            onChooseChapter={() => {}}
            onClose={() => {}}
          />
        </div>
        <button
          className="hb-anchor"
          ref={trigger}
          aria-label="Open the book and explore its thirteen chapters"
          aria-expanded={mounted && readable}
          aria-controls={mounted ? id : undefined}
          aria-describedby={`${id}-hint`}
          data-engaged={mounted}
          onPointerEnter={e => {
            if (
              (e.pointerType === "mouse" || e.pointerType === "pen") &&
              matchMedia("(any-hover: hover)").matches
            ) {
              if (!state.current.active) state.current.suppressed = false;
              enter("hover");
            }
          }}
          onClick={e => {
            if (e.detail === 0) enter("keyboard");
            else if (!state.current.active) enter("touch");
          }}
        />
      </div>
      <p className="study-hero__caption hb-hint" id={`${id}-hint`}>
        <span aria-hidden="true" />
        <b className="hb-hint__hover">HOVER TO OPEN THE BOOK</b>
        <b className="hb-hint__touch">TAP TO OPEN THE BOOK</b>
      </p>
      {mounted &&
        createPortal(
          <div
            className="hb-portal"
            ref={portal}
            data-reduced={state.current.reduced}
          >
            <div className="hb-scrim" aria-hidden="true" />
            <div
              ref={stage}
              className="hb-stage"
              id={id}
              role="region"
              aria-label="Book chapter index"
              tabIndex={-1}
            >
              <div className="hb-surface">
                <FlipbookArtwork
                  open={readable}
                  onChooseChapter={choose}
                  onClose={close}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
