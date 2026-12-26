import { header } from "~/data";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Subtitle, button } from "./ui";

const link =
  "inline-flex min-h-11 items-center font-medium text-white hover:text-[#ffb27a]";

type Props = {
  index: number;
  /** run on round the plaza; null at the end of that lap */
  onLap: (() => void) | null;
};

export default function ContactPanel({ index, onLap }: Props) {
  const [label, setLabel] = useState("Copy my email");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(header.mail);
      setLabel("Copied. Talk soon!");
      timer.current = setTimeout(() => setLabel("Copy my email"), 2000);
    } catch {
      // clipboard blocked: show the address so it can still be read and typed
      setLabel(header.mail);
    }
  };

  return (
    <Subtitle index={index}>
      <h2 className="text-balance text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[56px]">
        Let’s talk.
      </h2>
      <p className="max-w-[720px] text-balance text-lg">
        Hiring, building something, or looking for someone to run with. I’d like
        to hear from you.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={copy}
          className={`${button.primary} min-w-[196px]`}
        >
          <span aria-live="polite">{label}</span>
        </button>
        <Link href="/" className={button.quiet}>
          Full CV
        </Link>
        {onLap && (
          <button type="button" onClick={onLap} className={button.quiet}>
            Run a lap
          </button>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-x-[22px]">
        <a className={link} href={header.mail_to}>
          Email
        </a>
        <a
          className={link}
          href={header.github_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
        </a>
        <a
          className={link}
          href={header.linked_in_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          LinkedIn
        </a>
      </div>
    </Subtitle>
  );
}
