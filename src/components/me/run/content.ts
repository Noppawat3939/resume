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

export const PLACES = [
  "Start",
  "Prince of Songkla University",
  "Teach For Thailand",
  "Learning to code",
  "Magic Box Solutions",
  "Remobie",
  "Skills",
  "Contact",
];

/** Where each skill was used: [company, what for] */
export const PROOF: Record<string, [string, string][]> = {
  React: [["Magic Box", "Client web apps"]],
  "Next.js": [["Magic Box", "Client web apps"]],
  "React Native": [
    ["Remobie", "App for branch staff"],
    ["Magic Box", "Client mobile apps"],
  ],
  Redis: [["Remobie", "Partner widget cache"]],
  AWS: [["Remobie", "Incidents in CloudWatch"]],
  Figma: [["Magic Box", "Designs to components"]],
};

export const OTHER_SKILLS =
  "Also TypeScript, Tailwind CSS, PostgreSQL, NestJS, Express, Socket.IO, Prisma, TypeORM, Docker, Playwright, Jest and K6.";
