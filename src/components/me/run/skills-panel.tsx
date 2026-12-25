import { useState } from "react";
import { OTHER_SKILLS, PROOF } from "./content";
import { Subtitle } from "./ui";

export default function SkillsPanel({ index }: { index: number }) {
  const [skill, setSkill] = useState("React Native");

  return (
    <Subtitle index={index}>
      <h2 className="text-xl font-semibold md:text-2xl">
        Pick a skill to see where I used it
      </h2>
      <div
        role="group"
        aria-label="Skills with proof"
        className="my-1.5 flex flex-wrap justify-center gap-2"
      >
        {Object.keys(PROOF).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === skill}
            onClick={() => setSkill(name)}
            className={`min-h-11 rounded-[22px] px-4 font-medium ${
              name === skill
                ? "bg-[#ff9a4d] text-[#16110c]"
                : "bg-white/20 text-white"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        aria-live="polite"
        className="text-lg font-medium max-md:min-h-[52px]"
      >
        {PROOF[skill].map(([where, what]) => (
          <p key={where} className="md:inline md:px-3">
            {where}: {what}
          </p>
        ))}
      </div>
      <p className="max-w-[900px] text-balance text-[15px] text-[#dfe4df]">
        {OTHER_SKILLS}
      </p>
    </Subtitle>
  );
}
