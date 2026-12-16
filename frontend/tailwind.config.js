/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          DEFAULT: 'var(--brand-primary, #562bd7)',
          hover: 'var(--brand-primary-hover, #4620b8)',
          light: '#f1eaff',
          soft: '#eee7fe',
          plum: '#24134d',
          sidebar: '#241a38',
          sidebarActive: '#493269',
        },
        heading: '#191631',
        secondary: '#625e77',
        surface: '#f9f9fc',
        subtle: '#faf9fd',
        border: '#e6e2ee',
      },
    },
  },
  plugins: [],
}
