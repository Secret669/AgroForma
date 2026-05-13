import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'agro-primary': {
          DEFAULT: '#2D6A2D',
          50: '#e8f5e8',
          100: '#c8e6c8',
          200: '#a5d4a5',
          300: '#7dbe7d',
          400: '#5aad5a',
          500: '#2D6A2D',
          600: '#255e25',
          700: '#1c4f1c',
          800: '#133f13',
          900: '#0a2e0a',
        },
        'agro-secondary': {
          DEFAULT: '#1B3A5C',
          500: '#1B3A5C',
          600: '#152e4a',
          700: '#0f2338',
        },
        'agro-accent': {
          DEFAULT: '#D4A017',
          500: '#D4A017',
          600: '#b88913',
        },
      },
      fontSize: {
        'h1': ['2.25rem', { lineHeight: '2.5rem', fontWeight: '700' }],
        'h2': ['1.875rem', { lineHeight: '2.25rem', fontWeight: '600' }],
        'h3': ['1.5rem', { lineHeight: '2rem', fontWeight: '600' }],
        'h4': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '500' }],
        'body': ['1rem', { lineHeight: '1.5rem' }],
        'caption': ['0.875rem', { lineHeight: '1.25rem' }],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '12px',
      },
    },
  },
  plugins: [],
}

export default config
