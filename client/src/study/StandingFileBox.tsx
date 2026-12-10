import { useEffect, useId, useRef, useState } from "react";
import { scenes } from "./catalog";
import "./file-box.css";

type V3 = readonly [number, number, number];
type Projection = (x: number, up: number, depth: number) => [number, number];
// One orthographic camera for the whole object. Positive depth runs from the lip
// to the back of the drawer; negative screen Y is physically higher. No stacked rows.
function camera(turn: number, tilt: number): Projection {
  const a = ((26 + 3.4 * turn) * Math.PI) / 180;
  const b = ((26 + 2.8 * tilt) * Math.PI) / 180;
  const c = Math.cos(a),
    s = Math.sin(a),
    h = Math.cos(b),
    v = Math.sin(b);
  return (x, up, depth) => [
    314 + c * (x - 178) + s * (depth - 140),
    344 + v * (s * (x - 178) - c * (depth - 140)) - h * up,
  ];
}
function plane(p: Projection, at: V3, vertical = true, lean = 0) {
  const [x, y, z] = at,
    o = p(x, y, z),
    a = p(x + 1, y, z),
    b = vertical ? p(x, y - 1, z - lean) : p(x, y, z + 1);
  return `matrix(${a[0] - o[0]} ${a[1] - o[1]} ${b[0] - o[0]} ${b[1] - o[1]} ${o[0]} ${o[1]})`;
}
function points(p: Projection, vs: V3[]) {
  return vs.map(pt => p(...pt).join(",")).join(" ");
}
const papers = ["#cecac0", "#bcb9b1", "#e2dfd6", "#c4c1b6", "#d6d2c8"];
const n2 = (n: number) => String(n).padStart(2, "0");
function tabShape(
  width: number,
  height: number,
  tabX: number,
  tabW: number,
  lip: number
) {
  return `M 0,4 Q 0,0 4,0 H ${tabX - 7} Q ${tabX - 3},0 ${tabX - 1},-4 L ${tabX + 4},${4 - lip} Q ${tabX + 6},${-lip} ${tabX + 11},${-lip} H ${tabX + tabW - 8} Q ${tabX + tabW - 4},${-lip} ${tabX + tabW - 2},${4 - lip} L ${tabX + tabW + 4},-3 Q ${tabX + tabW + 6},0 ${tabX + tabW + 10},0 H ${width - 4} Q ${width},0 ${width},4 V ${height} H 0 Z`;
}
export function StandingFileBox({
  active,
  opening,
  onOpen,
}: {
  active: number;
  opening: number | null;
  onOpen: (n: number) => void;
}) {
  const uid = useId().replace(/[^\w-]/g, "");
  const fill = (n: string) => `url(#${uid}-${n})`;
  const [orbit, setOrbit] = useState({ x: 0, y: 0 });
  const wanted = useRef({ x: 0, y: 0 }),
    current = useRef({ x: 0, y: 0 }),
    raf = useRef(0);
  const move = (x: number, y: number) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    wanted.current = { x, y };
    if (raf.current) return;
    const step = () => {
      const c = current.current,
        t = wanted.current;
      const d = Math.abs(t.x - c.x) + Math.abs(t.y - c.y);
      if (d < 0.008) {
        current.current = t;
        setOrbit(t);
        raf.current = 0;
        return;
      }
      const next = { x: c.x + (t.x - c.x) * 0.18, y: c.y + (t.y - c.y) * 0.18 };
      current.current = next;
      setOrbit(next);
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const p = camera(orbit.x, orbit.y),
    quad = (v: V3[]) => points(p, v),
    reverse = [...scenes].reverse();
  return (
    <svg
      className="filebox"
      viewBox="32 4 568 452"
      aria-hidden="true"
      focusable="false"
      onPointerLeave={() => move(0, 0)}
      onPointerMove={e => {
        if (e.pointerType !== "mouse" || opening) return;
        const r = e.currentTarget.getBoundingClientRect();
        move(
          Math.max(-1, Math.min(1, (2 * (e.clientX - r.left)) / r.width - 1)),
          Math.max(-1, Math.min(1, (2 * (e.clientY - r.top)) / r.height - 1))
        );
      }}
    >
      <defs>
        <linearGradient id={`${uid}-front`} x2="0.93" y2="1">
          <stop stopColor="#494945" />
          <stop offset=".37" stopColor="#3a3b39" />
          <stop offset="1" stopColor="#282927" />
        </linearGradient>
        <linearGradient id={`${uid}-side`} x2="1" y2=".4">
          <stop stopColor="#272825" />
          <stop offset="1" stopColor="#434540" />
        </linearGradient>
        <linearGradient id={`${uid}-steel`} x2=".16" y2="1">
          <stop stopColor="#e9e7e0" />
          <stop offset=".28" stopColor="#787971" />
          <stop offset=".5" stopColor="#a3a49b" />
          <stop offset=".74" stopColor="#70726a" />
          <stop offset="1" stopColor="#dbdbd3" />
        </linearGradient>
        <linearGradient id={`${uid}-cover`} x1="0" y1="0" x2=".92" y2=".91">
          <stop stopColor="#fb6935" />
          <stop offset=".54" stopColor="#f25623" />
          <stop offset="1" stopColor="#d34b20" />
        </linearGradient>
        <linearGradient id={`${uid}-shade`} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".11" />
          <stop offset=".28" stopColor="#46432e" stopOpacity="0" />
          <stop offset=".75" stopColor="#433b2b" stopOpacity=".13" />
          <stop offset="1" stopColor="#1f1f18" stopOpacity=".32" />
        </linearGradient>
        <pattern
          id={`${uid}-fiber`}
          patternUnits="userSpaceOnUse"
          width="12"
          height="11"
        >
          <path
            d="m1 3 1 .15m5 5 1.8 -.1m3-6 .7 .2"
            stroke="#383322"
            opacity=".12"
            strokeWidth=".6"
          />
        </pattern>
        <filter
          id={`${uid}-soft`}
          x="-35%"
          y="-100%"
          width="170%"
          height="300%"
        >
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g pointerEvents="none">
        <polygon
          points={quad([
            [-4, -7, -13],
            [375, -7, -13],
            [379, -7, 300],
            [-4, -7, 300],
          ])}
          fill="#363128"
          opacity=".23"
          filter={fill("soft")}
        />
        <polygon
          points={quad([
            [0, 0, 0],
            [364, 0, 0],
            [364, 0, 285],
            [0, 0, 285],
          ])}
          fill="#222320"
        />
        <polygon
          points={quad([
            [0, 0, 285],
            [0, 147, 285],
            [364, 147, 285],
            [364, 0, 285],
          ])}
          fill="#40423e"
          stroke="#5a5c55"
          strokeWidth="1.6"
        />
        <polygon
          points={quad([
            [0, 0, 0],
            [0, 89, 0],
            [0, 147, 285],
            [0, 0, 285],
          ])}
          fill="#3d3f3b"
        />
        <polyline
          points={quad([
            [0, 89, 0],
            [0, 147, 285],
            [364, 147, 285],
          ])}
          fill="none"
          stroke="#78796f"
          strokeWidth="3"
        />
      </g>
      {reverse.map(s => {
        const idx = s.chapter - 1,
          depth = 15 + idx * 20.2,
          selected = s.chapter === active,
          lifting = s.chapter === opening;
        const x = 6 + (idx % 3) * 1.4,
          w = 348,
          h = 172,
          tx = 12 + [0, 1, 2, 3, 4][idx % 5] * 64,
          tw = 55;
        const top = 184 + (idx % 3) * 1.7,
          outline = tabShape(w, h, tx, tw, 18);
        // Each file has its own rear board, sheets and pocket, all upright. Later
        // DOM siblings are nearer to the viewer and naturally mask the files behind.
        return (
          <g
            key={s.chapter}
            className={`filebox-file${selected ? " is-active" : ""}${lifting ? " is-pulling" : ""}`}
            data-box-folder={s.chapter}
            onClick={() => !opening && onOpen(s.chapter)}
          >
            <title>{`Chapter ${s.chapter}: ${s.title}`}</title>
            <g transform={plane(p, [x, top, depth + 4.5], true, 0.065)}>
              <path
                d={outline}
                fill={selected ? "#ee6a36" : papers[idx % 5]}
                stroke="#8e8d82"
                strokeWidth="1"
              />
              <path d={outline} fill={fill("fiber")} />
              <path
                d={`M ${tx + 7},-15 H ${tx + tw - 7}`}
                stroke={selected ? "#ffba84" : "#f3f2e8"}
                strokeWidth="1"
              />
              <text
                x={tx + tw / 2}
                y="-4.5"
                textAnchor="middle"
                fill="#25251f"
                fontSize="12"
                fontWeight="700"
                letterSpacing="1.3"
                fontFamily="monospace"
              >
                {n2(s.chapter)}
              </text>
            </g>
            <g transform={plane(p, [x + 3, top - 5, depth + 2.8], true, 0.052)}>
              <path
                d={`M 1,0 L ${w - 7},1 L ${w - 7},${h - 16} H 0 Z`}
                fill="#e4e1d7"
                stroke="#aaa99d"
              />
              <path
                d={`M 3,2.5 L ${w - 7},3.2 M 2,4.3 L ${w - 8},5.0`}
                stroke="#f9f7ed"
                strokeWidth="1"
              />
            </g>
            <g transform={plane(p, [x, top - 13, depth - 1], true, 0.028)}>
              <path
                d={`M 0,3 Q 0,0 4,0 L 76,0 Q 80,0 83,3 L 87,7 H ${w - 4} Q ${w},7 ${w},11 V ${h - 9} H 0 Z`}
                fill={selected ? fill("cover") : papers[(idx + 2) % 5]}
                stroke={selected ? "#ba481f" : "#959589"}
                strokeWidth="1.2"
              />
              <rect
                x="1"
                y="8"
                width={w - 2}
                height={h - 19}
                fill={fill("shade")}
              />
              <rect
                x="1"
                y="8"
                width={w - 2}
                height={h - 19}
                fill={fill("fiber")}
              />
              <path
                d={`M 4 2 H 75 M 88 9 H ${w - 4}`}
                stroke={selected ? "#ffae85" : "#f4f2e7"}
                fill="none"
              />
              <g fill={selected ? "#442618" : "#54544c"}>
                <text
                  x="21"
                  y="38"
                  fontFamily="monospace"
                  fontSize="7.8"
                  letterSpacing="1.6"
                >
                  BEYOND THE PAGE / CHAPTER FILE
                </text>
                <path
                  d="M21 45h302"
                  stroke="currentColor"
                  opacity=".27"
                  strokeWidth=".85"
                />
                <text
                  x="18"
                  y="116"
                  fontSize="78"
                  letterSpacing="-5"
                  fontFamily="Georgia,serif"
                >
                  {n2(s.chapter)}
                </text>
                <text
                  x="107"
                  y="77"
                  fontFamily="Georgia,serif"
                  fontSize="16.5"
                  fontStyle="italic"
                >
                  A Man of the People
                </text>
                <text
                  x="108"
                  y="93"
                  fontFamily="monospace"
                  fontSize="7.5"
                  letterSpacing="1.6"
                >
                  CHINUA ACHEBE · 1966
                </text>
              </g>
            </g>
          </g>
        );
      })}
      <g pointerEvents="none">
        <polygon
          points={quad([
            [364, 0, 0],
            [364, 88, 0],
            [364, 147, 285],
            [364, 0, 285],
          ])}
          fill={fill("side")}
          stroke="#373934"
          strokeWidth="1.5"
        />
        <polyline
          points={quad([
            [364, 88, 0],
            [364, 147, 285],
          ])}
          stroke="#6f716a"
          strokeWidth="3"
        />
        <g transform={plane(p, [0, 89, 0])}>
          <rect
            width="364"
            height="89"
            rx="2.3"
            fill={fill("front")}
            stroke="#383933"
            strokeWidth="1.6"
          />
          <path d="M 2 2 H 362" stroke="#929388" strokeWidth="2" />
          <path d="M 4 85 H 360" stroke="#222320" strokeWidth="2" />
          <rect
            x="113"
            y="23"
            width="140"
            height="35"
            rx="3.4"
            fill="#232420"
          />
          <rect
            x="112"
            y="20"
            width="140"
            height="35"
            rx="3"
            fill={fill("steel")}
            stroke="#20211d"
            strokeWidth="1.2"
          />
          <rect
            x="119"
            y="25"
            width="126"
            height="24"
            rx=".6"
            fill="#ccc9bd"
            stroke="#5b5e55"
            strokeWidth="1.7"
          />
          <path d="M120 27h123" stroke="#96958a" strokeWidth="1.4" />
          <text
            x="182"
            y="41"
            textAnchor="middle"
            fill="#383932"
            fontFamily="monospace"
            fontSize="10"
            fontWeight="600"
            letterSpacing="2.3"
          >
            CHAPTERS / 13
          </text>
          {[12, 352].map(k => (
            <g key={k}>
              <circle cx={k} cy="14" r="3" fill="#20221e" />
              <circle cx={k - 0.4} cy="13.5" r="2.3" fill="#76796d" />
              <path d={`M${k - 1.4} 14.4 l2.2 -1.9`} stroke="#46473f" />
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}
