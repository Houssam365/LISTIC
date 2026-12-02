/** @type {import('tailwindcss').Config} */
// Green-family remap: every legacy blue/indigo/violet/... utility resolves to a green.
const forest = { 50: '#f0f9f2', 100: '#dcf1e1', 200: '#bde3c7', 300: '#8fcfa2', 400: '#5ab479', 500: '#34995a', 600: '#247c48', 700: '#1e6339', 800: '#1b4f2f', 900: '#174128', 950: '#0a2415' };
const jade = { 50: '#ecfdf5', 100: '#d1fae5', 200: '#a7f3d0', 300: '#6ee7b7', 400: '#34d399', 500: '#10b981', 600: '#059669', 700: '#047857', 800: '#065f46', 900: '#064e3b', 950: '#022c22' };
const teal = { 50: '#f0fdfa', 100: '#ccfbf1', 200: '#99f6e4', 300: '#5eead4', 400: '#2dd4bf', 500: '#14b8a6', 600: '#0d9488', 700: '#0f766e', 800: '#115e59', 900: '#134e4a', 950: '#042f2e' };
const lime = { 50: '#f7fee7', 100: '#ecfccb', 200: '#d9f99d', 300: '#bef264', 400: '#a3e635', 500: '#84cc16', 600: '#65a30d', 700: '#4d7c0f', 800: '#3f6212', 900: '#365314', 950: '#1a2e05' };
const sage = { 50: '#f6f8f0', 100: '#e9eed9', 200: '#d3ddb5', 300: '#b7c78a', 400: '#9bb164', 500: '#7f9a4a', 600: '#637b39', 700: '#4d5f2e', 800: '#3f4e29', 900: '#364224', 950: '#1c2410' };
const mint = { 50: '#effaf7', 100: '#d6f3ec', 200: '#aee6d9', 300: '#7dd3c1', 400: '#4bbba6', 500: '#2a9d8f', 600: '#21807a', 700: '#1f6764', 800: '#1e5351', 900: '#1c4644', 950: '#0b2a29' };
const moss = { 50: '#f6f8f5', 100: '#eaefe7', 200: '#dae2d5', 300: '#c0cdb9', 400: '#92a28b', 500: '#6a7b64', 600: '#52624d', 700: '#3f4d3b', 800: '#2b382a', 900: '#1a251b', 950: '#0d150e' };
const tok = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                canvas: tok('canvas'),
                surface: tok('surface'),
                subtle: tok('subtle'),
                selected: tok('selected'),
                ink: tok('ink'),
                'ink-2': tok('ink-2'),
                muted: tok('muted'),
                action: tok('action'),
                'action-hover': tok('action-hover'),
                'on-action': tok('on-action'),
                rule: tok('rule'),
                control: tok('control'),
                focus: tok('focus'),
                danger: tok('danger'),
                warning: tok('warning'),
                // Legacy aliases below: unmigrated views still use these hue-family names.
                primary: "#1b4f2f",
                secondary: "#247c48",
                accent: "#65a30d",
                dark: "#0d150e",
                blue: forest,
                indigo: jade,
                violet: teal,
                purple: lime,
                fuchsia: sage,
                sky: mint,
                cyan: mint,
                pink: sage,
                slate: moss,
                gray: moss,
                zinc: moss,
                neutral: moss,
            },
            fontFamily: {
                sans: ['"Source Sans 3"', 'system-ui', 'sans-serif'],
                serif: ['"Source Serif 4"', 'Georgia', 'serif'],
            },
            // Metadata floor is 13px, UI text 15px.
            fontSize: {
                xs: ['0.8125rem', { lineHeight: '1.25rem' }],
                sm: ['0.9375rem', { lineHeight: '1.4rem' }],
            },
            // Radius vocabulary: 0 / 4 / 8 px (plus full for avatars and pills).
            borderRadius: {
                DEFAULT: '4px',
                sm: '4px',
                md: '4px',
                lg: '8px',
                xl: '8px',
                '2xl': '8px',
                '3xl': '8px',
            }
        },
    },
    plugins: [],
}
