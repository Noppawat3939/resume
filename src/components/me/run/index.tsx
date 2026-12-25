"use client";

import posterDay from "~/assets/bangkok-run/poster-day.jpg";
import posterNight from "~/assets/bangkok-run/poster-night.jpg";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ContactPanel from "./contact-panel";
import { PLACES, STOPS } from "./content";
import {
  HILL_FILL,
  HILL_LINE,
  ROUTE,
  STEP,
  STOP_COUNT,
  hillY,
  metresToPixels,
} from "./route";
import { RunController, type RunElements } from "./run-controller";
import SkillsPanel from "./skills-panel";
import { Subtitle, TitleCard, button, heading } from "./ui";

const LAST = STOP_COUNT - 1;

function Hill({
  fill,
  line,
  width,
}: {
  fill: string;
  line: string;
  width: number;
}) {
  return (
    <svg
      viewBox="0 0 495 44"
      preserveAspectRatio="none"
      className="absolute inset-0 h-full w-full"
    >
      <path d={HILL_FILL} fill={fill} />
      <path
        d={HILL_LINE}
        fill="none"
        stroke={line}
        strokeWidth={width}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function BangkokRun() {
  const els = useRef<Partial<RunElements>>({});
  const run = useRef<RunController | null>(null);
  const [auto, setAuto] = useState(false);
  const [night, setNight] = useState<boolean | null>(null); // unknown until Bangkok's clock is read
  const [status, setStatus] = useState("");

  const ref =
    <K extends keyof RunElements>(name: K) =>
    (el: RunElements[K] | null) => {
      if (el) els.current[name] = el;
    };

  useEffect(() => {
    const c = new RunController(els.current as RunElements, {
      onAuto: setAuto,
      onNight: setNight,
      onStatus: setStatus,
    });
    run.current = c;
    return () => {
      c.destroy();
      run.current = null;
    };
  }, []);

  const toggleAuto = () => run.current?.toggleAuto();

  return (
    <div
      ref={ref("scroller")}
      tabIndex={0}
      role="region"
      aria-label="Run from the Green Bridge into Benjakitti Forest Park, scroll to move, left and right arrow keys to look around"
      className="h-dvh overflow-y-auto overflow-x-hidden bg-[#0d1211] text-[17px] leading-[1.45] text-white [&_:focus-visible]:outline [&_:focus-visible]:outline-[3px] [&_:focus-visible]:outline-offset-[3px] [&_:focus-visible]:outline-white"
    >
      <div
        style={{
          height: `calc(${Math.round(metresToPixels(ROUTE))}px + 100dvh)`,
        }}
      >
        <div className="sticky top-0 h-dvh overflow-hidden">
          {night !== null && (
            // eslint-disable-next-line @next/next/no-img-element -- static export, nothing to optimise
            <img
              src={(night ? posterNight : posterDay).src}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <canvas
            ref={ref("canvas")}
            role="img"
            aria-label="A runner seen from behind on an elevated path in Bangkok, running past trees, a park and a lake with the city skyline ahead"
            style={{ opacity: 0, WebkitTouchCallout: "none" }}
            className="absolute inset-0 h-full w-full select-none [touch-action:pan-y_pinch-zoom]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[150px] bg-gradient-to-t from-[#090e0d]/85 to-[#090e0d]/0"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[110px] bg-gradient-to-b from-[#090e0d]/70 to-[#090e0d]/0"
          />
          <div
            ref={ref("veil")}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 bg-[#0d1211]"
          />

          <main ref={ref("main")}>
            <TitleCard index={0}>
              <h1 className="text-balance text-[clamp(38px,4.1vw,56px)] font-semibold leading-[1.06] tracking-[-0.025em]">
                I design, build and ship systems, websites and mobile apps.
              </h1>
              <p className="text-lg">
                I’m Noppawat, a self-taught software engineer who started out in
                HR. I work in React, Next.js and Node.js.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={toggleAuto}
                  className={button.primary}
                >
                  {auto ? "Stop" : "Run for me"}
                </button>
                <Link href="/" className={button.quiet}>
                  Skip to the CV
                </Link>
              </div>
              <p>
                Scroll to run with me over the Green Bridge and into Benjakitti
                Forest Park. Drag the view to look around.
              </p>
            </TitleCard>

            {STOPS.map((s, i) => (
              <Subtitle key={s.title} index={i + 1}>
                <h2 className={heading}>{s.title}</h2>
                <p className="text-lg font-medium">
                  {s.position ? `${s.position}, ${s.period}` : s.period}
                </p>
                {s.text && (
                  <p className="max-w-[620px] text-balance">{s.text}</p>
                )}
              </Subtitle>
            ))}

            <SkillsPanel index={LAST - 1} />
            <ContactPanel index={LAST} />
          </main>

          <header className="pointer-events-none absolute inset-x-0 top-3 flex items-center justify-between gap-3 px-[clamp(16px,3.1vw,40px)]">
            <strong className="inline-flex min-h-11 items-center font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">
              Noppawat C.
            </strong>
            <button
              type="button"
              onClick={() => run.current?.goTo(LAST)}
              className={`${button.white} pointer-events-auto`}
            >
              Email me
            </button>
          </header>

          <div
            ref={ref("ahead")}
            style={{ visibility: "hidden" }}
            className="pointer-events-none absolute inset-x-0 top-[68px] flex justify-center"
          >
            <button
              type="button"
              onClick={() => run.current?.faceForward()}
              className={`${button.dark} pointer-events-auto`}
            >
              Face forward
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex h-[72px] items-center justify-between gap-7 px-[clamp(16px,3.1vw,40px)]">
            <div className="whitespace-nowrap leading-[1.3] tabular-nums md:min-w-[190px]">
              <span ref={ref("km")}>0.00</span> km
              <span className="max-md:hidden">
                , Bangkok <span ref={ref("clock")} />
              </span>
              <br />
              <span ref={ref("grade")} className="text-[15px] text-[#dfe4df]">
                Flat
              </span>
            </div>

            <nav
              aria-label="Stops on the route"
              className="relative flex max-w-[680px] flex-1 justify-between max-md:hidden"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-[22px] top-0 h-11"
              >
                <Hill
                  fill="rgba(255,255,255,.14)"
                  line="rgba(255,255,255,.55)"
                  width={2}
                />
                <div
                  ref={ref("bar")}
                  style={{ clipPath: "inset(0 100% 0 0)" }}
                  className="absolute inset-0"
                >
                  <Hill fill="rgba(255,154,77,.3)" line="#ff9a4d" width={2.5} />
                </div>
                <i
                  ref={ref("dot")}
                  className="absolute z-[2] -ml-[7px] -mt-[7px] h-3.5 w-3.5 rounded-full bg-[#ff9a4d]"
                />
              </div>
              {PLACES.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  data-mark={i}
                  aria-label={label}
                  title={label}
                  onClick={() => run.current?.goTo(i)}
                  className="relative flex h-11 w-11 items-center justify-center"
                >
                  <i
                    style={{
                      transform: `translateY(${(hillY(i * STEP) - 22).toFixed(1)}px)`,
                    }}
                    className="block h-1.5 w-1.5 rounded-full bg-white"
                  />
                </button>
              ))}
            </nav>

            <div className="flex items-center justify-end gap-2.5 whitespace-nowrap md:min-w-[190px]">
              <span role="status" className="text-sm">
                {status}
              </span>
              <button
                type="button"
                onClick={() => run.current?.toggleNight()}
                className={`${button.small} min-w-[84px] !px-[18px]`}
              >
                {night ? "See day" : "See night"}
              </button>
              <button
                type="button"
                aria-pressed={auto}
                onClick={toggleAuto}
                className={`${button.small} min-w-[108px]`}
              >
                {auto ? "Stop" : "Auto-run"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
