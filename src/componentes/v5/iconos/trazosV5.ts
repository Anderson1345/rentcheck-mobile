// Iconos de la v5 que no estaban en src/componentes/iconos (misma retícula de 24 y mismo trazo).
// Tomados de los SVG de las pantallas en docs/diseno/v5/pantallas.
export const TRAZOS_V5 = {
  inicio: ['M4 11l8-7 8 7', 'M6 9.5V20h12V9.5', 'M10 20v-5.5h4V20'],
  copiar: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  ampliar: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  flecha: ['M5 12h14', 'M13 6l6 6-6 6'],
  llave: ['M8 15a4 4 0 1 1 3.4-6.1L21 9v3h-2v2h-3v-2h-4.6A4 4 0 0 1 8 15z'],
  sinSenal: [
    'M3 3l18 18',
    'M8.5 16.5a5 5 0 0 1 7 0',
    'M5 12.6a10 10 0 0 1 4.6-2.4',
    'M19 12.6a10 10 0 0 0-2.2-1.4',
    'M2 8.8a15 15 0 0 1 4.4-2.6',
    'M22 8.8A15 15 0 0 0 10.8 5',
    'M12 20h.01',
  ],
  emergencia: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17v.01'],
} as const satisfies Record<string, readonly string[]>;
