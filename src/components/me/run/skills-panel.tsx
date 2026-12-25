import { skill } from "~/data";
import { Subtitle, heading } from "./ui";

/** The same list as the CV at "/", each entry written as "Group: items" */
export default function SkillsPanel({ index }: { index: number }) {
  return (
    <Subtitle index={index}>
      <h2 className={heading}>Skills</h2>
      <ul className="grid gap-x-10 gap-y-1 text-sm md:mt-1 md:max-w-[1040px] md:grid-cols-2 md:text-left md:text-base">
        {skill.map((line) => {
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
