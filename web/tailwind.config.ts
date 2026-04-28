import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#0F172A",
        secondary: "#1E293B",
        accent: "#2563EB",
        accentAlt: "#0EA5A4",
        surface: "#F8FAFC",
        borderline: "#E2E8F0",
        trust: "#DCFCE7",
        warn: "#FEF3C7",
      },
      fontFamily: {
        sans: [
          "Pretendard Variable",
          "Pretendard",
          "Inter",
          "system-ui",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        soft: "0 1px 2px rgb(15 23 42 / 0.06)",
        card: "0 1px 3px rgb(15 23 42 / 0.06)",
      },
      borderRadius: {
        lg: "0.5rem",
      },
    },
  },
  plugins: [],
} satisfies Config;
