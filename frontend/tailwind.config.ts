import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Override Tailwind's default neutral with warm green-tinted grays
        // This changes ALL `neutral-*` classes across the entire app automatically
        neutral: {
          50:  '#F5F4F0',
          100: '#EDECE6',
          200: '#DEDCD3',
          300: '#C4C1B5',
          400: '#9B988B',
          500: '#74716A',
          600: '#54524C',
          700: '#3B3A35',
          800: '#25241F',
          900: '#16161A',
          950: '#0D0D0B',
        },
        // Primary — deep field green
        'agro-primary': {
          DEFAULT: '#1B5E37',
          50:  '#F0F7F2',
          100: '#DCEBE1',
          200: '#B7D6C1',
          300: '#88B89B',
          400: '#5A9974',
          500: '#387C57',
          600: '#1B5E37',
          700: '#154A2C',
          800: '#103821',
          900: '#0C2A19',
          950: '#061410',
        },
        // Accent — warm amber/wheat
        'agro-accent': {
          DEFAULT: '#C28A26',
          50:  '#FBF6EC',
          100: '#F5E9CC',
          200: '#ECD49A',
          300: '#E0BC65',
          400: '#D4A23F',
          500: '#C28A26',
          600: '#A06E1C',
          700: '#7C541A',
        },
        'agro-sidebar': '#0F1F17',
        'agro-success': {
          50:  '#ECF7EF',
          100: '#D2EBD7',
          500: '#2E8B47',
          600: '#1F6B36',
        },
        'agro-danger': {
          50:  '#FCEEEC',
          500: '#C8412A',
          600: '#A4321F',
        },
        'agro-info': {
          50:  '#EAF1FA',
          500: '#2B6AB8',
          600: '#1F518F',
        },
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', '"SF Mono"', 'Menlo', 'monospace'],
      },
      fontSize: {
        '11': ['11px', { lineHeight: '1.45' }],
        '12': ['12px', { lineHeight: '1.45' }],
        '13': ['13px', { lineHeight: '1.45' }],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      borderRadius: {
        xs: '4px',
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
      },
      boxShadow: {
        card:   '0 1px 2px rgba(22,30,24,0.04), 0 1px 1px rgba(22,30,24,0.03)',
        hover:  '0 4px 12px rgba(22,30,24,0.06), 0 2px 4px rgba(22,30,24,0.04)',
        medium: '0 8px 24px rgba(22,30,24,0.08), 0 4px 8px rgba(22,30,24,0.04)',
        strong: '0 20px 50px rgba(22,30,24,0.12), 0 8px 16px rgba(22,30,24,0.06)',
        'ring-primary': '0 0 0 3px rgba(27,94,55,0.18)',
        'ring-danger':  '0 0 0 3px rgba(200,65,42,0.18)',
      },
      backgroundImage: {
        'paper': 'radial-gradient(1200px 600px at 10% -10%, rgba(212,162,63,0.07), transparent 60%), radial-gradient(1200px 600px at 110% 10%, rgba(27,94,55,0.06), transparent 60%)',
      },
    },
  },
  plugins: [],
}

export default config
