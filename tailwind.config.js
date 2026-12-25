/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper) / <alpha-value>)',
        card: 'rgb(var(--card) / <alpha-value>)',
        sand: 'rgb(var(--sand) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          soft: 'rgb(var(--ink-soft) / <alpha-value>)',
          mute: 'rgb(var(--ink-mute) / <alpha-value>)',
        },
        clay: {
          DEFAULT: 'rgb(var(--clay) / <alpha-value>)',
          soft: 'rgb(var(--clay-soft) / <alpha-value>)',
          deep: 'rgb(var(--clay-deep) / <alpha-value>)',
          on: 'rgb(var(--on-clay) / <alpha-value>)',
        },
        danger: { DEFAULT: 'rgb(var(--danger) / <alpha-value>)', bg: 'rgb(var(--danger-bg) / <alpha-value>)' },
        wa: 'rgb(var(--wa) / <alpha-value>)',
        chart: { 1: 'rgb(var(--c1) / <alpha-value>)', 2: 'rgb(var(--c2) / <alpha-value>)', 3: 'rgb(var(--c3) / <alpha-value>)' },
        water: { DEFAULT: 'rgb(var(--water) / <alpha-value>)', fill: 'rgb(var(--water-fill) / <alpha-value>)' },
        hue0: { bg: 'rgb(var(--h0-bg) / <alpha-value>)', fg: 'rgb(var(--h0-fg) / <alpha-value>)', solid: 'rgb(var(--h0-solid) / <alpha-value>)' },
        hue1: { bg: 'rgb(var(--h1-bg) / <alpha-value>)', fg: 'rgb(var(--h1-fg) / <alpha-value>)', solid: 'rgb(var(--h1-solid) / <alpha-value>)' },
        hue2: { bg: 'rgb(var(--h2-bg) / <alpha-value>)', fg: 'rgb(var(--h2-fg) / <alpha-value>)', solid: 'rgb(var(--h2-solid) / <alpha-value>)' },
        meal: {
          breakfast: 'rgb(var(--m-breakfast) / <alpha-value>)',
          lunch: 'rgb(var(--m-lunch) / <alpha-value>)',
          'lunch-text': 'rgb(var(--m-lunch-text) / <alpha-value>)',
          snack: 'rgb(var(--m-snack) / <alpha-value>)',
          dinner: 'rgb(var(--m-dinner) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'system-ui', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'sans-serif'],
        // Big numbers: SF Pro Rounded on Apple devices, the system face elsewhere.
        display: ['ui-rounded', '"SF Pro Rounded"', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'Roboto', 'sans-serif'],
      },
      borderRadius: { xl: '12px', '2xl': '18px', '3xl': '22px' },
      boxShadow: {
        soft: '0 1px 1px rgb(var(--shadow) / 0.02)',
        lift: '0 1px 2px rgb(var(--shadow) / 0.06), 0 10px 30px -8px rgb(var(--shadow) / 0.18)',
      },
      keyframes: {
        pulseDot: { '0%,100%': { opacity: 1, transform: 'scale(1)' }, '50%': { opacity: 0.35, transform: 'scale(0.8)' } },
      },
      animation: { pulseDot: 'pulseDot 1.6s ease-in-out infinite' },
    },
  },
  plugins: [],
}
