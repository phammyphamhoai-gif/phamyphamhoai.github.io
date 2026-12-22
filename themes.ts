export interface Theme {
  name: string;
  colors: { [key: string]: string };
}

const lightThemeBase = {
  '--background-content': '#ffffff',
  '--text-primary': '#111827', // gray-900
  '--text-secondary': '#4b5563', // gray-600
  '--border-color': '#e5e7eb', // gray-200
  '--input-bg': '#f9fafb', // gray-50
  '--input-border': '#d1d5db', // gray-300
  '--button-secondary-text': '#374151', // gray-700
  '--button-secondary-bg': '#f3f4f6', // gray-100
  '--button-secondary-hover-bg': '#e5e7eb', // gray-200
};

const darkThemeBase = {
  '--background-content': '#111827', // gray-900
  '--text-primary': '#f9fafb', // gray-50
  '--text-secondary': '#9ca3af', // gray-400
  '--border-color': '#374151', // gray-700
  '--input-bg': '#1f2937', // gray-800
  '--input-border': '#4b5563', // gray-600
  '--button-secondary-text': '#e5e7eb', // gray-200
  '--button-secondary-bg': '#374151', // gray-700
  '--button-secondary-hover-bg': '#4b5563', // gray-600
};

export const themes: Theme[] = [
  {
    name: 'Indigo',
    colors: {
      ...lightThemeBase,
      '--primary-50': '#eef2ff',
      '--primary-100': '#e0e7ff',
      '--primary-200': '#c7d2fe',
      '--primary-300': '#a5b4fc',
      '--primary-400': '#818cf8',
      '--primary-500': '#6366f1',
      '--primary-600': '#4f46e5',
      '--primary-700': '#4338ca',
    },
  },
  {
    name: 'Teal',
    colors: {
      ...lightThemeBase,
      '--primary-50': '#f0fdfa',
      '--primary-100': '#ccfbf1',
      '--primary-200': '#99f6e4',
      '--primary-300': '#5eead4',
      '--primary-400': '#2dd4bf',
      '--primary-500': '#14b8a6',
      '--primary-600': '#0d9488',
      '--primary-700': '#0f766e',
    },
  },
    {
    name: 'Rose',
    colors: {
      ...lightThemeBase,
      '--primary-50': '#fff1f2',
      '--primary-100': '#ffe4e6',
      '--primary-200': '#fecdd3',
      '--primary-300': '#fda4af',
      '--primary-400': '#fb7185',
      '--primary-500': '#f43f5e',
      '--primary-600': '#e11d48',
      '--primary-700': '#be123c',
    },
  },
  {
    name: 'Slate (Dark)',
    colors: {
      ...darkThemeBase,
      '--primary-50': '#f8fafc',
      '--primary-100': '#f1f5f9',
      '--primary-200': '#e2e8f0',
      '--primary-300': '#cbd5e1',
      '--primary-400': '#94a3b8',
      '--primary-500': '#64748b',
      '--primary-600': '#475569',
      '--primary-700': '#334155',
    },
  }
];

export const applyTheme = (theme: Theme) => {
  const root = document.documentElement;
  Object.entries(theme.colors).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
};

export const applyCustomBackgroundTheme = (color: string) => {
    const root = document.documentElement;
    root.style.setProperty('--background-content', color);
    root.style.setProperty('--input-bg', color);

    // Dynamic contrast calculation
    const hexToRgb = (hex: string) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result
        ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16),
            }
        : null;
    };

    const rgb = hexToRgb(color);
    if (rgb) {
        // Relative luminance formula
        const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
        if (luminance > 0.6) {
            // Very bright background
            root.style.setProperty('--text-primary', '#111827');
            root.style.setProperty('--text-secondary', '#4b5563');
            root.style.setProperty('--border-color', 'rgba(0,0,0,0.1)');
        } else {
            // Darker background
            root.style.setProperty('--text-primary', '#f9fafb');
            root.style.setProperty('--text-secondary', '#d1d5db');
            root.style.setProperty('--border-color', 'rgba(255,255,255,0.1)');
        }
    }
};