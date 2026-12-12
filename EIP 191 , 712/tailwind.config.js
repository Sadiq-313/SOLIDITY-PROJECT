/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#f4f6fb',
          100: '#eef1f8',
          200: '#e2e8f0',
        },
        charcoal: {
          950: '#0a0a0f',
          900: '#12121a',
          850: '#171724',
          800: '#1e1e2e',
          700: '#2a2a3d',
          600: '#3a3a52',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
}
