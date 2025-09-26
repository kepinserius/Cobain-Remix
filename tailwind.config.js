/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fdf0d5',
          100: '#fdf0d5',
          500: '#c1121f',
          600: '#a50e1a',
          700: '#8a0b15',
        },
        secondary: {
          50: '#fef7e8',
          100: '#fdf0d5',
          200: '#fbe6bd',
          300: '#f9dca5',
          400: '#f6d28e',
          500: '#f3c876',
          600: '#e4b860',
          700: '#c19c4d',
          800: '#9e803e',
          900: '#7c6531',
        },
        neutral: {
          50: '#fafafa',
          100: '#f5f5f5',
          200: '#e5e5e5',
          300: '#d4d4d4',
          400: '#a3a3a3',
          500: '#737373',
          600: '#525252',
          700: '#404040',
          800: '#262626',
          900: '#171717',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}