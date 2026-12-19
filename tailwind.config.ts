import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 50: "rgb(var(--c-navy-50) / <alpha-value>)", 600: "rgb(var(--c-navy-600) / <alpha-value>)", 800: "rgb(var(--c-navy-800) / <alpha-value>)", 900: "rgb(var(--c-navy-900) / <alpha-value>)" },
        teal: { 50: "rgb(var(--c-teal-50) / <alpha-value>)", 500: "rgb(var(--c-teal-500) / <alpha-value>)", 600: "rgb(var(--c-teal-600) / <alpha-value>)" },
        sun: { 100: "rgb(var(--c-sun-100) / <alpha-value>)", 400: "rgb(var(--c-sun-400) / <alpha-value>)" },
        coral: { 100: "rgb(var(--c-coral-100) / <alpha-value>)", 500: "rgb(var(--c-coral-500) / <alpha-value>)" },
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        ink: "rgb(var(--c-ink) / <alpha-value>)",
      },
      borderRadius: { xl: "1rem", "2xl": "1.5rem" },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};

export default config;
