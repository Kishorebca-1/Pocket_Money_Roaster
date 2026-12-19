import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f8fc',
        navy: {
          DEFAULT: '#0b1a3d',
          50: '#f2f5fb',
          100: '#e2e8f5',
          200: '#c5d1ea',
          300: '#9cb0d8',
          400: '#6d86bf',
          500: '#4a65a3',
          600: '#344c85',
          700: '#263a68',
          800: '#1a2a4f',
          900: '#0b1a3d',
          950: '#07112a',
        },
        royal: {
          50: '#eef2ff',
          100: '#e0e8ff',
          200: '#c6d3ff',
          300: '#a3b6ff',
          400: '#7d93fa',
          500: '#566ff0',
          600: '#2f4bd8',
          700: '#263db4',
          800: '#223591',
          900: '#213174',
        },
        sun: {
          50: '#fffbea',
          100: '#fff4c7',
          200: '#ffe88a',
          300: '#ffd95e',
          400: '#ffc93c',
          500: '#f2b21b',
          600: '#d3920d',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', '"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(11, 26, 61, 0.04), 0 12px 32px -18px rgba(11, 26, 61, 0.22)',
        lift: '0 2px 4px rgba(11, 26, 61, 0.05), 0 24px 48px -24px rgba(11, 26, 61, 0.32)',
        soft: '0 8px 24px -12px rgba(47, 75, 216, 0.35)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      backgroundImage: {
        'hero-glow': 'radial-gradient(60% 60% at 70% 30%, rgba(86, 111, 240, 0.18) 0%, rgba(246, 248, 252, 0) 70%)',
        'royal-gradient': 'linear-gradient(135deg, #2f4bd8 0%, #566ff0 55%, #7d93fa 100%)',
        'navy-gradient': 'linear-gradient(150deg, #0b1a3d 0%, #1a2a4f 55%, #223591 100%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'typing-dot': {
          '0%, 80%, 100%': { opacity: '0.25', transform: 'translateY(0)' },
          '40%': { opacity: '1', transform: 'translateY(-3px)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.45s ease-out both',
        float: 'float 5s ease-in-out infinite',
        'typing-dot': 'typing-dot 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
