import { skill } from "~/data";
import { Subtitle, heading } from "./ui";

const middle = Math.ceil(skill.length / 2);

/** The same list as the CV at "/", each entry written as "Group: items", in two halves so neither covers the picture */
export default function SkillsPanel({
  index,
  half,
}: {
  index: number;
  half: 0 | 1;
}) {
  const lines = half ? skill.slice(middle) : skill.slice(0, middle);
  return (
    <Subtitle index={index}>
      <h2 className={heading}>{half ? "Tools" : "Skills"}</h2>
      <ul className="grid gap-x-10 gap-y-1 text-sm md:mt-1 md:max-w-[1040px] md:grid-cols-2 md:text-left md:text-base">
        {lines.map((line) => {
          const [group, items] = line.split(": ");
          return (
            <li key={group} className="text-balance">
              <strong className="font-semibold">{group}:</strong> {items}
            </li>
          );
        })}
      </ul>
    </Subtitle>
  );
}
