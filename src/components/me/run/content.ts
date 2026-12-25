import { works } from "~/data";

const role = (company: string) => {
  const w = works.find((x) => x.company.startsWith(company));
  if (!w) throw new Error(`No work entry for ${company}`);
  return `${w.position.replace(/ \(.*\)$/, "")}, ${w.startDate} – ${w.endDate ?? "Now"}`;
};

export type Stop = { title: string; note?: string; text: string };

// The subtitles between the opening and the skills, in the order of STOPS_AT in route.ts.
// Positions and dates come from ~/data, the words from src/draft/readme.md.
export const STOPS: Stop[] = [
  {
    title: "I’m Noppawat, a software engineer in Bangkok",
    text: "I build web, backend and mobile products at Remobie.",
  },
  {
    title: "I started out with people",
    note: "2015 – 2021",
    text: "I studied HR at Prince of Songkla University, then taught for two years with Teach For Thailand. The classroom taught me to find the real need behind a request.",
  },
  {
    title: "Then I taught myself to code",
    text: "I moved from people work to software on my own.",
  },
  {
    title: "Magic Box Solutions",
    note: role("Magic Box"),
    text: "Web and mobile apps for several clients, in React, Next.js and React Native.",
  },
  {
    title: "Remobie",
    note: role("Remobie"),
    text: "Live in Thailand and Malaysia. Load-tested for 10k+ orders a day. First partner-site integration, with AIS.",
  },
];
