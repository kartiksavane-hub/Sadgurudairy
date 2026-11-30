/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0B192C',
          800: '#1E3E62',
          700: '#1e293b',
          600: '#334155',
        },
        dairy: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        brand: {
          green: '#10b981',
          'green-hover': '#059669',
          'green-dark': '#047857',
        }
      },
      fontFamily: {
        sans: ['Poppins', 'Noto Sans Devanagari', 'Mukta', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
