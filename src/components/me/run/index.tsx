"use client";

import posterDay from "~/assets/bangkok-run/poster-day.jpg";
import posterNight from "~/assets/bangkok-run/poster-night.jpg";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Music, type Track } from "~/components/me/run/music";
import ContactPanel from "./contact-panel";
import FinishCard, { type Finish } from "./finish-card";
import { STOPS } from "./content";
import { STOPS_AT, WHOLE, metresToPixels } from "./route";
import { RunController, type RunElements } from "./run-controller";
import SkillsPanel from "./skills-panel";
import { Subtitle, TitleCard, button, heading } from "./ui";

const LAST = STOPS_AT.length - 1;

// the buttons at the bottom show words, and on a phone only a drawing
const barButton = "!px-[18px] phone:!w-11 phone:!min-w-0 phone:!px-0";
const BarIcon = ({ children }: { children: React.ReactNode }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="hidden phone:block"
  >
    {children}
  </svg>
);

export default function BangkokRun() {
  const els = useRef<Partial<RunElements>>({});
  const run = useRef<RunController | null>(null);
  const [auto, setAuto] = useState(false);
  const [night, setNight] = useState<boolean | null>(null); // unknown until Bangkok's clock is read
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  const [eyes, setEyes] = useState(false); // through the runner's own eyes
  const [breath, setBreath] = useState(true); // heard only while `eyes`
  const [feet, setFeet] = useState(false); // the footsteps
  const loading = status === "Loading the run";
  const [calm, setCalm] = useState(false);
  const [lapped, setLapped] = useState(false); // at the end of the lap round the plaza
  const [finish, setFinish] = useState<Finish | null>(null);
  const music = useRef<Music | null>(null);
  const [sound, setSound] = useState(false);
  const [track, setTrack] = useState<Track | null>(null); // known once it has played

  const ref =
    <K extends keyof RunElements>(name: K) =>
    (el: RunElements[K] | null) => {
      if (el) els.current[name] = el;
    };

  useEffect(() => {
    const c = new RunController(els.current as RunElements, {
      onAuto: setAuto,
      onCalm: setCalm,
      onNight: setNight,
      onStatus: setStatus,
      onReady: () => setReady(true),
      onEyes: setEyes,
      onBreath: setBreath,
      onFeet: setFeet,
      onFinish: setFinish,
      onLapped: setLapped,
    });
    run.current = c;
    // a track is picked at random on every load; it starts only when the button is pressed
    const m = new Music((on, t) => {
      setSound(on);
      setTrack(t);
    });
    music.current = m;
    return () => {
      c.destroy();
      run.current = null;
      m.destroy();
      music.current = null;
    };
  }, []);

  // music steps back while the breathing is heard
  useEffect(() => music.current?.hush(eyes && breath), [eyes, breath]);

  // and the footsteps step back while music plays
  useEffect(() => run.current?.hushFeet(sound), [sound]);

  const toggleAuto = () => run.current?.toggleAuto();
  const toggleSound = () => music.current?.setOn(!sound);
  const light = night ? "See day" : "See night";
  const go = calm ? "Next stop" : auto ? "Stop" : "Auto-run";
  const playing = track ? `${track.title} by ${track.artist}` : "music";

  return (
    <div
      ref={ref("scroller")}
      tabIndex={0}
      role="region"
      aria-label="Run from MRT Lumphini through Lumphini Park and over the Green Bridge to Benjakitti, scroll to move, left and right arrow keys to look around"
      className="h-dvh overflow-y-auto overflow-x-hidden bg-[#0d1211] text-[17px] leading-[1.45] text-white [&_:focus-visible]:outline [&_:focus-visible]:outline-[3px] [&_:focus-visible]:outline-offset-[3px] [&_:focus-visible]:outline-white"
    >
      <div
        style={{
          height: `calc(${Math.round(metresToPixels(WHOLE))}px + 100dvh)`,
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
            aria-label={`${eyes ? "Bangkok through a runner's glasses" : "A runner seen from behind in Bangkok"}, running through Lumphini Park, over the Green Bridge and into Benjakitti Forest Park, the city skyline ahead`}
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

          {/* one live region for every status; only the loading one is shown here, in the middle of the screen */}
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <p
              className={
                loading
                  ? "whitespace-nowrap rounded-full bg-[#090e0d]/75 px-5 py-2.5 text-base tabular-nums"
                  : "sr-only"
              }
            >
              <span role="status">{status}</span>
              <span ref={ref("load")} aria-hidden="true" />
            </p>
          </div>

          <FinishCard finish={finish} />

          <main ref={ref("main")}>
            <TitleCard index={0}>
              <h1 className="text-balance text-[clamp(38px,4.1vw,56px)] font-semibold leading-[1.06] tracking-[-0.025em]">
                I design, build and ship systems, websites and mobile apps.
              </h1>
              <p className="text-lg">
                Software engineer. React, Next.js and Node.js.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={toggleAuto}
                  className={button.primary}
                >
                  {calm ? "Next stop" : auto ? "Stop" : "Run for me"}
                </button>
                <Link href="/" className={button.quiet}>
                  Skip to the CV
                </Link>
              </div>
              <p>Scroll to run, drag to look around.</p>
            </TitleCard>

            {STOPS.map((s, i) => (
              <Subtitle key={s.title} index={i + 1}>
                <h2 className={heading}>{s.title}</h2>
                {s.note && <p className="text-lg font-medium">{s.note}</p>}
                <p className="max-w-[620px] text-balance">{s.text}</p>
              </Subtitle>
            ))}

            <SkillsPanel index={LAST - 2} half={0} />
            <SkillsPanel index={LAST - 1} half={1} />
            <ContactPanel
              index={LAST}
              onLap={lapped ? null : () => run.current?.runLap()}
            />
          </main>

          <header className="pointer-events-none absolute inset-x-0 top-3 flex items-center justify-between gap-2 px-[clamp(16px,3.1vw,40px)]">
            <strong className="block min-w-0 truncate leading-[44px] font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,.7)]">
              Noppawat C.
            </strong>
            <div className="flex shrink-0 items-center gap-1.5 md:gap-2">
              {eyes && (
                <button
                  type="button"
                  aria-pressed={breath}
                  aria-label="Breathing"
                  title={breath ? "Mute the breathing" : "Hear the breathing"}
                  onClick={() => run.current?.toggleBreath()}
                  className={`${button.dark} pointer-events-auto w-11 !px-0`}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  >
                    <path d="M3 8h9a2.5 2.5 0 1 0-2.4-3.2M3 12h14.5a3 3 0 1 1-2.8 4M3 16h7a2.2 2.2 0 1 1-2.1 2.9" />
                    {!breath && <path d="M4 3l16 18" />}
                  </svg>
                </button>
              )}
              {ready && !calm && (
                <button
                  type="button"
                  aria-pressed={feet}
                  aria-label="Footsteps"
                  title={feet ? "Mute the footsteps" : "Hear the footsteps"}
                  onClick={() => run.current?.toggleFeet()}
                  className={`${button.dark} pointer-events-auto w-11 !px-0`}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 8.5c1.6 1.2 3.6 1 4.8-1.5l5.4 5c1 .9 2.3 1.3 3.6 1.5 2.4.3 4.2 1.3 4.2 4.5H3zM3 15h18M10.5 9.5l-1.5 1.5M13 11.8l-1.5 1.5" />
                    {!feet && <path d="M4 3l16 18" />}
                  </svg>
                </button>
              )}
              <button
                type="button"
                aria-pressed={sound}
                aria-label="Music"
                title={sound ? `Pause ${playing}` : `Play ${playing}`}
                onClick={toggleSound}
                className={`${button.dark} pointer-events-auto w-11 !px-0`}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor" />
                  <path
                    d={
                      sound
                        ? "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
                        : "M15.5 9.5l5 5m0-5-5 5"
                    }
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => run.current?.goTo(LAST)}
                aria-label="Email me"
                className={`${button.white} pointer-events-auto max-md:!px-3`}
              >
                Email<span className="max-md:hidden">&nbsp;me</span>
              </button>
            </div>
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

          <div className="absolute inset-x-0 bottom-0 flex h-[72px] items-center justify-between gap-2 md:gap-7 px-[clamp(16px,3.1vw,40px)]">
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

            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap md:min-w-[190px] md:gap-2.5">
              <p
                aria-hidden="true"
                className="text-sm max-md:absolute max-md:bottom-full max-md:right-4 max-md:[text-shadow:0_1px_8px_rgba(0,0,0,.8)]"
              >
                {loading ? "" : status}
              </p>
              {ready && (
                <button
                  type="button"
                  aria-label={eyes ? "Exit view" : "My view"}
                  title={
                    eyes
                      ? "Back to seeing the runner (Esc)"
                      : "See the run through my eyes"
                  }
                  onClick={() => run.current?.toggleEyes()}
                  className={`${eyes ? button.white : button.small} ${barButton} min-w-[100px]`}
                >
                  <span className="phone:hidden">
                    {eyes ? "Exit view" : "My view"}
                  </span>
                  <BarIcon>
                    <circle cx="6.5" cy="13" r="4" />
                    <circle cx="17.5" cy="13" r="4" />
                    <path d="M10.5 12.4a2 2 0 0 1 3 0M2.5 12l1-4M21.5 12l-1-4" />
                  </BarIcon>
                </button>
              )}
              <button
                type="button"
                aria-label={light}
                title={light}
                onClick={() => run.current?.toggleNight()}
                className={`${button.small} ${barButton} min-w-[84px]`}
              >
                <span className="phone:hidden">{light}</span>
                <BarIcon>
                  {night ? (
                    <>
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
                    </>
                  ) : (
                    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
                  )}
                </BarIcon>
              </button>
              <button
                type="button"
                aria-label={go}
                title={go}
                aria-pressed={calm ? undefined : auto}
                onClick={toggleAuto}
                className={`${button.small} ${barButton} min-w-[108px]`}
              >
                <span className="phone:hidden">{go}</span>
                <BarIcon>
                  {calm ? (
                    <path d="M6 5l9 7-9 7zM18 5v14" />
                  ) : auto ? (
                    <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" />
                  ) : (
                    <path d="M8 5l11 7-11 7z" />
                  )}
                </BarIcon>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
