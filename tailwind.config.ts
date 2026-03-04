import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ckb: {
          primary: "#3cc68a",
          dark: "#2da872",
          light: "#5dd4a0",
        },
      },
    },
  },
  plugins: [],
};
export default config;
