/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Fredoka', 'Plus Jakarta Sans', 'sans-serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#16a34a',
          600: '#15803d',
          700: '#166534',
        },
        azeez: {
          green: '#14532D',
          emerald: '#166534',
          purple: '#5B187A',
          gold: '#FACC15',
          amber: '#F59E0B',
          cream: '#FFFDF7',
          mint: '#ECFDF5',
        },
      },
      boxShadow: {
        pill: '0 6px 0px 0px rgba(217, 119, 6, 0.35)',
        card: '0 12px 30px -8px rgba(20, 83, 45, 0.12)',
        float: '0 20px 35px -10px rgba(0, 0, 0, 0.25)',
      },
    },
  },
  plugins: [],
};
