import type { Config } from 'tailwindcss';

const config: Config = {
  // Hover colours would otherwise stick after a tap on touch screens.
  future: { hoverOnlyWhenSupported: true },
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
    './src/frontend/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: '#C2410C',
        'brand-strong': '#9A3412',
        'brand-tint': '#FFF7ED',
        success: '#15803D',
        'success-strong': '#166534',
        'success-tint': '#F0FDF4',
        warning: '#B45309',
        'warning-tint': '#FFFBEB',
        danger: '#B91C1C',
        'danger-tint': '#FEF2F2',
        ink: '#1B1A18',
        'ink-2': '#3F3D39',
        muted: '#5C5953',
        subtle: '#716D66',
        hairline: '#E6E4E0',
        control: '#CDC9C2',
        surface: '#FFFFFF',
        'surface-2': '#F7F6F4',
      },
      borderRadius: {
        // Nested corners: max(outer - border - padding, outer / 2). See globals.css.
        xs: 'var(--radius-in-md)',
        sm: 'var(--radius-in-lg)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        full: '9999px',
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        tap: '48px',
        'phone-gutter': '16px',
        'tablet-gutter': '24px',
      },
      fontFamily: {
        display: ['var(--font-space-grotesk)', 'sans-serif'],
        h1: ['var(--font-space-grotesk)', 'sans-serif'],
        h2: ['var(--font-space-grotesk)', 'sans-serif'],
        price: ['var(--font-space-grotesk)', 'sans-serif'],
        body: ['var(--font-inter)', 'sans-serif'],
        label: ['var(--font-inter)', 'sans-serif'],
        input: ['var(--font-inter)', 'sans-serif'],
      },
      fontSize: {
        display: ['40px', { lineHeight: '1.05', letterSpacing: '-0.02em', fontWeight: '700' }],
        h1: ['28px', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '700' }],
        h2: ['20px', { lineHeight: '1.25', fontWeight: '600' }],
        h3: ['17px', { lineHeight: '1.3', fontWeight: '600' }],
        price: ['16px', { lineHeight: '1.2', fontWeight: '600' }],
        body: ['15px', { lineHeight: '1.5', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '1.45', fontWeight: '400' }],
        label: ['13px', { lineHeight: '1.3', fontWeight: '600' }],
        input: ['16px', { lineHeight: '1.4', fontWeight: '400' }],
        caption: ['13px', { lineHeight: '1.4', fontWeight: '400' }],
        token: ['60px', { lineHeight: '1', letterSpacing: '-0.03em', fontWeight: '700' }],
      },
    },
  },
  plugins: [],
};

export default config;
