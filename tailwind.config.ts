import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
      fontFamily: {
        monoIBM: ['"IBM Plex Mono"', "monospace"],
      },
    },
  },
  plugins: [
    // a phone held either way: narrow, or a touch screen that is very short (not a `screens` entry, which would take away `max-*`)
    plugin(({ addVariant }) =>
      addVariant(
        "phone",
        "@media (max-width: 767px), (pointer: coarse) and (max-height: 500px)",
      ),
    ),
  ],
} satisfies Config;
