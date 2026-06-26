/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F7FAFA',
        surface: '#EEF6F6',
        'text-primary': '#1C3A3A',
        'text-secondary': '#5C8080',
        accent: '#3DBDB8',
        'accent-soft': '#A8DEDE',
        repair: '#2A9D8F',
        alert: '#E07B54',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
