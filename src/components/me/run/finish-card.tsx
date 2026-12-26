import { useEffect, useRef } from "react";
import { ROUTE, bangkokNow } from "./route";
import { LEAD, at } from "./scene/path.js";

/** What the visitor ran, for the card at the finish. */
export type Finish = { metres: number; seconds: number; closing: boolean };

// The route seen from above, turned so it runs left to right (north to the right). It is long and nearly straight, so its bends
// are drawn 2.5 times wider than they are, or the S bridge and the turns over the lake would not show.
const W = 300,
  H = 64,
  PAD = 7;
const LINE = (() => {
  const pts: [number, number][] = [];
  for (let m = 0; m <= ROUTE; m += 4) {
    const [x, z] = at(m - LEAD);
    pts.push([-z, x * 2.5]);
  }
  const us = pts.map((p) => p[0]),
    vs = pts.map((p) => p[1]),
    u0 = Math.min(...us),
    v0 = Math.min(...vs),
    k = Math.min(
      (W - 2 * PAD) / (Math.max(...us) - u0),
      (H - 2 * PAD) / (Math.max(...vs) - v0),
    ),
    dv = (H - (Math.max(...vs) - v0) * k) / 2;
  const xy = pts.map(([u, v]) => [PAD + (u - u0) * k, dv + (v - v0) * k]);
  return {
    d: "M" + xy.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L"),
    start: xy[0],
    end: xy[xy.length - 1],
  };
})();

const clock = (s: number) => {
  const t = Math.round(s),
    h = Math.floor(t / 3600),
    m = Math.floor((t % 3600) / 60),
    ss = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

// named like a run in a training log, by the hour in Bangkok
const name = () => {
  const h = Number(bangkokNow().text.slice(0, 2));
  const part =
    h >= 5 && h < 12
      ? "Morning"
      : h < 17 && h >= 12
        ? "Afternoon"
        : h < 21 && h >= 17
          ? "Evening"
          : "Night";
  return `${part} run in Bangkok`;
};

const DRAW = 1400; // ms for the line to run from start to finish

/**
 * The summary at the finish, like a run saved in a training app: the route drawn in orange, then distance, pace and time.
 * The controller decides when it shows and when it goes; the line draws itself, unless motion is reduced.
 */
export default function FinishCard({ finish }: { finish: Finish | null }) {
  const line = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const open = !!finish;

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = line.current?.animate(
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: DRAW, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" },
    );
    const b = dot.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 200,
      delay: DRAW - 100,
      fill: "both",
    });
    return () => {
      a?.cancel();
      b?.cancel();
    };
  }, [open]);

  if (!finish) return null;
  const km = finish.metres / 1000;
  const pace = km > 0.05 ? clock(finish.seconds / km) : "–";
  const stats = [
    ["Distance", `${km.toFixed(2)} km`],
    ["Pace", `${pace} /km`],
    ["Time", clock(finish.seconds)],
  ];

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4 pb-[12vh]">
      <section
        role="status"
        aria-label="Run summary"
        style={{ opacity: finish.closing ? 0 : 1 }}
        className="w-full max-w-[360px] rounded-2xl bg-[#0d1110]/85 px-5 pb-5 pt-4 shadow-[0_8px_40px_rgba(0,0,0,.45)] transition-opacity duration-[400ms] motion-reduce:transition-none"
      >
        <p className="font-semibold">{name()}</p>
        <p className="text-[14px] text-[#dfe4df]">
          MRT Lumphini to Benjakitti Park
        </p>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          aria-hidden="true"
          className="my-3 block w-full"
        >
          <path
            d={LINE.d}
            fill="none"
            stroke="rgba(255,255,255,.14)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            ref={line}
            d={LINE.d}
            pathLength={1}
            strokeDasharray="1 1"
            fill="none"
            stroke="#ff6a1a"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx={LINE.start[0]}
            cy={LINE.start[1]}
            r="4.5"
            fill="#fff"
            stroke="#ff6a1a"
            strokeWidth="2"
          />
          <circle
            ref={dot}
            cx={LINE.end[0]}
            cy={LINE.end[1]}
            r="5"
            fill="#ff6a1a"
            stroke="#fff"
            strokeWidth="2"
          />
        </svg>
        <dl className="grid grid-cols-3 gap-3">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13px] text-[#dfe4df]">{label}</dt>
              <dd className="text-[22px] font-semibold tabular-nums leading-tight">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
