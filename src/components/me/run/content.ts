import { works } from "~/data";

const role = (company: string) => {
  const w = works.find((x) => x.company.startsWith(company));
  if (!w) throw new Error(`No work entry for ${company}`);
  return `${w.position.replace(/ \(.*\)$/, "")}, ${w.startDate} – ${w.endDate ?? "Now"}`;
};

export type Stop = { title: string; note?: string; text: string };

// The subtitles between the opening and the skills. Each is one short thought, so it never covers much of the picture:
// split anything longer into another entry. They spread along the route by themselves (STOPS_AT in route.ts).
// The words come from "The run" in src/draft/readme.md: change them there first. Positions and dates come from ~/data.
export const STOPS: Stop[] = [
  {
    title: "I’m Noppawat, a software engineer in Bangkok",
    text: "I build web, backend and mobile products at Remobie.",
  },
  {
    title: "I started out with people",
    note: "2015 – 2021",
    text: "I studied HR at Prince of Songkla University, then joined Teach For Thailand, a non-profit working for equal chances in education.",
  },
  {
    title: "Two years in the classroom",
    note: "Teach For Thailand",
    text: "I taught in an underserved school, planning lessons and working with teachers and the community. It taught me to find the real need behind a request.",
  },
  {
    title: "Then I taught myself to code",
    text: "I moved from people work to software on my own, and kept the habit of planning before acting.",
  },
  {
    title: "Magic Box Solutions",
    note: role("Magic Box"),
    text: "Web and mobile apps for several clients, in React, Next.js and React Native.",
  },
  {
    title: "From design to delivery",
    note: "Magic Box Solutions",
    text: "I turned Figma designs into responsive components and connected REST APIs, working with designers, QA, PMs and outsourced backend teams.",
  },
  {
    title: "Remobie",
    note: role("Remobie"),
    text: "A trade-in platform for second-hand electronics, live in Thailand and Malaysia. It connects retail branches with a remote assessment team.",
  },
  {
    title: "The systems behind the trade-in",
    note: "Remobie",
    text: "I designed and built core backoffice systems: warehouse and inventory, payments with a commission engine, and APIs for partners.",
  },
  {
    title: "Ready before the campaign starts",
    note: "Remobie",
    text: "I built the system that matches orders, and a simulator that load-tests it at 10k+ orders a day.",
  },
  {
    title: "For customers and branch staff",
    note: "Remobie",
    text: "An order flow with photo upload and M-Pay and ShopeePay Later payments, a trade-in website, and a React Native app for staff.",
  },
  {
    title: "Inside partner sites and phone wallets",
    note: "Remobie",
    text: "A pricing widget on AIS’s site, our first partner-site integration, and Apple and Google Wallet passes for pre-order launches.",
  },
  {
    title: "Keeping it running",
    note: "Remobie",
    text: "I trace production incidents in CloudWatch and drive the fixes. AI helps me clarify requirements, check plans, and write unit tests.",
  },
];
