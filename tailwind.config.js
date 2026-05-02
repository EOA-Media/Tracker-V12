/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#080e1c',
          900: '#0b1120',
          800: '#0f1929',
        },
      },
    },
  },
  plugins: [],
};
