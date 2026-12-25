import { education, works } from "~/data";

const role = (company: string) => {
  const w = works.find((x) => x.company.startsWith(company));
  if (!w) throw new Error(`No work entry for ${company}`);
  return {
    period: `${w.startDate} – ${w.endDate ?? "Now"}`,
    position: w.position.replace(/ \(.*\)$/, ""),
  };
};

export type Stop = {
  period: string;
  title: string;
  position?: string;
  text?: string;
};

// The panels between the opening and the skills. Dates and positions come from ~/data.
export const STOPS: Stop[] = [
  {
    period: education.period,
    title: education.university,
    position: education.major,
    text: "Bachelor’s degree, with a minor in logistics. I started out learning how people work.",
  },
  { title: "Teach For Thailand", ...role("Teach For Thailand") },
  {
    period: "After teaching",
    title: "Then I taught myself to code",
    text: "I moved from people work to software on my own, and I still start with the people who will use it.",
  },
  { title: "Magic Box Solutions", ...role("Magic Box") },
  { title: "Remobie", ...role("Remobie") },
];
