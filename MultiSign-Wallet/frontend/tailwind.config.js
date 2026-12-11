/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070d1f',
          900: '#0a1128',
          800: '#101a3a',
          700: '#16224d',
        },
      },
    },
  },
  plugins: [],
}
