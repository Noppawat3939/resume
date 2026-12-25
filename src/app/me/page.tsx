import BangkokRun from "~/components/me/run";
import type { Metadata } from "next";
import { Anuphan } from "next/font/google";

const anuphan = Anuphan({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Noppawat, a run through Bangkok",
};

export default function Page() {
  return (
    <div className={anuphan.className}>
      <BangkokRun />
    </div>
  );
}
