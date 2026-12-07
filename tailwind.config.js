/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        ui: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
        reading: ['Amiri', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
