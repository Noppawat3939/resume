import type { ReactNode } from "react";

const base =
  "inline-flex items-center justify-center rounded-3xl px-[22px] font-semibold no-underline active:scale-[.97] motion-reduce:active:scale-100";

export const button = {
  primary: `${base} min-h-12 bg-[#ff9a4d] text-[#16110c]`,
  quiet: `${base} min-h-12 bg-white/15 text-white`,
  small: `${base} min-h-11 bg-white/15 text-white`,
  white: `${base} min-h-11 bg-white text-[#16110c]`,
  dark: `${base} min-h-11 bg-[#0d1110]/80 text-white`,
};

export const heading =
  "text-balance text-[24px] font-semibold leading-[1.15] tracking-[-0.015em] md:text-[34px]";

const hidden = { opacity: 0, visibility: "hidden" } as const;

type Props = { index: number; children: ReactNode };

/** The opening title, beside the runner. The controller fades it, found by `data-stop`. */
export function TitleCard({ index, children }: Props) {
  return (
    <section className="pointer-events-none absolute inset-x-3 bottom-[84px] top-16 flex items-start justify-center md:inset-x-10 md:top-[72px] md:items-center md:justify-start">
      <div
        data-stop={index}
        className="pointer-events-auto relative isolate flex w-full max-w-[430px] flex-col gap-3.5 px-2 py-1.5 md:p-0"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[90px] -left-[60px] -top-20 -z-10 w-[min(760px,120vw)] bg-[linear-gradient(rgba(9,14,13,.9)_70%,rgba(9,14,13,0))] md:-bottom-[60vh] md:-top-[60vh] md:bg-[linear-gradient(90deg,rgba(9,14,13,.84),rgba(9,14,13,.7)_55%,rgba(9,14,13,0))]"
        />
        {children}
      </div>
    </section>
  );
}

/**
 * One stop on the route, set like a film subtitle: centred low on the picture with no box.
 * Only links and buttons take the pointer, so the scene can still be dragged through the words.
 */
export function Subtitle({ index, children }: Props) {
  return (
    <section
      data-stop={index}
      style={hidden}
      className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5 bg-gradient-to-t from-[#090e0d]/90 via-[#090e0d]/60 to-[#090e0d]/0 px-5 pb-[92px] pt-24 text-center [text-shadow:0_0_2px_rgba(0,0,0,.9),0_1px_10px_rgba(0,0,0,.8)] [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_button]:[text-shadow:none]"
    >
      {children}
    </section>
  );
}
