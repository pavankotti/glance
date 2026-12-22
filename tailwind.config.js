/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#0d0b14',
          900: '#13101d',
          850: '#181425',
          800: '#1e192d',
          700: '#29233d',
        },
        accent: {
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Ubuntu', 'Cantarell', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Ubuntu Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
