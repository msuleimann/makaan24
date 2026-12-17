/**
 * Makaan24 design tokens. Colours, type, radii and states are defined here and in globals.css only;
 * components use these names, never raw hex values.
 *
 *  brand   – deep courtyard green (#123B36): primary actions and identity
 *  slate   – warm neutrals: canvas #F7F6F2, lines #E5E4DE, ink #202421 (replaces Tailwind's cool slate)
 *  copper  – limited accent (#B85C38): illustration details, never for body text on canvas (4.2:1)
 *  success / warning / danger – status colours, AA on white and on the dark surface
 * Contrast pairs are listed in docs/design/DESIGN-SYSTEM.md.
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        // Latin glyphs from IBM Plex Sans, Arabic from IBM Plex Sans Arabic (same design family).
        sans: ['"IBM Plex Sans"', '"IBM Plex Sans Arabic"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#EDF3F1',
          100: '#D7E6E1',
          200: '#B2CEC6',
          300: '#86C2B4',
          400: '#5E9C8E',
          500: '#2A6E62',
          600: '#123B36',
          700: '#0E302C',
          800: '#0A2522',
          900: '#0B2A26',
          950: '#0A1F1C',
        },
        slate: {
          50: '#F7F6F2',
          100: '#EFEEE9',
          200: '#E5E4DE',
          300: '#CFCDC5',
          400: '#A3A39B',
          500: '#6B6E68',
          600: '#555852',
          700: '#3E423D',
          800: '#2B2F2C',
          900: '#202421',
          950: '#141816',
        },
        copper: { 100: '#F6E6DD', 300: '#E5A184', 500: '#B85C38', 600: '#9E4C2C', 700: '#7E3B21' },
        success: { 50: '#EAF5EE', 300: '#8FD1A6', 600: '#1E6B3A' },
        warning: { 50: '#FBF3E2', 600: '#8A5A00', 300: '#E8C171' },
        danger: { 50: '#FBECEA', 600: '#B42318', 300: '#F2A69E' },
      },
      borderRadius: {
        // Quiet, architectural corners: small for controls, a little more for media.
        lg: '8px',
        xl: '10px',
        '2xl': '12px',
        '3xl': '16px',
      },
      fontSize: {
        // Type scale (minor third): 13 · 15 · 16 · 18 · 22 · 27 · 34 · 42
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
        sm: ['0.9375rem', { lineHeight: '1.4rem' }],
        base: ['1rem', { lineHeight: '1.6rem' }],
        lg: ['1.125rem', { lineHeight: '1.65rem' }],
        xl: ['1.375rem', { lineHeight: '1.8rem' }],
        '2xl': ['1.6875rem', { lineHeight: '2.15rem' }],
        '3xl': ['2.125rem', { lineHeight: '2.6rem' }],
        '4xl': ['2.625rem', { lineHeight: '3.1rem' }],
      },
      boxShadow: {
        card: 'none',
        pop: '0 8px 28px rgba(20, 24, 22, 0.14)',
      },
    },
  },
  plugins: [require('@tailwindcss/forms')],
};
